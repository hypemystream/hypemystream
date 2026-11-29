import { describe, expect, it } from "vitest";
import { addAutoloadLine, hasAutoloadLine, removeAutoloadLine } from "./override-cfg";

const LINE = 'HmsMod="*mods/hms/hms.gd"';

// Find The Needle ships this file next to its exe (renderer settings only).
const SHIPPED = [
  "[rendering]",
  "",
  'rendering_device/driver.windows="d3d12"',
  "rendering_device/fallback_to_vulkan=true",
  "driver/threads/thread_model.template=2",
  "",
].join("\n");

describe("godot override.cfg merge", () => {
  it("appends an [autoload] section and round-trips back to the shipped file", () => {
    const added = addAutoloadLine(SHIPPED, LINE);
    expect(added).toBe(`${SHIPPED}\n[autoload]\n${LINE}\n`);
    expect(hasAutoloadLine(added, LINE)).toBe(true);
    expect(removeAutoloadLine(added, "HmsMod")).toBe(SHIPPED);
  });

  it("joins another mod's [autoload] section and leaves its line alone on removal", () => {
    const other = `${SHIPPED}\n[autoload]\nMPMod="*mods/multiplayer/mp.gd" ; lionderwahre\n`;
    const added = addAutoloadLine(other, LINE);
    expect(added).toContain(`[autoload]\n${LINE}\nMPMod=`);
    const removed = removeAutoloadLine(added, "HmsMod");
    expect(removed).toBe(other);
    expect(hasAutoloadLine(removed, LINE)).toBe(false);
  });

  it("is idempotent and repairs a stale path in place", () => {
    const added = addAutoloadLine(SHIPPED, LINE);
    expect(addAutoloadLine(added, LINE)).toBe(added);
    const stale = added.replace("mods/hms/hms.gd", "mods/old/hms.gd");
    expect(hasAutoloadLine(stale, LINE)).toBe(false);
    expect(addAutoloadLine(stale, LINE)).toBe(added);
  });

  it("keeps CRLF files CRLF", () => {
    const crlf = SHIPPED.replaceAll("\n", "\r\n");
    const added = addAutoloadLine(crlf, LINE);
    expect(added).not.toMatch(/[^\r]\n/);
    expect(removeAutoloadLine(added, "HmsMod")).toBe(crlf);
  });

  it("creates the file content from nothing", () => {
    expect(addAutoloadLine("", LINE)).toBe(`[autoload]\n${LINE}\n`);
  });

  it("ignores a same-named key outside [autoload]", () => {
    const text = "[rendering]\nHmsMod=1\n";
    expect(hasAutoloadLine(text, LINE)).toBe(false);
    expect(removeAutoloadLine(text, "HmsMod")).toBe(text);
  });
});
