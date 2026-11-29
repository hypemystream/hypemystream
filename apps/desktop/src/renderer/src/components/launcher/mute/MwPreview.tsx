import { useRef, useEffect, useState } from "react";
import { ProFeatureOverlay } from "../ProFeature";
import { MwIcon } from "./MwIcons";
import { formatClock } from "./mute-model";
import { MUTE_WHEEL_SOURCE_SIZE } from "@hms/api-contract";
import { useT } from "@hms/i18n/react";
import { useMuteWheelSimulator, MuteWheelStage } from "@hms/mute-wheel/stage";

const onScreen = (frame) => frame !== null && (frame.spin !== null || frame.result !== null || frame.mute !== null);

export function MwPreview({ config, live, locked, enabled, overlay, onControl, onUpgrade }) {
  const t = useT();
  const sim = useMuteWheelSimulator(config);
  const { width, height } = MUTE_WHEEL_SOURCE_SIZE;
  const frameStyle = { "--qmu-ar": `${width / height}` };
  const canOverlay = overlay !== undefined && enabled && !locked;
  const mode = !canOverlay || !overlay.on ? "local" : live?.live ? "live" : "overlay";
  const overlayRef = useRef(overlay);
  overlayRef.current = overlay;
  const sent = useRef(false);
  const seenFrame = useRef(sim.frame);
  const resetSim = sim.reset;
  const lastMode = useRef(mode);
  useEffect(() => {
    if (lastMode.current === mode) return;
    lastMode.current = mode;
    resetSim();
  }, [mode, resetSim]);
  const simFrame = sim.frame;
  useEffect(() => {
    const fresh = simFrame !== seenFrame.current;
    seenFrame.current = simFrame;
    const relay = overlayRef.current;
    if (!relay) return;
    if (mode !== "overlay") {
      if (sent.current) relay.sendFrame(null);
      sent.current = false;
      return;
    }
    if (!fresh) return;
    if (onScreen(simFrame)) {
      sent.current = true;
      relay.sendFrame(simFrame);
    } else if (sent.current) {
      sent.current = false;
      relay.sendFrame(null);
    }
  }, [mode, simFrame]);
  useEffect(
    () => () => {
      if (sent.current) overlayRef.current?.sendFrame(null);
      sent.current = false;
    },
    [],
  );
  const run = (action) => {
    if (mode === "live") {
      overlay?.spin(action);
      return;
    }
    const viewer = action === "unmute" ? null : t("Viewer");
    if (mode === "local" || !overlay) {
      sim.trigger(action, viewer);
      return;
    }
    overlay
      .prepare()
      .catch(() => {})
      .then(() => sim.trigger(action, viewer));
  };
  const mirrored = mode === "live" ? (overlay?.liveFrame ?? null) : null;
  const frame = mode === "live" ? (mirrored?.frame ?? null) : sim.frame;
  const receivedAt = mode === "live" ? (mirrored?.receivedAt ?? 0) : sim.receivedAt;
  const idle = mode === "live" ? !onScreen(frame) : !sim.frame;
  return (
    <section className="qmu-pnl qmu-prev" aria-label={t("Preview")}>
      <div className="qmu-canvas">
        <div className="qmu-frame" style={frameStyle}>
          <MuteWheelStage
            style={config.style}
            frame={frame}
            receivedAt={receivedAt}
            mode="preview"
            className="qmu-stage"
          />
          {idle && (
            <p className="qmu-idle">
              <span>{t("Nothing on stream right now.")}</span>
              {mode !== "live" && <span>{t("Press a Test button to see a spin here.")}</span>}
            </p>
          )}
        </div>
        <span className="qmu-size ql-num">
          {width}
          {" × "}
          {height}
        </span>
        {locked && <ProFeatureOverlay name={t("Mute Wheel")} onUpgrade={onUpgrade} />}
      </div>
      <div className="qmu-tests">
        <button type="button" className="qmu-btn qmu-btn--pri" onClick={() => run("mute")}>
          <MwIcon name="play" className="qmu-i--fill" />
          {mode === "live" ? t("Spin mute wheel") : t("Test mute spin")}
        </button>
        <button type="button" className="qmu-btn qmu-btn--sec" onClick={() => run("demute")}>
          {mode === "live" ? t("Spin demute wheel") : t("Test demute spin")}
        </button>
        <button type="button" className="qmu-btn qmu-btn--sec" onClick={() => run("unmute")}>
          {mode === "live" ? t("Full unmute") : t("Test full unmute")}
        </button>
        {mode !== "live" && (
          <button
            type="button"
            className="qmu-btn qmu-btn--ghost"
            onClick={sim.reset}
            disabled={!sim.frame && !sim.busy}
            title={t("Stop the test and clear its timer")}
          >
            {t("Reset")}
          </button>
        )}
      </div>
      {overlay ? (
        <div className={`qmu-ovl${mode === "live" ? " is-warn" : mode === "overlay" ? " is-on" : ""}`}>
          <span className="qmu-ovl-t">
            <span id="qmu-ovl-label" className="qmu-ovl-h">
              {t("Also show tests on my overlay")}
            </span>
            <span className="qmu-ovl-d">
              {mode === "live"
                ? t("You're live. These are real spins: viewers see them and the mute timer runs.")
                : mode === "overlay"
                  ? t("Tests play here and on your OBS source. No viewer needed.")
                  : !locked && !enabled
                    ? t("Turn Mute Wheel on to show tests on your overlay.")
                    : t("Tests only play here. Nothing reaches your stream.")}
            </span>
          </span>
          <button
            type="button"
            className="qmu-tg"
            role="switch"
            aria-checked={canOverlay && overlay.on}
            aria-labelledby="qmu-ovl-label"
            disabled={!canOverlay}
            onClick={() => overlay.onChange(!overlay.on)}
          />
        </div>
      ) : (
        <p className="qmu-ovl-d qmu-ovl-only">{t("Tests only play here. Nothing reaches your stream.")}</p>
      )}
      <p className="qmu-mutenote">
        <MwIcon name="mic" />
        <span>
          {t(
            "The Mute Wheel shows the timer on stream — it doesn't mute your microphone. Mute your own mic when it lands.",
          )}
        </span>
      </p>
      <LiveStrip live={live} locked={locked} planNamed={onUpgrade !== undefined} onControl={onControl} />
    </section>
  );
}

