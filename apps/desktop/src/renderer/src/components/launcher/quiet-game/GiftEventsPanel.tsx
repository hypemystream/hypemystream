import { useCallback, useState, useRef, useEffect, useId, useLayoutEffect, useMemo, memo, Fragment } from "react";

import { useMe, useTiers } from "../../../data/auth";
import { usePaymentsEnabled } from "../../../data/payments";
import { notify } from "../../../lib/toast";
import { KeyboardDispatchError } from "../../KeyboardDispatchError";
import { useUpgrade } from "../../UpgradeModal";
import { lockCopy } from "../../lock-copy";
import { QlIcon } from "../icons";
import { parseParams, commandFields } from "../mapping-window/draft";
import { setUpgradeReason } from "../popups/upgrade-reason";
import { KeyTimingButton } from "./KeyTiming";
import { PanelSwitch } from "./PanelSwitch";
import { QgIcon, CoinGlyph, GripGlyph, PlayGlyph } from "./QgIcons";
import { QgPopover, QgMenuItem, QgConfirm } from "./QgPopover";
import { withSlots, slotParams } from "./slots";
import { useWholeRows } from "./wholeRows";
import { tCount } from "@hms/i18n";
import { useT, useTGift, useTCatalog, useLocale } from "@hms/i18n/react";

const TRIGGER_GLYPHS = {
  gift: "gift",
  like: "heart",
  follower: "userplus",
  share: "share",
  chat_command: "chat",
  subscribe: "star",
};
function parseKeys(raw) {
  if (!raw) return [];
  try {
    const p = JSON.parse(raw);
    return Array.isArray(p) ? p.map((k) => String(k)) : [];
  } catch {
    return [];
  }
}
function paramSummary(cmd, raw, tCatalog) {
  const params = parseParams(raw);
  const parts2 = [];
  for (const f of commandFields(cmd)) {
    if (parts2.length >= 2) break;
    const v = params[f.name] ?? f.defaultValue;
    if (v === undefined || v === "" || f.type === "boolean") continue;
    const opt = f.options?.find((o) => o.value === v);
    if (opt) parts2.push(tCatalog(opt.label));
    else if (f.type === "number") parts2.push(f.ui?.suffix ? `${v} ${tCatalog(f.ui.suffix)}` : v);
    else if (!v.includes("{")) parts2.push(v);
  }
  return parts2;
}
function isUnavailableGift(m2, gift2) {
  return (
    (m2.platform ?? "tiktok") === "tiktok" &&
    m2.trigger === "gift" &&
    m2.giftId != null &&
    gift2?.availability === "unavailable"
  );
}
function TriggerToken({ trigger: trigger2, gift: gift2, size: size2 }) {
  const style = size2 ? { "--qg-tok": `${size2}px` } : undefined;
  if (trigger2 === "gift" && gift2?.iconUrl) {
    return (
      <span className="qg-tok is-img" style={style}>
        <img src={gift2.iconUrl} alt="" draggable={false} />
      </span>
    );
  }
  return (
    <span className={`qg-tok${trigger2 === "gift" ? "" : " is-soc"}`} style={style}>
      <QlIcon name={TRIGGER_GLYPHS[trigger2]} size={18} />
    </span>
  );
}

export function useTriggerName() {
  const t2 = useT();
  const tGift = useTGift();
  return useCallback(
    (m2, gift2) => {
      switch (m2.trigger) {
        case "gift":
          return gift2 ? tGift(gift2.name) : t2("Any Gift");
        case "like":
          return t2("Likes");
        case "follower":
          return t2("New follower");
        case "share":
          return t2("Share");
        case "chat_command":
          return m2.chatCommand ? `!${m2.chatCommand.replace(/^!/, "")}` : t2("Chat Command");
        default:
          return t2("Subscribe");
      }
    },
    [t2, tGift],
  );
}

function useDescribe(ctl) {
  const t2 = useT();
  const tCatalog = useTCatalog();
  const triggerName = useTriggerName();
  const { giftsById, commandsById } = ctl.data;
  const { isKeyboard } = ctl.engine;
  return useCallback(
    (m2) => {
      const gift2 = m2.trigger === "gift" && m2.giftId ? (giftsById.get(m2.giftId) ?? null) : null;
      const cmd = m2.commandId ? commandsById.get(m2.commandId) : undefined;
      const event2 = isKeyboard
        ? parseKeys(m2.keyboardKeys).join(" + ") || t2("No keybind")
        : cmd
          ? cmd.name
            ? tCatalog(cmd.name)
            : cmd.code
          : t2("No event");
      return `${triggerName(m2, gift2)} → ${event2}`;
    },
    [giftsById, commandsById, isKeyboard, t2, tCatalog, triggerName],
  );
}

