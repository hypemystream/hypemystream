import { LUCKY_DESIGNS, LUCKY_THEMES, type LuckyDesign, type LuckyKind, type LuckyThemeId } from "./constants";
import {
  LUCKY_ON_STREAM_TEXT,
  type LuckyComposedPlay,
  type LuckyPlayItemInput,
  composeLuckyPlay,
  fillLuckyTemplate,
  luckyUpNextNames,
} from "./play";
import { hashLuckySeed, mulberry32, randomIntFrom } from "./prng";
import { sanitizeLuckyStyle } from "./sanitize";
import type { LuckyPlayLocalize, LuckyPlayMessage, LuckyPlaySource } from "./types";

/**
 * Fixture plays for the dev design gallery (§S9), the desktop preview's sample attribution, and the contract
 * tests (the API's zod play schema must accept every one). Built through `composeLuckyPlay`, so they exercise
 * the same pick → deck → plan → build path desktop main uses. English sample strings stand in for the
 * English strings main sends, and each play carries the `localize` inputs the API re-renders them from.
 */

/**
 * Neutral sample event names, plus one challenge, one long label and one long single word ("Thunderstorm") to
 * exercise label fit: a word must step the face size down, never split mid-word.
 */
export const LUCKY_FIXTURE_LABELS = [
  "Tornado",
  "Low Gravity",
  "Speed Boost",
  "Spawn Zombies",
  "Night Falls",
  "Big Head Mode",
  "Slippery Floor",
  "Thunderstorm",
  "Giant Mode",
  "10 star jumps",
  "Reverse Controls For Thirty Seconds",
  "Heal Up",
] as const;

const FIXTURE_WEIGHTS = [10, 20, 5, 15, 10, 30, 8, 12, 10, 25, 6, 18] as const;
/** The one challenge among the sample labels: shown as typed, so it is not a catalog name to localize. */
const FIXTURE_CHALLENGE_INDEX = LUCKY_FIXTURE_LABELS.indexOf("10 star jumps");
/** The viewers waiting behind a fixture play, for "Next up". */
const FIXTURE_QUEUE_NAMES = ["maple", "rook"] as const;

/**
 * Gallery sizes: 4/8/12 slices, tiles, rows or chips; 3/6/9 cards (a Top Card profile of 3/6/9 still shows one
 * card); a Fan hand of 3/5/7; 4/8/12 mystery tiles.
 */
export const LUCKY_FIXTURE_SIZES: Readonly<Record<LuckyDesign, readonly number[]>> = {
  classic: [4, 8, 12],
  reel: [4, 8, 12],
  carousel: [4, 8, 12],
  orbit: [4, 8, 12],
  spotlight: [3, 6, 9],
  topcard: [3, 6, 9],
  fan: [3, 5, 7],
  tiles: [4, 8, 12],
};

export function luckyKindOfDesign(design: LuckyDesign): LuckyKind {
  return (LUCKY_DESIGNS.wheel as readonly string[]).includes(design) ? "wheel" : "cards";
}

/** `count` sample entries (1..12) with varied weights. `long` makes every label and id stress-length. */
export function luckyFixtureEntries(count: number, long = false): LuckyPlayItemInput[] {
  const n = Math.max(1, Math.min(LUCKY_FIXTURE_LABELS.length, Math.floor(count)));
  return Array.from({ length: n }, (_, i) => ({
    id: long ? `fixture-entry-${i + 1}-${"x".repeat(80)}` : `fx-${i + 1}`,
    label: long ? `${LUCKY_FIXTURE_LABELS[i]} ${"really ".repeat(150)}long` : (LUCKY_FIXTURE_LABELS[i] as string),
    weight: FIXTURE_WEIGHTS[i] as number,
    imageUrl: long ? `https://example.com/${"a".repeat(1000)}.png` : null,
  }));
}

export type LuckyFixtureOptions = {
  design: LuckyDesign;
  theme?: LuckyThemeId;
  count: number;
  seed?: number;
  pace?: number;
  /** Force the outcome (an id from luckyFixtureEntries); otherwise a seeded weighted pick. */
  winnerId?: string;
  nickname?: string;
  source?: LuckyPlaySource;
  /** Plays waiting behind this one, for the "Next up" line. */
  queued?: number;
  /** 1 000-char nickname, labels and URLs: the builder must clamp all of it. */
  long?: boolean;
  accent?: string | null;
};

export function composeLuckyFixturePlay(options: LuckyFixtureOptions): LuckyComposedPlay | null {
  const kind = luckyKindOfDesign(options.design);
  const theme = options.theme ?? "midnight-gold";
  const seed = options.seed ?? hashLuckySeed(`${options.design}:${theme}:${options.count}`);
  const nickname = options.long ? `viewer${"_".repeat(1000)}` : (options.nickname ?? "nightowl");
  const queued = Math.max(0, Math.floor(options.queued ?? 0));
  const entries = luckyFixtureEntries(options.count, options.long);
  const localize: LuckyPlayLocalize = {
    upNextNames: FIXTURE_QUEUE_NAMES.slice(0, queued),
    upNextMore: Math.max(0, queued - FIXTURE_QUEUE_NAMES.length),
    catalogItemIds: entries.filter((_, i) => i !== FIXTURE_CHALLENGE_INDEX).map((entry) => entry.id),
  };
  // The same English text desktop main sends (main/live/lucky-strings.ts), so the gallery shows what an
  // English-language stream shows: the viewer's display name with no "@".
  const names = luckyUpNextNames(localize);
  return composeLuckyPlay({
    playId: `fixture-${options.design}-${theme}-${options.count}-${seed}`,
    kind,
    profileGameId: "fixture-game",
    style: sanitizeLuckyStyle(kind, { design: options.design, theme, accent: options.accent ?? null }),
    entries,
    randomInt: randomIntFrom(mulberry32(seed ^ 0x5bd1e995)),
    winnerId: options.winnerId,
    seed,
    pace: options.pace,
    strings: {
      attribution: fillLuckyTemplate(kind === "wheel" ? LUCKY_ON_STREAM_TEXT.spunBy : LUCKY_ON_STREAM_TEXT.drawnBy, {
        name: nickname,
      }),
      plateTitle: kind === "cards" ? LUCKY_ON_STREAM_TEXT.pickedCard : null,
      upNext: names ? fillLuckyTemplate(LUCKY_ON_STREAM_TEXT.nextUp, { names }) : null,
    },
    attribution: {
      nickname,
      avatarUrl: options.long ? `https://example.com/${"b".repeat(1000)}.png` : null,
      source: options.source ?? "gift",
      giftName: "Rose",
      giftImageUrl: null,
    },
    manual: options.source === "streamer" || options.source === "test",
    localize,
  });
}

/** A fixture `LUCKY_PLAY` frame (see composeLuckyFixturePlay). Null only for an unknown forced winner. */
export function buildLuckyFixturePlay(options: LuckyFixtureOptions): LuckyPlayMessage | null {
  return composeLuckyFixturePlay(options)?.message ?? null;
}

/** Every shipped design × MVP theme × gallery size, deterministic. */
export function luckyFixturePlays(): LuckyPlayMessage[] {
  const plays: LuckyPlayMessage[] = [];
  for (const design of [...LUCKY_DESIGNS.wheel, ...LUCKY_DESIGNS.cards]) {
    for (const theme of LUCKY_THEMES) {
      for (const count of LUCKY_FIXTURE_SIZES[design]) {
        const play = buildLuckyFixturePlay({ design, theme, count });
        if (play) plays.push(play);
      }
    }
  }
  return plays;
}
