import path from "node:path";

const SERVER_ROOT_FOLDER = "HMS Minecraft Servers";
export const LOW_SPACE_THRESHOLD_GB = 10;
function sanitizeFolderName(name) {
  const cleaned = name
    .replace(/[<>:"/\\|?*]/g, "")
    .replace(/\s+/g, " ")
    .trim();
  return cleaned.length > 0 ? cleaned : "Server";
}

export function resolveDefaultServerPath(baseDir, gameName) {
  return path.join(baseDir, SERVER_ROOT_FOLDER, sanitizeFolderName(gameName));
}
