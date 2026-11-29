import { beforeEach, describe, expect, it, vi } from "vitest";

import { installTestHost } from "../test-support/test-host";
import { ENGINE_TRANSPORTS, type ModHealthResponse, initMod, isDispatcherFresh, sendModCommand } from "./mod-client";

const net = { fetch: vi.fn() };
installTestHost({ net });

function health(heartbeatMs: number, consecutiveErrors = 0): ModHealthResponse {
  return {
    modVersion: "1.4",
    playerName: "",
    worldName: "",
    serverRunning: true,
    dispatcher: {
      heartbeatMs,
      tick: 10,
      commandsDequeued: 2,
      recentDispatchIds: [],
      consecutiveErrors,
      lastError: null,
    },
  };
}

describe("ENGINE_TRANSPORTS hms-remote", () => {
  it("uses the outbound-url http-relay transport (same as hms-internal)", () => {
    expect(ENGINE_TRANSPORTS["hms-remote"]).toEqual({
      kind: "http-relay",
      target: "outbound-url",
      method: "GET",
      bodyTemplate: "query-params",
    });
  });
});

describe("ENGINE_TRANSPORTS Call of Duty Zombies", () => {
  it("uses the acknowledgement-backed game inbox instead of a localhost web panel", () => {
    expect(ENGINE_TRANSPORTS.call_of_duty_zombies).toEqual({ kind: "game-inbox", protocol: "cod-zombies-v2" });
  });
});

