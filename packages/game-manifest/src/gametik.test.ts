import { describe, expect, it } from "vitest";
import { listManifests } from "./registry";
import { GameManifestSchema } from "./schema";

// The GameTik games were adopted verbatim from the production catalog (2026-10-20): streamers' trigger
// mappings point at those rows, matched by game id + command code, and the desktop fires each command at its
// webhook URL. These pins keep the manifests a faithful contract for those rows. The slugs are the website's
// (hypemystream.com/games/<slug>/ is generated from the manifest), so they must not change either.
const PRODUCTION_GAME_IDS: Record<string, string> = {
  "farm-field": "8c612874-6f4e-4edf-a2f2-a2443ccff28a",
  "food-avalanche": "8bb7a013-2a4b-4f00-869e-5106e9e3cfa3",
  "interactive-kart": "182f2ec7-c6f7-4dc6-9bcc-577ec8d323d2",
  "interactive-ladder": "8135cabd-44d1-4ab4-b809-fd4e3b8585ba",
  "interactive-runner": "daa608cd-b739-4959-907f-dcc0efe9a00f",
  "interactive-shooter": "0aaf7f3a-5f03-4110-9b2e-c19fc10ab1bc",
  "interactive-swimmer": "1535ae96-2299-4578-b40c-f1e204c6cd02",
  "interactive-tower": "cad372cd-69df-4a78-bd0b-dc3262c82e73",
  "league-of-monsters": "0b6bb647-3e6a-4f76-ac97-cd46d70dffb9",
  "props-avalanche": "fb06c32c-5549-4939-9a45-67c225590f3f",
  "props-cleaner": "d5099c35-5a32-4950-9f50-0da3d3ae527f",
};

describe("GameTik manifests", () => {
  const gametik = listManifests().filter((m) => m.name.startsWith("GameTik: "));

  it("cover exactly the production GameTik games, under their production ids", () => {
    expect(Object.fromEntries(gametik.map((m) => [m.slug, m.gameId]))).toEqual(PRODUCTION_GAME_IDS);
  });

  it("are external webhook games matching the production rows (no HMAC, empty engine config, provider-prefixed names)", () => {
    for (const m of gametik) {
      expect(m.engine, m.slug).toBe("http_webhook");
      expect(m.mod.hmacRequired, m.slug).toBe(false);
      expect(m.engineConfig, m.slug).toEqual({});
      expect(m.name.startsWith("GameTik: "), m.slug).toBe(true);
      expect(m.steamAppId, m.slug).toBeUndefined();
    }
  });

  it("give every command a webhook URL on GameTik's local server, in the one category the website shows", () => {
    for (const m of gametik) {
      for (const c of m.commands) {
        expect(c.webhookUrl, `${m.slug} ${c.code}`).toMatch(/^http:\/\/localhost:5729\/[A-Za-z]+$/);
        expect(c.category, `${m.slug} ${c.code}`).toBe("General");
      }
    }
  });
});

describe("command webhookUrl", () => {
  const base = listManifests().find((m) => m.slug === "league-of-monsters");
  if (!base) throw new Error("league-of-monsters manifest missing");

  it("is accepted on an http_webhook game", () => {
    expect(GameManifestSchema.safeParse(base).success).toBe(true);
  });

  it("is rejected on any other engine", () => {
    const result = GameManifestSchema.safeParse({ ...base, engine: "unity" });
    expect(result.success).toBe(false);
    expect(result.error?.issues.some((i) => i.message.includes("only for http_webhook"))).toBe(true);
  });

  it("must be an absolute http(s) URL", () => {
    const commands = base.commands.map((c) => ({ ...c, webhookUrl: "/addWin" }));
    expect(GameManifestSchema.safeParse({ ...base, commands }).success).toBe(false);
  });
});
