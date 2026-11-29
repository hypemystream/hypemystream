param(
    [string]$GameRoot = 'C:\Program Files (x86)\Steam\steamapps\common\Call of Duty Black Ops III'
)

$ErrorActionPreference = 'Stop'

$playersRoot = Join-Path $GameRoot 'players'
$bindingLine = 'bind F8 "exec hms_event.cfg"'
$bindingFiles = @(
    (Join-Path $playersRoot 'bindings_0.cfg'),
    (Join-Path $playersRoot 'bindings_1.cfg')
)
$utf8WithoutBom = New-Object System.Text.UTF8Encoding($false)
$plans = @()

# Preflight every profile before changing either one. A conflict in bindings_1 must not leave
# bindings_0 half-configured.
foreach ($bindingFile in $bindingFiles) {
    if (-not (Test-Path -LiteralPath $bindingFile)) {
        continue
    }

    try {
        $content = [System.IO.File]::ReadAllText($bindingFile)
    } catch [System.UnauthorizedAccessException], [System.IO.IOException] {
        Write-Warning "Skipped unreadable '$bindingFile' ($($_.Exception.Message)); the mod binds F8 when Zombies loads."
        continue
    }
    $existing = [regex]::Match($content, '(?m)^bind F8 [^\r\n]*(?=\r?$)')

    if ($existing.Success) {
        if ($existing.Value -ne $bindingLine) {
            throw "F8 already has a user binding in '$bindingFile'; it was not changed."
        }

        continue
    }

    # The profile copy of the bind is only a fallback: zm_mod.cfg binds F8 every time BO3 enters
    # Zombies with the mod loaded. Streamers commonly mark their bindings read-only to stop BO3
    # resetting them, so never let an unwritable profile block the launch.
    if ((Get-Item -LiteralPath $bindingFile).IsReadOnly) {
        Write-Warning "Skipped read-only '$bindingFile'; the mod binds F8 when Zombies loads."
        continue
    }

    $backupPath = "$bindingFile.hypemystream-backup"
    $plans += [pscustomobject]@{
        BindingFile = $bindingFile
        BackupPath = $backupPath
        Content = $content
        OriginalBytes = [System.IO.File]::ReadAllBytes($bindingFile)
        BackupCreated = $false
    }
}

function Restore-HmsBindingPlan {
    param([Parameter(Mandatory)]$Plan)

    # Preserve the original failure; the launch wrapper performs another conservative cleanup.
    try {
        [System.IO.File]::WriteAllBytes($Plan.BindingFile, $Plan.OriginalBytes)
    } catch {
    }
    try {
        if ($Plan.BackupCreated -and (Test-Path -LiteralPath $Plan.BackupPath)) {
            Remove-Item -LiteralPath $Plan.BackupPath -Force
        }
    } catch {
    }
}

$attempted = @()
try {
    foreach ($plan in $plans) {
        $attempted += $plan
        try {
            if (-not (Test-Path -LiteralPath $plan.BackupPath)) {
                Copy-Item -LiteralPath $plan.BindingFile -Destination $plan.BackupPath
                $plan.BackupCreated = $true
            }

            $updated = $plan.Content
            if ($updated -match '(?m)^bind F9 ') {
                $updated = [regex]::Replace(
                    $updated,
                    '(?m)^(bind F9 .*)$',
                    "$bindingLine`r`n`$1",
                    1
                )
            } else {
                $updated = $updated.TrimEnd("`r", "`n") + "`r`n$bindingLine`r`n"
            }

            [System.IO.File]::WriteAllText($plan.BindingFile, $updated, $utf8WithoutBom)
            Write-Host "Configured the HypeMyStream F8 inbox in '$($plan.BindingFile)'."
        } catch [System.UnauthorizedAccessException], [System.IO.IOException] {
            # Folder permissions, antivirus folder protection, or a sync client holding the file.
            # Same fallback as a read-only profile: leave it as it was and rely on zm_mod.cfg.
            Restore-HmsBindingPlan -Plan $plan
            Write-Warning "Skipped '$($plan.BindingFile)' ($($_.Exception.Message)); the mod binds F8 when Zombies loads."
        }
    }
} catch {
    foreach ($plan in $attempted) {
        Restore-HmsBindingPlan -Plan $plan
    }
    throw
}
