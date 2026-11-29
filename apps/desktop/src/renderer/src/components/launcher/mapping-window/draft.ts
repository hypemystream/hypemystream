import { EVENT_POOL_DEFAULT_WEIGHT, TRIGGER_MAPPING_LIMITS, clampToLimit, EVENT_POOL_LIMITS } from "@hms/api-contract";

export const LIKE_PRESETS = [15, 30, 45, 60, 75, 90, 105, 120, 150, 300];

export function minLikes(isRoblox) {
  return isRoblox ? 45 : 15;
}

export function parseParams(raw) {
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return {};
    const out = {};
    for (const [k, v] of Object.entries(parsed)) if (v !== null && v !== undefined) out[k] = String(v);
    return out;
  } catch {
    return {};
  }
}

export function parseKeys(raw) {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.map((k) => String(k).toLowerCase()) : [];
  } catch {
    return [];
  }
}

export function commandFields(cmd) {
  if (!cmd?.fields) return [];
  try {
    const raw = JSON.parse(cmd.fields);
    return Array.isArray(raw) ? raw : [];
  } catch {
    return [];
  }
}

export function commandDefaults(cmd) {
  const out = {};
  for (const f of commandFields(cmd)) if (f.defaultValue !== undefined) out[f.name] = f.defaultValue;
  return out;
}

export function draftFromMapping(m2, opts) {
  return {
    trigger: m2.trigger,
    giftId: m2.giftId,
    commandId: m2.commandId,
    commandParams: parseParams(m2.commandParams),
    keyboardKeys: parseKeys(m2.keyboardKeys),
    keyboardDurationMs: m2.keyboardDurationMs ?? 300,
    audioUploadId: m2.audioUploadId,
    volume: m2.volume ?? 1,
    priority: m2.priority ?? opts.priorityDefault,
    likesRequired: Math.max(m2.likesRequired ?? 15, minLikes(opts.isRoblox)),
    recurrence: m2.recurrence ?? 1,
    delayMs: m2.delayMs ?? 0,
    repeatSoundOnCombo: m2.repeatSoundOnCombo ?? false,
    chatCommand: m2.chatCommand ?? "",
    cooldownMs: m2.cooldownMs ?? 0,
    userCooldownMs: m2.userCooldownMs ?? 0,
    subscribersOnly: m2.subscribersOnly ?? false,
    pool: m2.eventPool
      ? {
          pick: m2.eventPool.pick,
          weighted: m2.eventPool.weighted,
          events: m2.eventPool.events.map((e) => ({
            commandId: e.commandId,
            params: parseParams(e.commandParams),
            weight: e.weight,
          })),
        }
      : null,
    enabled: m2.enabled,
  };
}

export function poolPatch(pool) {
  if (!pool) return { pool: null };
  const head = pool.events[0];
  return {
    pool: { ...pool, pick: Math.max(1, Math.min(pool.pick, Math.max(1, pool.events.length - 1))) },
    commandId: head?.commandId ?? null,
    commandParams: head ? { ...head.params } : {},
  };
}

export function startPool(d) {
  return {
    pick: 1,
    weighted: false,
    events: d.commandId
      ? [{ commandId: d.commandId, params: { ...d.commandParams }, weight: EVENT_POOL_DEFAULT_WEIGHT }]
      : [],
  };
}

export function newMappingDraft(opts) {
  const cmd = opts.initialCommandId ? opts.commands.find((c) => c.id === opts.initialCommandId) : undefined;
  const commandId = cmd?.enabled ? cmd.id : null;
  const tuned = {};
  if (commandId && opts.initialParams) {
    for (const f of commandFields(cmd)) {
      const v = opts.initialParams[f.name];
      if (v !== undefined && v !== "") tuned[f.name] = v;
    }
  }
  return {
    trigger: "gift",
    giftId: null,
    commandId,
    commandParams: commandId ? { ...commandDefaults(cmd), ...tuned } : {},
    keyboardKeys: [],
    keyboardDurationMs: 300,
    audioUploadId: null,
    volume: 1,
    priority: opts.priorityDefault,
    likesRequired: minLikes(opts.isRoblox),
    recurrence: 1,
    delayMs: 0,
    repeatSoundOnCombo: false,
    chatCommand: "",
    cooldownMs: 0,
    userCooldownMs: 0,
    subscribersOnly: false,
    pool: null,
    enabled: true,
  };
}

export function normalizeParams(commandId, params, commands) {
  if (!commandId) return null;
  const cmd = commands.find((c) => c.id === commandId);
  if (!cmd?.fields) return Object.keys(params).length > 0 ? JSON.stringify(params) : null;
  let raw;
  try {
    raw = JSON.parse(cmd.fields);
  } catch {
    return Object.keys(params).length > 0 ? JSON.stringify(params) : null;
  }
  const fields = Array.isArray(raw) ? raw : [];
  const out = {};
  for (const field of fields) {
    const value = params[field.name] ?? field.defaultValue;
    if (value !== undefined && value !== "") out[field.name] = value;
  }
  return Object.keys(out).length > 0 ? JSON.stringify(out) : null;
}

