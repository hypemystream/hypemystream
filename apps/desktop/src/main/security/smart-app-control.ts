import { promisify } from "node:util";
import { execFile } from "node:child_process";
import * as path from "node:path";

const execFileAsync = promisify(execFile);
const POLICY_KEY = "HKLM\\SYSTEM\\CurrentControlSet\\Control\\CI\\Policy";
const POLICY_VALUE = "VerifiedAndReputablePolicyState";
const STATE_TTL_MS = 60000;
let cached = null;
function parsePolicyState(stdout) {
  const m = stdout.match(new RegExp(`${POLICY_VALUE}\\s+REG_DWORD\\s+0x([0-9a-f]+)`, "i"));
  if (!m) return null;
  switch (Number.parseInt(m[1], 16)) {
    case 0:
      return "off";
    case 1:
      return "on";
    case 2:
      return "evaluation";
    default:
      return null;
  }
}

export async function getSmartAppControlState(opts) {
  if (process.platform !== "win32") return null;
  if (!opts?.fresh && cached && Date.now() - cached.at < STATE_TTL_MS) return cached.state;
  let state = null;
  try {
    const { stdout } = await execFileAsync("reg.exe", ["query", POLICY_KEY, "/v", POLICY_VALUE], {
      timeout: 3000,
      windowsHide: true,
    });
    state = parsePolicyState(stdout);
  } catch {
    state = null;
  }
  cached = { state, at: Date.now() };
  return state;
}

function parseEventFiles(xml) {
  const files = [];
  for (const event of xml.split(/<\/Event>/i)) {
    const data = [...event.matchAll(/<Data Name=['"]([^'"]*)['"]>([^<]*)<\/Data>/gi)];
    const named = data.find((d) => /^file ?name(buffer)?$/i.test(d[1]));
    const value = (named ?? data[1])?.[2]?.trim();
    if (value) files.push(decodeXmlEntities(value));
  }
  return files;
}
function decodeXmlEntities(s) {
  return s
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, "&");
}
function parseBlockedFiles(files, installPath) {
  const root = installPath
    .replace(/^[a-z]:/i, "")
    .replace(/\//g, "\\")
    .replace(/\\+$/, "")
    .toLowerCase();
  if (!root) return [];
  const names = [];
  for (const raw of files) {
    const file = raw.trim().toLowerCase();
    if (!file) continue;
    if (!file.includes(`${root}\\`)) continue;
    const name = path.win32.basename(raw.trim());
    if (!names.some((n) => n.toLowerCase() === name.toLowerCase())) names.push(name);
  }
  return names;
}
function blockedEventQuery(sinceMs) {
  const since = new Date(sinceMs).toISOString();
  return `*[System[(EventID=3033 or EventID=3077) and TimeCreated[@SystemTime>='${since}']]]`;
}

export async function findBlockedFiles(installPath, sinceMs) {
  if (process.platform !== "win32" || !installPath) return [];
  try {
    const { stdout } = await execFileAsync(
      "wevtutil.exe",
      [
        "qe",
        "Microsoft-Windows-CodeIntegrity/Operational",
        `/q:${blockedEventQuery(sinceMs)}`,
        "/rd:true",
        "/c:200",
        "/f:xml",
      ],
      { timeout: 5000, maxBuffer: 2 * 1024 * 1024, windowsHide: true },
    );
    return parseBlockedFiles(parseEventFiles(stdout), installPath);
  } catch {
    return [];
  }
}
