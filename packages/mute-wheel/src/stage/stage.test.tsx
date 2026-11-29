import {
  DEFAULT_MUTE_WHEEL_CONFIG,
  MUTE_WHEEL_DESIGNS,
  MUTE_WHEEL_THEMES,
  type MuteWheelDesign,
  type MuteWheelLiveFrame,
  type MuteWheelStyle,
  isMuteWheelLuckyDesign,
  muteWheelStageSegments,
} from "@hms/api-contract";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { MuteWheelStage } from "./MuteWheelStage";

/** Frozen frames (a received time far ahead) render one exact moment, like the desktop gallery thumbnails. */
const FROZEN = 1e15;
const base = DEFAULT_MUTE_WHEEL_CONFIG;

type Moment = "spin" | "reveal" | "timer" | "unmuted" | "nothing";

function frame(moment: Moment, demute = false): MuteWheelLiveFrame | null {
  if (moment === "nothing") return null;
  const segments = muteWheelStageSegments(
    demute ? base.demuteSegments : base.muteSegments,
    demute ? base.style.colors.demuteSegments : base.style.colors.segments,
  );
  const spin = {
    id: "s1",
    action: demute ? ("demute" as const) : ("mute" as const),
    segments,
    winner: 3,
    seed: 7,
    durationMs: 1000,
    elapsedMs: moment === "spin" ? 500 : 1000,
    viewer: "@kayla",
  };
  return {
    v: 1,
    seq: 1,
    spin: moment === "spin" || moment === "reveal" ? spin : null,
    result: moment === "unmuted" ? { id: "r", action: "unmute", seconds: 0, label: "Unmuted", ageMs: 0 } : null,
    mute: moment === "unmuted" ? null : { remainingMs: 45_000, totalMs: 60_000 },
    queued: 0,
    sound: { enabled: false, volume: 0 },
  };
}

function render(design: MuteWheelDesign, moment: Moment, over: Partial<MuteWheelStyle> = {}, demute = false): string {
  const style: MuteWheelStyle = { ...base.style, design, ...over };
  return renderToStaticMarkup(
    <MuteWheelStage style={style} frame={frame(moment, demute)} receivedAt={FROZEN} mode="preview" silent />,
  );
}

describe("MuteWheelStage", () => {
  for (const design of MUTE_WHEEL_DESIGNS) {
    it(`${design}: spins, reveals, then leaves only the time box, then says unmuted`, () => {
      expect(render(design, "spin")).toContain('data-phase="spin"');
      const reveal = render(design, "reveal");
      expect(reveal).toContain('data-phase="reveal"');
      expect(reveal).toContain("+45s"); // the winning segment (index 3 of the defaults)
      const timer = render(design, "timer");
      expect(timer).toContain('data-phase="timer"');
      expect(timer).toContain("0:45");
      expect(timer).toContain("mws-timer-layer is-on");
      expect(timer).not.toContain("mws-spin-layer is-on");
      const unmuted = render(design, "unmuted");
      expect(unmuted).toContain('data-phase="unmuted"');
      expect(unmuted).toContain(base.style.text.unmutedLabel);
      expect(render(design, "nothing")).toContain('data-phase="hidden"');
    });
  }

  it("draws the demute wheel with its own title and minus signs", () => {
    const html = render("classic-wheel", "spin", {}, true);
    expect(html).toContain(base.style.text.demuteTitle);
    expect(html).toContain("−10s");
    expect(html).toContain(base.style.text.nothingLabel);
  });

  it("writes the streamer's on-stream words, never built-in English", () => {
    const words = {
      muteTitle: "Stummrad",
      demuteTitle: "Entstummrad",
      mutedLabel: "Stumm",
      unmutedLabel: "Wieder an",
      nothingLabel: "Sicher",
    };
    const style = { text: words };
    expect(render("card-pick", "spin", style)).toContain("Stummrad");
    expect(render("prime-time", "reveal", style)).toContain("Stumm");
    expect(render("time-reel", "timer", style)).toContain("Stumm");
    expect(render("sticker-bomb", "unmuted", style)).toContain("Wieder an");
  });

  it("themes the Lucky-look designs and honours the accent override", () => {
    for (const theme of MUTE_WHEEL_THEMES) {
      const html = render("orbit", "spin", { theme });
      expect(html).toMatch(/data-finish="(foil|neon|chrome)"/);
    }
    expect(render("classic-wheel", "spin", { themeAccent: "#123456" })).toContain("--lk-accent:#123456");
    // The other designs take the streamer's colours instead of a theme.
    const pill = render("mini-pill", "spin", { colors: { ...base.style.colors, accent: "#abcdef" } });
    expect(isMuteWheelLuckyDesign("mini-pill")).toBe(false);
    expect(pill).toContain("--mws-accent:#abcdef");
    expect(pill).not.toMatch(/class="mws-root[^"]*"[^>]*data-finish=/);
  });

  it("hides the viewer when the frame carries none", () => {
    const f = frame("spin");
    if (!f?.spin) throw new Error("fixture");
    const html = renderToStaticMarkup(
      <MuteWheelStage
        style={base.style}
        frame={{ ...f, spin: { ...f.spin, viewer: null } }}
        receivedAt={FROZEN}
        mode="preview"
        silent
      />,
    );
    expect(html).not.toContain("kayla");
    expect(render("classic-wheel", "spin")).toContain("kayla");
  });
});
