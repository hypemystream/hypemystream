param(
    [Parameter(Mandatory, ParameterSetName = 'Single')]
    [string]$EventEnvelope,

    [Parameter(Mandatory, ParameterSetName = 'Batch')]
    [string[]]$EventEnvelopes,

    [Parameter(Mandatory, ParameterSetName = 'EncodedBatch')]
    [string]$EventEnvelopesBase64,

    [string]$GameRoot = 'C:\Program Files (x86)\Steam\steamapps\common\Call of Duty Black Ops III',

    [ValidateRange(1000, 120000)]
    [int]$ForegroundWaitMilliseconds = 60000
)

$ErrorActionPreference = 'Stop'

# The game only reads the committed batch slots, so a single envelope is sent as a batch of one.
$isBatch = $true
[string[]]$envelopes = @()
switch ($PSCmdlet.ParameterSetName) {
    'Single' {
        $envelopes = @($EventEnvelope)
    }
    'Batch' {
        $envelopes = @($EventEnvelopes)
    }
    'EncodedBatch' {
        try {
            $bytes = [System.Convert]::FromBase64String($EventEnvelopesBase64)
            $utf8 = New-Object System.Text.UTF8Encoding($false, $true)
            $json = $utf8.GetString($bytes)
            if ($json -notmatch '^\s*\[') {
                throw 'The encoded HypeMyStream event batch must be a JSON array.'
            }
            # Assign before wrapping: Windows PowerShell otherwise keeps a
            # JSON array as one nested object rather than its string entries.
            $decoded = $json | ConvertFrom-Json -ErrorAction Stop
            $decodedItems = @($decoded)
        } catch {
            throw 'The encoded HypeMyStream event batch is invalid.'
        }

        if ($decodedItems.Count -lt 1) {
            throw 'The encoded HypeMyStream event batch is empty.'
        }
        foreach ($decodedEnvelope in $decodedItems) {
            if ($decodedEnvelope -isnot [string]) {
                throw 'The encoded HypeMyStream event batch must contain only strings.'
            }
        }
        $envelopes = [string[]]$decodedItems
    }
}
if ($envelopes.Count -lt 1 -or $envelopes.Count -gt 16) {
    throw 'The BO3 F8 inbox supports batches of 1 to 16 HypeMyStream events.'
}

$parsedEnvelopes = @()
$previousSequence = 0L
foreach ($envelope in $envelopes) {
    if ($envelope -cnotmatch '^\d+\|[a-z][a-z0-9_]*\|(streamer|all)\|-?\d+\|-?\d+\|-?\d+\|[A-Za-z0-9 _.@-]{0,24}$') {
        throw 'The event envelope does not match HypeMyStream protocol v3.'
    }
    $parts = $envelope.Split('|')
    $sequence = [long]$parts[0]
    if ($sequence -le $previousSequence) {
        throw 'HypeMyStream batch event sequences must be strictly increasing.'
    }
    $previousSequence = $sequence
    $parsedEnvelopes += ,$parts
}

# The Electron main process validates the event name, target and numeric argument
# bounds against the bundled manifest catalog before this helper is invoked. This
# helper deliberately accepts only the already-serialized protocol-v3 envelope: integers plus a
# viewer name restricted to letters, digits, spaces and _.@- (no quotes, pipes or colour codes).

$gameExecutable = Join-Path $GameRoot 'BlackOps3.exe'
$eventPath = Join-Path $GameRoot 'mods\hypemystream\hms_event.cfg'
$logPath = Join-Path $GameRoot 'console_mp.log'

if (-not (Test-Path -LiteralPath $gameExecutable)) {
    throw "BlackOps3.exe was not found under '$GameRoot'."
}

if (-not (Test-Path -LiteralPath (Split-Path -Parent $eventPath))) {
    throw 'The HypeMyStream mod is not installed in BO3.'
}

$expectedExecutable = [System.IO.Path]::GetFullPath($gameExecutable)
$game = Get-Process -Name 'BlackOps3' -ErrorAction Stop |
    Where-Object {
        try {
            [System.IO.Path]::GetFullPath($_.Path) -ieq $expectedExecutable
        } catch {
            $false
        }
    } |
    Select-Object -First 1

if (-not $game) {
    throw "The running BlackOps3 process does not belong to '$GameRoot'."
}

Add-Type @'
using System;
using System.Runtime.InteropServices;

public static class HmsGameInput
{
    private const byte VK_F8 = 0x77;
    private const uint KEYEVENTF_KEYUP = 0x0002;

    [DllImport("user32.dll")]
    public static extern IntPtr GetForegroundWindow();

    [DllImport("user32.dll")]
    private static extern uint GetWindowThreadProcessId(IntPtr windowHandle, out uint processId);

    [DllImport("user32.dll")]
    private static extern void keybd_event(byte virtualKey, byte scanCode, uint flags, UIntPtr extraInfo);

    public static bool IsProcessForeground(uint expectedProcessId)
    {
        IntPtr foregroundWindow = GetForegroundWindow();
        if (foregroundWindow == IntPtr.Zero) return false;
        uint foregroundProcessId;
        GetWindowThreadProcessId(foregroundWindow, out foregroundProcessId);
        return foregroundProcessId == expectedProcessId;
    }