export function GiftEventsPanel({ ctl, onView }) {
  const t2 = useT();
  const { game: game2, platform } = ctl.page;
  const { isKeyboard } = ctl.engine;
  const { visibleMappings, mappingDividers, mappingsCap, giftsById, commandsById, audioUploadsById } = ctl.data;
  const {
    drag,
    openNewMapping,
    handleToggleEnabled,
    handleDeleteMapping,
    handleDuplicateMapping,
    handleTestMapping,
    handleEditMapping,
    mappingTestStates,
  } = ctl.mappings;
  const { isDevManifestGame, openShareModal, openImportModal, importedIds } = ctl.share;
  // Share codes live on the HypeMyStream service; the self-hosted version has no Share / Import.
  const { data: me } = useMe();
  const sharingOff = isDevManifestGame || me.user.localDevelopment === true;
  const { keyboardTestCountdown } = ctl.keyboard;
  const {
    mappingDragIndex,
    mappingDropIndex,
    handleGripPointerDown,
    handleGripPointerMove,
    handleGripPointerEnd,
    moveMapping,
  } = drag;
  const describe = useDescribe(ctl);
  const { data: tiersData } = useTiers();
  const [shareAnchor, setShareAnchor] = useState(null);
  const closeShare = useCallback(() => setShareAnchor(null), []);
  const [confirmDelete, setConfirmDelete] = useState(null);
  const askDelete = useCallback((m2) => setConfirmDelete(m2), []);
  const addRef = useRef(null);
  const deletedId = useRef(null);
  useEffect(() => {
    const id2 = deletedId.current;
    if (id2 === null || visibleMappings.some((m2) => m2.id === id2)) return;
    deletedId.current = null;
    const active = document.activeElement;
    if (!active || active === document.body) addRef.current?.focus({ preventScroll: true });
  }, [visibleMappings]);
  const toasted = useRef(new Map());
  useEffect(() => {
    const seen2 = toasted.current;
    for (const m2 of visibleMappings) {
      const result = mappingTestStates.get(m2.id)?.result ?? null;
      if (!result?.startsWith("✗")) {
        seen2.delete(m2.id);
        continue;
      }
      if (seen2.get(m2.id) === result) continue;
      seen2.set(m2.id, result);
      notify.error(t2("Test failed: {name}", { name: describe(m2) }), {
        description: result.replace(/^✗\s*/, ""),
        id: `qg-test-${m2.id}`,
      });
    }
  }, [visibleMappings, mappingTestStates, describe, t2]);
  const listRef = useRef(null);
  const followFocus = useRef(null);
  const moveHintId = useId();
  const [moveNote, setMoveNote] = useState("");
  const moveRow = useCallback(
    (m2, from, to2) => {
      if (!moveMapping(from, to2)) return;
      followFocus.current = { id: m2.id, to: to2 };
      setMoveNote(
        t2("{name} moved to position {position} of {total}", {
          name: describe(m2),
          position: to2 + 1,
          total: visibleMappings.length,
        }),
      );
    },
    [moveMapping, describe, visibleMappings.length, t2],
  );
  useLayoutEffect(() => {
    const follow = followFocus.current;
    if (!follow || visibleMappings[follow.to]?.id !== follow.id) return;
    followFocus.current = null;
    const grip = listRef.current?.querySelector(`[data-mapping-id="${follow.id}"] .qg-grip`);
    const active = document.activeElement;
    if (grip && (!active || active === document.body)) grip.focus();
  }, [visibleMappings]);
  const used = visibleMappings.length;
  const dividerAt = useMemo(() => [...mappingDividers.keys()].sort((a, b) => a - b), [mappingDividers]);
  const firstDivider = dividerAt.length > 0 ? dividerAt[0] : null;
  const freeRung = tiersData?.tiers?.[0];
  const isFreeCap = freeRung != null && !freeRung.price && freeRung.limits.mappings === mappingsCap;
  return (
    <section className="qg-glass qg-events" aria-label={t2("Gift events")}>
      <header className="qg-phd">
        <PanelSwitch active="gifts" onPick={onView} giftCount={used} live={ctl.live.liveState === "connected"} />
        <h2>{t2("Gift events")}</h2>
        <span
          className="qg-count ql-num"
          title={mappingsCap !== null ? t2("{used} / {total} used", { used, total: mappingsCap }) : undefined}
        >
          {used}
        </span>
        <span className="qg-plat">{platform === "youtube" ? t2("on YouTube") : t2("on TikTok")}</span>
        {mappingsCap !== null && firstDivider === null && (
          <span className="qg-usage">
            <b className="ql-num">{t2("{used} / {total} used", { used, total: mappingsCap })}</b>
            {used >= mappingsCap && <span className="qg-lim">{t2("Limit reached")}</span>}
          </span>
        )}
        <span className="qg-sp" />
        {isKeyboard && <KeyTimingButton ctl={ctl} />}
        {!sharingOff && (
          <button
            type="button"
            className="ql-btn ql-btn-secondary ql-btn-sm"
            aria-haspopup="menu"
            aria-expanded={shareAnchor !== null}
            aria-label={t2("Share")}
            title={t2("Share")}
            onClick={(e) => {
              const anchor = e.currentTarget;
              setShareAnchor((cur) => (cur ? null : anchor));
            }}
          >
            <QgIcon name="nodes" size={16} />
            <span className="qg-share-l">{t2("Share")}</span>
            <QlIcon name="chevdown" size={16} className="qg-share-l" />
          </button>
        )}
        <button
          ref={addRef}
          type="button"
          className="ql-btn ql-btn-secondary ql-btn-sm qg-add"
          onClick={() => openNewMapping()}
          aria-label={t2("Add gift event")}
          title={t2("Add gift event")}
        >
          <QlIcon name="plus" size={16} />
          <span className="qg-add-l">{t2("Add gift event")}</span>
        </button>
      </header>
      {isKeyboard && (
        <div className="qg-kalert">
          <KeyboardDispatchError gameId={game2.id} quiet />
        </div>
      )}
      {used === 0 ? (
        <div className="qg-empty">
          <div className="qg-empty-art" aria-hidden="true">
            <TriggerToken trigger="gift" gift={null} size={44} />
            <i className="qg-wire" />
            <span className="qg-empty-slot">
              <QlIcon name="plus" size={20} />
            </span>
          </div>
          <div>
            <b>{t2("No gift events yet")}</b>
            {t2("Pick a gift, pick what it does in the game, and test it right here.")}
          </div>
          <div className="qg-empty-acts">
            <button type="button" className="ql-btn ql-btn-primary" onClick={() => openNewMapping()}>
              <QlIcon name="plus" size={18} />
              {t2("Add gift event")}
            </button>
            {!sharingOff && (
              <button type="button" className="ql-btn ql-btn-secondary" onClick={openImportModal}>
                <QgIcon name="import" size={18} />
                {t2("Import a code…")}
              </button>
            )}
          </div>
        </div>
      ) : (
        <>
          <div className="qg-cols" aria-hidden="true">
            <span className="qg-c1">{t2("When viewers send")}</span>
            <span>{isKeyboard ? t2("This key is pressed") : t2("This happens in game")}</span>
            <span>{t2("Sound")}</span>
            <span className="qg-c4">
              <span>{t2("On")}</span>
              <span>{t2("Test")}</span>
            </span>
          </div>
          <RowList listRef={listRef}>
            {visibleMappings.map((m2, i) => (
              <Fragment key={m2.id}>
                {mappingDividers.has(i) && (
                  <PlanLine
                    gameId={game2.id}
                    tier={mappingDividers.get(i) ?? ""}
                    unlocks={(dividerAt.find((d) => d > i) ?? used) - i}
                    usage={i === firstDivider && mappingsCap !== null ? { used: i, cap: mappingsCap } : null}
                    free={isFreeCap}
                  />
                )}
                <QgMappingRow
                  m={m2}
                  index={i}
                  total={used}
                  platform={platform}
                  draggable={used > 1}
                  isDragOver={mappingDropIndex === i && mappingDragIndex !== null && mappingDragIndex !== i}
                  onGripPointerDown={handleGripPointerDown}
                  onGripPointerMove={handleGripPointerMove}
                  onGripPointerEnd={handleGripPointerEnd}
                  onMove={moveRow}
                  moveHintId={moveHintId}
                  justImported={importedIds.has(m2.id)}
                  ts={mappingTestStates.get(m2.id)}
                  isKeyboard={isKeyboard}
                  countdownSecondsLeft={
                    isKeyboard && keyboardTestCountdown?.mappingId === m2.id ? keyboardTestCountdown.secondsLeft : null
                  }
                  otherTestRunning={
                    isKeyboard && keyboardTestCountdown !== null && keyboardTestCountdown.mappingId !== m2.id
                  }
                  selectedGift={m2.trigger === "gift" && m2.giftId ? (giftsById.get(m2.giftId) ?? null) : null}
                  eventCmd={m2.commandId ? (commandsById.get(m2.commandId) ?? null) : null}
                  rowAudio={m2.audioUploadId ? (audioUploadsById.get(m2.audioUploadId) ?? null) : null}
                  onEdit={handleEditMapping}
                  onToggleEnabled={handleToggleEnabled}
                  onTest={handleTestMapping}
                  onDuplicate={handleDuplicateMapping}
                  onAskDelete={askDelete}
                />
              </Fragment>
            ))}
          </RowList>
        </>
      )}
      <p className="qg-sr" id={moveHintId}>
        {t2("Use the arrow keys to move a gift event up or down.")}
      </p>
      <p className="qg-sr" aria-live="polite">
        {moveNote}
      </p>
      {shareAnchor && (
        <QgPopover anchor={shareAnchor} onClose={closeShare} label={t2("Share")}>
          <QgMenuItem
            icon="nodes"
            onClick={() => {
              closeShare();
              openShareModal();
            }}
          >
            {t2("Share my setup…")}
          </QgMenuItem>
          <QgMenuItem
            icon="import"
            onClick={() => {
              closeShare();
              openImportModal();
            }}
          >
            {t2("Import a code…")}
          </QgMenuItem>
        </QgPopover>
      )}
      {confirmDelete && (
        <QgConfirm
          title={t2("Delete this gift event?")}
          body={
            <>
              <p className="qg-dlg-what">{describe(confirmDelete)}</p>
              <p>{t2("Its gift, event and sound settings are removed. This can't be undone.")}</p>
            </>
          }
          confirmLabel={t2("Delete")}
          onCancel={() => setConfirmDelete(null)}
          onConfirm={() => {
            const id2 = confirmDelete.id;
            deletedId.current = id2;
            setConfirmDelete(null);
            void handleDeleteMapping(id2);
          }}
        />
      )}
    </section>
  );
}

