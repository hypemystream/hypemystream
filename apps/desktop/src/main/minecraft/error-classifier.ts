const PRIORITY = ["EULA_NOT_ACCEPTED", "WRONG_JAVA", "PORT_IN_USE", "OUT_OF_MEMORY", "PLUGIN_FAILED"];
function classFileToJava(classFileVersion) {
  return Math.trunc(Number.parseFloat(classFileVersion)) - 44;
}
function matchLine(line, startPort) {
  if (/You need to agree to the EULA/i.test(line)) return { code: "EULA_NOT_ACCEPTED", line };
  const classVersion = line.match(/UnsupportedClassVersionError.*class file version ([\d.]+).*?up to ([\d.]+)/);
  if (classVersion) {
    return {
      code: "WRONG_JAVA",
      line,
      requiredMajor: classFileToJava(classVersion[1]),
      currentMajor: classFileToJava(classVersion[2]),
    };
  }
  if (/UnsupportedClassVersionError/.test(line)) return { code: "WRONG_JAVA", line };
  const requiresJava = line.match(/requires running the server with Java (\d+)/i);
  if (requiresJava) return { code: "WRONG_JAVA", line, requiredMajor: Number(requiresJava[1]) };
  if (/FAILED TO BIND TO PORT/i.test(line) || /Address already in use/i.test(line)) {
    return { code: "PORT_IN_USE", line, port: startPort };
  }
  const oom = line.match(/java\.lang\.OutOfMemoryError(?::\s*(.+))?/);
  if (oom) return { code: "OUT_OF_MEMORY", line, kind: oom[1]?.trim() || undefined };
  const enabling = line.match(/Error occurred while enabling (\S+)/);
  if (enabling) return { code: "PLUGIN_FAILED", line, plugin: enabling[1] };
  const couldNotLoad = line.match(/Could not load '(plugins[/\\][^']+)'/);
  if (couldNotLoad) return { code: "PLUGIN_FAILED", line, plugin: couldNotLoad[1] };
  return null;
}

export function classifyServerLog(lines) {
  const found = new Map();
  let startPort;
  for (const line of lines) {
    const start = line.match(/Starting Minecraft server on \S*:(\d+)/);
    if (start) startPort = Number(start[1]);
    const issue = matchLine(line, startPort);
    if (issue && !found.has(issue.code)) found.set(issue.code, issue);
  }
  return PRIORITY.flatMap((code) => {
    const issue = found.get(code);
    return issue ? [issue] : [];
  });
}