    public static void PressF8()
    {
        keybd_event(VK_F8, 0, 0, UIntPtr.Zero);
        System.Threading.Thread.Sleep(50);
        keybd_event(VK_F8, 0, KEYEVENTF_KEYUP, UIntPtr.Zero);
    }
}
'@

$windowDeadline = (Get-Date).AddSeconds(10)
do {
    $game.Refresh()
    $gameWindow = $game.MainWindowHandle
    if ($gameWindow -ne [IntPtr]::Zero) {
        break
    }

    Start-Sleep -Milliseconds 100
} while ((Get-Date) -lt $windowDeadline)

if ($gameWindow -eq [IntPtr]::Zero) {
    throw 'BO3 does not currently have an interactive game window.'
}

# Do not steal focus from the streamer. The app keeps this event at the head of
# its FIFO while BO3 is in the background; as soon as the streamer returns to
# the game this helper sends F8 and the queue continues in order.
$focusDeadline = (Get-Date).AddMilliseconds($ForegroundWaitMilliseconds)
do {
    if ([HmsGameInput]::IsProcessForeground([uint32]$game.Id)) {
        break
    }
    Start-Sleep -Milliseconds 100
} while ((Get-Date) -lt $focusDeadline)

if (-not [HmsGameInput]::IsProcessForeground([uint32]$game.Id)) {
    throw '[HMS_GAME_NOT_FOREGROUND] BO3 stayed in the background; the queued event was not consumed.'
}

# Only replace the fixed inbox once BO3 can consume it. A committed batch has
# one short dvar per envelope, so it cannot overrun an unknown BO3 dvar-string
# limit. The commit marker is written last and makes retries idempotent.
$eventLine = if (-not $isBatch) {
    "modvar hms_event `"$EventEnvelope`"`r`n"
} else {
    $batchId = $parsedEnvelopes[0][0]
    $lines = New-Object System.Text.StringBuilder
    $null = $lines.Append("modvar hms_batch_id `"$batchId`"`r`n")
    $null = $lines.Append("modvar hms_batch_count `"$($envelopes.Count)`"`r`n")
    for ($index = 0; $index -lt $envelopes.Count; $index++) {
        # Use format substitution to preserve the exact serialized envelope.
        $null = $lines.Append(('modvar hms_batch_{0} "{1}"' -f $index, $envelopes[$index]))
        $null = $lines.Append("`r`n")
    }
    $null = $lines.Append("modvar hms_batch_commit `"$batchId`"`r`n")
    $lines.ToString()
}
$utf8WithoutBom = New-Object System.Text.UTF8Encoding($false)
[System.IO.File]::WriteAllText($eventPath, $eventLine, $utf8WithoutBom)

# The app-managed BO3 profile binds F8 to execute only this fixed event inbox.
# No arbitrary console text is ever typed or accepted.
[HmsGameInput]::PressF8()

$sequence = $parsedEnvelopes[0][0]
$ackPattern = if ($isBatch) {
    "HMS\|BATCH\|$sequence\|(accepted|ignored|error)"
} else {
    "HMS\|ACK\|$sequence\|(ok|ignored|error)"
}
$expectedBatchAckPattern = if ($isBatch) {
    # BO3 prefixes every console line with timestamp/logger metadata. Anchor the
    # authoritative HMS payload at the end, while allowing that trusted prefix.
    "HMS\|BATCH\|$sequence\|accepted\|$($envelopes.Count)$"
} else {
    $null
}
$deadline = (Get-Date).AddSeconds(15)

do {
    Start-Sleep -Milliseconds 100

    if (Test-Path -LiteralPath $logPath) {
        # Sequence ids are persisted and unique. Reading only the tail avoids
        # repeatedly loading a multi-megabyte BO3 console log for every event.
        $ack = Get-Content -LiteralPath $logPath -Tail 512 | Select-String -Pattern $ackPattern | Select-Object -Last 1
        if ($ack) {
            if ($isBatch -and $ack.Line.Trim() -match $expectedBatchAckPattern) {
                return
            }
            if ($isBatch -and $ack.Line -match "HMS\|BATCH\|$sequence\|accepted\|") {
                throw "BO3 accepted an incomplete batch ${sequence}: $($ack.Line.Trim())"
            }
            if (-not $isBatch -and $ack.Line -match "HMS\|ACK\|$sequence\|ok") { return }

            # A retry deliberately reuses its original sequence or batch id. If
            # BO3 handled the first delivery but its ACK was missed, duplicate is
            # proof that the request was already accepted and must count as success.
            if ($isBatch -and $ack.Line -match "HMS\|BATCH\|$sequence\|ignored\|duplicate") {
                return
            }
            if (-not $isBatch -and $ack.Line -match "HMS\|ACK\|$sequence\|ignored\|duplicate") { return }

            $kind = if ($isBatch) { 'batch' } else { 'event' }
            throw "BO3 rejected $kind ${sequence}: $($ack.Line.Trim())"
        }
    }
} while ((Get-Date) -lt $deadline)

$kind = if ($isBatch) { 'batch' } else { 'event' }
throw "BO3 did not acknowledge $kind $sequence within 15 seconds."
