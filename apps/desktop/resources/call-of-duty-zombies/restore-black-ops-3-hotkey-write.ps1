param(
    [string]$GameRoot = 'C:\Program Files (x86)\Steam\steamapps\common\Call of Duty Black Ops III',

    [Parameter(Mandatory)]
    [long]$LaunchUtcTicks,

    [ValidateSet(0, 1)]
    [int]$Bindings0WasReadOnly = 0,

    [ValidateSet(0, 1)]
    [int]$Bindings1WasReadOnly = 0
)

$ErrorActionPreference = 'SilentlyContinue'

$launchUtc = [DateTime]::new($LaunchUtcTicks, [DateTimeKind]::Utc)
$deadline = [DateTime]::UtcNow.AddMinutes(30)
$logPath = Join-Path $GameRoot 'console_mp.log'
$bindingStates = @(
    @((Join-Path $GameRoot 'players\bindings_0.cfg'), ($Bindings0WasReadOnly -eq 1)),
    @((Join-Path $GameRoot 'players\bindings_1.cfg'), ($Bindings1WasReadOnly -eq 1))
)
$gameObserved = $false

try {
    while ([DateTime]::UtcNow -lt $deadline) {
        $games = @(Get-Process -Name 'BlackOps3' -ErrorAction SilentlyContinue)
        $currentGame = $games | Where-Object {
            $_.StartTime.ToUniversalTime() -ge $launchUtc.AddSeconds(-5)
        } | Select-Object -First 1

        if ($currentGame) {
            $gameObserved = $true
        } elseif ($gameObserved) {
            break
        }

        if ($gameObserved -and (Test-Path -LiteralPath $logPath)) {
            $log = Get-Item -LiteralPath $logPath
            if ($log.LastWriteTimeUtc -ge $launchUtc) {
                $enteredZombiesMode = Get-Content -LiteralPath $logPath -Tail 250 |
                    Select-String -SimpleMatch 'execing hms_launch.cfg' |
                    Select-Object -First 1
                if ($enteredZombiesMode) {
                    Start-Sleep -Seconds 2
                    break
                }
            }
        }

        Start-Sleep -Milliseconds 500
    }
} finally {
    foreach ($bindingState in $bindingStates) {
        $path = $bindingState[0]
        if (Test-Path -LiteralPath $path) {
            (Get-Item -LiteralPath $path).IsReadOnly = [bool]$bindingState[1]
        }
    }
}
