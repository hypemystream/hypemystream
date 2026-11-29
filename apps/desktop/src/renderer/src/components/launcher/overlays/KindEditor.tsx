import { useMemo, useCallback, useEffect, useState, useRef } from "react";
import { formatLikeCount } from "../../../../../shared/banner-v2/types";
import { useLuckyAutosave } from "../../../data/lucky";
import { giftOpts } from "../../../data/mappings";
import { useCacheOverlay, patchStreamOverlay } from "../../../data/stream-overlays";
import { withSlots } from "../quiet-game/slots";
import { EditorHeader } from "./EditorHeader";
import { KindStage } from "./KindStage";
import { playOverlaySound, KindSettingsTab, KindDesignTab } from "./KindTabs";
import { useShownStyle, useOverlayAccess } from "./access";
import { OVERLAY_TYPE_META } from "./catalog";
import { OvlIcon } from "./icons";
import {
  kindFamily,
  hasSettingsTab,
  pickSampleGifts,
  sampleKindState,
  withTestGifts,
  SAMPLE_VIEWERS,
} from "./kinds-model";
import { useT, useLocale } from "@hms/i18n/react";
import { STREAM_OVERLAY_SOURCE_SIZE, isStreamOverlayTypeIncluded } from "@hms/stream-overlays";
import { useQuery } from "@tanstack/react-query";

