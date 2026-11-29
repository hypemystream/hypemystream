import {
  isLuckySensitiveCategory,
  resolveLuckyCommand,
  luckyPickWeight,
  LUCKY_QUICK_START_ENTRIES,
  createLuckyCommandEntry,
  LUCKY_MAX_ENTRIES,
  LUCKY_WHEEL_GEOMETRY,
  LUCKY_UNSUPPORTED_ENGINES,
} from "@hms/lucky";

export function newLuckyEntryId() {
  const cryptoApi = globalThis.crypto;
  if (cryptoApi && typeof cryptoApi.randomUUID === "function") return cryptoApi.randomUUID();
  return `e-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

function commandDefaultParams(command) {
  const defaults = {};
  if (!command.fields) return defaults;
  try {
    const raw = JSON.parse(command.fields);
    const fields = Array.isArray(raw) ? raw : [];
    for (const field of fields) {
      if (typeof field.name !== "string" || field.defaultValue === undefined || field.defaultValue === null) continue;
      defaults[field.name] = String(field.defaultValue);
    }
  } catch {}
  return defaults;
}
export function isSensitiveCommand(command) {
  return command.streamerSensitive === true || isLuckySensitiveCategory(command.category);
}

export function buildCommandIndex(commands) {
  return {
    byId: new Map(commands.map((c) => [c.id, c])),
    byCode: new Map(commands.map((c) => [c.code, c])),
  };
}

export function resolveEntryCommand(entry, index) {
  return resolveLuckyCommand(entry, index.byId, index.byCode);
}

export function isEntryEligible(entry, index) {
  if (!entry.enabled || luckyPickWeight(entry.weight) === 0) return false;
  return entry.type === "challenge" || resolveEntryCommand(entry, index) !== null;
}

export function luckyReadyCount(profile, index) {
  if (!profile.enabled) return 0;
  return profile.entries.filter((entry) =>
    index ? isEntryEligible(entry, index) : entry.enabled && luckyPickWeight(entry.weight) > 0,
  ).length;
}

export function entryDisplayLabel(entry, index, tCatalog) {
  if (entry.type === "challenge") return entry.label;
  if (entry.label) return entry.label;
  const command =
    (entry.commandId ? index.byId.get(entry.commandId) : undefined) ?? index.byCode.get(entry.commandCode) ?? null;
  if (command?.name) return tCatalog(command.name);
  return command?.code ?? entry.commandCode;
}

export function entryOdds(entries, index) {
  const eligible = entries.filter((entry) => isEntryEligible(entry, index));
  const total = eligible.reduce((sum, entry) => sum + luckyPickWeight(entry.weight), 0);
  const odds = new Map();
  if (total <= 0) return odds;
  for (const entry of eligible) odds.set(entry.id, luckyPickWeight(entry.weight) / total);
  return odds;
}

export function oddsPercentText(fraction) {
  const percent = Math.round(Math.max(0, Math.min(1, fraction)) * 1000) / 10;
  return Number.isInteger(percent) ? String(percent) : percent.toFixed(1);
}

export function quickStartEntries(kind, commands) {
  return commands
    .filter((command) => command.enabled && !isSensitiveCommand(command))
    .slice(0, LUCKY_QUICK_START_ENTRIES[kind])
    .map((command) =>
      createLuckyCommandEntry({
        id: newLuckyEntryId(),
        commandId: command.id,
        commandCode: command.code,
        commandParams: commandDefaultParams(command),
      }),
    );
}

export function entriesForCommands(kind, existing, commands) {
  const room = Math.max(0, LUCKY_MAX_ENTRIES[kind] - existing.length);
  return commands.slice(0, room).map((command) =>
    createLuckyCommandEntry({
      id: newLuckyEntryId(),
      commandId: command.id,
      commandCode: command.code,
      commandParams: commandDefaultParams(command),
    }),
  );
}

export function moveEntry(list, from, to) {
  if (from < 0 || from >= list.length) return [...list];
  const next = [...list];
  const [moved] = next.splice(from, 1);
  const slot = Math.max(0, Math.min(next.length, to > from ? to - 1 : to));
  next.splice(slot, 0, moved);
  return next;
}

export function profileWarnings(input) {
  const { kind, entries, index, showOdds, label } = input;
  const warnings = [];
  const unavailable = entries.filter(
    (entry) => entry.type === "command" && resolveEntryCommand(entry, index) === null,
  ).length;
  if (unavailable > 0) warnings.push({ type: "unavailable", count: unavailable });
  const eligible = entries.filter((entry) => isEntryEligible(entry, index));
  if (entries.length > 0 && eligible.length === 0) {
    warnings.push({ type: "noneEligible" });
    return warnings;
  }
  if (eligible.length === 1) {
    warnings.push({ type: "always", name: label(eligible[0]) });
    return warnings;
  }
  if (eligible.length === 0) return warnings;
  const weights = eligible.map((entry) => luckyPickWeight(entry.weight));
  const total = weights.reduce((sum, w) => sum + w, 0);
  const max = Math.max(...weights);
  const min = Math.min(...weights);
  if (min > 0 && max / min > 20) warnings.push({ type: "ratio" });
  if (kind === "wheel") {
    const small = eligible.filter(
      (entry) => (luckyPickWeight(entry.weight) / total) * 360 < LUCKY_WHEEL_GEOMETRY.minLabelSweepDeg,
    );
    if (small.length > 0) warnings.push({ type: "smallSlices", names: small.map((entry) => label(entry)) });
  }
  if (kind === "cards" && !showOdds && max !== min) warnings.push({ type: "hiddenOdds" });
  return warnings;
}

function isLuckyEngineSupported(engine) {
  return !LUCKY_UNSUPPORTED_ENGINES.includes(engine ?? "");
}

export function luckyLibraryGames(games, userGames) {
  const byId = new Map(games.map((game) => [game.id, game]));
  return [...userGames]
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .map((entry) => byId.get(entry.gameId))
    .filter((game) => {
      if (!game) return false;
      if (game.state?.startsWith("locked")) return false;
      return isLuckyEngineSupported(game.engine);
    });
}
