import { z } from "zod";
import { LIVE_PLATFORMS, type LivePlatform } from "./platforms";

/**
 * Mute Wheel — the shared contract between the API (`/api/mute-wheel/**`, the `mute_wheels` row), the desktop
 * (main live engine + renderer page) and the OBS widget page (`/mute-wheel/<obsId>`).
 *
 * A viewer action (gift, likes, follow, share, subscribe, chat command — whatever the streamer picked) spins a
 * wheel of weighted durations. A **Mute** spin adds its result to the streamer's mute countdown, a **Demute** spin
 * removes its result (never below 0), and a **Full unmute** clears whatever is left (no spin). The desktop live
 * engine owns the queue and the countdown; the OBS page only draws what it is told.
 *
 * Everything here is pure (no DOM, Node or React types): imported as a VALUE by the API, desktop main and the
 * renderer. Stored config is always read back through `sanitizeMuteWheelConfig`, so a row written by an older or
 * newer build still reads as a whole, valid config (unknown values fall back to the defaults, numbers clamp).
 */

// ─── Enumerations ─────────────────────────────────────────────────────────────

/**
 * The OBS widget looks. Each is a different shape, not a recolour (see @hms/mute-wheel/stage). Every design spins
 * (or draws), shows the result, then leaves only a time box on screen until the mute ends.
 */
export const MUTE_WHEEL_DESIGNS = [
  "classic-wheel",
  "time-reel",
  "time-stack",
  "orbit",
  "card-pick",
  "mystery-tiles",
  "card-fan",
  "prime-time",
  "sticker-bomb",
  "mini-pill",
] as const;
export type MuteWheelDesign = (typeof MUTE_WHEEL_DESIGNS)[number];

/**
 * Designs drawn in the Lucky Wheel / Lucky Cards look. They take `style.theme` (+ `style.themeAccent`) and the
 * theme's photosafe palette and fonts; the colour, panel, font and corner fields only style the other designs.
 */
export const MUTE_WHEEL_LUCKY_DESIGNS = [
  "classic-wheel",
  "time-reel",
  "time-stack",
  "orbit",
  "card-pick",
  "mystery-tiles",
  "card-fan",
] as const satisfies readonly MuteWheelDesign[];

export function isMuteWheelLuckyDesign(design: MuteWheelDesign): boolean {
  return (MUTE_WHEEL_LUCKY_DESIGNS as readonly string[]).includes(design);
}

/** Retired design ids (the first four looks) → the closest current design, so stored configs keep working. */
export const MUTE_WHEEL_LEGACY_DESIGNS: Readonly<Record<string, MuteWheelDesign>> = {
  wheel: "classic-wheel",
  carousel: "time-reel",
  reel: "time-stack",
  pill: "mini-pill",
};

/** The Lucky themes the Lucky-look designs use (the same ids as `LUCKY_THEMES` in @hms/lucky). */
export const MUTE_WHEEL_THEMES = ["midnight-gold", "neon-arcade", "clean-glass"] as const;
export type MuteWheelTheme = (typeof MUTE_WHEEL_THEMES)[number];

/** What a trigger does: spin the mute wheel, spin the demute wheel, or clear the mute outright. */
export const MUTE_WHEEL_ACTIONS = ["mute", "demute", "unmute"] as const;
export type MuteWheelAction = (typeof MUTE_WHEEL_ACTIONS)[number];
/** The two actions that spin a wheel. */
export type MuteWheelSpinAction = Exclude<MuteWheelAction, "unmute">;

export const MUTE_WHEEL_TRIGGER_TYPES = ["gift", "like", "follower", "share", "subscribe", "chat_command"] as const;
export type MuteWheelTriggerType = (typeof MUTE_WHEEL_TRIGGER_TYPES)[number];

/**
 * How a new Mute result meets a running mute: `add` stacks it on the time left (the reference behaviour),
 * `longest` keeps whichever is longer, `replace` restarts the countdown at the new result.
 */
export const MUTE_WHEEL_STACKING = ["add", "longest", "replace"] as const;
export type MuteWheelStacking = (typeof MUTE_WHEEL_STACKING)[number];

/** Curated families: system stacks plus a few loaded from fonts.bunny.net (allowed by the desktop CSP). */
export const MUTE_WHEEL_FONTS = [
  "Inter",
  "Manrope",
  "DM Sans",
  "Space Grotesk",
  "Outfit",
  "Sora",
  "Poppins",
  "Montserrat",
  "Bebas Neue",
  "Fredoka",
  "Luckiest Guy",
  "Arial Black",
] as const;
export type MuteWheelFont = (typeof MUTE_WHEEL_FONTS)[number];
/** Families that are always on the machine (never fetched). */
export const MUTE_WHEEL_SYSTEM_FONTS: readonly MuteWheelFont[] = ["Arial Black"];

