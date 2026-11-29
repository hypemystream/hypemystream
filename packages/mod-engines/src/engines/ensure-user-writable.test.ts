import { execFile } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";
import { describe, expect, it, vi } from "vitest";

import { installTestHost } from "../test-support/test-host";
import {
  FOLDER_WRITE_GRANT_SCRIPT,
  FOLDER_WRITE_LAUNCH_SCRIPT,
  currentUserSid,
  ensureUserWritableInstallPath,
  isElevationCancelled,
  probeDirectoryWritable,
} from "./ensure-user-writable";

installTestHost();

const execFileAsync = promisify(execFile);

describe("ensureUserWritableInstallPath", () => {
  it("does not prompt for administrator when the folder is already writable", async () => {
    const requestWriteAccess = vi.fn(async () => "granted" as const);

    await ensureUserWritableInstallPath("C:\\Games\\GTAV", {
      probeWritable: () => true,
      requestWriteAccess,
      platform: "win32",
    });

    expect(requestWriteAccess).not.toHaveBeenCalled();
  });

  it("prompts for administrator once, then continues after write access is granted", async () => {
    let writable = false;
    const requestWriteAccess = vi.fn(async () => {
      writable = true;
      return "granted" as const;
    });

    await ensureUserWritableInstallPath("C:\\Program Files\\Rockstar Games\\Grand Theft Auto V", {
      probeWritable: () => writable,
      requestWriteAccess,
      platform: "win32",
    });

    expect(requestWriteAccess).toHaveBeenCalledTimes(1);
    expect(requestWriteAccess).toHaveBeenCalledWith("C:\\Program Files\\Rockstar Games\\Grand Theft Auto V");
  });

  it("throws INSTALL_PATH_WRITE_CANCELLED when the user cancels the administrator prompt", async () => {
    await expect(
      ensureUserWritableInstallPath("C:\\Program Files\\Rockstar Games\\Grand Theft Auto V", {
        probeWritable: () => false,
        requestWriteAccess: async () => "cancelled",
        platform: "win32",
      }),
    ).rejects.toMatchObject({
      code: "INSTALL_PATH_WRITE_CANCELLED",
      reason: "cancelled",
    });
  });

  it("throws INSTALL_PATH_NOT_WRITABLE when the grant fails", async () => {
    await expect(
      ensureUserWritableInstallPath("C:\\Program Files\\Epic Games\\GTAV", {
        probeWritable: () => false,
        requestWriteAccess: async () => "failed",
        platform: "win32",
      }),
    ).rejects.toMatchObject({ code: "INSTALL_PATH_NOT_WRITABLE", reason: "failed" });
  });

  it("throws when administrator permission is granted but the folder is still read-only", async () => {
    await expect(
      ensureUserWritableInstallPath("C:\\Program Files\\Rockstar Games\\Grand Theft Auto V", {
        probeWritable: () => false,
        requestWriteAccess: async () => "granted",
        platform: "win32",
      }),
    ).rejects.toMatchObject({ code: "INSTALL_PATH_NOT_WRITABLE", reason: "failed" });
  });

  it("does not launch a UAC prompt on non-Windows and throws instead", async () => {
    const requestWriteAccess = vi.fn(async () => "granted" as const);

    await expect(
      ensureUserWritableInstallPath("/games/gtav", {
        probeWritable: () => false,
        requestWriteAccess,
        platform: "linux",
      }),
    ).rejects.toMatchObject({ code: "INSTALL_PATH_NOT_WRITABLE" });

    expect(requestWriteAccess).not.toHaveBeenCalled();
  });

  it("treats a real temp directory as writable without prompting", async () => {
    const dir = mkdtempSync(join(tmpdir(), "hms-writable-"));
    const requestWriteAccess = vi.fn(async () => "granted" as const);
    try {
      await ensureUserWritableInstallPath(dir, { requestWriteAccess, platform: "win32" });
      expect(requestWriteAccess).not.toHaveBeenCalled();
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("grants the job-file SID Modify on the directory, not Everyone", () => {
    expect(FOLDER_WRITE_GRANT_SCRIPT).toContain("icacls.exe");
    expect(FOLDER_WRITE_GRANT_SCRIPT).toContain("$job.sid");
    expect(FOLDER_WRITE_GRANT_SCRIPT).toContain("(OI)(CI)M");
    expect(FOLDER_WRITE_GRANT_SCRIPT).toContain("${env:ProgramFiles(x86)}");
    expect(FOLDER_WRITE_GRANT_SCRIPT).not.toContain("Everyone");
    expect(FOLDER_WRITE_GRANT_SCRIPT).not.toContain("WindowsIdentity");
    expect(FOLDER_WRITE_GRANT_SCRIPT).not.toContain("/T");
  });

  it("quotes -File and -JobFile so Start-Process survives a space in %TEMP%", () => {
    expect(FOLDER_WRITE_LAUNCH_SCRIPT).toContain('-File "{0}" -JobFile "{1}"');
    expect(FOLDER_WRITE_LAUNCH_SCRIPT).toContain("-WindowStyle Hidden");
  });

  it("treats UAC cancel as cancelled whether Node reports code or status 1223", () => {
    expect(isElevationCancelled({ code: 1223, message: "Command failed" })).toBe(true);
    expect(isElevationCancelled({ status: 1223, message: "Command failed" })).toBe(true);
    expect(isElevationCancelled(Object.assign(new Error("The operation was canceled by the user."), { code: 1 }))).toBe(
      true,
    );
    expect(isElevationCancelled({ code: 1, message: "icacls failed" })).toBe(false);
  });
});

const describeOnWindows = process.platform === "win32" ? describe : describe.skip;

describeOnWindows("FOLDER_WRITE_GRANT_SCRIPT on Windows", () => {
  async function powershell(command: string): Promise<string> {
    const { stdout } = await execFileAsync("powershell.exe", ["-NoProfile", "-Command", command], {
      timeout: 30_000,
      windowsHide: true,
    });
    return stdout.trim();
  }

  async function runGrant(target: string, sid: string): Promise<void> {
    const jobDir = mkdtempSync(join(tmpdir(), "hms-acl-job-"));
    const scriptPath = join(jobDir, "grant-folder-write.ps1");
    const jobPath = join(jobDir, "job.json");
    try {
      writeFileSync(scriptPath, FOLDER_WRITE_GRANT_SCRIPT, "utf8");
      writeFileSync(jobPath, JSON.stringify({ target, sid }), "utf8");
      await execFileAsync(
        "powershell.exe",
        ["-NoProfile", "-ExecutionPolicy", "Bypass", "-File", scriptPath, "-JobFile", jobPath],
        { timeout: 30_000, windowsHide: true },
      );
    } finally {
      rmSync(jobDir, { recursive: true, force: true });
    }
  }

  async function sddlOf(dir: string): Promise<string> {
    const escaped = dir.replace(/'/g, "''");
    return powershell(`(Get-Acl -LiteralPath '${escaped}').Sddl`);
  }

  it("adds an inheritable Modify ACE for the SID in the job file", async () => {
    const target = mkdtempSync(join(tmpdir(), "hms-acl-target-"));
    try {
      const sid = await currentUserSid();
      const before = await sddlOf(target);
      await runGrant(target, sid);
      const after = await sddlOf(target);
      expect(after).toContain(sid);
      expect(after).not.toBe(before);
    } finally {
      rmSync(target, { recursive: true, force: true });
    }
  });

  it("grants on a game folder whose path contains a space", async () => {
    const parent = mkdtempSync(join(tmpdir(), "hms acl "));
    const target = join(parent, "Grand Theft Auto V");
    mkdirSync(target);
    try {
      const sid = await currentUserSid();
      await runGrant(target, sid);
      expect(await sddlOf(target)).toContain(sid);
    } finally {
      rmSync(parent, { recursive: true, force: true });
    }
  });

  it("makes a user-owned read-only folder writable without elevation", async () => {
    const elevated = await powershell(
      "([Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)",
    );
    if (elevated.toLowerCase() === "true") return;

    const target = mkdtempSync(join(tmpdir(), "hms-acl-ro-"));
    const sid = await currentUserSid();
    try {
      await execFileAsync("icacls.exe", [target, "/inheritance:r"], { timeout: 15_000, windowsHide: true });
      await execFileAsync("icacls.exe", [target, "/grant:r", "*S-1-5-18:(OI)(CI)F"], {
        timeout: 15_000,
        windowsHide: true,
      });
      await execFileAsync("icacls.exe", [target, "/grant:r", "*S-1-5-32-544:(OI)(CI)F"], {
        timeout: 15_000,
        windowsHide: true,
      });
      expect(probeDirectoryWritable(target)).toBe(false);
      await runGrant(target, sid);
      expect(probeDirectoryWritable(target)).toBe(true);
    } finally {
      try {
        await execFileAsync("icacls.exe", [target, "/grant", `*${sid}:(OI)(CI)F`], {
          timeout: 15_000,
          windowsHide: true,
        });
      } catch {
        /* still try to delete */
      }
      rmSync(target, { recursive: true, force: true });
    }
  });

  it("passes -File/-JobFile through Start-Process when the temp path has a space", async () => {
    const parent = mkdtempSync(join(tmpdir(), "hms acl launch "));
    const scriptPath = join(parent, "marker.ps1");
    const jobPath = join(parent, "job.json");
    const markerPath = join(parent, "ok.txt");
    const launchPath = join(parent, "launch.ps1");
    writeFileSync(
      scriptPath,
      `param([Parameter(Mandatory=$true)][string]$JobFile)\nSet-Content -LiteralPath (Join-Path (Split-Path -Parent $JobFile) 'ok.txt') -Value 'ok'\n`,
      "utf8",
    );
    writeFileSync(jobPath, JSON.stringify({ target: parent }), "utf8");
    writeFileSync(launchPath, FOLDER_WRITE_LAUNCH_SCRIPT.replace(" -Verb RunAs", ""), "utf8");
    try {
      await execFileAsync("powershell.exe", ["-NoProfile", "-ExecutionPolicy", "Bypass", "-File", launchPath], {
        env: { ...process.env, HMS_ACL_SCRIPT: scriptPath, HMS_ACL_JOB: jobPath },
        timeout: 30_000,
        windowsHide: true,
      });
      expect(readFileSync(markerPath, "utf8").trim()).toBe("ok");
    } finally {
      rmSync(parent, { recursive: true, force: true });
    }
  });

  it("refuses to grant on Program Files itself", async () => {
    const jobDir = mkdtempSync(join(tmpdir(), "hms-acl-job-"));
    const scriptPath = join(jobDir, "grant-folder-write.ps1");
    const jobPath = join(jobDir, "job.json");
    try {
      writeFileSync(scriptPath, FOLDER_WRITE_GRANT_SCRIPT, "utf8");
      writeFileSync(
        jobPath,
        JSON.stringify({ target: process.env.ProgramFiles ?? "C:\\Program Files", sid: "S-1-5-32-545" }),
        "utf8",
      );
      await expect(
        execFileAsync(
          "powershell.exe",
          ["-NoProfile", "-ExecutionPolicy", "Bypass", "-File", scriptPath, "-JobFile", jobPath],
          { timeout: 15_000, windowsHide: true },
        ),
      ).rejects.toMatchObject({ code: 2 });
    } finally {
      rmSync(jobDir, { recursive: true, force: true });
    }
  });
});
