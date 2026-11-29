import { execFileSync } from "node:child_process";
import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import { describe, expect, it } from "vitest";
import { DESKTOP_RESOURCES_DIR } from "../../test-support/test-host";

const resources = path.join(DESKTOP_RESOURCES_DIR, "call-of-duty-zombies");
const sendHelperPath = path.join(resources, "send-black-ops-3-event.ps1");
const configureHelperPath = path.join(resources, "configure-black-ops-3-hotkey.ps1");
const helper = fs.readFileSync(sendHelperPath, "utf8");

describe("Black Ops III event helper contract", () => {
  it("accepts the protocol-v3 envelope: three signed integers and a restricted viewer name", () => {
    expect(helper).toContain("\\|-?\\d+\\|-?\\d+\\|-?\\d+\\|[A-Za-z0-9 _.@-]{0,24}$");
    expect(helper).toContain("-cnotmatch");
  });

  it("writes bounded atomic F8 batches and waits for the matching batch acknowledgement", () => {
    expect(helper).toContain("[string[]]$EventEnvelopes");
    expect(helper).toContain("[string]$EventEnvelopesBase64");
    expect(helper).toContain("[System.Convert]::FromBase64String($EventEnvelopesBase64)");
    expect(helper).toContain("if ($json -notmatch '^\\s*\\[')");
    expect(helper).toContain("hms_batch_commit");
    expect(helper).toContain("'modvar hms_batch_{0} \"{1}\"' -f $index, $envelopes[$index]");
    expect(helper).toContain('$null = $lines.Append("`r`n")');
    expect(helper).toContain("modvar hms_batch_commit");
    expect(helper).not.toContain("set hms_batch_");
    expect(helper).toContain("HMS\\|BATCH\\|$sequence\\|(accepted|ignored|error)");
    expect(helper).toContain('"HMS\\|BATCH\\|$sequence\\|accepted\\|$($envelopes.Count)$"');
    expect(helper).not.toContain('"^HMS\\|BATCH\\|$sequence\\|accepted');
  });

  it("targets only the BlackOps3 process from the selected Steam game root", () => {
    expect(helper).toContain("$expectedExecutable = [System.IO.Path]::GetFullPath($gameExecutable)");
    expect(helper).toContain("[System.IO.Path]::GetFullPath($_.Path) -ieq $expectedExecutable");
  });

  it.runIf(process.platform === "win32")("passes multi-event batches through PowerShell's file-argument parser", () => {
    const fakeGameRoot = fs.mkdtempSync(path.join(os.tmpdir(), "hms-bo3-batch-"));
    const batch = Buffer.from(
      JSON.stringify(["1784329999|spawn_horde|streamer|8|1|0|CoolViewer", "1784330000|spawn_runners|streamer|8|2|0|"]),
      "utf8",
    ).toString("base64");

    try {
      expect(() =>
        execFileSync(
          "powershell.exe",
          [
            "-NoLogo",
            "-NoProfile",
            "-NonInteractive",
            "-ExecutionPolicy",
            "Bypass",
            "-File",
            sendHelperPath,
            "-EventEnvelopesBase64",
            batch,
            "-GameRoot",
            fakeGameRoot,
          ],
          { stdio: "pipe" },
        ),
      ).toThrow("BlackOps3.exe was not found");
    } finally {
      fs.rmSync(fakeGameRoot, { recursive: true, force: true });
    }
  });
});

describe("Black Ops III launch binding transaction", () => {
  it.runIf(process.platform === "win32")("preflights both player profiles before changing either binding", () => {
    const gameRoot = fs.mkdtempSync(path.join(os.tmpdir(), "hms-bo3-bindings-"));
    try {
      const players = path.join(gameRoot, "players");
      fs.mkdirSync(players);
      const first = path.join(players, "bindings_0.cfg");
      const second = path.join(players, "bindings_1.cfg");
      const original = 'bind W "+forward"\r\nbind F9 "screenshot"\r\n';
      fs.writeFileSync(first, original);
      fs.writeFileSync(second, 'bind F8 "user_action"\r\n');

      expect(() =>
        execFileSync(
          "powershell.exe",
          [
            "-NoLogo",
            "-NoProfile",
            "-NonInteractive",
            "-ExecutionPolicy",
            "Bypass",
            "-File",
            configureHelperPath,
            "-GameRoot",
            gameRoot,
          ],
          { stdio: "pipe" },
        ),
      ).toThrow();
      expect(fs.readFileSync(first, "utf8")).toBe(original);
      expect(fs.existsSync(`${first}.hypemystream-backup`)).toBe(false);
    } finally {
      fs.rmSync(gameRoot, { recursive: true, force: true });
    }
  });

  it.runIf(process.platform === "win32")("skips a read-only profile instead of failing the launch", () => {
    const gameRoot = fs.mkdtempSync(path.join(os.tmpdir(), "hms-bo3-bindings-"));
    const players = path.join(gameRoot, "players");
    const first = path.join(players, "bindings_0.cfg");
    try {
      fs.mkdirSync(players);
      const second = path.join(players, "bindings_1.cfg");
      const original = 'bind W "+forward"\r\nbind F9 "screenshot"\r\n';
      fs.writeFileSync(first, original);
      fs.writeFileSync(second, original);
      fs.chmodSync(first, 0o444);

      execFileSync(
        "powershell.exe",
        [
          "-NoLogo",
          "-NoProfile",
          "-NonInteractive",
          "-ExecutionPolicy",
          "Bypass",
          "-File",
          configureHelperPath,
          "-GameRoot",
          gameRoot,
        ],
        { stdio: "pipe" },
      );
      expect(fs.readFileSync(first, "utf8")).toBe(original);
      expect(fs.existsSync(`${first}.hypemystream-backup`)).toBe(false);
      expect(fs.readFileSync(second, "utf8")).toContain('bind F8 "exec hms_event.cfg"\r\nbind F9 "screenshot"');
    } finally {
      if (fs.existsSync(first)) fs.chmodSync(first, 0o666);
      fs.rmSync(gameRoot, { recursive: true, force: true });
    }
  });

  it("starts the unlock helper before locking the profiles", () => {
    const launch = fs.readFileSync(path.join(resources, "launch-black-ops-3.ps1"), "utf8");
    const helperStart = launch.indexOf("restore-black-ops-3-hotkey-write.ps1");
    expect(helperStart).toBeGreaterThanOrEqual(0);
    expect(helperStart).toBeLessThan(launch.indexOf("-ReadOnly $true"));
    expect(helperStart).toBeLessThan(launch.indexOf("Start-Process -FilePath $SteamPath"));
  });

  it("keeps hotkey configuration inside the launch rollback boundary", () => {
    const launch = fs.readFileSync(path.join(resources, "launch-black-ops-3.ps1"), "utf8").replaceAll("\r\n", "\n");
    expect(launch.indexOf("$gameLaunchStarted = $false\ntry {")).toBeGreaterThanOrEqual(0);
    expect(launch.indexOf("$gameLaunchStarted = $false\ntry {")).toBeLessThan(
      launch.indexOf("configure-black-ops-3-hotkey.ps1"),
    );
    expect(launch).toContain("Undo-HmsManagedBinding -BindingFile $bindingFile");
  });
});