// ─── Limits ───────────────────────────────────────────────────────────────────

export const MUTE_WHEEL_LIMITS = {
  segments: { min: 2, max: 12 },
  segmentLabel: 24,
  /** Seconds a single segment may add or remove (0 = a "nothing" segment). */
  segmentSeconds: { min: 0, max: 3600 },
  weight: { min: 0, max: 100 },
  triggers: 30,
  chatCommand: 40,
  likesRequired: { min: 1, max: 100_000, default: 100 },
  unitsPerSpin: { min: 1, max: 1000 },
  minUnitValue: { min: 0, max: 1_000_000 },
  cooldownMs: { min: 0, max: 3_600_000 },
  spinMs: { min: 3000, max: 12_000, default: 5000 },
  gapMs: { min: 0, max: 10_000, default: 1500 },
  /** The countdown never goes past this many seconds (stacking stops at the cap). */
  maxMuteSeconds: { min: 10, max: 7200, default: 600 },
  /** Spins waiting in the queue; triggers past it are dropped (a spam guard, never a silent backlog). */
  queueMax: { min: 1, max: 100, default: 25 },
  scale: { min: 0.5, max: 2, default: 1 },
  text: 32,
} as const;

// ─── Shapes ───────────────────────────────────────────────────────────────────

export type MuteWheelSegment = {
  /** Stable within the config (the editor's React key); any non-empty string. */
  id: string;
  /** Shown on stream. Empty = the stage writes the duration itself ("45s", "1:30"). */
  label: string;
  /** Seconds this segment adds (mute wheel) or removes (demute wheel). 0 = nothing happens. */
  seconds: number;
  /** Relative odds; 0 = never lands (still drawn). */
  weight: number;
  /** `#rrggbb`, or null to take the design's palette colour for its position. */
  color: string | null;
};

export type MuteWheelTrigger = {
  id: string;
  action: MuteWheelAction;
  platform: LivePlatform;
  trigger: MuteWheelTriggerType;
  /** Gift triggers: the gift, or null for "Any gift". */
  giftId: string | null;
  /** "Any gift": ignore units worth less than this, in the platform's native gift unit. */
  minUnitValue: number;
  /** Gift triggers: every N units from one viewer = one spin (1 = one spin per gift). */
  unitsPerSpin: number;
  /** Like triggers: every N likes from one viewer = one spin. */
  likesRequired: number;
  /** Chat triggers: the exact command, e.g. "!mute" (matched case-insensitively). */
  chatCommand: string | null;
  /** Minimum time between two spins from this trigger (0 = none). */
  cooldownMs: number;
  subscribersOnly: boolean;
  enabled: boolean;
};

export type MuteWheelColors = {
  /** The pointer, the countdown bar, the selected segment's edge. */
  accent: string;
  /** Panel fill behind the wheel and the countdown (drawn at `panelOpacity`). */
  panel: string;
  /** Text on the panel. */
  text: string;
  /** Default segment fills, cycled by position (a segment's own `color` wins). */
  segments: string[];
  /** Default demute segment fills (the demute wheel reads differently at a glance). */
  demuteSegments: string[];
};

export type MuteWheelStyle = {
  design: MuteWheelDesign;
  /** The Lucky theme for the Lucky-look designs (frames, fonts, card backs, palette). */
  theme: MuteWheelTheme;
  /** `#rrggbb` override of the theme accent (pointer gem, glow) on the Lucky-look designs; null = theme default. */
  themeAccent: string | null;
  /** The non-Lucky designs' colours (Prime Time and Sticker Bomb take the segment palettes; Mini Pill all of it). */
  colors: MuteWheelColors;
  /** Mini Pill's glass fill: 0 = none, 1 = solid. */
  panelOpacity: number;
  /** Mini Pill's font (the Lucky-look designs use their theme's fonts; Prime Time and Sticker Bomb their own). */
  font: MuteWheelFont;
  /** Overall size multiplier inside the OBS source. */
  scale: number;
  /** Mini Pill: rounded (soft) or square-ish (sharp) corners. */
  corners: "soft" | "sharp";
  /** On-stream words, written in the streamer's language by the desktop when it creates the config. */
  text: {
    /** Over the mute wheel while it spins, e.g. "Mute wheel". */
    muteTitle: string;
    /** Over the demute wheel, e.g. "Demute wheel". */
    demuteTitle: string;
    /** Next to the countdown, e.g. "Muted". */
    mutedLabel: string;
    /** Shown briefly when a Full unmute (or a demute to zero) ends the mute, e.g. "Unmuted". */
    unmutedLabel: string;
    /** A segment worth 0 seconds without its own label, e.g. "Safe". */
    nothingLabel: string;
  };
  /** Show who triggered the spin ("from @name") under the title. */
  showViewer: boolean;
};