const L = TRIGGER_MAPPING_LIMITS;

export function buildMappingPayload(d, ctx) {
  const chat = d.trigger === "chat_command";
  const eventPool = ctx.isKeyboard ? null : buildEventPool(d.pool, ctx.commands);
  return {
    trigger: d.trigger,
    giftId: d.trigger === "gift" ? d.giftId : null,
    // Keyboard-engine gift events carry no command: the chord + hold live on the row.
    commandId: ctx.isKeyboard ? null : d.commandId,
    keyboardKeys: ctx.isKeyboard ? d.keyboardKeys : null,
    keyboardDurationMs: ctx.isKeyboard ? clampToLimit(d.keyboardDurationMs, { ...L.keyboardDurationMs, min: 1 }) : null,
    commandParams: ctx.isKeyboard ? null : normalizeParams(d.commandId, d.commandParams, ctx.commands),
    audioUploadId: d.audioUploadId,
    volume: Math.min(1, Math.max(0, d.volume)),
    priority: Math.round(Math.min(100, Math.max(0, d.priority))),
    likesRequired: clampToLimit(Math.max(d.likesRequired, minLikes(ctx.isRoblox)), L.likesRequired),
    recurrence: clampToLimit(d.recurrence, L.recurrence),
    delayMs: clampToLimit(d.delayMs, L.delayMs),
    repeatSoundOnCombo: d.repeatSoundOnCombo,
    chatCommand: chat ? d.chatCommand.trim() : null,
    cooldownMs: chat ? clampToLimit(d.cooldownMs, L.cooldownMs) : 0,
    userCooldownMs: chat || d.trigger === "share" ? clampToLimit(d.userCooldownMs, L.userCooldownMs) : 0,
    subscribersOnly: chat ? d.subscribersOnly : false,
    eventPool,
    enabled: d.enabled,
  };
}

const PL = EVENT_POOL_LIMITS;
function buildEventPool(pool, commands) {
  if (!pool || pool.events.length < PL.events.min) return null;
  const events = pool.events.slice(0, PL.events.max);
  return {
    pick: Math.max(1, Math.min(Math.round(pool.pick) || 1, events.length - 1)),
    weighted: pool.weighted,
    events: events.map((e) => ({
      commandId: e.commandId,
      commandParams: normalizeParams(e.commandId, e.params, commands),
      weight: clampToLimit(e.weight, PL.weight),
    })),
  };
}

export function changedKeys(a, b) {
  return Object.keys(a).filter((k) => JSON.stringify(a[k]) !== JSON.stringify(b[k]));
}

export function triggerUses(key, trigger2) {
  switch (key) {
    case "giftId":
      return trigger2 === "gift";
    case "likesRequired":
      return trigger2 === "like";
    case "chatCommand":
    case "cooldownMs":
    case "subscribersOnly":
      return trigger2 === "chat_command";
    case "userCooldownMs":
      return trigger2 === "chat_command" || trigger2 === "share";
    default:
      return true;
  }
}

export const BANNER_NAME_MAX = 80;

export function bannerPatch(draft, base, defaultLabel) {
  const norm = (s2) => {
    const v = s2.trim().slice(0, BANNER_NAME_MAX);
    return v === "" || v === defaultLabel.trim() ? null : v;
  };
  const patch = {};
  const next = norm(draft.name);
  if (next !== norm(base.name)) patch.textOverride = next;
  if (draft.show !== base.show) patch.showOnBanner = draft.show;
  return Object.keys(patch).length > 0 ? patch : null;
}

export function isBannerTrigger(trigger2) {
  return trigger2 === "gift" || trigger2 === "like" || trigger2 === "follower";
}

export async function saveGiftEvent(args) {
  const { gameId, existing, payload } = args;
  let mappingId;
  let mapping = null;
  if (!existing) {
    let created;
    try {
      created = await args.create({ ...payload, gameId, platform: args.platform });
    } catch (error2) {
      return { ok: false, stage: "mapping", error: error2, mapping: null };
    }
    mapping = created;
    const missing = changedKeys(payload, args.payloadOf(created));
    if (missing.length > 0) {
      const rest = {};
      for (const k of missing) rest[k] = payload[k];
      try {
        mapping = await args.update({ ...rest, id: created.id, gameId });
      } catch (error2) {
        return { ok: false, stage: "mapping", error: error2, mapping: created };
      }
    }
    mappingId = created.id;
  } else {
    mappingId = existing.id;
    if (changedKeys(payload, existing.baseline).length > 0) {
      try {
        mapping = await args.update({ ...payload, id: existing.id, gameId });
      } catch (error2) {
        return { ok: false, stage: "mapping", error: error2, mapping: null };
      }
    }
  }
  if (args.banner) {
    try {
      await args.patchBanner({ ...args.banner.patch, bannerOverlayId: args.banner.bannerOverlayId, gameId, mappingId });
    } catch (error2) {
      return { ok: false, stage: "banner", error: error2, mappingId, mapping };
    }
  }
  return { ok: true, mappingId, mapping };
}