describe("dispatcher freshness", () => {
  beforeEach(() => {
    vi.mocked(net.fetch).mockReset();
  });

  it("keeps older mods without telemetry backward compatible", () => {
    expect(isDispatcherFresh({ modVersion: "1", playerName: "", worldName: "", serverRunning: true })).toBe(true);
  });

  it("accepts a fresh Retro Rewind heartbeat when the optional error counter is absent", () => {
    const snapshot = health(100_000);
    snapshot.dispatcher!.consecutiveErrors = undefined;
    expect(isDispatcherFresh(snapshot, 100_000)).toBe(true);
    expect(isDispatcherFresh(snapshot, 111_000)).toBe(false);
  });

  it("rejects a stale heartbeat or repeatedly failing dispatcher", () => {
    expect(isDispatcherFresh(health(90_001), 100_000)).toBe(true);
    expect(isDispatcherFresh(health(89_999), 100_000)).toBe(false);
    expect(isDispatcherFresh(health(100_000, 3), 100_000)).toBe(false);
  });

  it("only reports a queue-backed command successful after Lua dequeues its dispatch id", async () => {
    let dispatchId = "";
    vi.mocked(net.fetch).mockImplementation(async (url, init) => {
      if (String(url).endsWith("/command")) {
        const body = JSON.parse(String(init?.body)) as { params: Record<string, string> };
        dispatchId = body.params.__hmsDispatchId;
        return new Response(JSON.stringify({ success: true, message: "OK", resultCode: 0 }));
      }
      return new Response(
        JSON.stringify({
          ...health(Date.now()),
          dispatcher: { ...health(Date.now()).dispatcher, recentDispatchIds: [dispatchId] },
        }),
      );
    });

    const result = await sendModCommand(
      "movement/left",
      "unreal",
      {},
      "game-meccha-chameleon",
      "token",
      new Map([["movement/left", "action-1"]]),
      null,
      6096,
    );
    expect(result.ok).toBe(true);
    expect(dispatchId).not.toBe("");
    expect(net.fetch).toHaveBeenCalledTimes(2);
  });

  it("waits for delayed Retro Rewind acknowledgement without an optional error counter", async () => {
    let dispatchId = "";
    let polls = 0;
    vi.mocked(net.fetch).mockImplementation(async (url, init) => {
      if (String(url).endsWith("/command")) {
        const body = JSON.parse(String(init?.body)) as { params: Record<string, string> };
        dispatchId = body.params.__hmsDispatchId;
        return new Response(JSON.stringify({ success: true, message: "OK", resultCode: 0 }));
      }
      return new Response(
        JSON.stringify({
          ...health(Date.now()),
          dispatcher: {
            ...health(Date.now()).dispatcher,
            consecutiveErrors: undefined,
            recentDispatchIds: ++polls > 1 ? [dispatchId] : [],
          },
        }),
      );
    });

    const result = await sendModCommand(
      "speed/fast",
      "unreal",
      {},
      "game-retro-rewind",
      "token",
      new Map([["speed/fast", "action-1"]]),
      null,
      6116,
    );
    expect(result.ok).toBe(true);
    expect(dispatchId).not.toBe("");
    expect(net.fetch).toHaveBeenCalledTimes(3);
  });

  it("can accept a manually queued GTA command without waiting on its focus-paused game thread", async () => {
    vi.mocked(net.fetch).mockResolvedValueOnce(
      new Response(JSON.stringify({ success: true, message: "queued", resultCode: 0 }), { status: 202 }),
    );

    const result = await sendModCommand(
      "player/heal",
      "gta",
      {},
      "game-gta-san-andreas-definitive",
      undefined,
      undefined,
      null,
      9880,
      false,
    );

    expect(result).toMatchObject({ ok: true, data: { success: true, message: "queued" } });
    expect(net.fetch).toHaveBeenCalledTimes(1);
  });

  it("rejects queue acceptance when the Lua dispatcher heartbeat is stale", async () => {
    vi.mocked(net.fetch)
      .mockResolvedValueOnce(new Response(JSON.stringify({ success: true, message: "OK", resultCode: 0 })))
      .mockResolvedValueOnce(new Response(JSON.stringify(health(0))));

    const result = await sendModCommand(
      "movement/left",
      "unreal",
      {},
      "game-meccha-chameleon",
      "token",
      new Map([["movement/left", "action-1"]]),
      null,
      6096,
    );
    expect(result).toMatchObject({ ok: false, code: "MOD_DISPATCHER_STALE" });
  });

  it("reports a real handler failure when the dispatcher advances but never acks the id", async () => {
    vi.useFakeTimers();
    try {
      let tick = 10;
      vi.mocked(net.fetch).mockImplementation(async (url) => {
        if (String(url).endsWith("/command")) {
          return new Response(JSON.stringify({ success: true, message: "OK", resultCode: 0 }));
        }
        tick += 1;
        return new Response(
          JSON.stringify({
            ...health(Date.now()),
            dispatcher: { ...health(Date.now()).dispatcher!, tick, recentDispatchIds: [] },
          }),
        );
      });

      const promise = sendModCommand(
        "pose/random",
        "unreal",
        {},
        "game-meccha-chameleon",
        "token",
        new Map([["pose/random", "action-1"]]),
        null,
        6096,
      );
      await vi.advanceTimersByTimeAsync(3_500);
      const result = await promise;
      expect(result).toMatchObject({ ok: false, code: "MOD_DISPATCH_NOT_EXECUTED" });
    } finally {
      vi.useRealTimers();
    }
  });

  it("keeps the tick-advance fallback for bridges that omit recentDispatchIds", async () => {
    vi.useFakeTimers();
    try {
      let tick = 10;
      vi.mocked(net.fetch).mockImplementation(async (url) => {
        if (String(url).endsWith("/command")) {
          return new Response(JSON.stringify({ success: true, message: "OK", resultCode: 0 }));
        }
        tick += 1;
        return new Response(
          JSON.stringify({
            ...health(Date.now()),
            dispatcher: { heartbeatMs: Date.now(), tick, consecutiveErrors: 0 },
          }),
        );
      });

      const promise = sendModCommand(
        "pose/random",
        "unreal",
        {},
        "game-meccha-chameleon",
        "token",
        new Map([["pose/random", "action-1"]]),
        null,
        6096,
      );
      await vi.advanceTimersByTimeAsync(3_500);
      const result = await promise;
      expect(result.ok).toBe(true);
    } finally {
      vi.useRealTimers();
    }
  });

  it("surfaces native queue saturation as MOD_QUEUE_FULL without retrying", async () => {
    vi.mocked(net.fetch).mockReset();
    vi.mocked(net.fetch).mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          success: false,
          code: "MOD_QUEUE_FULL",
          message: "Command queue full",
          resultCode: 503,
        }),
        { status: 503 },
      ),
    );

    const result = await sendModCommand(
      "movement/left",
      "unreal",
      {},
      "game-palworld-survival",
      "token",
      new Map([["movement/left", "action-1"]]),
      null,
      6091,
    );
    expect(result).toMatchObject({ ok: false, code: "MOD_QUEUE_FULL" });
    expect(net.fetch).toHaveBeenCalledTimes(1);
  });

  it("blocks Shelves and Sorcery commands before dispatch when the live run is Timed", async () => {
    vi.mocked(net.fetch).mockResolvedValueOnce(
      new Response(JSON.stringify({ eligible: false, gameMode: 1, saveSlot: "S_Sh01_Timed" })),
    );

    const result = await sendModCommand(
      "movement/quick_feet",
      "unreal",
      {},
      "game-shelves-and-sorcery",
      "token",
      new Map([["movement/quick_feet", "action-1"]]),
      null,
      6106,
    );

    expect(result).toMatchObject({ ok: false, code: "MOD_MODE_RESTRICTED" });
    expect(net.fetch).toHaveBeenCalledTimes(1);
    expect(String(vi.mocked(net.fetch).mock.calls[0]?.[0])).toContain("/api/state");
  });

  it("dispatches Shelves and Sorcery commands after a Casual state check", async () => {
    vi.mocked(net.fetch)
      .mockResolvedValueOnce(new Response(JSON.stringify({ eligible: true, gameMode: 0, saveSlot: "S_Sh01_Casual" })))
      .mockResolvedValueOnce(new Response(JSON.stringify({ success: true, message: "OK", resultCode: 0 })));

    const result = await sendModCommand(
      "movement/quick_feet",
      "unreal",
      {},
      "game-shelves-and-sorcery",
      "token",
      new Map([["movement/quick_feet", "action-1"]]),
      null,
      6106,
      false,
    );

    expect(result.ok).toBe(true);
    expect(net.fetch).toHaveBeenCalledTimes(2);
    expect(String(vi.mocked(net.fetch).mock.calls[1]?.[0])).toContain("/api/command");
  });
});