export type MuteWheelPlay = {
  /** How long one spin animates before it lands. */
  spinMs: number;
  /** Pause between queued spins so each result is readable. */
  gapMs: number;
  stacking: MuteWheelStacking;
  maxMuteSeconds: number;
  queueMax: number;
  sound: { enabled: boolean; volume: number };
};

export type MuteWheelConfig = {
  muteSegments: MuteWheelSegment[];
  demuteSegments: MuteWheelSegment[];
  triggers: MuteWheelTrigger[];
  style: MuteWheelStyle;
  play: MuteWheelPlay;
};

/** `GET|PUT /api/mute-wheel` and friends. `locked` is server-shaped (the `mute_wheel` entitlement). */
export type MuteWheelDto = {
  /** False until the streamer's first write (then the row and its OBS link exist). */
  exists: boolean;
  /** The streamer's master switch (a user setting). Off until first turned on. */
  enabled: boolean;
  /** The `mute_wheel` capability is missing: the page shows the upgrade state and the live engine stays off. */
  locked: boolean;
  config: MuteWheelConfig;
  /** The OBS Browser Source / TikTok LIVE Studio Link URL, or null before the row exists. */
  obsUrl: string | null;
  updatedAt: string | null;
};

/** `PUT /api/mute-wheel`. Every field optional; `config` is a deep-ish partial merged over the stored config. */
export type MuteWheelUpdateInput = {
  enabled?: boolean;
  config?: {
    muteSegments?: MuteWheelSegment[];
    demuteSegments?: MuteWheelSegment[];
    triggers?: MuteWheelTrigger[];
    style?: Partial<Omit<MuteWheelStyle, "colors" | "text">> & {
      colors?: Partial<MuteWheelColors>;
      text?: Partial<MuteWheelStyle["text"]>;
    };
    play?: Partial<Omit<MuteWheelPlay, "sound">> & { sound?: Partial<MuteWheelPlay["sound"]> };
  };
};

export const muteWheelUpdateSchema = z
  .object({
    enabled: z.boolean().optional(),
    config: z
      .object({
        muteSegments: z.array(z.unknown()).max(MUTE_WHEEL_LIMITS.segments.max).optional(),
        demuteSegments: z.array(z.unknown()).max(MUTE_WHEEL_LIMITS.segments.max).optional(),
        triggers: z.array(z.unknown()).max(MUTE_WHEEL_LIMITS.triggers).optional(),
        style: z.record(z.unknown()).optional(),
        play: z.record(z.unknown()).optional(),
      })
      .optional(),
  })
  .strict();

// ─── Live frames (desktop → API → OBS page) ──────────────────────────────────

/** One segment as the stage draws it (the config segment minus its id, colour resolved). */
export type MuteWheelStageSegment = { label: string; seconds: number; weight: number; color: string };

export type MuteWheelLiveSpin = {
  /** Unique per spin (the page restarts its animation only on a new id). */
  id: string;
  action: MuteWheelSpinAction;
  segments: MuteWheelStageSegment[];
  /** Index into `segments` the spin lands on (chosen by weight on the desktop). */
  winner: number;
  /** Seeds the decorative track (carousel / reel) so every viewer of the page sees the same strip. */
  seed: number;
  durationMs: number;
  /** How far into the spin this frame is (the API ages it to the moment it answers). */
  elapsedMs: number;
  /** Who triggered it, when the streamer shows viewers (null otherwise). */
  viewer: string | null;
};

/** The landed result, shown for the gap after a spin (and the "Unmuted" note after a Full unmute). */
export type MuteWheelLiveResult = {
  id: string;
  action: MuteWheelAction;
  /** Seconds added (mute) or removed (demute); 0 for a "nothing" segment or a Full unmute. */
  seconds: number;
  label: string;
  /** How long ago it landed (aged by the API like `elapsedMs`). */
  ageMs: number;
};

export type MuteWheelLiveMute = {
  /** Time left right now (the API ages it). 0 = not muted. */
  remainingMs: number;
  /** The countdown's current full length, for the progress bar (grows when time is added). */
  totalMs: number;
};

