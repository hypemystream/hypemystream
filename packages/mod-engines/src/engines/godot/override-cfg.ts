/**
 * Godot `override.cfg` editing. The file sits next to the game's exe and is shared: the game keeps its
 * renderer settings in it and other mods add their own `[autoload]` lines. We only ever add or remove our
 * one `Name="*path"` line, leave every other byte alone, and keep the file's own line endings.
 */

function eolOf(text: string): string {
  return text.includes("\r\n") ? "\r\n" : "\n";
}

function isSection(line: string): boolean {
  const t = line.trim();
  return t.startsWith("[") && t.endsWith("]");
}

function isAutoloadHeader(line: string): boolean {
  return line.trim().toLowerCase() === "[autoload]";
}

function entryName(line: string): string | null {
  const m = /^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=/.exec(line);
  return m ? m[1] : null;
}

/** True when `[autoload]` holds exactly our line (same name and value). */
export function hasAutoloadLine(text: string, line: string): boolean {
  const name = entryName(line);
  let inAutoload = false;
  for (const raw of text.split(/\r?\n/)) {
    if (isSection(raw)) {
      inAutoload = isAutoloadHeader(raw);
      continue;
    }
    if (inAutoload && name && entryName(raw) === name) return raw.trim() === line;
  }
  return false;
}

/**
 * Adds `line` (e.g. `HmsMod="*mods/hms/hms.gd"`) to the `[autoload]` section, creating the section at the end
 * when missing. An existing entry with our name is replaced in place, so a repair also fixes a stale path.
 */
export function addAutoloadLine(text: string, line: string): string {
  const name = entryName(line);
  if (!name) throw new Error(`not an autoload line: ${line}`);
  const eol = eolOf(text);
  const lines = text.split(/\r?\n/);
  let header = -1;
  let inAutoload = false;
  for (let i = 0; i < lines.length; i++) {
    if (isSection(lines[i])) {
      inAutoload = isAutoloadHeader(lines[i]);
      if (inAutoload && header < 0) header = i;
      continue;
    }
    if (inAutoload && entryName(lines[i]) === name) {
      lines[i] = line;
      return lines.join(eol);
    }
  }
  if (header >= 0) {
    lines.splice(header + 1, 0, line);
    return lines.join(eol);
  }
  const body = text.replace(/(\r?\n)+$/, "");
  return `${body}${body.length > 0 ? eol + eol : ""}[autoload]${eol}${line}${eol}`;
}

/**
 * Removes every `[autoload]` entry named `name`. An `[autoload]` section left with no entries is dropped too, so
 * a game that shipped without one gets its file back as it was.
 */
export function removeAutoloadLine(text: string, name: string): string {
  const eol = eolOf(text);
  const lines = text.split(/\r?\n/);
  const out: string[] = [];
  let inAutoload = false;
  for (const raw of lines) {
    if (isSection(raw)) inAutoload = isAutoloadHeader(raw);
    else if (inAutoload && entryName(raw) === name) continue;
    out.push(raw);
  }
  const kept: string[] = [];
  for (let i = 0; i < out.length; i++) {
    if (isAutoloadHeader(out[i])) {
      let j = i + 1;
      while (j < out.length && !isSection(out[j]) && out[j].trim() === "") j++;
      if (j >= out.length || isSection(out[j])) {
        // Empty section: drop the header and the blank lines that separated it from the previous section.
        while (kept.length > 0 && kept[kept.length - 1].trim() === "") kept.pop();
        i = j - 1;
        if (j < out.length) kept.push("");
        continue;
      }
    }
    kept.push(out[i]);
  }
  let result = kept.join(eol);
  if (text.endsWith("\n") && !result.endsWith("\n")) result += eol;
  return result;
}
