import { useMemo, useState, useRef, useEffect, Suspense } from "react";
import { useLiveCapabilities } from "../data/live";
import { useOverlays, useUpdateOverlay } from "../data/overlays";
import { LikesGoalBarPreview } from "./LikesGoalBarPreview";
import { LikesGoalForm } from "./LikesGoalForm";
import { Field } from "./launcher/entry/fields";
import { parseLikesGoalConfig } from "./likes-goal-styles";
import { useT, useLocale } from "@hms/i18n/react";

export const SAVE_DEBOUNCE_MS = 500;
export const SAVED_INDICATOR_MS = 1500;
export const PREVIEW_BOX_WIDTH = 320;

export function goalMilestones(config, count = 6) {
  const base = Math.max(1, config.baseTarget);
  const inc = Math.max(1, config.incrementValue);
  const out = [];
  for (let i = 0; i < count; i++) {
    out.push(config.incrementMode === "double" ? base * 2 ** i : base + i * inc);
  }
  return out;
}

export function LikesGoalEditorView({ overlayId, elementId, onBack }) {
  const t = useT();
  const locale = useLocale();
  const caps = useLiveCapabilities();
  const overlays = useOverlays();
  const updateOverlay = useUpdateOverlay();
  const overlay = useMemo(
    () => (overlays.data ?? []).find((o) => o.id === overlayId) ?? null,
    [overlays.data, overlayId],
  );
  const [config, setConfig] = useState(null);
  const [snapshot, setSnapshot] = useState(null);
  const [notFound, setNotFound] = useState(false);
  const [fill, setFill] = useState(0.67);
  const [celebrateKey, setCelebrateKey] = useState(0);
  const [saveStatus, setSaveStatus] = useState("idle");
  const initializedRef = useRef(false);
  const saveTimerRef = useRef(null);
  const pendingRef = useRef(null);
  useEffect(() => {
    if (initializedRef.current || overlays.isLoading || !overlay) return;
    const index = overlay.elements.findIndex((e) => e.id === elementId && e.type === "like_goal");
    initializedRef.current = true;
    if (index === -1) {
      setNotFound(true);
      return;
    }
    setSnapshot({ elements: overlay.elements, index });
    setConfig(parseLikesGoalConfig(overlay.elements[index].config));
  }, [overlays.isLoading, overlay, elementId]);
  useEffect(() => {
    if (saveStatus !== "saved") return;
    const timer = setTimeout(() => setSaveStatus("idle"), SAVED_INDICATOR_MS);
    return () => clearTimeout(timer);
  }, [saveStatus]);
  const saveConfig = (next) => {
    if (!snapshot) return;
    pendingRef.current = null;
    const elements = snapshot.elements.map((el, i) => ({
      type: el.type,
      x: el.x,
      y: el.y,
      scale: el.scale,
      zIndex: el.zIndex,
      durationMs: el.durationMs,
      config: i === snapshot.index ? JSON.stringify(next) : el.config,
    }));
    setSaveStatus("saving");
    updateOverlay.mutate(
      { id: overlayId, elements },
      { onSuccess: () => setSaveStatus("saved"), onError: () => setSaveStatus("error") },
    );
  };
  const onConfigChange = (next) => {
    setConfig(next);
    pendingRef.current = next;
    if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    saveTimerRef.current = setTimeout(() => saveConfig(next), SAVE_DEBOUNCE_MS);
  };
  const flushRef = useRef(() => {});
  flushRef.current = () => {
    if (saveTimerRef.current) {
      clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }
    if (pendingRef.current) saveConfig(pendingRef.current);
  };
  useEffect(() => () => flushRef.current(), []);
  const backButton = (
    <button type="button" className="btn btn--ghost btn--small" onClick={onBack}>
      {t("← Overlays")}
    </button>
  );
  if (overlays.isLoading || (config === null && !notFound)) {
    return <div style={{ padding: 24, color: "var(--text-secondary)" }}>{t("Loading…")}</div>;
  }
  if (notFound || config === null) {
    return (
      <div style={{ padding: 24, display: "flex", flexDirection: "column", gap: 12, alignItems: "flex-start" }}>
        <span style={{ color: "var(--text-secondary)" }}>{t("This Likes Goal bar no longer exists.")}</span>
        {backButton}
      </div>
    );
  }
  const previewScale = Math.min(1, PREVIEW_BOX_WIDTH / Math.max(1, config.barWidth));
  const milestones = goalMilestones(config);
  return (
    <div
      className="likes-goal-editor-page"
      style={{ display: "flex", flexDirection: "column", gap: 16, height: "100%", minHeight: 0 }}
    >
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
        {backButton}
        <h2 style={{ margin: 0, fontSize: 16, display: "flex", alignItems: "center", gap: 8 }}>
          <span aria-hidden>🎯</span> {t("Likes Goal bar")}
        </h2>
        <div style={{ minWidth: 90, display: "flex", justifyContent: "flex-end" }}>
          {saveStatus !== "idle" && (
            <span
              className={`status-badge ${saveStatus === "saved" ? "status-badge--green" : saveStatus === "error" ? "status-badge--red" : "status-badge--gray"}`}
            >
              {saveStatus === "saving" ? t("Saving…") : saveStatus === "saved" ? t("Saved") : t("Save failed")}
            </span>
          )}
        </div>
      </div>
      <div style={{ display: "flex", gap: 24, flex: 1, minHeight: 0 }}>
        <div className="lg-scroll" style={{ flex: 1, minWidth: 360, overflow: "auto", paddingRight: 8 }}>
          <Suspense fallback={<div style={{ color: "var(--text-tertiary)" }}>{t("Loading…")}</div>}>
            <LikesGoalForm
              draft={config}
              onChange={onConfigChange}
              activeGameId={null}
              onCelebratePreview={() => setCelebrateKey((k) => k + 1)}
            />
          </Suspense>
        </div>
        <div
          className="lg-scroll"
          style={{ width: 380, flexShrink: 0, display: "flex", flexDirection: "column", gap: 14, overflow: "auto" }}
        >
          <section className="lg-card">
            <div className="lg-card-header">
              <span className="lg-card-icon" aria-hidden>
                👁
              </span>
              <span className="lg-card-title">{t("Live preview")}</span>
            </div>
            <div className="lg-card-body" style={{ display: "flex", flexDirection: "column", gap: 14 }}>
              <div className="lg-preview-stage">
                <div style={{ transform: `scale(${previewScale})`, transformOrigin: "center" }}>
                  <LikesGoalBarPreview config={config} fraction={fill} celebrateKey={celebrateKey} />
                </div>
              </div>
              <Field label={t("Preview fill — {percent}%", { percent: Math.round(fill * 100) })}>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={Math.round(fill * 100)}
                  onChange={(e) => setFill(Number(e.target.value) / 100)}
                  style={{ accentColor: "var(--accent)" }}
                />
                <div className="lg-fill-chips" style={{ marginTop: 8 }}>
                  {[0, 25, 50, 75, 100].map((pct) => (
                    <button
                      key={pct}
                      type="button"
                      className={`lg-chip ${Math.round(fill * 100) === pct ? "lg-chip--active" : ""}`}
                      onClick={() => setFill(pct / 100)}
                    >
                      {pct}%
                    </button>
                  ))}
                </div>
              </Field>
              <button
                type="button"
                className="btn btn--secondary btn--small"
                onClick={() => setCelebrateKey((k) => k + 1)}
                disabled={!config.celebrateOnGoal}
                title={
                  config.celebrateOnGoal
                    ? t("Preview the goal-hit pulse")
                    : t("Enable 'Celebrate' to preview the pulse")
                }
                style={{ alignSelf: "flex-start" }}
              >
                {"▶ "}
                {t("Play celebrate")}
              </button>
            </div>
          </section>
          <section className="lg-card">
            <div className="lg-card-header">
              <span className="lg-card-icon lg-card-icon--orange" aria-hidden>
                🪜
              </span>
              <span className="lg-card-title">{t("Goal milestones")}</span>
            </div>
            <div className="lg-card-body" style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              {milestones.map((total, i) => (
                <div
                  key={total}
                  style={{ display: "flex", alignItems: "center", justifyContent: "space-between", fontSize: 13 }}
                >
                  <span style={{ color: "var(--text-secondary)" }}>{t("Goal {n}", { n: i + 1 })}</span>
                  <span style={{ color: "var(--text-primary)", fontVariantNumeric: "tabular-nums" }}>
                    {t("{count} likes", { count: total.toLocaleString(locale) })}
                  </span>
                </div>
              ))}
              <span style={{ fontSize: 11, color: "var(--text-tertiary)", marginTop: 2 }}>
                {t("Cumulative room likes to reach each goal.")}
              </span>
            </div>
          </section>
          <section className="lg-card">
            <div className="lg-card-header">
              <span className="lg-card-icon" aria-hidden>
                💡
              </span>
              <span className="lg-card-title">{t("How it works")}</span>
            </div>
            <div
              className="lg-card-body"
              style={{
                display: "flex",
                flexDirection: "column",
                gap: 8,
                fontSize: 12,
                color: "var(--text-secondary)",
                lineHeight: 1.5,
              }}
            >
              <div>
                <strong style={{ color: "var(--text-primary)" }}>{"{current}"}</strong> {t("= total likes in the room")}{" "}
                {"· "}
                <strong style={{ color: "var(--text-primary)" }}>{"{target}"}</strong> {t("= next goal")}
                {" ·"} <strong style={{ color: "var(--text-primary)" }}>{"{percent}"}</strong> {t("= bar fill")}
              </div>
              <div>{t("The bar fills toward each goal, then escalates to a bigger one.")}</div>
              {caps.roomLikeTotal && (
                <div>{t("Likes come from TikTok's room total — private-account likes count too.")}</div>
              )}
              <div>
                {t(
                  "Enable the trigger to fire a game command on each goal — it only fires while you're live with the chosen game.",
                )}
              </div>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