/** Everything the OBS page needs to draw this instant. Null fields = nothing of that kind on screen. */
export type MuteWheelLiveFrame = {
  v: 1;
  /** Monotonic per desktop session: the API ignores a frame older than the one it holds. */
  seq: number;
  spin: MuteWheelLiveSpin | null;
  result: MuteWheelLiveResult | null;
  mute: MuteWheelLiveMute | null;
  /** Spins waiting behind the current one. */
  queued: number;
  sound: { enabled: boolean; volume: number };
};

/** `POST /api/mute-wheel/live` answer. Refusals are authoritative (200), so the desktop can tell them from faults. */
export type MuteWheelLiveResponse =
  | { accepted: true }
  | { accepted: false; reason: "LOCKED" | "DISABLED" | "NOT_FOUND" };

/** `GET /api/mute-wheel/obs/:obsId` (public; the obs id is the credential). */
export type MuteWheelObsSnapshot = {
  style: MuteWheelStyle;
  /** Null when the streamer is not live with the wheel (or the frame expired). */
  frame: MuteWheelLiveFrame | null;
  /** Poll again after this many ms (the page backs off while idle). */
  pollMs: number;
};

const MAX_FRAME_SEGMENTS = MUTE_WHEEL_LIMITS.segments.max;

/** Lenient parse of a pushed live frame: bounded, typed, numbers clamped. Null when it is not a frame at all. */
export function parseMuteWheelLiveFrame(raw: unknown): MuteWheelLiveFrame | null {
  if (!isRecord(raw) || raw.v !== 1) return null;
  const seq = finiteOr(raw.seq, Number.NaN);
  if (!Number.isFinite(seq) || seq < 0) return null;
  let spin: MuteWheelLiveSpin | null = null;
  if (isRecord(raw.spin)) {
    const s = raw.spin;
    const segments = Array.isArray(s.segments)
      ? s.segments.slice(0, MAX_FRAME_SEGMENTS).flatMap((seg): MuteWheelStageSegment[] => {
          if (!isRecord(seg)) return [];
          return [
            {
              label: text(seg.label, MUTE_WHEEL_LIMITS.segmentLabel),
              seconds: clamp(finiteOr(seg.seconds, 0), 0, MUTE_WHEEL_LIMITS.segmentSeconds.max),
              weight: clamp(finiteOr(seg.weight, 1), 0, MUTE_WHEEL_LIMITS.weight.max),
              color: hexOr(seg.color, "#64748b"),
            },
          ];
        })
      : [];
    const action = s.action === "demute" ? "demute" : "mute";
    if (segments.length > 0 && typeof s.id === "string" && s.id) {
      spin = {
        id: s.id.slice(0, 64),
        action,
        segments,
        winner: clamp(Math.floor(finiteOr(s.winner, 0)), 0, segments.length - 1),
        seed: Math.floor(clamp(finiteOr(s.seed, 1), 0, 2 ** 31 - 1)),
        durationMs: clamp(finiteOr(s.durationMs, 5000), 500, MUTE_WHEEL_LIMITS.spinMs.max),
        elapsedMs: clamp(finiteOr(s.elapsedMs, 0), 0, 60_000),
        viewer: typeof s.viewer === "string" && s.viewer.trim() ? s.viewer.trim().slice(0, 40) : null,
      };
    }
  }
  let result: MuteWheelLiveResult | null = null;
  const r = isRecord(raw.result) ? raw.result : null;
  if (r && typeof r.id === "string" && r.id) {
    result = {
      id: r.id.slice(0, 64),
      action: isAction(r.action) ? r.action : "mute",
      seconds: clamp(finiteOr(r.seconds, 0), 0, MUTE_WHEEL_LIMITS.maxMuteSeconds.max),
      label: text(r.label, MUTE_WHEEL_LIMITS.segmentLabel),
      ageMs: clamp(finiteOr(r.ageMs, 0), 0, 600_000),
    };
  }
  let mute: MuteWheelLiveMute | null = null;
  if (isRecord(raw.mute)) {
    const maxMs = MUTE_WHEEL_LIMITS.maxMuteSeconds.max * 1000;
    const remainingMs = clamp(finiteOr(raw.mute.remainingMs, 0), 0, maxMs);
    if (remainingMs > 0) {
      mute = { remainingMs, totalMs: clamp(finiteOr(raw.mute.totalMs, remainingMs), remainingMs, maxMs) };
    }
  }
  const sound = isRecord(raw.sound) ? raw.sound : {};
  return {
    v: 1,
    seq: Math.floor(seq),
    spin,
    result,
    mute,
    queued: clamp(Math.floor(finiteOr(raw.queued, 0)), 0, MUTE_WHEEL_LIMITS.queueMax.max),
    sound: { enabled: sound.enabled === true, volume: clamp(finiteOr(sound.volume, 0.6), 0, 1) },
  };
}

