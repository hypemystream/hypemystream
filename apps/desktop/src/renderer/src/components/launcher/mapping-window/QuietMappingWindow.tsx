import { useMemo, useState, useCallback, useRef, useEffect, useLayoutEffect } from "react";
import { createPortal } from "react-dom";
import { bannerItemsV2Of, bannerStyleV2Of } from "../../../../../shared/banner-v2/state";
import {
  useUpdateBannerMappingOverride,
  useBannerOverlayQuery,
  useBannerOverlayGameStateQuery,
} from "../../../data/banner-overlays";
import { useFeatureFlag } from "../../../data/feature-flags";
import { LIVE_CAPABILITIES, isTriggerSupported } from "../../../data/live";
import { useGameCommands, useGifts, useCreateTriggerMapping, useUpdateTriggerMapping } from "../../../data/mappings";
import { useUserAudio } from "../../../data/media";
import { useSoundOverlapSettings } from "../../../data/sound-overlap";
import { Art, squareArt } from "../art";
import { useTriggerName } from "../quiet-game/GiftEventsPanel";
import { QgConfirm } from "../quiet-game/QgPopover";
import { BannerRail } from "./BannerRail";
import { KeysEditor, EventEditor } from "./EventEditor";
import { MwIcon } from "./MwIcons";
import { Sentence } from "./Sentence";
import { SoundEditor } from "./SoundEditor";
import { TriggerEditor } from "./TriggerEditor";
import { Switch } from "./controls";
import { previewContext, fullStyle } from "./designs";
import {
  draftFromMapping,
  newMappingDraft,
  parseKeys,
  buildMappingPayload,
  changedKeys,
  isBannerTrigger,
  bannerPatch,
  triggerUses,
  normalizeParams,
  commandDefaults,
  saveGiftEvent,
  poolPatch,
  startPool,
} from "./draft";
import { translateCatalog } from "@hms/i18n";
import { useT, useTCatalog, useLocale } from "@hms/i18n/react";
import { useQueryClient } from "@tanstack/react-query";

const paneOf = (s2) => (s2 === "audio" ? "sound" : s2);
const sectionOf = (p) => (p === "sound" ? "audio" : p);
const TRIGGER_ORDER = ["gift", "like", "follower", "share", "chat_command", "subscribe"];
const PLATFORM_NAMES = {
  tiktok: "TikTok",
  youtube: "YouTube",
  twitch: "Twitch",
  kick: "Kick",
};
const CHANGE_LABELS = {
  trigger: "trigger",
  giftId: "gift",
  likesRequired: "likes",
  chatCommand: "command",
  cooldownMs: "cooldown",
  userCooldownMs: "viewer cooldown",
  subscribersOnly: "super fans only",
  commandId: "event",
  commandParams: "event settings",
  keyboardKeys: "keys",
  keyboardDurationMs: "hold time",
  recurrence: "timing",
  delayMs: "timing",
  audioUploadId: "sound",
  volume: "volume",
  priority: "priority",
  repeatSoundOnCombo: "repeat on combo",
  eventPool: "random events",
  enabled: "on / off",
};
const FOCUSABLE =
  'button:not(:disabled), [href], input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex="-1"])';

