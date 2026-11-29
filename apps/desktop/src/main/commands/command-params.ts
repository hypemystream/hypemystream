export function mergeCommandParams(command, params) {
  let merged = params ? { ...params } : null;
  if (!command.fields) return merged;
  try {
    const fields = JSON.parse(command.fields);
    for (const f of fields) {
      if (f.defaultValue && (!merged || !(f.name in merged))) {
        if (!merged) merged = {};
        merged[f.name] = f.defaultValue;
      }
    }
  } catch {}
  return merged;
}

export function parseCommandParams(raw) {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : null;
  } catch {
    return null;
  }
}