/** The frame as of `elapsed` ms after it was received: spin and result age, the countdown runs down. */
export function ageMuteWheelFrame(frame: MuteWheelLiveFrame, elapsed: number): MuteWheelLiveFrame {
  const dt = Math.max(0, elapsed);
  const remaining = frame.mute ? Math.max(0, frame.mute.remainingMs - dt) : 0;
  return {
    ...frame,
    spin: frame.spin ? { ...frame.spin, elapsedMs: frame.spin.elapsedMs + dt } : null,
    result: frame.result ? { ...frame.result, ageMs: frame.result.ageMs + dt } : null,
    mute: frame.mute && remaining > 0 ? { remainingMs: remaining, totalMs: frame.mute.totalMs } : null,
  };
}

/**
 * `POST /api/mute-wheel/live` body: `{ frame: MuteWheelLiveFrame | null }` (null = clear, the stream ended). The
 * frame goes through the lenient `parseMuteWheelLiveFrame`; anything that is not a frame at all is a 400.
 */
export const muteWheelLivePushSchema = z
  .object({ frame: z.unknown() })
  .strict()
  .refine((body) => body.frame !== undefined, { message: "Expected { frame }.", path: ["frame"] })
  .transform((body, ctx): { frame: MuteWheelLiveFrame | null } => {
    if (body.frame === null) return { frame: null };
    const frame = parseMuteWheelLiveFrame(body.frame);
    if (!frame) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Invalid live frame.", path: ["frame"] });
      return z.NEVER;
    }
    return { frame };
  });

// ─── Mute arithmetic (shared by the live engine and the preview's test spin) ─

/**
 * The countdown after a result. Mute applies the stacking rule and the cap; Demute subtracts (never below 0);
 * Full unmute clears. `totalMs` is the bar's full length: it grows with added time and resets when the mute starts
 * fresh, so the bar always shows "how much of this mute is left".
 */
export function applyMuteWheelResult(
  current: { remainingMs: number; totalMs: number },
  action: MuteWheelAction,
  seconds: number,
  play: Pick<MuteWheelPlay, "stacking" | "maxMuteSeconds">,
): { remainingMs: number; totalMs: number } {
  const capMs = play.maxMuteSeconds * 1000;
  const addMs = Math.max(0, seconds) * 1000;
  const remaining = Math.max(0, current.remainingMs);
  if (action === "unmute") return { remainingMs: 0, totalMs: 0 };
  if (action === "demute") {
    const next = Math.max(0, remaining - addMs);
    return { remainingMs: next, totalMs: next > 0 ? Math.max(current.totalMs, next) : 0 };
  }
  if (addMs <= 0) return { remainingMs: remaining, totalMs: remaining > 0 ? current.totalMs : 0 };
  let next: number;
  if (remaining <= 0 || play.stacking === "replace") next = addMs;
  else if (play.stacking === "longest") next = Math.max(remaining, addMs);
  else next = remaining + addMs;
  next = Math.min(next, capMs);
  const fresh = remaining <= 0 || play.stacking === "replace";
  const total = fresh ? next : Math.min(capMs, Math.max(current.totalMs, next));
  return { remainingMs: next, totalMs: Math.max(total, next) };
}

/** A weighted pick: the index of the winning segment. `random` returns [0, 1). Null when nothing can land. */
export function pickMuteWheelSegment(segments: readonly { weight: number }[], random: () => number): number | null {
  const total = segments.reduce((sum, s) => sum + (s.weight > 0 ? s.weight : 0), 0);
  if (!(total > 0)) return null;
  let r = random() * total;
  for (let i = 0; i < segments.length; i++) {
    const w = segments[i].weight > 0 ? segments[i].weight : 0;
    if (r < w) return i;
    r -= w;
  }
  for (let i = segments.length - 1; i >= 0; i--) if (segments[i].weight > 0) return i;
  return null;
}

/** "45s", "1:30", "10:00" — the auto label for a segment without one. */
export function formatMuteSeconds(seconds: number): string {
  const s = Math.max(0, Math.round(seconds));
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  const rest = s % 60;
  return `${m}:${String(rest).padStart(2, "0")}`;
}

