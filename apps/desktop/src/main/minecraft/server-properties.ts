export function buildServerProperties(opts) {
  return ["server-ip=127.0.0.1", `max-players=${opts.maxPlayers}`, `motd=${opts.motd}`, ""].join("\n");
}

export function setServerProperty(existing, key, value) {
  const lines = existing.replace(/\r\n/g, "\n").split("\n");
  let found = false;
  const updated = lines.map((line) => {
    if (line.startsWith(`${key}=`)) {
      found = true;
      return `${key}=${value}`;
    }
    return line;
  });
  if (!found) {
    if (updated.length > 0 && updated[updated.length - 1] === "") {
      updated.splice(updated.length - 1, 0, `${key}=${value}`);
    } else {
      updated.push(`${key}=${value}`);
    }
  }
  return updated.join("\n");
}

export function getServerProperty(existing, key) {
  for (const line of existing.replace(/\r\n/g, "\n").split("\n")) {
    if (line.startsWith(`${key}=`)) return line.slice(key.length + 1);
  }
  return null;
}
