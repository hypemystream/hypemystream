import * as os from "node:os";

const HOME = os.homedir();
const USERNAME = HOME.split(/[\\/]/).filter(Boolean).pop() ?? "";
function escapeRegExp(s) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
const USERNAME_RE =
  USERNAME.length >= 2 ? new RegExp(`(?<![A-Za-z0-9])${escapeRegExp(USERNAME)}(?![A-Za-z0-9])`, "gi") : null;
function scrubUserDir(input) {
  let out = input.replace(/([\\/](?:Users|home)[\\/])[^\\/]+/gi, "$1<user>");
  if (USERNAME_RE) out = out.replace(USERNAME_RE, "<user>");
  return out;
}

export function redactPath(path) {
  if (!path) return path;
  return scrubUserDir(path);
}

export function redactLogMessage(message) {
  let out = scrubUserDir(message);
  out = out.replace(/[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/gi, "<email>");
  out = out.replace(/eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_.-]+/g, "<redacted>");
  out = out.replace(/[A-Za-z0-9_=-]{32,}/g, "<redacted>");
  return out;
}