/** The segments as the stage draws them: palette colour by position when the segment has none. */
export function muteWheelStageSegments(
  segments: readonly MuteWheelSegment[],
  palette: readonly string[],
): MuteWheelStageSegment[] {
  return segments.map((segment, i) => ({
    label: segment.label,
    seconds: segment.seconds,
    weight: segment.weight,
    color: segment.color ?? palette[i % Math.max(1, palette.length)] ?? "#64748b",
  }));
}

// ─── Defaults ─────────────────────────────────────────────────────────────────

const segment = (id: string, seconds: number, weight: number): MuteWheelSegment => ({
  id,
  label: "",
  seconds,
  weight,
  color: null,
});

/** English defaults; the desktop writes its own localized `style.text` when it creates the config. */
export const DEFAULT_MUTE_WHEEL_CONFIG: MuteWheelConfig = {
  muteSegments: [
    segment("m15", 15, 5),
    segment("m25", 25, 5),
    segment("m35", 35, 5),
    segment("m45", 45, 4),
    segment("m60", 60, 2),
    segment("m90", 90, 1),
  ],
  demuteSegments: [
    segment("d0", 0, 3),
    segment("d10", 10, 5),
    segment("d20", 20, 4),
    segment("d30", 30, 2),
    segment("d60", 60, 1),
  ],
  triggers: [],
  style: {
    design: "classic-wheel",
    theme: "midnight-gold",
    themeAccent: null,
    colors: {
      accent: "#ff2d6f",
      panel: "#111214",
      text: "#f8fafc",
      segments: ["#e63946", "#ffb703", "#2a9d8f", "#fb8500", "#3a86ff", "#8338ec"],
      demuteSegments: ["#06d6a0", "#118ab2", "#73d2de", "#26547c", "#2ec4b6"],
    },
    panelOpacity: 0.86,
    font: "Inter",
    scale: 1,
    corners: "soft",
    text: {
      muteTitle: "Mute wheel",
      demuteTitle: "Demute wheel",
      mutedLabel: "Muted",
      unmutedLabel: "Unmuted",
      nothingLabel: "Safe",
    },
    showViewer: true,
  },
  play: {
    spinMs: MUTE_WHEEL_LIMITS.spinMs.default,
    gapMs: MUTE_WHEEL_LIMITS.gapMs.default,
    stacking: "add",
    maxMuteSeconds: MUTE_WHEEL_LIMITS.maxMuteSeconds.default,
    queueMax: MUTE_WHEEL_LIMITS.queueMax.default,
    sound: { enabled: true, volume: 0.6 },
  },
};

/**
 * The browser source size to recommend for every design: TikTok LIVE Studio's Link default, so pasting the link is
 * enough there. The copy guide shows it.
 */
export const MUTE_WHEEL_SOURCE_SIZE = { width: 800, height: 600 } as const;

/** The canvas each design lays out on; the stage contain-fits it to the source. */
export const MUTE_WHEEL_DESIGN_SIZE: Record<MuteWheelDesign, { width: number; height: number }> = {
  "classic-wheel": { width: 520, height: 600 },
  "time-reel": { width: 700, height: 420 },
  "time-stack": { width: 460, height: 560 },
  orbit: { width: 520, height: 580 },
  "card-pick": { width: 600, height: 600 },
  "mystery-tiles": { width: 600, height: 640 },
  "card-fan": { width: 640, height: 600 },
  "prime-time": { width: 420, height: 450 },
  "sticker-bomb": { width: 560, height: 380 },
  "mini-pill": { width: 440, height: 100 },
};

// ─── Sanitizers ───────────────────────────────────────────────────────────────

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function finiteOr(value: unknown, fallback: number): number {
  const n = typeof value === "number" ? value : typeof value === "string" ? Number(value) : Number.NaN;
  return Number.isFinite(n) ? n : fallback;
}

function clamp(n: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, n));
}

function intIn(value: unknown, range: { min: number; max: number }, fallback: number): number {
  return Math.round(clamp(finiteOr(value, fallback), range.min, range.max));
}

function text(value: unknown, max: number, fallback = ""): string {
  if (typeof value !== "string") return fallback;
  return value.replace(/\s+/g, " ").trim().slice(0, max);
}

const HEX = /^#[0-9a-f]{6}$/;

