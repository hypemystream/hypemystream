import { describe, expect, it } from "vitest";
import { followerAlertsToQueue } from "./designs/kinds";
import { STREAM_OVERLAY_REGISTRY, isStaleFollowerAlertState, sanitizeFollowerAlertLiveState } from "./index";

const recent = (from: number, to: number) =>
  Array.from({ length: to - from + 1 }, (_, i) => ({ seq: from + i, viewer: { name: `V${from + i}`, avatar: null } }));

describe("follower alert queue (the OBS page)", () => {
  it("plays each new alert once, in order, within a LIVE", () => {
    const first = followerAlertsToQueue({ stream: "s1", queued: 0 }, { stream: "s1", seq: 2, recent: recent(1, 2) });
    expect(first.items.map((a) => a.seq)).toEqual([1, 2]);
    const again = followerAlertsToQueue(first, { stream: "s1", seq: 3, recent: recent(1, 3) });
    expect(again.items.map((a) => a.seq)).toEqual([3]);
  });

  it("ignores a late push from the same LIVE (lower seq) instead of replaying everything", () => {
    const late = followerAlertsToQueue({ stream: "s1", queued: 7 }, { stream: "s1", seq: 6, recent: recent(2, 6) });
    expect(late).toEqual({ stream: "s1", queued: 7, items: [] });
  });

  it("after the server restarted (an empty state), plays only the newest alert, not the backlog", () => {
    const reset = followerAlertsToQueue({ stream: "s1", queued: 9 }, { stream: "", seq: 0, recent: [] });
    expect(reset.items).toEqual([]);
    const next = followerAlertsToQueue(reset, { stream: "s1", seq: 10, recent: recent(6, 10) });
    expect(next.items.map((a) => a.seq)).toEqual([10]);
  });

  it("a new Go LIVE (its first push is seq 0) plays its first follower", () => {
    const start = followerAlertsToQueue({ stream: "s1", queued: 9 }, { stream: "s2", seq: 0, recent: [] });
    const first = followerAlertsToQueue(start, { stream: "s2", seq: 1, recent: recent(1, 1) });
    expect(first.items.map((a) => a.seq)).toEqual([1]);
  });

  it("an older desktop (no stream id): a lower seq is a new stream, as before", () => {
    const next = followerAlertsToQueue({ stream: "", queued: 9 }, { seq: 1, recent: recent(1, 1) });
    expect(next.items.map((a) => a.seq)).toEqual([1]);
  });
});

describe("follower alert pushes (the server)", () => {
  it("keeps the stream id and calls an older push of the same LIVE stale", () => {
    expect(sanitizeFollowerAlertLiveState({ stream: "s1", seq: 1, recent: [] })?.stream).toBe("s1");
    expect(isStaleFollowerAlertState({ stream: "s1", seq: 5 }, { stream: "s1", seq: 4 })).toBe(true);
    expect(isStaleFollowerAlertState({ stream: "s1", seq: 5 }, { stream: "s2", seq: 0 })).toBe(false);
    expect(isStaleFollowerAlertState({ stream: "", seq: 5 }, { stream: "", seq: 0 })).toBe(false);
    expect(isStaleFollowerAlertState(null, { stream: "s1", seq: 0 })).toBe(false);
  });
});

describe("goal defaults per type", () => {
  it("a missing goal falls back to the type's own default, not the like goal's 1,000", () => {
    expect(STREAM_OVERLAY_REGISTRY.follower_goal.sanitizeDefaultConfig({}).goal).toBe(50);
    expect(STREAM_OVERLAY_REGISTRY.share_goal.sanitizeGameConfig({}).goal).toBe(50);
    expect(STREAM_OVERLAY_REGISTRY.coin_goal.sanitizeDefaultConfig({ goal: "x" }).goal).toBe(10_000);
    expect(STREAM_OVERLAY_REGISTRY.like_goal.sanitizeDefaultConfig({}).goal).toBe(1_000);
    expect(STREAM_OVERLAY_REGISTRY.follower_goal.sanitizeDefaultConfig({ goal: 10 }).goal).toBe(10);
  });
});
