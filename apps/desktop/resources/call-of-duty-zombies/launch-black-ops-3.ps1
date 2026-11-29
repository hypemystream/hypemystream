param(
    [Parameter(Mandatory)]
    [string]$GameRoot,

    [Parameter(Mandatory)]
    [string]$SteamPath,

    [string]$SteamAppId = '311210',

    [ValidateRange(24, 64)]
    [int]$OfflineAiLimit = 32
)

$ErrorActionPreference = 'Stop'

$modRoot = Join-Path $GameRoot 'mods\hypemystream'
$launchConfigPath = Join-Path $modRoot 'hms_launch.cfg'
$bindingFiles = @(
    (Join-Path $GameRoot 'players\bindings_0.cfg'),
    (Join-Path $GameRoot 'players\bindings_1.cfg')
)

if (-not (Test-Path -LiteralPath (Join-Path $GameRoot 'BlackOps3.exe'))) {
    throw "BlackOps3.exe was not found under '$GameRoot'."
}
if (-not (Test-Path -LiteralPath (Join-Path $modRoot 'zone\zm_mod.ff'))) {
    throw "The HypeMyStream BO3 mod is not installed under '$modRoot'."
}
if (-not (Test-Path -LiteralPath $SteamPath)) {
    throw "Steam was not found at '$SteamPath'."
}
if (Get-Process -Name 'BlackOps3' -ErrorAction SilentlyContinue) {
    throw 'Black Ops III is already running. Close it, then use Launch again so the HypeMyStream Zombies mod is selected.'
}

$launchConfigLines = @(
    'modvar hms_safe_test_mode "0"'
    "modvar hms_offline_ai_limit `"$OfflineAiLimit`""
    'modvar hms_event ""'
    'modvar hms_batch_id "0"'
    'modvar hms_batch_count "0"'
)
for ($index = 0; $index -lt 16; $index++) {
    $launchConfigLines += ('modvar hms_batch_{0} ""' -f $index)
}
$launchConfigLines += 'modvar hms_batch_commit ""'
$launchConfigLines += ''
$launchConfig = $launchConfigLines -join "`r`n"
$utf8WithoutBom = New-Object System.Text.UTF8Encoding($false)
[System.IO.File]::WriteAllText($launchConfigPath, $launchConfig, $utf8WithoutBom)

$originalReadOnly = @($false, $false)
for ($index = 0; $index -lt $bindingFiles.Count; $index++) {
    $bindingFile = $bindingFiles[$index]
    if (-not (Test-Path -LiteralPath $bindingFile)) {
        continue
    }

    $isReadOnly = (Get-Item -LiteralPath $bindingFile).IsReadOnly
    # BO3 rewrites its profile without our bind on exit, so a read-only profile that still holds the
    # managed line next to our backup is a lock an interrupted launch never released, not the
    # streamer's choice. Treat it as writable so the restore helper stops re-applying the lock.
    if ($isReadOnly -and (Test-Path -LiteralPath "$bindingFile.hypemystream-backup")) {
        $current = [System.IO.File]::ReadAllText($bindingFile)
        if ($current -match '(?m)^bind F8 "exec hms_event\.cfg"\r?$') {
            $isReadOnly = $false
        }
    }
    $originalReadOnly[$index] = $isReadOnly
}

function Set-HmsBindingReadOnly {
    param(
        [Parameter(Mandatory)][string]$BindingFile,
        [Parameter(Mandatory)][bool]$ReadOnly
    )

    if (-not (Test-Path -LiteralPath $BindingFile)) {
        return
    }
    try {
        (Get-Item -LiteralPath $BindingFile).IsReadOnly = $ReadOnly
    } catch {
        # The lock only keeps BO3 from rewriting the profile during boot; zm_mod.cfg binds F8 anyway.
    }
}

function Undo-HmsManagedBinding {
    param([Parameter(Mandatory)][string]$BindingFile)

    $backupPath = "$BindingFile.hypemystream-backup"
    if (-not (Test-Path -LiteralPath $BindingFile)) {
        return
    }

    $current = [System.IO.File]::ReadAllText($BindingFile)
    $managedLine = '(?m)^bind F8 "exec hms_event\.cfg"\r?$(?:\r?\n)?'
    $withoutManagedLine = [regex]::Replace($current, $managedLine, '')
    if ($withoutManagedLine -eq $current) {
        return
    }

    if (Test-Path -LiteralPath $backupPath) {
        $backup = [System.IO.File]::ReadAllText($backupPath)
        $comparableCurrent = $withoutManagedLine.Replace("`r`n", "`n").TrimEnd("`n")
        $comparableBackup = $backup.Replace("`r`n", "`n").TrimEnd("`n")
        if ($comparableCurrent -eq $comparableBackup) {
            Copy-Item -LiteralPath $backupPath -Destination $BindingFile -Force
        } else {
            [System.IO.File]::WriteAllText($BindingFile, $withoutManagedLine, $utf8WithoutBom)
        }
        Remove-Item -LiteralPath $backupPath -Force
    } else {
        [System.IO.File]::WriteAllText($BindingFile, $withoutManagedLine, $utf8WithoutBom)
    }
}

$gameLaunchStarted = $false
try {
    & (Join-Path $PSScriptRoot 'configure-black-ops-3-hotkey.ps1') -GameRoot $GameRoot

    # Start the unlock helper before taking the lock: if the desktop app kills this script (launch
    # timeout), the helper still releases the profiles instead of leaving them read-only for good.
    $launchUtc = [DateTime]::UtcNow
    Start-Process -FilePath 'powershell.exe' -ArgumentList @(
        '-NoLogo', '-NoProfile', '-ExecutionPolicy', 'Bypass',
        '-File', "`"$(Join-Path $PSScriptRoot 'restore-black-ops-3-hotkey-write.ps1')`"",
        '-GameRoot', "`"$GameRoot`"",
        '-LaunchUtcTicks', "$($launchUtc.Ticks)",
        '-Bindings0WasReadOnly', "$(if ($originalReadOnly[0]) { 1 } else { 0 })",
        '-Bindings1WasReadOnly', "$(if ($originalReadOnly[1]) { 1 } else { 0 })"
    ) -WindowStyle Hidden

    foreach ($bindingFile in $bindingFiles) {
        Set-HmsBindingReadOnly -BindingFile $bindingFile -ReadOnly $true
    }

    Start-Process -FilePath $SteamPath -ArgumentList @(
        '-applaunch', $SteamAppId,
        '+set', 'fs_game', 'hypemystream',
        '+set', 'developer', '1',
        '+set', 'developer_script', '1',
        '+set', 'logfile', '2',
        '+set', 'com_introplayed', '1'
    )
    $gameLaunchStarted = $true
} catch {
    for ($index = 0; $index -lt $bindingFiles.Count; $index++) {
        Set-HmsBindingReadOnly -BindingFile $bindingFiles[$index] -ReadOnly $originalReadOnly[$index]
    }
    if (-not $gameLaunchStarted) {
        foreach ($bindingFile in $bindingFiles) {
            try {
                Undo-HmsManagedBinding -BindingFile $bindingFile
            } catch {
                # Preserve the launch failure; uninstall/repair can finish conservative cleanup.
            }
        }
    }
    throw
}