function RowList({ listRef, children }) {
  const wrapRef = useRef(null);
  useWholeRows(wrapRef, listRef);
  return (
    <div className="qg-listwrap" ref={wrapRef}>
      <div className="qg-list qg-scroll" ref={listRef}>
        {children}
      </div>
    </div>
  );
}
function PlanLine({ gameId, tier, unlocks, usage, free }) {
  const t2 = useT();
  const { openUpgrade } = useUpgrade();
  const paymentsEnabled = usePaymentsEnabled();
  if (!paymentsEnabled && !usage) return null;
  const why = t2(
    "Turned-off gift events still use a slot. Drag a locked one above this line to swap it in; the one it pushes down locks instead.",
  );
  const unlock = (
    <>
      <QlIcon name="lock" size={14} />
      <span className="ql-ellip">
        {tCount(unlocks, "Unlock {count} more with {tier}", "Unlock {count} more with {tier}", { tier })}
      </span>
    </>
  );
  const nodes = {
    used: <b className="ql-num">{usage?.used}</b>,
    cap: <b className="ql-num">{usage?.cap}</b>,
  };
  return (
    <div className="qg-tier">
      {usage && (
        <span className="qg-tl">
          <SlotMeter used={usage.used} cap={usage.cap} />
          <span className="ql-ellip">
            {withSlots(
              // "free slots" implies paid ones exist: only said while payments are advertised.
              free && paymentsEnabled
                ? t2("{used} of {cap} free slots used", slotParams(nodes))
                : t2("{used} of {cap} slots used", slotParams(nodes)),
              nodes,
            )}
          </span>
          <span className="qg-tinfo" title={why}>
            <QgIcon name="info" size={16} />
            <span className="qg-sr">{why}</span>
          </span>
        </span>
      )}
      <span className="qg-rule" />
      {paymentsEnabled && (
        <button type="button" className="qg-unlock" onClick={() => openUpgradeFor(gameId, openUpgrade)}>
          {unlock}
        </button>
      )}
    </div>
  );
}
const METER_MAX = 12;
const METER_KEYS = Array.from({ length: METER_MAX }, (_, i) => `slot-${i}`);
function SlotMeter({ used, cap }) {
  if (cap <= 0) return null;
  if (cap > METER_MAX) {
    return (
      <span className="qg-meter is-bar" aria-hidden="true">
        <i style={{ width: `${Math.min(100, (used / cap) * 100)}%` }} />
      </span>
    );
  }
  return (
    <span className="qg-meter" aria-hidden="true">
      {METER_KEYS.slice(0, cap).map((key, i) => (
        <i key={key} className={i < used ? "is-f" : undefined} />
      ))}
    </span>
  );
}
function openUpgradeFor(gameId, openUpgrade) {
  setUpgradeReason({ kind: "mappings", gameId });
  openUpgrade();
}

