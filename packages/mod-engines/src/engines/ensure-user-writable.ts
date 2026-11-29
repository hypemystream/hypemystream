import { execFile } from "node:child_process";
import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import { promisify } from "node:util";
import { log } from "../log";
import { InstallPathNotWritableError } from "./types";

const execFileAsync = promisify(execFile);

export type WriteAccessGrant = "granted" | "cancelled" | "failed";

export type EnsureUserWritableDeps = {
  probeWritable?: (dir: string) => boolean | Promise<boolean>;
  requestWriteAccess?: (dir: string) => Promise<WriteAccessGrant>;
  platform?: NodeJS.Platform;
};

/**
 * Elevated helper: grant the *installing user* (SID from the unelevated job file, not Everyone)
 * Modify on the game directory. Path and SID arrive via JSON — never interpolated into -Command —
 * and drive / Windows / Program Files roots are refused.
 *
 * Directory-only (no /T): first-time HMS writes are new files and inherit (OI)(CI)M. Walking the
 * whole GTA tree is slow and any single locked file would fail the grant after the user already
 * approved UAC.
 */
export const FOLDER_WRITE_GRANT_SCRIPT = `
param(
  [Parameter(Mandatory = $true)]
  [string]$JobFile
)
$ErrorActionPreference = 'Stop'
if (-not (Test-Path -LiteralPath $JobFile -PathType Leaf)) { exit 2 }
$job = Get-Content -LiteralPath $JobFile -Encoding UTF8 -Raw | ConvertFrom-Json
$target = [string]$job.target
$sid = [string]$job.sid
if ([string]::IsNullOrWhiteSpace($target)) { exit 2 }
if ($sid -notmatch '^S-\\d') { exit 2 }
if (-not [System.IO.Path]::IsPathRooted($target)) { exit 2 }
$full = [System.IO.Path]::GetFullPath($target)
if (-not (Test-Path -LiteralPath $full -PathType Container)) { exit 2 }
if ($full.Length -le 3) { exit 2 }

$forbidden = @()
foreach ($candidate in @($env:SystemRoot, $env:ProgramFiles, \${env:ProgramFiles(x86)}, $env:ProgramData)) {
  if ($candidate) { $forbidden += [System.IO.Path]::GetFullPath($candidate) }
}
foreach ($root in $forbidden) {
  if ($full -ieq $root) { exit 2 }
}

$grant = '*{0}:(OI)(CI)M' -f $sid
& icacls.exe $full /grant $grant /Q
exit $LASTEXITCODE
`.trim();

/**
 * PowerShell 5.1 Start-Process joins -ArgumentList with spaces and does not quote items.
 * A single pre-quoted string is required when %TEMP% contains a space (common display names).
 */
export const FOLDER_WRITE_LAUNCH_SCRIPT = `
$ErrorActionPreference = 'Stop'
try {
  $arg = '-NoProfile -ExecutionPolicy Bypass -File "{0}" -JobFile "{1}"' -f $env:HMS_ACL_SCRIPT, $env:HMS_ACL_JOB
  $p = Start-Process -FilePath 'powershell.exe' -Verb RunAs -Wait -PassThru -WindowStyle Hidden -ArgumentList $arg
  if ($null -eq $p) { exit 1223 }
  exit $p.ExitCode
} catch {
  if ($_.Exception.Message -match 'cancel') { exit 1223 }
  exit 1
}
`.trim();

/** Node's execFile error uses `code` and/or `status` for the process exit code. */
export function isElevationCancelled(err: unknown): boolean {
  if (typeof err !== "object" || err === null) return /cancel/i.test(String(err));
  const rec = err as { code?: unknown; status?: unknown };
  const exitCode = typeof rec.status === "number" ? rec.status : rec.code;
  const message = err instanceof Error ? err.message : String(err);
  return exitCode === 1223 || /cancel/i.test(message);
}

export function probeDirectoryWritable(dir: string): boolean {
  const probe = path.join(dir, `.hms-write-probe-${process.pid}-${Date.now()}`);
  try {
    fs.writeFileSync(probe, "ok");
  } catch {
    return false;
  }
  try {
    fs.unlinkSync(probe);
  } catch {
    /* created successfully — AV may lock the delete; the folder is writable */
  }
  return true;
}

export async function currentUserSid(): Promise<string> {
  const { stdout } = await execFileAsync(
    "powershell.exe",
    ["-NoProfile", "-Command", "[System.Security.Principal.WindowsIdentity]::GetCurrent().User.Value"],
    { timeout: 15_000, windowsHide: true },
  );
  const sid = stdout.trim();
  if (!/^S-\d/.test(sid)) throw new Error("Could not resolve the current Windows user SID.");
  return sid;
}

async function requestWriteAccessElevated(installPath: string): Promise<WriteAccessGrant> {
  const resolved = path.resolve(installPath);
  const jobDir = fs.mkdtempSync(path.join(os.tmpdir(), "hms-acl-"));
  const scriptPath = path.join(jobDir, "grant-folder-write.ps1");
  const jobPath = path.join(jobDir, "job.json");
  const launchPath = path.join(jobDir, "launch-elevated.ps1");
  try {
    const sid = await currentUserSid();
    fs.writeFileSync(scriptPath, FOLDER_WRITE_GRANT_SCRIPT, "utf8");
    fs.writeFileSync(launchPath, FOLDER_WRITE_LAUNCH_SCRIPT, "utf8");
    fs.writeFileSync(jobPath, JSON.stringify({ target: resolved, sid }), "utf8");
    await execFileAsync("powershell.exe", ["-NoProfile", "-ExecutionPolicy", "Bypass", "-File", launchPath], {
      env: { ...process.env, HMS_ACL_SCRIPT: scriptPath, HMS_ACL_JOB: jobPath },
      timeout: 180_000,
      windowsHide: true,
    });
    return "granted";
  } catch (err) {
    if (isElevationCancelled(err)) return "cancelled";
    const message = err instanceof Error ? err.message : String(err);
    log("warn", "Elevated folder write grant finished with an error; re-probing", {
      installPath: resolved,
      error: message,
    });
    // icacls can return non-zero after a successful directory ACE (locked child, AV). The caller
    // re-probes; only a failed probe is a real failure.
    return "granted";
  } finally {
    try {
      fs.rmSync(jobDir, { recursive: true, force: true });
    } catch {
      /* ignore temp cleanup */
    }
  }
}

/**
 * If `installPath` is not writable for this process, ask Windows (UAC) to grant the current user
 * Modify on that folder, then re-probe. The Electron app stays unelevated.
 */
export async function ensureUserWritableInstallPath(
  installPath: string,
  deps: EnsureUserWritableDeps = {},
): Promise<void> {
  const probe = deps.probeWritable ?? probeDirectoryWritable;
  const requestWriteAccess = deps.requestWriteAccess ?? requestWriteAccessElevated;
  const platform = deps.platform ?? process.platform;

  if (await probe(installPath)) return;

  if (platform !== "win32") {
    throw new InstallPathNotWritableError("failed");
  }

  log("info", "Install folder is not user-writable; requesting administrator permission", { installPath });
  const result = await requestWriteAccess(installPath);
  if (result === "cancelled") throw new InstallPathNotWritableError("cancelled");
  if (result !== "granted") throw new InstallPathNotWritableError("failed");
  if (!(await probe(installPath))) throw new InstallPathNotWritableError("failed");
}