export function QuietMappingWindow({
  game: game2,
  platform: pagePlatform,
  target,
  mappings,
  onNavigate,
  onDelete,
  onOpenBannerEditor,
  planCap = null,
  onSeePlans = null,
  onTestEvent,
  onClose,
}) {
  const t2 = useT();
  const tCatalog = useTCatalog();
  const locale = useLocale();
  const editing = target.mode === "edit" ? target.mapping : null;
  const platform = editing ? (editing.platform ?? "tiktok") : pagePlatform;
  const caps = LIVE_CAPABILITIES[platform];
  const triggers = useMemo(() => TRIGGER_ORDER.filter((tr) => isTriggerSupported(tr, caps)), [caps]);
  const isKeyboard = game2.engine === "keyboard";
  const isRoblox = game2.engine === "roblox";
  const randomEvents = useFeatureFlag("mappings.random-events");
  const { data: commands } = useGameCommands(game2.id);
  const { data: catalog } = useGifts(platform);
  const { data: audio } = useUserAudio();
  const { data: soundOverlap } = useSoundOverlapSettings();
  const priorityDefault = soundOverlap?.priority_default ?? 50;
  const ctx = useMemo(() => ({ isKeyboard, isRoblox, commands }), [isKeyboard, isRoblox, commands]);
  const { mutateAsync: createMapping } = useCreateTriggerMapping();
  const { mutateAsync: updateMapping } = useUpdateTriggerMapping();
  const { mutateAsync: patchBannerOverride } = useUpdateBannerMappingOverride();
  useQueryClient();
  const key = editing ? `edit:${editing.id}` : `new:${target.mode === "new" ? (target.commandId ?? "") : ""}`;
  const start = () => {
    if (target.mode === "edit") {
      const draft3 = draftFromMapping(target.mapping, { isRoblox, priorityDefault });
      return {
        key,
        draft: draft3,
        baseline: draft3,
        initial: { commandId: draft3.commandId, params: draft3.commandParams },
        saved: null,
        giftChosen: true,
        pane: paneOf(target.section),
        bannerName: null,
        bannerShow: null,
        error: "",
        bannerError: "",
        chatError: null,
      };
    }
    const draft2 = newMappingDraft({
      initialCommandId: target.commandId,
      initialParams: target.params,
      commands,
      isRoblox,
      priorityDefault,
    });
    return {
      key,
      draft: draft2,
      baseline: draft2,
      initial: { commandId: draft2.commandId, params: draft2.commandParams },
      saved: null,
      giftChosen: false,
      pane: "trigger",
      bannerName: null,
      bannerShow: null,
      error: "",
      bannerError: "",
      chatError: null,
    };
  };
  const [s2, setS] = useState(start);
  let session = s2;
  if (s2.key !== key) {
    session = start();
    setS(session);
  }
  const { draft, baseline, saved } = session;
  const isNew = !editing && !saved;
  const patchSession = useCallback((patch) => setS((cur) => ({ ...cur, ...patch })), []);
  const update = useCallback(
    (patch) => setS((cur) => ({ ...cur, draft: { ...cur.draft, ...patch }, error: "", chatError: null })),
    [],
  );
  const updateIn = useCallback(
    (sessionKey, patch) =>
      setS((cur) =>
        cur.key === sessionKey ? { ...cur, draft: { ...cur.draft, ...patch }, error: "", chatError: null } : cur,
      ),
    [],
  );
  const keyRef = useRef(key);
  keyRef.current = key;
  const setPane = (pane) => patchSession({ pane });
  const [saving, setSaving] = useState(false);
  const [confirm, setConfirm] = useState(null);
  const childConfirm = useRef(false);
  const onChildConfirm = useCallback((open) => {
    childConfirm.current = open;
  }, []);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  const gifts = useMemo(
    () => catalog.filter((g) => (g.platform ?? "tiktok") === platform && (g.isActive || g.id === draft.giftId)),
    [catalog, platform, draft.giftId],
  );
  const gift2 = draft.giftId ? (catalog.find((g) => g.id === draft.giftId) ?? null) : null;
  const ownId = editing?.id ?? saved?.id ?? null;
  const usedGifts = useMemo(() => {
    const out = new Map();
    for (const m2 of mappings) {
      if (m2.trigger !== "gift" || m2.giftId == null || m2.id === ownId || out.has(m2.giftId)) continue;
      const cmd = m2.commandId ? commands.find((c) => c.id === m2.commandId) : undefined;
      const keys2 = isKeyboard ? parseKeys(m2.keyboardKeys).map((k) => k.toUpperCase()) : [];
      const event2 = cmd ? (cmd.name ? translateCatalog(locale, cmd.name) : cmd.code) : null;
      out.set(m2.giftId, keys2.length > 0 ? keys2.join(" + ") : event2);
    }
    return out;
  }, [mappings, ownId, commands, isKeyboard, locale]);
  const triggerName = useTriggerName();
  const eventUses = useMemo(() => {
    const out = new Map();
    if (isKeyboard) return out;
    const giftsById = new Map(catalog.map((g) => [g.id, g]));
    for (const m2 of mappings) {
      if (m2.id === ownId) continue;
      const g = m2.trigger === "gift" && m2.giftId ? (giftsById.get(m2.giftId) ?? null) : null;
      const pooled = (m2.eventPool?.events.length ?? 0) >= 2 ? (m2.eventPool?.events ?? []) : [];
      const ids = pooled.length > 0 ? pooled.map((e) => e.commandId) : m2.commandId ? [m2.commandId] : [];
      const use = {
        id: m2.id,
        name: triggerName(m2, g),
        trigger: m2.trigger,
        iconUrl: g?.iconUrl ?? null,
        coins: g ? g.coinValue : null,
        random: pooled.length > 0,
      };
      for (const id of new Set(ids)) {
        const list = out.get(id);
        if (list) list.push(use);
        else out.set(id, [use]);
      }
    }
    return out;
  }, [mappings, ownId, catalog, isKeyboard, triggerName]);
  const command2 = draft.commandId ? (commands.find((c) => c.id === draft.commandId && c.enabled) ?? null) : null;
  const sound2 = draft.audioUploadId ? (audio.find((a) => a.id === draft.audioUploadId) ?? null) : null;
  const random = !isKeyboard && (draft.pool?.events.length ?? 0) >= 2;
  const defaultLabel = isKeyboard
    ? draft.keyboardKeys.length > 0
      ? draft.keyboardKeys.map((k) => k.toUpperCase()).join(" + ")
      : null
    : random
      ? t2("Random event")
      : command2
        ? command2.name
          ? tCatalog(command2.name)
          : command2.code
        : null;
  const payload = buildMappingPayload(draft, ctx);
  const basePayload = buildMappingPayload(baseline, ctx);
  const changed = changedKeys(payload, basePayload);
  const overlayQuery = useBannerOverlayQuery();
  const overlayId = overlayQuery.data?.bannerOverlay.id ?? null;
  const stateQuery = useBannerOverlayGameStateQuery(overlayId, game2.id);
  const bannerState = stateQuery.data?.state ?? null;
  const stored = ownId ? bannerState?.settings?.mappingOverrides?.[ownId] : undefined;
  const bannerBase = { name: stored?.textOverride ?? "", show: stored?.showOnBanner !== false };
  const bannerName = session.bannerName ?? bannerBase.name;
  const bannerShow = session.bannerShow ?? bannerBase.show;
  const railState =
    overlayQuery.isError || stateQuery.isError || (overlayQuery.isSuccess && !overlayId)
      ? { status: "unavailable" }
      : !bannerState
        ? { status: "loading" }
        : { status: "ready", off: !bannerState.enabled || !bannerState.gameEnabled };
  const bannerLabel = bannerName.trim() || defaultLabel || "";
  const storedCard = ownId ? (bannerState?.items.find((c) => c.id === ownId) ?? null) : null;
  const mappingOrder = useMemo(() => mappings.map((m2) => m2.id), [mappings]);
  const preview = useMemo(() => {
    if (!bannerState || !bannerLabel || !isBannerTrigger(draft.trigger)) return null;
    const keepArt = storedCard !== null && draft.commandId === baseline.commandId && !random;
    const art = random ? null : command2;
    const card = {
      id: ownId ?? "draft",
      trigger: draft.trigger,
      triggerLabel: gift2?.name ?? "",
      eventLabel: bannerLabel,
      defaultEventLabel: defaultLabel ?? bannerLabel,
      giftIconUrl: draft.trigger === "gift" ? (gift2?.iconUrl ?? null) : null,
      eventImageUrl: keepArt ? storedCard.eventImageUrl : (art?.bannerImageUrl ?? null),
      eventImageScale: keepArt ? storedCard.eventImageScale : (art?.bannerImageScale ?? 1),
      eventImageOffsetX: keepArt ? storedCard.eventImageOffsetX : (art?.bannerImageOffsetX ?? 0),
      eventImageOffsetY: keepArt ? storedCard.eventImageOffsetY : (art?.bannerImageOffsetY ?? 0),
      defaultEventImageUrl: art?.bannerImageUrl ?? null,
      defaultEventImageScale: art?.bannerImageScale ?? 1,
      defaultEventImageOffsetX: art?.bannerImageOffsetX ?? 0,
      defaultEventImageOffsetY: art?.bannerImageOffsetY ?? 0,
      likesRequired: draft.trigger === "like" ? draft.likesRequired : null,
      showOnBanner: true,
      showText: storedCard?.showText ?? true,
    };
    const items2 = bannerItemsV2Of(bannerState, mappings);
    const { list, index } = previewContext({ items: items2, draft: card, ownId, order: mappingOrder });
    const style = fullStyle(bannerStyleV2Of(overlayQuery.data?.bannerOverlay.styleConfig ?? bannerState.style));
    return { style, list, index, isNew: ownId === null };
  }, [
    bannerState,
    bannerLabel,
    draft.trigger,
    draft.commandId,
    draft.likesRequired,
    baseline.commandId,
    storedCard,
    ownId,
    gift2,
    defaultLabel,
    command2,
    random,
    mappings,
    mappingOrder,
    overlayQuery.data?.bannerOverlay.styleConfig,
  ]);
  const bannerFields = railState.status === "ready" && overlayId !== null && isBannerTrigger(draft.trigger);
  const bPatch = bannerFields
    ? bannerPatch({ name: bannerName, show: bannerShow }, bannerBase, defaultLabel ?? "")
    : null;
  const dirty = changed.length > 0 || bPatch !== null || (isNew && session.giftChosen);
  const byTrigger = changed.includes("trigger")
    ? changed.filter((k) => triggerUses(k, draft.trigger) && !(k === "chatCommand" && !draft.chatCommand.trim()))
    : changed;
  const byPool = byTrigger.includes("eventPool")
    ? byTrigger.filter((k) => k !== "commandId" && k !== "commandParams")
    : byTrigger;
  const listed =
    byPool.includes("commandId") && command2 && !isKeyboard
      ? byPool.filter(
          (k) =>
            k !== "commandParams" ||
            payload.commandParams !== normalizeParams(command2.id, commandDefaults(command2), commands),
        )
      : byPool;
  const edited = isNew ? [] : listed;
  const changeLabels = [
    ...new Set([
      ...listed.map((k) =>
        k === "subscribersOnly"
          ? platform === "youtube"
            ? t2("members only")
            : t2("super fans only")
          : t2(CHANGE_LABELS[k]),
      ),
      ...(bPatch?.textOverride !== undefined ? [t2("banner name")] : []),
      ...(bPatch?.showOnBanner !== undefined ? [t2("shown on banner")] : []),
    ]),
  ];
  const whenReady = draft.trigger !== "gift" || session.giftChosen;
  const eventReady = isKeyboard
    ? draft.keyboardKeys.length > 0 || draft.audioUploadId !== null
    : draft.commandId !== null || draft.audioUploadId !== null;
  const steppable = useMemo(() => mappings.filter((m2) => !m2.locked), [mappings]);
  const at = editing ? steppable.findIndex((m2) => m2.id === editing.id) : -1;
  const discardThen = (then2, what) => {
    if (!dirty || saving) {
      then2();
      return;
    }
    setConfirm({
      kind: "discard",
      title: t2("Discard your changes?"),
      body:
        what === "leave"
          ? t2("You changed this gift event. Opening the banner settings discards those changes.")
          : what === "plans"
            ? t2("You changed this gift event. Opening your plans discards those changes.")
            : t2("You changed this gift event. Closing discards those changes."),
      label: t2("Discard"),
      proceed: then2,
    });
  };
  const step = (dir) => {
    const next = steppable[at + dir];
    if (!next || saving) return;
    const move = () => onNavigate(next, sectionOf(session.pane));
    if (!dirty) {
      move();
      return;
    }
    setConfirm({
      kind: "discard",
      title:
        dir > 0
          ? t2("Save changes before moving to the next gift event?")
          : t2("Save changes before moving to the previous gift event?"),
      body: t2("Save keeps your changes to this gift event; Discard drops them. Esc to stay."),
      label: t2("Discard"),
      proceed: move,
      save: () => void save(move),
    });
  };
  const pickGift = (giftId) => {
    setS((cur) => {
      const goToEvent =
        !editing && !cur.saved && giftId !== null && !cur.giftChosen && cur.draft.commandId === null && !isKeyboard;
      return {
        ...cur,
        draft: { ...cur.draft, giftId },
        giftChosen: true,
        error: "",
        pane: goToEvent ? "event" : cur.pane,
      };
    });
  };
  const save = async (then2 = onClose) => {
    if (saving) return;
    if (draft.trigger === "chat_command" && !draft.chatCommand.trim()) {
      setS((cur) => ({
        ...cur,
        pane: "trigger",
        chatError: { text: t2("Please enter a chat command (e.g. !jump)."), n: (cur.chatError?.n ?? 0) + 1 },
      }));
      return;
    }
    const existingId = editing?.id ?? saved?.id ?? null;
    if (existingId && changed.length === 0 && !bPatch) {
      then2();
      return;
    }
    setSaving(true);
    patchSession({ error: "", bannerError: "" });
    const startedKey = key;
    const submitted = draft;
    const outcome = await saveGiftEvent({
      gameId: game2.id,
      platform,
      existing: existingId ? { id: existingId, baseline: basePayload } : null,
      payload,
      payloadOf: (row) => buildMappingPayload(draftFromMapping(row, { isRoblox, priorityDefault }), ctx),
      banner: bPatch && overlayId ? { bannerOverlayId: overlayId, patch: bPatch } : null,
      create: ({ enabled: _enabled, ...input }) => createMapping(input),
      update: (input) => updateMapping(input),
      patchBanner: (input) => patchBannerOverride(input),
    });
    if (!mounted.current) return;
    setSaving(false);
    if (keyRef.current !== startedKey) return;
    if (outcome.ok) {
      then2();
      return;
    }
    const message = (err, fallback) => (err instanceof Error && err.message ? err.message : fallback);
    if (outcome.stage === "mapping") {
      setS((cur) => ({
        ...cur,
        // A new gift event that was created before a later write failed: edit that row from now on.
        ...(outcome.mapping && !editing
          ? { saved: outcome.mapping, baseline: draftFromMapping(outcome.mapping, { isRoblox, priorityDefault }) }
          : {}),
        error: message(outcome.error, t2("Failed to save. Please try again.")),
      }));
      return;
    }
    setS((cur) => ({
      ...cur,
      saved: editing ? cur.saved : (outcome.mapping ?? cur.saved),
      // The gift event itself is stored now (what was sent: edits made while saving stay unsaved); only the
      // banner part is still to write.
      baseline: submitted,
      // Nothing was written to the gift event itself when only the banner changed.
      bannerError: outcome.mapping
        ? t2("Saved the gift event, but the banner name didn't save. Try again.")
        : t2("Your banner name didn't save. Try again."),
    }));
  };
  const panelRef = useRef(null);
  const nameRef = useRef(null);
  const [top, setTop] = useState(64);
  useLayoutEffect(() => {
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const place = () => {
      const area = document.querySelector(".ql-shell .main-content");
      if (area) setTop(Math.round(area.getBoundingClientRect().top));
    };
    place();
    window.addEventListener("resize", place);
    const panel = panelRef.current;
    const first = panel?.querySelector(".qmw-gsearch input") ?? panel?.querySelector(".qmw-tok.is-on");
    (first ?? panel)?.focus({ preventScroll: true });
    return () => {
      window.removeEventListener("resize", place);
      if (opener?.isConnected) opener.focus({ preventScroll: true });
    };
  }, []);
  const onKey = (e) => {
    if (e.defaultPrevented || confirm || childConfirm.current) return;
    if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      discardThen(onClose, "close");
      return;
    }
    if (e.key !== "Tab") return;
    const panel = panelRef.current;
    if (!panel) return;
    const items2 = Array.from(panel.querySelectorAll(FOCUSABLE)).filter((el) => el.offsetParent !== null);
    if (items2.length === 0) return;
    const first = items2[0];
    const last = items2[items2.length - 1];
    const now = document.activeElement;
    if (!now || now === document.body) {
      e.preventDefault();
      (e.shiftKey ? last : first).focus();
    } else if (e.shiftKey && now === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && now === last) {
      e.preventDefault();
      first.focus();
    }
  };
  const onKeyRef = useRef(onKey);
  onKeyRef.current = onKey;
  useEffect(() => {
    const listener = (e) => onKeyRef.current(e);
    document.addEventListener("keydown", listener);
    return () => document.removeEventListener("keydown", listener);
  }, []);
  const shownPart = `${session.key}|${session.pane}`;
  const focusedFor = useRef(shownPart);
  useEffect(() => {
    if (focusedFor.current === shownPart) return;
    focusedFor.current = shownPart;
    const now = document.activeElement;
    if (!now || now === document.body) panelRef.current?.focus({ preventScroll: true });
  });
  const pickPart = (part) => {
    if (part === "banner") {
      nameRef.current?.focus();
      return;
    }
    setPane(part);
  };
  const activePart = session.pane;
  const fromCatalogue = target.mode === "new" && target.params !== null && Object.keys(target.params).length > 0;
  const footerHint = !whenReady
    ? defaultLabel && !isKeyboard && draft.commandId
      ? fromCatalogue
        ? t2("Pick a gift to finish. {event} keeps your catalogue settings.", { event: defaultLabel })
        : t2("Pick a gift to finish. {event} is ready to go.", { event: defaultLabel })
      : t2("Pick a gift, then choose what happens in the game.")
    : !eventReady
      ? isKeyboard
        ? t2("Now set the keys it presses.")
        : t2("Now pick what happens in the game.")
      : t2("Sound and banner name are optional.");
  const overCap = isNew && planCap !== null && mappings.length + 1 > planCap;
  const testEvent = onTestEvent
    ? (commandId, params) => onTestEvent(commandId, normalizeParams(commandId, params, commands))
    : undefined;
  const makeRandom =
    randomEvents && !isKeyboard
      ? () => {
          update(poolPatch(startPool(draft)));
          setPane("event");
        }
      : null;
  return createPortal(
    <div
      className="qmw"
      style={{ "--qmw-top": `${top}px` }}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && !confirm) discardThen(onClose, "close");
      }}
    >
      <dialog ref={panelRef} open className="qmw-win" aria-modal="true" aria-labelledby="qmw-title" tabIndex={-1}>
        <header className="qmw-hd">
          <span className="qmw-gi">
            <Art src={squareArt(game2)} name={game2.name} />
          </span>
          <h1 id="qmw-title">{isNew ? t2("New gift event") : t2("Gift event")}</h1>
          <span className="qmw-meta">
            {game2.name}
            {" · "}
            <b>{PLATFORM_NAMES[platform]}</b>
          </span>
          {editing && at >= 0 && steppable.length > 1 ? (
            <div className="qmw-pager" aria-label={t2("Step through your gift events")}>
              <button
                type="button"
                aria-label={t2("Previous gift event")}
                onClick={() => step(-1)}
                disabled={at <= 0 || saving}
              >
                <MwIcon name="left" size={16} />
              </button>
              <span className="ql-num">{t2("{n} of {total}", { n: at + 1, total: steppable.length })}</span>
              <button
                type="button"
                aria-label={t2("Next gift event")}
                onClick={() => step(1)}
                disabled={at >= steppable.length - 1 || saving}
              >
                <MwIcon name="right" size={16} />
              </button>
            </div>
          ) : isNew ? (
            <span className="qmw-saved">{t2("Nothing is saved until you add it")}</span>
          ) : null}
          <span className="qmw-sp" />
          {!isNew && (
            <span className="qmw-onoff">
              <span>{draft.enabled ? t2("On") : t2("Off")}</span>
              <Switch checked={draft.enabled} onChange={(v) => update({ enabled: v })} label={t2("Gift event on")} />
            </span>
          )}
          <button
            type="button"
            className="qmw-iconbtn"
            aria-label={t2("Close")}
            onClick={() => discardThen(onClose, "close")}
          >
            <MwIcon name="x" />
          </button>
        </header>
        <Sentence
          draft={draft}
          isNew={isNew}
          giftChosen={session.giftChosen}
          active={activePart}
          onPick={pickPart}
          gift={draft.trigger === "gift" ? gift2 : null}
          youtube={platform === "youtube"}
          command={command2}
          eventCount={commands.filter((c) => c.enabled).length}
          isKeyboard={isKeyboard}
          sound={sound2}
          bannerName={bannerName}
          bannerShow={bannerShow}
          defaultLabel={defaultLabel}
          onOr={makeRandom}
        />
        <div className="qmw-body">
          <main key={session.key} className="qmw-main">
            {session.pane === "trigger" ? (
              <TriggerEditor
                draft={draft}
                update={update}
                triggers={triggers}
                platform={platform}
                gifts={gifts}
                usedGifts={usedGifts}
                isRoblox={isRoblox}
                giftChosen={session.giftChosen}
                onPickGift={pickGift}
                chatError={session.chatError}
                edited={edited}
              />
            ) : session.pane === "event" ? (
              isKeyboard ? (
                <KeysEditor draft={draft} update={update} edited={edited} />
              ) : (
                <EventEditor
                  draft={draft}
                  update={update}
                  commands={commands}
                  initial={session.initial}
                  onTest={testEvent}
                  edited={edited}
                  onRandom={makeRandom ?? undefined}
                  uses={eventUses}
                />
              )
            ) : (
              <SoundEditor
                draft={draft}
                update={update}
                sessionKey={session.key}
                updateIn={updateIn}
                audio={audio}
                priorityMode={soundOverlap?.mode === "priority"}
                onConfirmOpen={onChildConfirm}
                edited={edited}
              />
            )}
          </main>
          <BannerRail
            state={railState}
            trigger={draft.trigger}
            enabled={draft.enabled}
            name={bannerName}
            onName={(name2) => patchSession({ bannerName: name2, bannerError: "" })}
            show={bannerShow}
            onShow={(show) => patchSession({ bannerShow: show, bannerError: "" })}
            defaultLabel={defaultLabel}
            giftIconUrl={draft.trigger === "gift" ? (gift2?.iconUrl ?? null) : null}
            preview={preview}
            backdropUrl={game2.bannerUrl ?? game2.posterUrl ?? null}
            error={session.bannerError}
            onMoreOptions={() =>
              discardThen(() => {
                onClose();
                onOpenBannerEditor(ownId);
              }, "leave")
            }
            nameRef={nameRef}
            customOrder={(bannerState?.settings?.mappingOrder?.length ?? 0) > 0}
          />
        </div>
        <footer className="qmw-ft">
          {!isNew && editing && (
            <button
              type="button"
              className="qmw-btn qmw-del"
              onClick={() => setConfirm({ kind: "delete" })}
              disabled={saving}
            >
              <MwIcon name="trash" size={17} />
              {t2("Delete")}
            </button>
          )}
          {isNew &&
            (overCap ? (
              <span className="qmw-limit">
                <MwIcon name="lock" size={16} />
                <span>
                  <b>
                    {onSeePlans
                      ? t2("This will be gift event {n} of the {total} on your plan.", {
                          n: mappings.length + 1,
                          total: planCap ?? 0,
                        })
                      : t2("This will be gift event {n} of the {total} you can have.", {
                          n: mappings.length + 1,
                          total: planCap ?? 0,
                        })}
                  </b>{" "}
                  {onSeePlans
                    ? t2("It's added locked and won't fire until you upgrade or delete another.")
                    : t2("It's added locked and won't fire until you delete another.")}
                  {onSeePlans && (
                    <>
                      {" "}
                      <button
                        type="button"
                        className="qmw-lnk"
                        onClick={() =>
                          discardThen(() => {
                            onClose();
                            onSeePlans();
                          }, "plans")
                        }
                      >
                        {t2("See plans")}
                      </button>
                    </>
                  )}
                </span>
              </span>
            ) : (
              <span className="qmw-fhint">{footerHint}</span>
            ))}
          <span className="qmw-sp" />
          {session.error ? (
            <span className="qmw-ferr" role="alert">
              {session.error}
            </span>
          ) : (
            !isNew &&
            changeLabels.length > 0 && (
              <span className="qmw-dirty">
                <i />
                {t2("Unsaved changes")}
                <span>
                  {"· "}
                  {changeLabels.join(", ")}
                </span>
              </span>
            )
          )}
          <span className="qmw-esc">
            <span className="qmw-kbd">Esc</span> {t2("to close")}
          </span>
          <button type="button" className="qmw-btn qmw-sec" onClick={onClose}>
            {t2("Cancel")}
          </button>
          <button
            type="button"
            className="qmw-btn qmw-pri"
            onClick={() => void save()}
            disabled={saving || (isNew && !(whenReady && eventReady))}
          >
            {isNew && <MwIcon name="plus" size={17} />}
            {saving ? t2("Saving…") : isNew ? t2("Add gift event") : t2("Save changes")}
          </button>
        </footer>
      </dialog>
      {confirm?.kind === "delete" && editing && (
        <QgConfirm
          title={t2("Delete this gift event?")}
          body={
            <p>
              {t2("It also leaves your banner. Its gift, event and sound settings are removed. This can't be undone.")}
            </p>
          }
          confirmLabel={t2("Delete")}
          onCancel={() => setConfirm(null)}
          onConfirm={() => {
            setConfirm(null);
            void onDelete(editing.id);
          }}
        />
      )}
      {confirm?.kind === "discard" && (
        <QgConfirm
          title={confirm.title}
          body={<p>{confirm.body}</p>}
          confirmLabel={confirm.label}
          onCancel={() => setConfirm(null)}
          onConfirm={() => {
            const proceed = confirm.proceed;
            setConfirm(null);
            proceed();
          }}
          primary={
            confirm.save
              ? {
                  label: t2("Save"),
                  onClick: () => {
                    const saveThen = confirm.save;
                    setConfirm(null);
                    saveThen?.();
                  },
                }
              : undefined
          }
        />
      )}
    </div>,
    document.body,
  );
}