export function UpgradePill({ gameId }) {
  const t2 = useT();
  const { openUpgrade } = useUpgrade();
  const paymentsEnabled = usePaymentsEnabled();
  const lock = lockCopy(t2, paymentsEnabled);
  const title = lock.overLimit;
  const body = (
    <>
      <QlIcon name="lock" size={13} />
      {paymentsEnabled ? t2("Upgrade") : lock.unlock}
    </>
  );
  return paymentsEnabled ? (
    <button type="button" className="qg-uph" title={title} onClick={() => openUpgradeFor(gameId, openUpgrade)}>
      {body}
    </button>
  ) : (
    <span className="qg-uph" title={title}>
      {body}
    </span>
  );
}

const QgMappingRow = memo(function QgMappingRow2({
  m: m2,
  index,
  total,
  platform,
  draggable,
  isDragOver,
  onGripPointerDown,
  onGripPointerMove,
  onGripPointerEnd,
  onMove,
  moveHintId,
  justImported,
  ts,
  isKeyboard,
  countdownSecondsLeft,
  otherTestRunning,
  selectedGift,
  eventCmd,
  rowAudio,
  onEdit,
  onToggleEnabled,
  onTest,
  onDuplicate,
  onAskDelete,
}) {
  const t2 = useT();
  const tCatalog = useTCatalog();
  const tGift = useTGift();
  const locale = useLocale();
  const triggerName = useTriggerName();
  const keys2 = useMemo(() => parseKeys(m2.keyboardKeys), [m2.keyboardKeys]);
  const hasCommand = isKeyboard ? keys2.length > 0 : !!m2.commandId;
  const locked = m2.locked ?? false;
  const giftUnavailable = isUnavailableGift(m2, selectedGift);
  const num = (n) => new Intl.NumberFormat(locale).format(n);
  const giftName =
    m2.trigger === "gift" && giftUnavailable
      ? t2("{name} (Unavailable in your country)", {
          name: selectedGift ? tGift(selectedGift.name) : (m2.giftId ?? ""),
        })
      : triggerName(m2, selectedGift);
  let giftMeta;
  switch (m2.trigger) {
    case "gift":
      giftMeta = giftUnavailable ? (
        <span className="qg-mt qg-warn-text">{t2("Unavailable in your country")}</span>
      ) : selectedGift ? (
        platform === "youtube" ? (
          t2("YouTube gift")
        ) : (
          <>
            <CoinGlyph />
            <span className="qg-mt">
              {tCount(selectedGift.coinValue, "{count} coin", "{count} coins", { count: num(selectedGift.coinValue) })}
            </span>
          </>
        )
      ) : (
        t2("Every gift")
      );
      break;
    case "like":
      giftMeta = tCount(m2.likesRequired || 15, "Every {count} like", "Every {count} likes", {
        count: num(m2.likesRequired || 15),
      });
      break;
    case "follower":
      giftMeta = t2("Follow");
      break;
    case "share":
      giftMeta = t2("Someone shares your LIVE");
      break;
    case "chat_command":
      giftMeta = m2.subscribersOnly
        ? platform === "youtube"
          ? t2("Members only")
          : t2("Super fans only")
        : t2("Chat command");
      break;
    default:
      giftMeta = t2("Subscribe");
  }
  let eventName = isKeyboard
    ? keys2.join(" + ") || t2("No keybind")
    : eventCmd
      ? eventCmd.name
        ? tCatalog(eventCmd.name)
        : eventCmd.code
      : t2("No event");
  const pool = !isKeyboard && eventCmd && m2.eventPool && m2.eventPool.events.length >= 2 ? m2.eventPool : null;
  const poolTotal = pool?.events.length ?? 0;
  const poolPick = pool ? Math.min(pool.pick, poolTotal - 1) : 0;
  if (pool) {
    eventName =
      poolPick === 1
        ? t2("{event} or {count} more", { event: eventName, count: poolTotal - 1 })
        : t2("{count} random events", { count: poolPick });
  }
  const eventParts = pool
    ? [
        poolPick === 1
          ? t2("random · 1 of {total}", { total: poolTotal })
          : t2("random · from {total}", { total: poolTotal }),
      ]
    : eventCmd && !isKeyboard
      ? paramSummary(eventCmd, m2.commandParams, tCatalog)
      : [];
  if ((m2.recurrence ?? 1) > 1) eventParts.push(t2("fires {count}×", { count: m2.recurrence }));
  if ((m2.delayMs ?? 0) > 0) eventParts.push(t2("{seconds} s delay", { seconds: num(m2.delayMs / 1000) }));
  const eventMeta = isKeyboard
    ? keys2.length > 0
      ? t2("Hold {ms} ms", { ms: m2.keyboardDurationMs ?? 300 })
      : t2("Pick a key")
    : eventCmd
      ? eventParts.join(" · ") || (eventCmd.category ? tCatalog(eventCmd.category) : t2("Event"))
      : t2("Pick what happens");
  const summary = `${triggerName(m2, selectedGift)} → ${eventName}`;
  const testLabel = !hasCommand
    ? t2("No event selected")
    : countdownSecondsLeft !== null
      ? t2("Cancel countdown")
      : isKeyboard
        ? t2("Test (5s countdown lets you alt-tab into the game)")
        : t2("Test");
  const result = ts?.result ?? null;
  const ok = result?.startsWith("✓") ?? false;
  const rowClass = [
    "qg-row",
    !m2.enabled ? "is-off" : "",
    locked ? "is-locked" : "",
    justImported ? "is-new" : "",
    isDragOver ? "is-drop" : "",
    giftUnavailable ? "is-unav" : "",
  ]
    .filter(Boolean)
    .join(" ");
  const giftBody = (
    <>
      <TriggerToken trigger={m2.trigger} gift={selectedGift} />
      <span className="qg-tx">
        <b className={m2.trigger === "chat_command" && m2.chatCommand ? "qg-mono" : undefined}>
          {giftName}
          {justImported && <span className="qg-new">{t2("NEW")}</span>}
        </b>
        <span className="qg-m">
          {typeof giftMeta === "string" ? <span className="qg-mt">{giftMeta}</span> : giftMeta}
        </span>
      </span>
    </>
  );
  const eventBody = (
    <span className="qg-tx">
      <b className={hasCommand ? undefined : "is-muted"}>
        {isKeyboard && keys2.length > 0
          ? keys2.map((k) => (
              <span key={k} className="qg-kc">
                {k}
              </span>
            ))
          : eventName}
      </b>
      <span className="qg-m">
        <span className="qg-mt">{eventMeta}</span>
      </span>
    </span>
  );
  const soundBody = rowAudio ? (
    <>
      <QlIcon name="music" size={16} />
      <span className="qg-tx">
        <b>{rowAudio.originalName}</b>
        <span className="qg-m">
          <span className="qg-mt">{t2("Volume {percent}%", { percent: Math.round((m2.volume ?? 1) * 100) })}</span>
        </span>
      </span>
    </>
  ) : null;
  const onGripKey = (e) => {
    const to2 =
      e.key === "ArrowUp"
        ? index - 1
        : e.key === "ArrowDown"
          ? index + 1
          : e.key === "Home"
            ? 0
            : e.key === "End"
              ? total - 1
              : null;
    if (to2 === null) return;
    e.preventDefault();
    onMove(m2, index, Math.max(0, Math.min(total - 1, to2)));
  };
  const deleteButton = (
    <button
      type="button"
      className="qg-ib qg-del"
      onClick={() => onAskDelete(m2)}
      aria-label={t2("Delete {name}", { name: summary })}
      title={t2("Delete")}
    >
      <QgIcon name="trash" size={17} />
    </button>
  );
  return (
    <div className={rowClass} data-mapping-id={m2.id} data-mapping-drag-index={draggable ? index : undefined}>
      {draggable ? (
        <button
          type="button"
          className="qg-grip"
          title={locked ? t2("Drag above the line to swap it in") : t2("Drag to reorder, or use the arrow keys")}
          aria-label={t2("Move {name}", { name: summary })}
          aria-describedby={moveHintId}
          onKeyDown={onGripKey}
          onPointerDown={(e) => onGripPointerDown(e, index)}
          onPointerMove={onGripPointerMove}
          onPointerUp={(e) => onGripPointerEnd(e, true)}
          onPointerCancel={(e) => onGripPointerEnd(e, false)}
        >
          <GripGlyph />
        </button>
      ) : (
        <span />
      )}
      {locked ? (
        <span className="qg-pill qg-gp">{giftBody}</span>
      ) : (
        <button
          type="button"
          className="qg-pill qg-gp"
          onClick={() => onEdit(m2, "trigger")}
          title={giftUnavailable ? giftName : t2("Edit trigger")}
        >
          {giftBody}
        </button>
      )}
      <i className="qg-wire">
        {locked ? (
          <span className="qg-wst" title={t2("Locked")}>
            <QlIcon name="lock" size={12} />
          </span>
        ) : !m2.enabled ? (
          <span className="qg-wst">{t2("Off")}</span>
        ) : null}
      </i>
      {locked ? (
        <span className="qg-pill qg-ep">{eventBody}</span>
      ) : (
        <button
          type="button"
          className="qg-pill qg-ep"
          onClick={() => onEdit(m2, "event")}
          title={isKeyboard ? t2("Edit keybind") : t2("Edit event")}
        >
          {eventBody}
        </button>
      )}
      {locked ? (
        soundBody ? (
          <span className="qg-snd">{soundBody}</span>
        ) : (
          <span />
        )
      ) : soundBody ? (
        <button type="button" className="qg-snd" onClick={() => onEdit(m2, "audio")} title={t2("Edit audio")}>
          {soundBody}
        </button>
      ) : (
        <button type="button" className="qg-snd is-add" onClick={() => onEdit(m2, "audio")} title={t2("Edit audio")}>
          <QlIcon name="plus" size={15} />
          <span>{t2("Add sound")}</span>
        </button>
      )}
      {locked ? (
        <div className="qg-lacts">
          <UpgradePill gameId={m2.gameId} />
          {deleteButton}
        </div>
      ) : (
        <div className="qg-acts">
          <button
            type="button"
            className="qg-tg"
            role="switch"
            aria-checked={m2.enabled}
            aria-label={t2("Enabled: {name}", { name: summary })}
            disabled={giftUnavailable && !m2.enabled}
            onClick={() => onToggleEnabled(m2)}
            title={
              giftUnavailable && !m2.enabled
                ? t2("Unavailable in your country")
                : m2.enabled
                  ? t2("Disable")
                  : t2("Enable")
            }
          />
          <button
            type="button"
            className={`qg-test${countdownSecondsLeft !== null ? " is-cd" : result ? (ok ? " is-ok" : " is-err") : ""}`}
            onClick={() => onTest(m2)}
            disabled={giftUnavailable || !hasCommand || ts?.loading || otherTestRunning}
            title={result ? result.replace(/^[✓✗]\s*/, "") : testLabel}
            aria-label={result ? undefined : testLabel}
          >
            {countdownSecondsLeft !== null ? (
              <span className="ql-num">{countdownSecondsLeft}</span>
            ) : ts?.loading ? (
              "…"
            ) : result ? (
              <>
                {ok ? <QlIcon name="check" size={13} /> : <QgIcon name="x" size={13} />}
                <span className="ql-ellip">{ok ? result.replace(/^✓\s*/, "") : t2("Failed")}</span>
              </>
            ) : (
              <>
                <PlayGlyph />
                {t2("Test")}
              </>
            )}
          </button>
          <button
            type="button"
            className="qg-ib"
            onClick={() => onDuplicate(m2)}
            disabled={giftUnavailable}
            aria-label={t2("Duplicate {name}", { name: summary })}
            title={giftUnavailable ? t2("Unavailable in your country") : t2("Duplicate")}
          >
            <QgIcon name="copy" size={17} />
          </button>
          {deleteButton}
        </div>
      )}
    </div>
  );
});
