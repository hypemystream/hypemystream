import { useState, useEffect, useRef, useLayoutEffect, useCallback } from "react";
import { useLuckyPlayNow, useLuckyQueueState } from "../../data/lucky";
import { usePaymentsEnabled } from "../../data/payments";
import { apiAssetUrl } from "../../lib/api-assets";
import { useOverlayTests } from "../../lib/overlay-tests-pref";
import { PlayIcon } from "../MediaView";
import { QsInlineAlert } from "../launcher/system/InlineStates";
import { LuckyKindIcon } from "./LuckyKindIcon";
import { lockedText, playNowText } from "./LuckyQueuePanel";
import { LuckySwitch } from "./LuckyStylePanel";
import { useT, useTGift } from "@hms/i18n/react";
import { luckyFixtureEntries, composeLuckyPlay } from "@hms/lucky";
import { luckyStageScale, luckyNow, unlockLuckyAudio, LuckyStageStyles, LuckyStage } from "@hms/lucky/stage";

const SAMPLE_VIEWER = "nightowl";
const isLive = (status) =>
  status?.state === "connected" || status?.state === "connecting" || status?.state === "reconnecting";
function prefersReducedMotion() {
  return typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export function LuckyPreview({
  kind,
  gameId,
  gameName,
  items,
  sampleItems = [],
  style,
  playConfig,
  liveStatus,
  liveGameName,
  locked,
  beforePlayNow,
  quiet = false,
}) {
  const t = useT();
  const planNamed = usePaymentsEnabled();
  const tGift = useTGift();
  const playNow = useLuckyPlayNow();
  const [stages, setStages] = useState([]);
  const [soundOn, setSoundOn] = useState(false);
  const [fireEvent, setFireEvent] = useState(true);
  const [overlayOn, setOverlayOn] = useOverlayTests(kind);
  const [result, setResult] = useState(null);
  const [playNowError, setPlayNowError] = useState(null);
  useEffect(() => {
    if (!result && !playNowError) return;
    const timer = window.setTimeout(() => {
      setResult(null);
      setPlayNowError(null);
    }, 6000);
    return () => window.clearTimeout(timer);
  }, [result, playNowError]);
  const counterRef = useRef(0);
  const boxRef = useRef(null);
  const [boxSize, setBoxSize] = useState(320);
  useLayoutEffect(() => {
    const box = boxRef.current;
    if (!box) return;
    const fit = () => {
      const width = box.clientWidth;
      const height = box.clientHeight;
      const side = height > 0 ? Math.min(width, height) : width;
      if (side > 0) setBoxSize(side);
    };
    fit();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(fit);
    observer.observe(box);
    return () => observer.disconnect();
  }, []);
  const scale = luckyStageScale(boxSize, boxSize) || 0.3;
  const styleKey = `${kind}|${style.design}|${style.theme}`;
  const styleKeyRef = useRef(styleKey);
  useEffect(() => {
    if (styleKeyRef.current === styleKey) return;
    styleKeyRef.current = styleKey;
    setStages((current) => current.map((stage) => ({ ...stage, preempted: true })));
  }, [styleKey]);
  const sample = items.length === 0;
  const mountPlay = useCallback((message) => {
    const play = {
      ...message,
      items: message.items.map((item) =>
        item.imageUrl?.startsWith("/") ? { ...item, imageUrl: apiAssetUrl(item.imageUrl) } : item,
      ),
    };
    setStages((current) => [
      ...current.filter((stage) => stage.key !== play.playId).map((stage) => ({ ...stage, preempted: true })),
      { key: play.playId, play, startedAtMs: luckyNow(), preempted: false },
    ]);
  }, []);
  const unlockSound = useCallback(() => {
    if (!style.sound.enabled) return;
    unlockLuckyAudio();
    setSoundOn(true);
  }, [style.sound.enabled]);
  const startPreview = useCallback(() => {
    unlockSound();
    counterRef.current += 1;
    const entries = !sample
      ? items
      : sampleItems.length > 0
        ? sampleItems
        : luckyFixtureEntries(kind === "wheel" ? 8 : 6);
    const composed = composeLuckyPlay({
      playId: `preview-${counterRef.current}`,
      kind,
      profileGameId: gameId ?? "preview",
      style,
      entries,
      randomInt: (max) => Math.floor(Math.random() * max),
      seed: Math.floor(Math.random() * 4294967295),
      pace: 1,
      fireOn: playConfig.fireOn,
      strings: {
        attribution: style.showAttribution
          ? kind === "wheel"
            ? t("Spun by {name}", { name: SAMPLE_VIEWER })
            : t("Drawn by {name}", { name: SAMPLE_VIEWER })
          : null,
        plateTitle: kind === "cards" && !style.title ? t("Picked Card!") : null,
        upNext: null,
      },
      attribution: style.showAttribution
        ? { nickname: SAMPLE_VIEWER, avatarUrl: null, source: "gift", giftName: tGift("Rose"), giftImageUrl: null }
        : null,
      manual: false,
    });
    if (!composed) return;
    mountPlay(composed.message);
  }, [gameId, items, kind, mountPlay, playConfig.fireOn, sample, sampleItems, style, t, tGift, unlockSound]);
  const itemsRef = useRef(items);
  itemsRef.current = items;
  useEffect(() => {
    if (!overlayOn) return;
    return window.api.onLuckyManualPlay((push) => {
      if (push.kind !== kind) return;
      const message = push.message;
      const catalogIds = new Set(message.localize?.catalogItemIds ?? []);
      const labels = new Map(itemsRef.current.map((item) => [item.id, item.label]));
      const who = message.attribution?.nickname;
      mountPlay({
        ...message,
        items: message.items.map((item) =>
          catalogIds.has(item.id) && labels.has(item.id) ? { ...item, label: labels.get(item.id) ?? item.label } : item,
        ),
        strings: {
          ...message.strings,
          attribution:
            message.strings.attribution && who
              ? kind === "wheel"
                ? t("Spun by {name}", { name: who })
                : t("Drawn by {name}", { name: who })
              : message.strings.attribution,
          plateTitle: kind === "cards" && !message.style.title.trim() ? t("Picked Card!") : message.strings.plateTitle,
        },
      });
    });
  }, [overlayOn, kind, mountPlay, t]);
  const onDone = useCallback((key) => {
    setStages((current) => current.filter((stage) => stage.key !== key));
  }, []);
  const live = isLive(liveStatus);
  const liveGameId = live ? (liveStatus?.gameId ?? null) : null;
  const realPlay = live && liveGameId !== null && liveGameId === gameId;
  const animationOnly = live && !realPlay;
  const { data: wheelQueue } = useLuckyQueueState("wheel");
  const { data: cardsQueue } = useLuckyQueueState("cards");
  const testRunning =
    !live &&
    [wheelQueue, cardsQueue].some(
      (queue) => queue?.inFlight?.source === "test" || queue?.queued.some((person) => person.source === "test"),
    );
  const playLabel = overlayOn && realPlay ? t("Play now") : t("Test play");
  const handlePlayNow = async () => {
    if (!gameId) return;
    unlockSound();
    setResult(null);
    setPlayNowError(null);
    try {
      await beforePlayNow();
    } catch {}
    try {
      const outcome = await playNow.mutateAsync({ kind, gameId, fireEvent: animationOnly ? false : fireEvent });
      setResult(outcome);
    } catch (err) {
      setPlayNowError(err instanceof Error && err.message ? err.message : t("Something went wrong"));
    }
  };
  return (
    <div className="lucky-preview">
      <LuckyStageStyles />
      <div className="lucky-preview__stage" ref={boxRef}>
        <div className="lucky-preview__frame" style={{ width: 1080 * scale, height: 1080 * scale }}>
          {stages.map((stage) => (
            <div key={stage.key} className="lucky-preview__layer" style={{ transform: `scale(${scale})` }}>
              <LuckyStage
                play={stage.play}
                startedAtMs={stage.startedAtMs}
                preempted={stage.preempted}
                muted={!soundOn}
                reducedEffects={prefersReducedMotion()}
                preview
                withStyles={false}
                onDone={() => onDone(stage.key)}
              />
            </div>
          ))}
        </div>
        {stages.length === 0 && quiet && (
          <div className="lucky-preview__idle lkq-idle">
            <span className="lkq-idle-mark" aria-hidden="true">
              <LuckyKindIcon kind={kind} />
            </span>
            <span className="lkq-idle-t">{t("Press {button} to see a play here.", { button: playLabel })}</span>
            {sample && !overlayOn && (
              <span className="lucky-preview__idle-sub">{t("It uses sample events until you add some.")}</span>
            )}
          </div>
        )}
        {stages.length === 0 && !quiet && (
          <div className="lucky-preview__idle">
            <span>{t("Press {button} to see a play here.", { button: playLabel })}</span>
            {sample && !overlayOn && (
              <span className="lucky-preview__idle-sub">{t("It uses sample events until you add some.")}</span>
            )}
          </div>
        )}
      </div>
      <div className="lucky-preview__bar">
        <button
          type="button"
          className={quiet ? "lkq-btn lkq-btn--pri" : "btn btn--primary"}
          onClick={() => (overlayOn ? void handlePlayNow() : startPreview())}
          disabled={overlayOn && (!gameId || playNow.isPending || testRunning)}
          title={
            !overlayOn
              ? undefined
              : testRunning
                ? t("A test play is already running.")
                : realPlay
                  ? t("Plays on stream and fires the event in your game.")
                  : t("Plays on your OBS source without a viewer.")
          }
        >
          {quiet && <PlayIcon />}
          {playLabel}
        </button>
        {overlayOn && (
          <label className={`lucky-check${animationOnly ? " lucky-check--disabled" : ""}`}>
            <input
              type="checkbox"
              checked={animationOnly ? false : fireEvent}
              disabled={animationOnly}
              onChange={(e) => setFireEvent(e.target.checked)}
            />
            {t("Fire the event in game")}
          </label>
        )}
      </div>
      <div className="lucky-setting lucky-preview__overlay">
        <div className="lucky-setting__copy">
          <span className="lucky-setting__title">{t("Also show tests on my overlay")}</span>
          <span className="lucky-setting__hint">
            {!overlayOn
              ? t("Tests only play here. Nothing reaches your stream.")
              : realPlay
                ? t("Plays on stream and fires the event in your game.")
                : animationOnly
                  ? t("Plays on your OBS source without a viewer.")
                  : t("Tests play here and on your OBS source. No viewer needed.")}
          </span>
        </div>
        <LuckySwitch checked={overlayOn} onChange={setOverlayOn} label={t("Also show tests on my overlay")} />
      </div>
      {quiet ? (
        <div className="lkq-notes">
          {animationOnly && gameId && (
            <QsInlineAlert
              tone="info"
              title={
                liveGameId === null
                  ? t("You're live without a game. Open {game} to fire in game.", { game: gameName })
                  : liveGameName
                    ? t("You're live on {live}. Switch to {game} to fire in game.", {
                        live: liveGameName,
                        game: gameName,
                      })
                    : t("You're live on another game. Switch to {game} to fire in game.", { game: gameName })
              }
            />
          )}
          {locked && <QsInlineAlert tone="warn" title={lockedText(t, planNamed)} />}
          {(result || playNowError) && (
            <QsInlineAlert
              tone={result?.status === "skipped" || playNowError ? "warn" : "info"}
              title={playNowError ?? (result ? playNowText(result, t, planNamed) : "")}
            />
          )}
        </div>
      ) : (
        <>
          {animationOnly && gameId && (
            <p className="lucky-hint">
              {liveGameId === null
                ? t("You're live without a game. Open {game} to fire in game.", { game: gameName })
                : liveGameName
                  ? t("You're live on {live}. Switch to {game} to fire in game.", {
                      live: liveGameName,
                      game: gameName,
                    })
                  : t("You're live on another game. Switch to {game} to fire in game.", { game: gameName })}
            </p>
          )}
          {locked && <p className="lucky-hint">{lockedText(t, planNamed)}</p>}
          {(result || playNowError) && (
            <p className={`lucky-result${result?.status === "skipped" || playNowError ? " lucky-result--warn" : ""}`}>
              {playNowError ?? (result ? playNowText(result, t, planNamed) : null)}
            </p>
          )}
        </>
      )}
    </div>
  );
}