/** `#rgb` / `#rrggbb` (any case) → lower-case `#rrggbb`; anything else → the fallback. */
export function normalizeMuteWheelHex(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const v = value.trim().toLowerCase();
  if (HEX.test(v)) return v;
  if (/^#[0-9a-f]{3}$/.test(v)) return `#${v[1]}${v[1]}${v[2]}${v[2]}${v[3]}${v[3]}`;
  return null;
}

function hexOr(value: unknown, fallback: string): string {
  return normalizeMuteWheelHex(value) ?? fallback;
}

function oneOf<T extends string>(values: readonly T[], value: unknown, fallback: T): T {
  return (values as readonly unknown[]).includes(value) ? (value as T) : fallback;
}

function isAction(value: unknown): value is MuteWheelAction {
  return (MUTE_WHEEL_ACTIONS as readonly unknown[]).includes(value);
}

let idCounter = 0;
function freshId(prefix: string): string {
  idCounter = (idCounter + 1) % 1_000_000;
  return `${prefix}${Date.now().toString(36)}${idCounter.toString(36)}`;
}

function sanitizeId(value: unknown, prefix: string, seen: Set<string>): string {
  let id = typeof value === "string" ? value.trim().slice(0, 64) : "";
  if (!id || seen.has(id)) id = freshId(prefix);
  seen.add(id);
  return id;
}

export function sanitizeMuteWheelSegments(raw: unknown, fallback: readonly MuteWheelSegment[]): MuteWheelSegment[] {
  if (!Array.isArray(raw)) return fallback.map((s) => ({ ...s }));
  const seen = new Set<string>();
  const out = raw.slice(0, MUTE_WHEEL_LIMITS.segments.max).flatMap((item): MuteWheelSegment[] => {
    if (!isRecord(item)) return [];
    return [
      {
        id: sanitizeId(item.id, "s", seen),
        label: text(item.label, MUTE_WHEEL_LIMITS.segmentLabel),
        seconds: intIn(item.seconds, MUTE_WHEEL_LIMITS.segmentSeconds, 0),
        weight: clamp(Math.round(finiteOr(item.weight, 1) * 10) / 10, 0, MUTE_WHEEL_LIMITS.weight.max),
        color: normalizeMuteWheelHex(item.color),
      },
    ];
  });
  // A wheel needs at least two segments to read as a wheel; too few falls back to the defaults.
  if (out.length < MUTE_WHEEL_LIMITS.segments.min) return fallback.map((s) => ({ ...s }));
  return out;
}

export function sanitizeMuteWheelTriggers(raw: unknown): MuteWheelTrigger[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const L = MUTE_WHEEL_LIMITS;
  return raw.slice(0, L.triggers).flatMap((item): MuteWheelTrigger[] => {
    if (!isRecord(item)) return [];
    const trigger = oneOf(MUTE_WHEEL_TRIGGER_TYPES, item.trigger, "gift");
    const chatCommand = text(item.chatCommand, L.chatCommand);
    if (trigger === "chat_command" && !chatCommand) return [];
    const giftId = typeof item.giftId === "string" && item.giftId.trim() ? item.giftId.trim().slice(0, 128) : null;
    return [
      {
        id: sanitizeId(item.id, "t", seen),
        action: isAction(item.action) ? item.action : "mute",
        platform: oneOf(LIVE_PLATFORMS, item.platform, "tiktok"),
        trigger,
        giftId: trigger === "gift" ? giftId : null,
        minUnitValue: clamp(finiteOr(item.minUnitValue, 0), L.minUnitValue.min, L.minUnitValue.max),
        unitsPerSpin: intIn(item.unitsPerSpin, L.unitsPerSpin, 1),
        likesRequired: intIn(item.likesRequired, L.likesRequired, L.likesRequired.default),
        chatCommand: trigger === "chat_command" ? chatCommand : null,
        cooldownMs: intIn(item.cooldownMs, L.cooldownMs, 0),
        subscribersOnly: item.subscribersOnly === true,
        enabled: item.enabled !== false,
      },
    ];
  });
}

function sanitizePalette(raw: unknown, fallback: readonly string[]): string[] {
  if (!Array.isArray(raw)) return [...fallback];
  const colors = raw.slice(0, MUTE_WHEEL_LIMITS.segments.max).flatMap((c) => {
    const hex = normalizeMuteWheelHex(c);
    return hex ? [hex] : [];
  });
  return colors.length > 0 ? colors : [...fallback];
}

export function sanitizeMuteWheelStyle(raw: unknown): MuteWheelStyle {
  const d = DEFAULT_MUTE_WHEEL_CONFIG.style;
  const r = isRecord(raw) ? raw : {};
  const colors = isRecord(r.colors) ? r.colors : {};
  const words = isRecord(r.text) ? r.text : {};
  const T = MUTE_WHEEL_LIMITS.text;
  return {
    design: oneOf(
      MUTE_WHEEL_DESIGNS,
      typeof r.design === "string" ? (MUTE_WHEEL_LEGACY_DESIGNS[r.design] ?? r.design) : r.design,
      d.design,
    ),
    theme: oneOf(MUTE_WHEEL_THEMES, r.theme, d.theme),
    themeAccent: normalizeMuteWheelHex(r.themeAccent),
    colors: {
      accent: hexOr(colors.accent, d.colors.accent),
      panel: hexOr(colors.panel, d.colors.panel),
      text: hexOr(colors.text, d.colors.text),
      segments: sanitizePalette(colors.segments, d.colors.segments),
      demuteSegments: sanitizePalette(colors.demuteSegments, d.colors.demuteSegments),
    },
    panelOpacity: Math.round(clamp(finiteOr(r.panelOpacity, d.panelOpacity), 0, 1) * 100) / 100,
    font: oneOf(MUTE_WHEEL_FONTS, r.font, d.font),
    scale:
      Math.round(clamp(finiteOr(r.scale, d.scale), MUTE_WHEEL_LIMITS.scale.min, MUTE_WHEEL_LIMITS.scale.max) * 100) /
      100,
    corners: r.corners === "sharp" ? "sharp" : "soft",
    text: {
      muteTitle: text(words.muteTitle, T, d.text.muteTitle),
      demuteTitle: text(words.demuteTitle, T, d.text.demuteTitle),
      mutedLabel: text(words.mutedLabel, T, d.text.mutedLabel),
      unmutedLabel: text(words.unmutedLabel, T, d.text.unmutedLabel),
      nothingLabel: text(words.nothingLabel, T, d.text.nothingLabel),
    },
    showViewer: r.showViewer !== false,
  };
}

export function sanitizeMuteWheelPlay(raw: unknown): MuteWheelPlay {
  const d = DEFAULT_MUTE_WHEEL_CONFIG.play;
  const r = isRecord(raw) ? raw : {};
  const sound = isRecord(r.sound) ? r.sound : {};
  const L = MUTE_WHEEL_LIMITS;
  return {
    spinMs: intIn(r.spinMs, L.spinMs, d.spinMs),
    gapMs: intIn(r.gapMs, L.gapMs, d.gapMs),
    stacking: oneOf(MUTE_WHEEL_STACKING, r.stacking, d.stacking),
    maxMuteSeconds: intIn(r.maxMuteSeconds, L.maxMuteSeconds, d.maxMuteSeconds),
    queueMax: intIn(r.queueMax, L.queueMax, d.queueMax),
    sound: {
      enabled: typeof sound.enabled === "boolean" ? sound.enabled : d.sound.enabled,
      volume: Math.round(clamp(finiteOr(sound.volume, d.sound.volume), 0, 1) * 100) / 100,
    },
  };
}

/** Any stored or posted value → a whole, valid config (never throws). */
export function sanitizeMuteWheelConfig(raw: unknown): MuteWheelConfig {
  const r = isRecord(raw) ? raw : {};
  const d = DEFAULT_MUTE_WHEEL_CONFIG;
  return {
    muteSegments: sanitizeMuteWheelSegments(r.muteSegments, d.muteSegments),
    demuteSegments: sanitizeMuteWheelSegments(r.demuteSegments, d.demuteSegments),
    triggers: sanitizeMuteWheelTriggers(r.triggers),
    style: sanitizeMuteWheelStyle(r.style),
    play: sanitizeMuteWheelPlay(r.play),
  };
}

/**
 * A `PUT` patch over the stored config: arrays replace, `style` / `play` merge one level deep (and `colors`,
 * `text`, `sound` merge key by key), then the result is sanitized whole.
 */
export function mergeMuteWheelConfig(current: MuteWheelConfig, patch: unknown): MuteWheelConfig {
  if (!isRecord(patch)) return sanitizeMuteWheelConfig(current);
  const style = isRecord(patch.style) ? patch.style : {};
  const play = isRecord(patch.play) ? patch.play : {};
  return sanitizeMuteWheelConfig({
    muteSegments: patch.muteSegments ?? current.muteSegments,
    demuteSegments: patch.demuteSegments ?? current.demuteSegments,
    triggers: patch.triggers ?? current.triggers,
    style: {
      ...current.style,
      ...style,
      colors: { ...current.style.colors, ...(isRecord(style.colors) ? style.colors : {}) },
      text: { ...current.style.text, ...(isRecord(style.text) ? style.text : {}) },
    },
    play: {
      ...current.play,
      ...play,
      sound: { ...current.play.sound, ...(isRecord(play.sound) ? play.sound : {}) },
    },
  });
}
