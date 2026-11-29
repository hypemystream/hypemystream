import "./assets/index-Cm20SJea.css";
import { initI18n } from "@hms/i18n";
import { LUCKY_STAGE_SIZE } from "@hms/lucky";
import { LuckyStage, LuckyStageStyles, luckyStageScale } from "@hms/lucky/stage";
import { MuteWheelStage } from "@hms/mute-wheel/stage";
import { StreamOverlayStyles, StreamOverlayView, useRollingLikeGoal } from "@hms/stream-overlays/designs";
import { useEffect, useMemo, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { bannerSceneSize } from "../../shared/banner-v2/state";
import { effectiveBannerLayout } from "../../shared/banner-v2/types";
import { BannerOverlayStageV2 } from "./components/BannerOverlayStageV2";

initI18n("en", false);

const OBS_CSS = `
  html, body, #root { background: transparent !important; }
  .obs-view { position: relative; width: 100%; height: 100%; overflow: hidden; background: transparent; }
  .obs-center { width: 100%; height: 100%; display: flex; align-items: center; justify-content: center; }
  .obs-lucky { position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; }
  .obs-lucky > div { flex: 0 0 auto; }
  .obs-banner { width: 100%; height: 100%; display: flex; align-items: center; justify-content: center; }
  .obs-banner > * { width: 100%; min-width: 0; }
  .obs-error { box-sizing: border-box; padding: 20px; color: #fff; background: rgba(20, 21, 24, .9); font: 14px/1.5 system-ui, sans-serif; }
`;

function useSnapshot() {
  const [result, setResult] = useState({ snapshot: null, error: null });
  useEffect(() => {
    let active = true;
    let timer: ReturnType<typeof window.setTimeout> | undefined;
    const load = async () => {
      try {
        const response = await fetch(`${location.pathname}/state`, { cache: "no-store" });
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || `Overlay returned HTTP ${response.status}`);
        if (active) setResult({ snapshot: data, error: null });
      } catch (error) {
        if (active)
          setResult((current) => ({ ...current, error: error instanceof Error ? error.message : String(error) }));
      } finally {
        if (active) timer = window.setTimeout(load, 200);
      }
    };
    void load();
    return () => {
      active = false;
      if (timer) window.clearTimeout(timer);
    };
  }, []);
  return result;
}

function playAudio(sound, scale = 1) {
  if (!sound?.url) return;
  const audio = new Audio(sound.url);
  audio.volume = Math.max(0, Math.min(1, ((sound.volume ?? 80) / 100) * scale));
  void audio.play().catch(() => {});
}

function StreamObs({ snapshot }) {
  const rolling = useRollingLikeGoal(snapshot.state);
  const isGoal = ["like_goal", "share_goal", "follower_goal", "coin_goal"].includes(snapshot.type);
  const state = isGoal ? rolling : snapshot.state;
  const previousCompletion = useRef(snapshot.completion);
  useEffect(() => {
    if (snapshot.completion > previousCompletion.current)
      playAudio(snapshot.style.sound, (snapshot.style.volume ?? 80) / 80);
    previousCompletion.current = snapshot.completion;
  }, [snapshot.completion, snapshot.style]);
  if (!state.visible) return null;
  return (
    <div className="obs-view" data-overlay={snapshot.type}>
      <StreamOverlayStyles />
      <StreamOverlayView
        type={snapshot.type}
        style={snapshot.style}
        state={state}
        locale="en"
        celebrateKey={snapshot.completion}
        skipExistingAlerts
        onAlert={() => playAudio(snapshot.style.sound, (snapshot.style.volume ?? 80) / 100)}
      />
    </div>
  );
}

function LuckyObs({ snapshot }) {
  const [done, setDone] = useState([]);
  const anchors = useRef(new Map());
  const playId = snapshot.play?.playId ?? null;
  useEffect(() => {
    setDone((current) => current.filter((id) => id !== playId));
  }, [playId]);
  if (!snapshot.play || done.includes(snapshot.play.playId)) return null;
  const play = snapshot.play;
  const canceled = snapshot.canceledPlayIds.some((item) => item.playId === play.playId);
  if (!anchors.current.has(play.playId)) {
    anchors.current.set(play.playId, performance.now() - Math.max(0, Date.now() - snapshot.sentAtMs));
  }
  const fit = luckyStageScale(window.innerWidth, window.innerHeight);
  const scaled = LUCKY_STAGE_SIZE * fit;
  return (
    <div className="obs-lucky">
      <LuckyStageStyles />
      <div
        style={{
          position: "absolute",
          left: (window.innerWidth - scaled) / 2,
          top: (window.innerHeight - scaled) / 2,
          width: LUCKY_STAGE_SIZE,
          height: LUCKY_STAGE_SIZE,
          transform: `scale(${fit})`,
          transformOrigin: "top left",
        }}
      >
        <LuckyStage
          key={play.playId}
          play={play}
          startedAtMs={anchors.current.get(play.playId)}
          preempted={canceled}
          onDone={(id) => setDone((current) => [...current, id])}
          withStyles={false}
        />
      </div>
    </div>
  );
}

function MuteObs({ snapshot }) {
  if (!snapshot.frame) return null;
  return <MuteWheelStage style={snapshot.style} frame={snapshot.frame} receivedAt={performance.now()} mode="obs" />;
}

function BannerObs({ snapshot }) {
  const [scene, setScene] = useState(0);
  const style = snapshot.style;
  const layout = effectiveBannerLayout(style.layout);
  const perPage = bannerSceneSize(style);
  const pages = useMemo(() => {
    if (layout === "carousel") return [snapshot.items];
    const chunks = [];
    for (let index = 0; index < snapshot.items.length; index += perPage)
      chunks.push(snapshot.items.slice(index, index + perPage));
    return chunks;
  }, [layout, perPage, snapshot.items]);
  useEffect(() => {
    setScene(0);
    if (pages.length < 2 || layout === "carousel") return;
    const timer = window.setInterval(
      () => setScene((current) => (current + 1) % pages.length),
      Math.max(3, style.sceneDuration) * 1000,
    );
    return () => window.clearInterval(timer);
  }, [layout, pages.length, style.sceneDuration]);
  if (!snapshot.enabled || pages.length === 0) return null;
  return (
    <div className="obs-banner">
      <BannerOverlayStageV2
        style={style}
        items={pages[scene % pages.length] ?? []}
        emptyLabel=""
        fired={snapshot.fired}
      />
    </div>
  );
}

function ObsApp() {
  const { snapshot, error } = useSnapshot();
  if (error) return <div className="obs-error">{error}</div>;
  if (!snapshot) return null;
  if (snapshot.family === "stream") return <StreamObs snapshot={snapshot} />;
  if (snapshot.family === "lucky") return <LuckyObs snapshot={snapshot} />;
  if (snapshot.family === "mute-wheel") return <MuteObs snapshot={snapshot} />;
  if (snapshot.family === "banner") return <BannerObs snapshot={snapshot} />;
  return <div className="obs-error">Unknown overlay type</div>;
}

createRoot(document.getElementById("root")).render(
  <>
    <style>{OBS_CSS}</style>
    <ObsApp />
  </>,
);
