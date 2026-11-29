import type { Command, Field } from "../../src/schema";

/**
 * Shared field + verify builders for the I'm a Wizard, But I Dig manifest. Category files
 * (terrain.ts, movement.ts, vitals.ts, items.ts, tools.ts, world.ts) import these so parallel
 * agents never edit the same file. Do not add commands here.
 */

/** Appended to every command by the main manifest; the mod credits `{nickname}` in results and the HUD. */
export const attribution: Field = {
  name: "attribution",
  label: "Viewer attribution",
  type: "select",
  defaultValue: "{nickname}",
  exampleValue: "TestViewer",
  options: [
    { label: "Display name", value: "{nickname}" },
    { label: "@username", value: "@{username}" },
    { label: "Hidden", value: "hidden" },
  ],
  ui: { control: "segmented" },
};

/** Timed-effect duration; repeat gifts add their time to the running effect (capped at 600 s). */
export const seconds = (defaultValue = "15", maximum = 600): Field => ({
  name: "seconds",
  label: "Duration (seconds)",
  type: "number",
  defaultValue,
  exampleValue: "10",
  minimum: 1,
  maximum,
  step: 1,
});

export const count = (defaultValue: string, maximum: number): Field => ({
  name: "count",
  label: "Amount",
  type: "number",
  defaultValue,
  exampleValue: "3",
  minimum: 1,
  maximum,
  step: 1,
});

export const select = (
  name: string,
  label: string,
  defaultValue: string,
  options: Array<[label: string, value: string]>,
): Field => ({
  name,
  label,
  type: "select",
  defaultValue,
  exampleValue: defaultValue,
  options: options.map(([optionLabel, value]) => ({ label: optionLabel, value })),
});

/** The timed effect `code` is running after the fire (state.effects[code] = seconds left). */
export const effectActive = (code: string, settleMs = 600): Command["verify"] => ({
  kind: "state-diff",
  settleMs,
  assert: `after.effects !== undefined && after.effects["${code}"] > 0`,
});

/** The player moved at least `minimum` cm horizontally. */
export const moved = (minimum: number, settleMs = 900): Command["verify"] => ({
  kind: "state-diff",
  settleMs,
  assert: `Math.hypot(after.player.position.x - before.player.position.x, after.player.position.y - before.player.position.y) > ${minimum}`,
});