describe("non-JSON answers (epic #1572)", () => {
  beforeEach(() => {
    vi.mocked(net.fetch).mockReset();
  });

  const html = () =>
    new Response("<html>502 Bad Gateway</html>", { status: 502, headers: { "Content-Type": "text/html" } });
  const empty = () => new Response("", { status: 200 });
  const accepted = () => Response.json({ success: true, message: "ok", resultCode: 0 });

  it("reports MOD_NON_JSON, not MOD_UNREACHABLE, when something answers on the port with a non-JSON body", async () => {
    vi.mocked(net.fetch).mockImplementation(async () => html());

    const result = await sendModCommand("player/heal", "unity", {}, "game-x", undefined, undefined, null, 6091, false);

    expect(result).toMatchObject({ ok: false, code: "MOD_NON_JSON" });
    expect(result.ok ? "" : result.message).toContain("HTTP 502");
    // A non-JSON body shares the transient-retry budget: a booting mod may answer junk once and JSON next.
    expect(net.fetch).toHaveBeenCalledTimes(3);
  });

  it("booting mod: an empty body on attempt 1 then JSON on attempt 2 is a success, not a fault", async () => {
    vi.mocked(net.fetch).mockResolvedValueOnce(empty()).mockResolvedValueOnce(accepted());

    const result = await sendModCommand("player/heal", "unity", {}, "game-x", undefined, undefined, null, 6091, false);

    expect(result).toMatchObject({ ok: true, data: { success: true } });
    expect(net.fetch).toHaveBeenCalledTimes(2);
  });

  it("booting mod: a non-JSON page on attempt 1 then JSON on attempt 2 is a success too", async () => {
    vi.mocked(net.fetch).mockResolvedValueOnce(html()).mockResolvedValueOnce(accepted());

    const result = await sendModCommand("player/heal", "unity", {}, "game-x", undefined, undefined, null, 6091, false);

    expect(result).toMatchObject({ ok: true });
    expect(net.fetch).toHaveBeenCalledTimes(2);
  });

  it("an empty body after every retry stays MOD_UNREACHABLE (never MOD_NON_JSON)", async () => {
    vi.mocked(net.fetch).mockImplementation(async () => empty());

    const result = await sendModCommand("player/heal", "unity", {}, "game-x", undefined, undefined, null, 6091, false);

    expect(result).toMatchObject({ ok: false, code: "MOD_UNREACHABLE" });
    expect(net.fetch).toHaveBeenCalledTimes(3);
  });

  it("/init gets the same budget: empty body then JSON initializes", async () => {
    vi.mocked(net.fetch)
      .mockResolvedValueOnce(empty())
      .mockResolvedValueOnce(Response.json({ ok: true, initialized: true }));

    const result = await initMod("unity", "tok", [], 6091);

    expect(result).toMatchObject({ ok: true, data: { initialized: true } });
    expect(net.fetch).toHaveBeenCalledTimes(2);
  });

  it("a body-read timeout is MOD_UNREACHABLE after a single attempt, not MOD_NON_JSON", async () => {
    const abort = new Error("The operation was aborted");
    abort.name = "AbortError";
    vi.mocked(net.fetch).mockResolvedValueOnce({ status: 200, ok: true, text: () => Promise.reject(abort) } as never);

    const result = await sendModCommand("player/heal", "unity", {}, "game-x", undefined, undefined, null, 6091, false);

    expect(result).toMatchObject({ ok: false, code: "MOD_UNREACHABLE" });
    expect(result.ok ? "" : result.message).toContain("aborted");
    expect(net.fetch).toHaveBeenCalledTimes(1);
  });

  it("valid JSON that is not an object still passes through as the response data", async () => {
    vi.mocked(net.fetch).mockResolvedValueOnce(Response.json([1, 2, 3]));

    const result = await sendModCommand("player/heal", "unity", {}, "game-x", undefined, undefined, null, 6091, false);

    expect(result).toEqual({ ok: true, data: [1, 2, 3] });
    expect(net.fetch).toHaveBeenCalledTimes(1);
  });

  it("still reports MOD_UNREACHABLE after retries when nothing answers", async () => {
    vi.mocked(net.fetch).mockRejectedValue(new TypeError("fetch failed"));

    const result = await sendModCommand("player/heal", "unity", {}, "game-x", undefined, undefined, null, 6091, false);

    expect(result).toMatchObject({ ok: false, code: "MOD_UNREACHABLE" });
    expect(net.fetch).toHaveBeenCalledTimes(3);
  });
});