export function KindEditor({ overlay, live, platform, linkBase, art, onStatus, onDeleted, onSelect, initial }) {
  const t = useT();
  const locale = useLocale();
  const cache = useCacheOverlay();
  const type = overlay.type;
  const family = kindFamily(type);
  const meta = OVERLAY_TYPE_META[type];
  const server = useMemo(
    () => ({
      name: overlay.name,
      enabled: overlay.enabled,
      style: overlay.style,
      defaultConfig: overlay.defaultConfig,
    }),
    [overlay.name, overlay.enabled, overlay.style, overlay.defaultConfig],
  );
  const save = useCallback(
    async (value) => {
      const patch = {
        name: value.name.trim() || overlay.name,
        enabled: value.enabled,
        style: value.style,
        defaultConfig: value.defaultConfig,
      };
      cache(await patchStreamOverlay(overlay.id, patch));
    },
    [cache, overlay.id, overlay.name],
  );
  const draft = useLuckyAutosave(server, save);
  const d = draft.draft;
  const shown = useShownStyle(type, d.style);
  const { access, onUpgrade } = useOverlayAccess();
  const style = shown;
  const alertSound = typeof style.sound === "object" ? style.sound : null;
  const config = d.defaultConfig;
  const setStyle = (patch) => draft.setDraft((cur) => ({ ...cur, style: { ...cur.style, ...patch } }));
  const setConfig = (patch) => draft.setDraft((cur) => ({ ...cur, defaultConfig: { ...cur.defaultConfig, ...patch } }));
  const flush = draft.flush;
  useEffect(() => onStatus(draft.status, () => void flush()), [draft.status, flush, onStatus]);
  const [tab, setTab] = useState(initial?.tab === "settings" && hasSettingsTab(type) ? "settings" : "design");
  const [view, setView] = useState("game");
  const testable = family === "coinJar" || family === "giftRain" || family === "balloon" || family === "king";
  const giftsQuery = useQuery({ ...giftOpts.list(platform), enabled: family === "giftSpot" || testable });
  const gifts = useMemo(() => pickSampleGifts(giftsQuery.data ?? []), [giftsQuery.data]);
  const count = family === "leaderList" ? Math.max(1, Math.min(10, config.count ?? 3)) : 1;
  const liveEntry = live.live ? live.overlays[overlay.id] : undefined;
  const liveState = liveEntry ? liveEntry.state : null;
  let state = liveState ?? sampleKindState(type, { count, gifts });
  const [testDrops, setTestDrops] = useState(0);
  if (testable && !liveState && testDrops > 0) {
    state = withTestGifts(type, state, testDrops, { popRoses: config.popRoses ?? 30 });
  }
  if (family === "leaderList" && "entries" in state) {
    state = { ...state, slots: count, entries: state.entries.slice(0, count) };
  }
  const [alert, setAlert] = useState(null);
  const alertTimer = useRef(null);
  const displaySeconds = style.displaySeconds ?? 5;
  const play = useCallback(
    (viewer) => {
      setAlert((cur) => ({ key: (cur?.key ?? 0) + 1, viewer }));
      if (alertTimer.current) clearTimeout(alertTimer.current);
      alertTimer.current = setTimeout(() => setAlert(null), displaySeconds * 1000 + 500);
    },
    [displaySeconds],
  );
  useEffect(() => () => void (alertTimer.current && clearTimeout(alertTimer.current)), []);
  const sourceSize = STREAM_OVERLAY_SOURCE_SIZE;
  const n = (v) => formatLikeCount(v, locale);
  const isLive = liveState !== null;
  const b = (text2) => <b>{text2}</b>;
  let summary;
  let small;
  let headerMeta;
  switch (family) {
    case "alert": {
      const followers = liveState && "seq" in liveState ? liveState.seq : 0;
      summary = isLive
        ? withSlots(t("{n} new followers this stream"), { n: b(n(followers)) })
        : withSlots(t("Each new follower shows for {n} seconds"), { n: b(displaySeconds) });
      small = alertSound
        ? t("One at a time, with {sound}.", { sound: alertSound.name })
        : t("One at a time, so they never overlap.");
      headerMeta = alertSound
        ? t("{n} s each · with sound", { n: displaySeconds })
        : t("{n} s each · no sound", { n: displaySeconds });
      break;
    }
    case "coinJar": {
      const dropped = liveState && "seq" in liveState ? liveState.seq : 0;
      summary = isLive
        ? withSlots(t("{n} gifts in the jar this stream"), { n: b(n(dropped)) })
        : t("Every gift drops in as its own picture");
      small = t("Bigger gifts are bigger. When it's full it overflows down the sides.");
      headerMeta = style.sound === false ? t("Starts empty each stream · no sound") : t("Starts empty each stream");
      break;
    }
    case "giftRain": {
      const fallen = liveState && "seq" in liveState ? liveState.seq : 0;
      summary = isLive
        ? withSlots(t("{n} gifts rained down this stream"), { n: b(n(fallen)) })
        : t("Every gift falls as its own picture");
      small = t("Bigger gifts are bigger. Gifts of 1,000 coins and up bring a golden shower.");
      headerMeta = t("Rains each new gift");
      break;
    }
    case "balloon": {
      const balloon = state;
      const size = config.popRoses ?? 30;
      summary = isLive
        ? withSlots(t("{n} balloons popped this stream"), { n: b(n(balloon.pops)) })
        : withSlots(t("Pops after about {n} Roses"), { n: b(n(size)) });
      small =
        config.likes === false ? t("Bigger gifts add more air.") : t("Bigger gifts add more air. Likes help too.");
      headerMeta = t("About {n} Roses to pop", { n: size });
      break;
    }
    case "king": {
      const king = state.king;
      summary = king
        ? withSlots(t("{name} wears the crown with {n} coins"), { name: b(king.viewer.name), n: b(n(king.score)) })
        : t("No king yet this stream");
      small = t("Out-gift the king to steal the crown. Starts over when you go LIVE.");
      headerMeta = t("This stream");
      break;
    }
    case "leader":
    case "leaderList": {
      const likes = type === "top_liker" || type === "top_likers";
      const top = state.entries[0];
      summary = top
        ? withSlots(likes ? t("{name} leads with {n} likes") : t("{name} leads with {n} coins"), {
            name: b(top.viewer.name),
            n: b(n(top.value)),
          })
        : likes
          ? t("No likes yet this stream")
          : t("No gifts yet this stream");
      small = config.keepForDay
        ? t("Today's streams count, kept between streams.")
        : t("Counts this stream. It starts over when you go LIVE.");
      headerMeta =
        family === "leaderList"
          ? config.keepForDay
            ? t("Top {n} · today", { n: count })
            : t("Top {n} · this stream", { n: count })
          : config.keepForDay
            ? t("Today")
            : t("This stream");
      break;
    }
    case "giftSpot": {
      const spot = state;
      if (type === "top_gift") {
        summary = spot.gift
          ? withSlots(t("{gift} from {name}, worth {n} coins"), {
              gift: b(spot.gift.name),
              name: spot.viewer?.name ?? "",
              n: b(n(spot.gift.value)),
            })
          : t("No gifts yet this stream");
        small = t("Only a bigger gift replaces it.");
        headerMeta = config.keepForDay ? t("Biggest gift today") : t("Biggest gift this stream");
      } else if (type === "top_streak") {
        summary = spot.gift
          ? withSlots(t("{name} sent {gift} x{n}"), {
              name: b(spot.viewer?.name ?? ""),
              gift: spot.gift.name,
              n: b(n(spot.gift.count)),
            })
          : t("No gifts yet this stream");
        small = t("The biggest gift combo this stream.");
        headerMeta = t("Biggest combo this stream");
      } else {
        summary = spot.gift
          ? withSlots(t("{name} sent {gift}"), { name: b(spot.viewer?.name ?? ""), gift: spot.gift.name })
          : t("No gifts yet this stream");
        small = t("Changes with every new gift.");
        headerMeta = t("The newest gift");
      }
      break;
    }
    default: {
      const viewer = "viewer" in state ? state.viewer : null;
      summary = viewer ? withSlots(t("Now showing {name}"), { name: b(viewer.name) }) : t("Nobody yet this stream");
      small =
        type === "last_follower"
          ? t("Changes with every new follower.")
          : type === "last_sharer"
            ? t("Changes with every share.")
            : t("Changes as viewers tap.");
      headerMeta = t("Starts over each stream");
    }
  }
  const sourceLabel = isLive ? t("Live this stream") : t("Preview with sample names");
  const typeLocked = overlay.locked && !isStreamOverlayTypeIncluded(type, access);
  const hiddenNote = typeLocked
    ? onUpgrade
      ? t("{name} isn't included in your plan, so it's hidden on stream. Upgrade to show it again.", {
          name: t(meta.name),
        })
      : t("{name} isn't available on your account, so it's hidden on stream.", { name: t(meta.name) })
    : overlay.locked
      ? onUpgrade
        ? t(
            "This overlay is past your plan's limit of {n}, so it's hidden on stream. Upgrade, or delete another overlay.",
            { n: access.maxOverlays },
          )
        : t("This overlay is past your limit of {n}, so it's hidden on stream. Delete another overlay to show it.", {
            n: access.maxOverlays,
          })
      : !d.enabled
        ? t("This overlay is off, so it's hidden on stream.")
        : null;
  const action =
    testable && !isLive ? (
      <>
        <span>{t("Try it on the preview")}</span>
        <button type="button" className="ovl-btn ovl-btn-sec" onClick={() => setTestDrops((n2) => n2 + 1)}>
          <OvlIcon name="gift" size={15} />
          {family === "coinJar" ? t("Drop a test gift") : t("Send a test gift")}
        </button>
      </>
    ) : family === "alert" ? (
      <>
        <span>{t("Try it on the preview")}</span>
        <button
          type="button"
          className="ovl-btn ovl-btn-sec"
          onClick={() => {
            const pick2 = SAMPLE_VIEWERS[(alert?.key ?? 0) % SAMPLE_VIEWERS.length] ?? SAMPLE_VIEWERS[0];
            if (pick2) play(pick2);
            playOverlaySound(alertSound, style.volume ?? 80);
          }}
        >
          <OvlIcon name="play" size={15} />
          {t("Play a test alert")}
        </button>
      </>
    ) : undefined;
  return (
    <EditorHeader
      overlayId={overlay.id}
      name={d.name}
      fallbackName={overlay.name}
      onName={(name) => draft.setDraft((cur) => ({ ...cur, name }))}
      enabled={d.enabled}
      onEnabled={(enabled) => draft.setDraft((cur) => ({ ...cur, enabled }))}
      icon={meta.icon}
      typeName={t(meta.name)}
      meta={headerMeta}
      linkBase={linkBase}
      sourceSize={sourceSize}
      onDeleted={onDeleted}
      onSelect={onSelect}
      initialGuide={initial?.guide}
    >
      <div className="ovl-ebody">
        <KindStage
          type={type}
          style={shown}
          state={state}
          live={isLive}
          art={art}
          view={view}
          onView={setView}
          sourceSize={sourceSize}
          sourceLabel={sourceLabel}
          hiddenNote={hiddenNote}
          summary={summary}
          summarySmall={small}
          icon={meta.icon}
          action={action}
          alert={family === "alert" ? alert : null}
        />
        <div className="ovl-setcol">
          <div className="ovl-stabs" role="tablist" aria-label={t("Settings")}>
            <button
              type="button"
              role="tab"
              className="ovl-stab"
              aria-selected={tab === "design"}
              onClick={() => setTab("design")}
            >
              <OvlIcon name="wand" size={16} />
              {t("Design")}
            </button>
            {hasSettingsTab(type) && (
              <button
                type="button"
                role="tab"
                className="ovl-stab"
                aria-selected={tab === "settings"}
                onClick={() => setTab("settings")}
              >
                <OvlIcon name={family === "alert" ? "clock" : "flag"} size={16} />
                {t("Settings")}
              </button>
            )}
          </div>
          {tab === "settings" && hasSettingsTab(type) ? (
            <KindSettingsTab type={type} style={style} onStyle={setStyle} config={config} onConfig={setConfig} />
          ) : (
            <KindDesignTab type={type} family={family} style={style} onChange={setStyle} state={state} art={art} />
          )}
        </div>
      </div>
    </EditorHeader>
  );
}