function useAgedRemaining(live) {
  const [now2, setNow] = useState(() => Date.now());
  const running = !!live && live.muteRemainingMs > 0;
  useEffect(() => {
    if (!running) return;
    const timer = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(timer);
  }, [running]);
  if (!live || live.muteRemainingMs <= 0) return 0;
  return Math.max(0, live.muteRemainingMs - Math.max(0, now2 - live.at));
}
function LiveStrip({ live, locked, planNamed, onControl }) {
  const t = useT();
  const remaining = useAgedRemaining(live);
  if (locked) {
    return (
      <div className="qmu-live">
        <span className="qmu-dot" aria-hidden="true" />
        <span className="qmu-live-w">
          {planNamed
            ? t("Locked on your plan: viewers can't spin it on stream.")
            : t("Not available yet: viewers can't spin it on stream.")}
        </span>
      </div>
    );
  }
  if (!live?.live) {
    return (
      <div className="qmu-live">
        <span className="qmu-dot" aria-hidden="true" />
        <span className="qmu-live-w">{t("Not live. Your triggers spin the wheel while you're LIVE.")}</span>
      </div>
    );
  }
  const word =
    live.status === "disabled"
      ? t("Live · Mute Wheel is off")
      : live.status === "unavailable"
        ? t("Live · settings didn't load, retrying")
        : live.status === "locked"
          ? planNamed
            ? t("Live · locked on your plan")
            : t("Live · not available yet")
          : live.spinning === "mute"
            ? t("Live · mute wheel spinning")
            : live.spinning === "demute"
              ? t("Live · demute wheel spinning")
              : remaining > 0
                ? t("Live · you're muted")
                : t("Live · ready");
  const total = Math.max(live.muteTotalMs, remaining);
  const pct = total > 0 ? Math.min(100, (remaining / total) * 100) : 0;
  return (
    <div className="qmu-live is-live">
      <span className="qmu-dot is-on" aria-hidden="true" />
      <span className="qmu-live-w">{word}</span>
      {remaining > 0 && (
        <span className="qmu-clock" aria-label={t("Muted for {time}", { time: formatClock(remaining) })}>
          <span className="qmu-clock-t ql-num">{formatClock(remaining)}</span>
          <span className="qmu-clock-bar" aria-hidden="true">
            <i style={{ width: `${pct}%` }} />
          </span>
        </span>
      )}
      {live.queued > 0 && <span className="qmu-chip">{t("{count} waiting", { count: live.queued })}</span>}
      <span className="qmu-sp" />
      <button
        type="button"
        className="qmu-btn qmu-btn--sec qmu-btn--sm"
        onClick={() => onControl("clear-queue")}
        disabled={live.queued === 0}
      >
        {t("Clear queue")}
      </button>
      <button
        type="button"
        className="qmu-btn qmu-btn--sec qmu-btn--sm"
        onClick={() => onControl("unmute")}
        disabled={remaining <= 0}
      >
        {t("Unmute now")}
      </button>
    </div>
  );
}
