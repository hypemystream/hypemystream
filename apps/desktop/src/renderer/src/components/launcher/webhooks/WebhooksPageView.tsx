import { createElement, Fragment, useState, useCallback, useId } from "react";
import { lockCopy } from "../../lock-copy";
import { Rich } from "../banner-editor/text";
import { QgPopover, QgMenuItem, QgMenuRule } from "../quiet-game/QgPopover";
import { QsPanelLoading, QsPanelError } from "../system/InlineStates";
import { RequestPreview, FillIns } from "./RequestPreview";
import { WhIcon } from "./WhIcons";
import { outcomeWords, outcomeDetail, describeAddress, formatWait, splitUrlTokens, splitExt, hostLabel } from "./model";
import { plain, slots } from "./rich";
import { tCount } from "@hms/i18n";
import { useT, useLocale } from "@hms/i18n/react";

function isFiring(row) {
  return row.mapping.enabled && !row.locked && !row.gone;
}

export const TRIGGER_ICON = {
  gift: "gift",
  follower: "follow",
  share: "share",
  chat_command: "chat",
};

const NBSP = " ";
const SEP = " · ";
function pips(n, className) {
  return createElement(Fragment, null, ...Array.from({ length: n }, () => createElement("i", { className })));
}
function Tok({ row, size }) {
  const m = row.mapping;
  const style = size ? { "--tok": `${size}px` } : undefined;
  if (m.trigger === "gift" && row.gift?.iconUrl) {
    return (
      <span className="wh-tok" style={style} aria-hidden="true">
        <img src={row.gift.iconUrl} alt="" draggable={false} />
      </span>
    );
  }
  const any = m.trigger === "gift" && !m.giftId;
  return (
    <span
      className={`wh-tok${m.trigger !== "gift" ? " is-soc" : ""}${any ? " is-any" : ""}`}
      style={style}
      aria-hidden="true"
    >
      <WhIcon name={TRIGGER_ICON[m.trigger]} />
    </span>
  );
}
function useWhen() {
  const t = useT();
  return (row, short) => {
    const m = row.mapping;
    const cmd = { cmd: <code>{m.chatCommand ?? ""}</code> };
    const gift = { gift: plain(row.giftLabel ?? "") };
    switch (m.trigger) {
      case "gift":
        if (!m.giftId) return <Rich text={short ? t("Sends **any gift**") : t("Someone sends **any gift**")} />;
        return <Rich text={short ? t("Sends a **{gift}**", gift) : t("Someone sends a **{gift}**", gift)} />;
      case "follower":
        return <Rich text={short ? t("**Follows** you") : t("Someone **follows** you")} />;
      case "share":
        return <Rich text={short ? t("**Shares** your LIVE") : t("Someone **shares** your LIVE")} />;
      default:
        return <Rich text={short ? t("Types {cmd}", slots(cmd)) : t("Someone types {cmd}", slots(cmd))} nodes={cmd} />;
    }
  };
}
function placeLabel(info, t) {
  const where = info.where === "pc" ? t("This PC") : info.where === "network" ? t("Your network") : null;
  return { tool: info.tool, where };
}
function OutcomeChip({ outcome, onFix, fixLabel }) {
  const t = useT();
  const words = outcomeWords(outcome);
  const title =
    outcome.status !== null
      ? t("Your tool answered: {status}", { status: outcomeDetail(outcome) })
      : outcomeDetail(outcome);
  return (
    <span className={`wh-rs ${outcome.ok ? "is-ok" : "is-bad"}`} title={title}>
      <WhIcon name={outcome.ok ? "check" : "warn"} size={14} />
      <span className="wh-rw">
        {t(words.label, words.params)}
        {!outcome.ok && " ·"}
      </span>
      {!outcome.ok && (
        <button type="button" className="wh-fix" onClick={onFix} aria-label={fixLabel}>
          {t("Fix")}
        </button>
      )}
    </span>
  );
}

export function WebhooksPageView(props) {
  const { state, rows, master } = props;
  const masterOn = master?.on ?? false;
  const listState = state !== "ready" ? state : rows.length === 0 ? "empty" : "list";
  const selected = rows.find((r) => r.mapping.id === props.selectedId) ?? rows[0] ?? null;
  return (
    <div className={`qwh${masterOn ? "" : " is-off"}${state === "ready" ? "" : ` is-${state}`}`} data-list={listState}>
      {props.art && (
        <div className="wh-ambient" aria-hidden="true">
          <img src={props.art} alt="" draggable={false} />
        </div>
      )}
      <div className="wh-grid">
        <PageHead {...props} />
        <Stage {...props} />
        <HooksPanel {...props} listState={listState} selected={selected} />
        <Peek {...props} listState={listState} selected={selected} />
      </div>
    </div>
  );
}

function PageHead({ master, social, state, onBack, onToggleMaster, onAdd }) {
  const t = useT();
  return (
    <div className="wh-phead">
      {onBack && (
        <button type="button" className="wh-back wh-onart" onClick={onBack}>
          <WhIcon name="left" size={17} />
          {t("Play")}
        </button>
      )}
      <h1>{t("Webhooks")}</h1>
      <span className="wh-sub">
        <span className="wh-lg">
          {social
            ? t("Let your other tools react when viewers gift, follow, share or type a command.")
            : t("Let your other tools react when viewers send gifts or type a command.")}
        </span>
        <span className="wh-shs">
          {social
            ? t("Let other tools react to gifts, follows, shares and chat.")
            : t("Let other tools react to gifts and chat commands.")}
        </span>
      </span>
      <span className="wh-sp" />
      {state === "loading" && (
        <div className="wh-master wh-onart is-sk" aria-hidden="true">
          <span className="wh-sk" style={{ width: 9, height: 9, borderRadius: 999 }} />
          <span className="wh-skcol">
            <span className="wh-sk" style={{ width: 110, height: 11 }} />
            <span className="wh-sk" style={{ width: 150, height: 9 }} />
          </span>
          <span className="wh-sk" style={{ width: 40, height: 23, borderRadius: 999 }} />
        </div>
      )}
      {state === "ready" && master && (
        <div
          className={`wh-master wh-onart${master.on ? "" : " is-off"}${master.failed ? " is-err" : ""}`}
          title={master.failed ? (master.detail ?? undefined) : undefined}
        >
          <span className="wh-mst">
            <span className={`wh-dot ${master.on ? "is-ok" : master.failed ? "is-bad" : "is-warn"}`} />
            <span>
              <b>{master.on ? t("Webhooks on") : t("Webhooks off")}</b>
              {master.failed ? (
                <span className="wh-merr" role="alert">
                  <WhIcon name="warn" size={13} />
                  {t("Could not save webhook settings")}
                </span>
              ) : (
                <small>{master.on ? t("They send while you're LIVE") : t("Nothing sends during your LIVE")}</small>
              )}
            </span>
          </span>
          <button
            type="button"
            className="wh-tg"
            role="switch"
            aria-checked={master.on}
            aria-label={master.on ? t("Disable outbound webhooks") : t("Enable outbound webhooks")}
            disabled={master.saving}
            onClick={onToggleMaster}
          />
        </div>
      )}
      <button type="button" className="wh-btn wh-pri wh-add" onClick={() => onAdd()} disabled={state === "error"}>
        <WhIcon name="plus" size={17} />
        {t("Add webhook")}
      </button>
    </div>
  );
}
function Stage(props) {
  const t = useT();
  const { state, rows, master, social, art, sample, isLive, onToggleMaster, onSelect } = props;
  const firing = rows.filter(isFiring);
  const failed = rows.filter((r) => !r.locked && r.outcome && !r.outcome.ok);
  const gone = rows.filter((r) => r.gone && !r.locked);
  const on = master?.on ?? false;
  const jump = (row) => (
    <button
      type="button"
      className="wh-jump"
      onClick={() => {
        onSelect(row.mapping.id);
        document.getElementById(`wh-row-${row.mapping.id}`)?.scrollIntoView?.({ block: "nearest" });
      }}
    >
      {row.title}
    </button>
  );
  let body;
  if (state === "loading") {
    body = (
      <div className="wh-vbody" aria-hidden="true">
        <span className="wh-cap">{t("Status")}</span>
        <span className="wh-sk" style={{ width: 230, height: 30, borderRadius: 9, margin: "2px 0" }} />
        <span className="wh-sk" style={{ width: 280, height: 12 }} />
      </div>
    );
  } else if (state === "error") {
    body = (
      <div className="wh-vbody">
        <span className="wh-cap">{t("Status")}</span>
        <div className="wh-vname">{t("Couldn't load")}</div>
        <span className="wh-vmeta">{t("Nothing was changed on your account.")}</span>
      </div>
    );
  } else if (!on) {
    body = (
      <div className="wh-vbody">
        <span className="wh-cap">{t("Status")}</span>
        <div className="wh-vname">{t("Switched off")}</div>
        <span className="wh-vmeta">
          {t("Nothing sends, even when you're LIVE.")}
          <span className="wh-x"> {t("Test still works.")}</span>
        </span>
        <div className="wh-vacts">
          <button
            type="button"
            className="wh-btn wh-acc"
            onClick={onToggleMaster}
            disabled={master?.saving}
            aria-label={t("Enable outbound webhooks")}
          >
            {t("Turn on")}
          </button>
        </div>
      </div>
    );
  } else {
    let warn = null;
    if (rows.length === 0) warn = t("Add your first webhook below");
    else if (failed[0])
      warn = (
        <>
          {tCount(failed.length, "{count} webhook failed its last test", "{count} webhooks failed their last test")}
          {" · "}
          {jump(failed[0])}
        </>
      );
    else if (gone[0])
      warn = (
        <>
          {tCount(gone.length, "{count} webhook paused", "{count} webhooks paused")}
          {" · "}
          {jump(gone[0])}
          {" · "}
          {t("its gift isn't offered any more")}
        </>
      );
    else if (firing.length === 0) warn = t("Every webhook is switched off");
    const counts = {
      gift: firing.filter((r) => r.mapping.trigger === "gift").length,
      chat: firing.filter((r) => r.mapping.trigger === "chat_command").length,
      share: firing.filter((r) => r.mapping.trigger === "share").length,
      follow: firing.filter((r) => r.mapping.trigger === "follower").length,
    };
    body = (
      <div className="wh-vbody">
        <span className="wh-cap">{t("Status")}</span>
        <div className="wh-vname">
          <span className={`wh-dot ${warn ? "is-warn" : "is-ok"}`} aria-hidden="true" />
          {warn ? t("Almost ready") : t("Ready")}
        </div>
        {warn ? (
          <span className="wh-vmeta wh-warnl">
            <WhIcon name="warn" size={16} />
            <span>{warn}</span>
          </span>
        ) : (
          <span className="wh-vmeta">
            {isLive ? t("Sending while you're LIVE") : t("They send as soon as you go LIVE")}
          </span>
        )}
        {firing.length > 0 && (
          <div className="wh-vacts wh-mix">
            <span className="wh-fl">{t("{count} will fire:", { count: firing.length })}</span>
            {counts.gift > 0 && (
              <span className="wh-mx">
                <WhIcon name="gift" size={15} />
                <b>{counts.gift}</b> {tCount(counts.gift, "Gift", "Gifts")}
              </span>
            )}
            {counts.chat > 0 && (
              <span className="wh-mx">
                <WhIcon name="chat" size={15} />
                <b>{counts.chat}</b> {t("Chat")}
              </span>
            )}
            {counts.share > 0 && (
              <span className="wh-mx">
                <WhIcon name="share" size={15} />
                <b>{counts.share}</b> {tCount(counts.share, "Share", "Shares")}
              </span>
            )}
            {counts.follow > 0 && (
              <span className="wh-mx">
                <WhIcon name="follow" size={15} />
                <b>{counts.follow}</b> {tCount(counts.follow, "Follow", "Follows")}
              </span>
            )}
          </div>
        )}
      </div>
    );
  }
  return (
    <section className={`wh-stage${art ? "" : " no-art"}`} aria-label={t("How it works")}>
      <div className="wh-art" aria-hidden="true">
        {art && (
          <>
            <img className="wh-fillart" src={art} alt="" draggable={false} />
            <div className="wh-comp">
              <img src={art} alt="" draggable={false} />
            </div>
          </>
        )}
      </div>
      <div className="wh-console">
        <span className={`wh-horb${on && state === "ready" ? "" : " is-dim"}`} aria-hidden="true">
          <WhIcon name="hook" />
        </span>
        {body}
        <div className="wh-flow">
          <span className="wh-cap">{t("How it works")}</span>
          <div className="wh-stops">
            <div className="wh-stop is-wide">
              <span className="wh-si">
                {sample.iconUrl ? <img src={sample.iconUrl} alt="" draggable={false} /> : <WhIcon name="gift" />}
              </span>
              <span className="wh-stx">
                <b>{social ? t("A viewer gifts, follows, shares or chats") : t("A viewer gifts or chats")}</b>
              </span>
            </div>
            <span className="wh-link" aria-hidden="true" />
            <div className="wh-stop">
              <span className="wh-si is-hms">
                <WhIcon name="boltf" />
              </span>
              <span className="wh-stx">
                <b>{t("This PC sends")}</b>
                <span className="wh-sd">{t("To the address you set, only while you're LIVE")}</span>
              </span>
            </div>
            <span className="wh-link" aria-hidden="true" />
            <div className="wh-stop">
              <span className="wh-si">
                <WhIcon name="plug" />
              </span>
              <span className="wh-stx">
                <b>{t("Your tool reacts")}</b>
                <span className="wh-sd">{t("Streamer.bot, Zapier and more")}</span>
              </span>
            </div>
          </div>
          <div className="wh-fnote">
            <span>
              <WhIcon name="pc" size={15} />
              {t("Works with apps on this PC, your home network or online.")}
            </span>
            <span>
              <WhIcon name="note" size={15} />
              {t("Can play a sound here too")}
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}
function ProfileBar(props) {
  const t = useT();
  const { profiles, profilesLocked, paymentsEnabled, onSwitchProfile, onNewProfile, onRenameProfile } = props;
  const { onDeleteProfile, onUnlockProfiles } = props;
  const lock = lockCopy(t, paymentsEnabled);
  const [menu, setMenu] = useState(null);
  const closeMenu = useCallback(() => setMenu(null), []);
  if (profilesLocked) {
    return (
      <div className="wh-prof is-locked" role="note">
        <span className="wh-plk">
          <WhIcon name="lock" size={16} />
        </span>
        <span className="wh-ptx">
          <b>{t("Webhook profiles")}</b>
          <span>{t("Group webhooks into profiles and switch the whole set in one click.")}</span>
        </span>
        <button type="button" className="wh-btn wh-pri wh-punl" onClick={onUnlockProfiles}>
          {lock.unlock}
        </button>
      </div>
    );
  }
  if (!profiles) return null;
  const menuProfile = menu ? profiles.find((p) => p.id === menu.id) : null;
  return (
    <fieldset className="wh-prof" aria-label={t("Webhook profiles")}>
      <span className="wh-plbl">{t("Profile")}</span>
      <div className="wh-chips">
        {profiles.map((p) => (
          <span key={p.id} className={`wh-chip${p.active ? " is-on" : ""}`}>
            <button
              type="button"
              className="wh-chipb"
              aria-pressed={p.active}
              onClick={() => onSwitchProfile(p.id)}
              title={p.active ? t("Running now") : t("Switch to {profile}", { profile: p.name })}
            >
              {p.active && <span className="wh-dot is-ok" aria-hidden="true" />}
              <span className="wh-chipn">{p.name}</span>
              <span className="wh-chipc ql-num">{p.count}</span>
            </button>
            {p.active && (
              <button
                type="button"
                className={`wh-chipm${menu?.id === p.id ? " is-open" : ""}`}
                aria-label={t("More for {profile}", { profile: p.name })}
                aria-haspopup="menu"
                aria-expanded={menu?.id === p.id}
                onClick={(e) => {
                  const anchor = e.currentTarget;
                  setMenu((cur) => (cur?.id === p.id ? null : { id: p.id, anchor }));
                }}
              >
                <WhIcon name="more" size={15} />
              </button>
            )}
          </span>
        ))}
        <button type="button" className="wh-chip wh-chipnew" onClick={onNewProfile}>
          <WhIcon name="plus" size={14} />
          {t("New profile")}
        </button>
      </div>
      <span className="wh-prun">
        <Rich
          text={t("Only **{profile}** is running. The others wait until you switch.", {
            profile: plain(profiles.find((p) => p.active)?.name ?? ""),
          })}
        />
      </span>
      {menu && menuProfile && (
        <QgPopover anchor={menu.anchor} onClose={closeMenu} align="left" label={menuProfile.name} className="qwh-pop">
          <QgMenuItem
            icon={<WhIcon name="edit" size={16} />}
            onClick={() => {
              closeMenu();
              onRenameProfile(menuProfile.id);
            }}
          >
            {t("Rename…")}
          </QgMenuItem>
          {!menuProfile.isDefault && (
            <>
              <QgMenuRule />
              <QgMenuItem
                danger
                icon={<WhIcon name="trash" size={16} />}
                onClick={() => {
                  closeMenu();
                  onDeleteProfile(menuProfile.id);
                }}
              >
                {t("Delete profile…")}
              </QgMenuItem>
            </>
          )}
        </QgPopover>
      )}
    </fieldset>
  );
}
function HooksPanel(props) {
  const t = useT();
  const { rows, listState, platformName, hideOnLive, onHideOnLive, onAdd, onRetry, master, social } = props;
  const headingId = useId();
  const hideId = useId();
  const active = rows.filter(isFiring).length;
  const withSound = rows.filter((r) => r.mapping.audioUploadId).length;
  return (
    <section className="wh-glass wh-hooks" aria-labelledby={headingId}>
      <header className="wh-phd">
        <h2 id={headingId}>{t("Your webhooks")}</h2>
        {(listState === "list" || listState === "empty") && <span className="wh-count">{rows.length}</span>}
        <span className="wh-plat">{t("on {platform}", { platform: platformName })}</span>
        <span className="wh-sp" />
        {listState === "list" && (
          <>
            <span className="wh-summ" aria-label={t("Webhook summary")}>
              <b>{rows.length}</b> {t("Total")}
              <i />
              <b>{active}</b> {t("Active")}
              <i />
              <b>{withSound}</b> {t("With sound")}
            </span>
            <div
              className="wh-hide"
              title={t(
                "Addresses can hold private keys. While you're LIVE they're hidden on this page, so viewers never see them.",
              )}
            >
              <WhIcon name="eyeoff" size={16} />
              <span className="wh-hl">
                <b id={hideId}>{t("Hide addresses on LIVE")}</b>
                <small>{t("Saved on this PC")}</small>
              </span>
              <button
                type="button"
                className="wh-tg"
                role="switch"
                aria-checked={hideOnLive}
                aria-labelledby={hideId}
                onClick={() => onHideOnLive(!hideOnLive)}
              />
            </div>
          </>
        )}
      </header>
      {(listState === "list" || listState === "empty") && <ProfileBar {...props} />}
      {(listState === "list" || listState === "loading") && (
        <div className="wh-cols" aria-hidden="true">
          <span className="wh-cap wh-c1">{t("When")}</span>
          <span className="wh-cap">{t("Sends to")}</span>
          <span className="wh-cap wh-c3">
            <span className="wh-l">{t("Also plays")}</span>
            <span className="wh-s">{t("Sound")}</span>
          </span>
          <span className="wh-cap wh-c4">
            <span>{t("On")}</span>
          </span>
        </div>
      )}
      {listState === "list" && <RowList {...props} />}
      {listState === "list" && (
        <div className="wh-lfoot">
          <WhIcon name="info" size={16} />
          <span>
            <Rich
              text={t(
                "Press {test} to send a pretend event from **Test User**. Your tool should react right away, and you'll hear its sound if it has one.",
                slots({ test: true }),
              )}
              nodes={{
                test: (
                  <span className="wh-kbd">
                    <WhIcon name="playf" size={9} />
                    {t("Test")}
                  </span>
                ),
              }}
            />
          </span>
        </div>
      )}
      {listState === "loading" && <QsPanelLoading rows={4} label={t("Loading webhooks...")} />}
      {listState === "error" && (
        <QsPanelError
          title={t("Couldn't load your webhooks")}
          body={t("Check your internet connection, then try again.")}
          error={props.loadError}
          onRetry={onRetry}
          retrying={props.retrying}
        />
      )}
      {listState === "empty" && (
        <EmptyState onAdd={onAdd} masterOn={master?.on ?? false} social={social} giftArt={props.sample.iconUrl} />
      )}
    </section>
  );
}
function RowList(props) {
  const t = useT();
  const locale = useLocale();
  const when = useWhen();
  const { rows, selected, tierLines, isLive, hideOnLive, paymentsEnabled, cap } = props;
  const lock = lockCopy(t, paymentsEnabled);
  const { onSelect, onEdit, onToggle, onTest, onDelete, onUpgrade, onAdd, onMoveRow, onCopyRow } = props;
  const otherProfiles = (props.profiles ?? []).filter((p) => !p.active);
  const [menu, setMenu] = useState(props.initialMenuFor ? { id: props.initialMenuFor, anchor: null } : null);
  const closeMenu = useCallback(() => setMenu(null), []);
  const hidden = isLive && hideOnLive;
  const lockedCount = rows.filter((r) => r.locked).length;
  const menuRow = menu ? rows.find((r) => r.mapping.id === menu.id) : null;
  return (
    <div className="wh-list">
      {rows.map((row, index) => {
        const m = row.mapping;
        const line = tierLines.find((l) => l.index === index);
        const info = describeAddress(m.url);
        const place = placeLabel(info, t);
        const wait = m.cooldownMs > 0 ? t("waits {time}", { time: formatWait(m.cooldownMs, t, locale) }) : t("no wait");
        const pathParts = splitUrlTokens(info.rest);
        const isSel = selected?.mapping.id === m.id;
        const fixLabel = t("Fix the address for {name}", { name: row.title });
        const sound = row.audio ? splitExt(row.audio.originalName) : null;
        const destInner = (
          <span className="wh-dtx">
            <b>
              {hidden ? (
                <span className="wh-hn">{t("Address hidden")}</span>
              ) : (
                <span className="wh-hn">{hostLabel(info) || m.url}</span>
              )}
              {(place.tool || place.where) && (
                <span className={`wh-lan${info.helper === "discord" ? " is-warn" : ""}`}>
                  {place.tool ?? place.where}
                  {place.tool && place.where && (
                    <span className="wh-lx">
                      {" · "}
                      {place.where}
                    </span>
                  )}
                </span>
              )}
            </b>
            <code>
              {hidden
                ? "••••••"
                : pathParts.map((p) =>
                    p.token ? (
                      <span key={p.at} className="wh-t">
                        {p.text}
                      </span>
                    ) : (
                      <Fragment key={p.at}>{p.text}</Fragment>
                    ),
                  )}
              <span className="wh-mq">
                {" · "}
                <span className="wh-meth">{m.method}</span>
              </span>
            </code>
            {row.outcome && !row.locked && (
              <OutcomeChip outcome={row.outcome} onFix={() => onEdit(m.id, "address")} fixLabel={fixLabel} />
            )}
          </span>
        );
        return (
          <Fragment key={m.id}>
            {line && (
              <div className="wh-tier">
                <span className="wh-tl">
                  <span className="wh-meter" aria-hidden="true">
                    {pips(Math.min(cap ?? 0, 8), "")}
                    {pips(Math.min(lockedCount, 4), "is-x")}
                  </span>
                  <span>
                    <Rich
                      text={t("**{running} of {cap}** webhooks running", {
                        running: Math.min(cap ?? 0, rows.length),
                        cap: cap ?? 0,
                      })}
                    />
                    {" · "}
                    <span className="wh-pz">{tCount(lockedCount, "{count} paused", "{count} paused")}</span>
                  </span>
                </span>
                <span className="wh-rule" />
                {paymentsEnabled && (
                  <button type="button" onClick={onUpgrade}>
                    <WhIcon name="lock" size={14} />
                    {t("Unlock {count} more", { count: line.unlocks })}
                    <span>
                      {NBSP}
                      {t("with {tier}", { tier: line.tier })}
                    </span>
                  </button>
                )}
              </div>
            )}
            <div
              id={`wh-row-${m.id}`}
              className={`wh-row${isSel ? " is-sel" : ""}${m.enabled ? "" : " is-off"}${row.locked ? " is-locked" : ""}${row.gone && !row.locked ? " is-gone" : ""}`}
            >
              <Tok row={row} />
              <button
                type="button"
                className="wh-when"
                aria-pressed={isSel}
                aria-label={t("Show {name} on the right", { name: row.title })}
                onClick={() => onSelect(m.id)}
              >
                <b>
                  <span className="wh-tn">{row.title}</span>
                  {!m.enabled && !row.locked && <span className="wh-offtag">{t("Off")}</span>}
                  {row.gone && !row.locked && (
                    <span className="wh-gtag">
                      <WhIcon name="warn" size={12} />
                      {t("Unavailable")}
                    </span>
                  )}
                </b>
                <span className="wh-m">
                  {row.gone && !row.locked ? (
                    <Rich
                      text={t("**{gift}** · no longer offered in your country", { gift: plain(row.giftLabel ?? "") })}
                    />
                  ) : (
                    <>
                      <span className="wh-so">{when(row, false)}</span>
                      <span className="wh-sn">{when(row, true)}</span>
                      <span className="wh-cd">
                        {" · "}
                        {wait}
                      </span>
                    </>
                  )}
                </span>
              </button>
              <span className="wh-wire" aria-hidden="true" />
              {row.locked || (row.gone && !row.locked) ? (
                <span className="wh-dest is-static">{destInner}</span>
              ) : row.outcome && !row.outcome.ok ? (
                <span className="wh-dest">{destInner}</span>
              ) : (
                <button
                  type="button"
                  className="wh-dest"
                  onClick={() => onEdit(m.id, "address")}
                  aria-label={t("Change the address of {name}", { name: row.title })}
                >
                  {destInner}
                </button>
              )}
              {row.locked ? (
                <span className="wh-lacts">
                  <span className="wh-lockt">
                    <WhIcon name="lock" size={14} />
                    {paymentsEnabled && row.lockTier ? lock.needs(row.lockTier) : lock.unlock}
                    {paymentsEnabled && " ·"}
                  </span>
                  {paymentsEnabled && (
                    <button
                      type="button"
                      className="wh-uph"
                      onClick={onUpgrade}
                      title={t("Over your plan's active limit — upgrade to unlock, or remove another.")}
                    >
                      {t("Upgrade")}
                    </button>
                  )}
                  <button
                    type="button"
                    className="wh-ib is-dng"
                    onClick={() => onDelete(m.id)}
                    aria-label={t("Delete {name}", { name: row.title })}
                  >
                    <WhIcon name="trash" size={17} />
                  </button>
                </span>
              ) : row.gone ? (
                <span className="wh-lacts">
                  <button type="button" className="wh-swp" onClick={() => onEdit(m.id, "gift")}>
                    <WhIcon name="gift" size={14} />
                    {t("Swap gift")}
                  </button>
                  <button
                    type="button"
                    className="wh-ib is-dng"
                    onClick={() => onDelete(m.id)}
                    aria-label={t("Delete {name}", { name: row.title })}
                  >
                    <WhIcon name="trash" size={17} />
                  </button>
                </span>
              ) : (
                <>
                  {row.audio && sound ? (
                    <button
                      type="button"
                      className="wh-snd"
                      onClick={() => onEdit(m.id, "sound")}
                      title={row.audio.originalName}
                      aria-label={t("Edit sound for {name}", { name: row.title })}
                    >
                      <WhIcon name="note" size={16} />
                      <span className="wh-stx">
                        <b>
                          {sound.base}
                          <span className="wh-ext">{sound.ext}</span>
                        </b>
                        <span className="wh-m">{t("Volume {percent}%", { percent: Math.round(m.volume * 100) })}</span>
                      </span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      className="wh-snd is-add"
                      onClick={() => onEdit(m.id, "sound")}
                      aria-label={t("Add sound for {name}", { name: row.title })}
                      title={t("Add sound")}
                    >
                      <span className="wh-ns">
                        <WhIcon name="note" size={16} />
                        <i>
                          <WhIcon name="plus" size={9} />
                        </i>
                      </span>
                      <span>{t("Add sound")}</span>
                    </button>
                  )}
                  <span className="wh-acts">
                    <button
                      type="button"
                      className="wh-tg"
                      role="switch"
                      aria-checked={m.enabled}
                      aria-label={
                        m.enabled ? t("Disable {name}", { name: row.title }) : t("Enable {name}", { name: row.title })
                      }
                      onClick={() => onToggle(m.id)}
                    />
                    <button
                      type="button"
                      className="wh-test"
                      onClick={() => onTest(m.id)}
                      disabled={row.testing}
                      aria-label={t("Test {name}", { name: row.title })}
                      aria-busy={row.testing}
                    >
                      {row.testing ? (
                        <span className="wh-spin" aria-hidden="true" />
                      ) : (
                        <WhIcon name="playf" size={12} />
                      )}
                      {t("Test")}
                    </button>
                    <button
                      type="button"
                      className="wh-ib wh-ed"
                      onClick={() => onEdit(m.id)}
                      aria-label={t("Edit {name}", { name: row.title })}
                    >
                      <WhIcon name="edit" size={17} />
                    </button>
                    <button
                      type="button"
                      className={`wh-ib${menu?.id === m.id ? " is-open" : ""}`}
                      aria-label={t("More for {name}", { name: row.title })}
                      aria-haspopup="menu"
                      aria-expanded={menu?.id === m.id}
                      ref={(el) => {
                        if (el && menu?.id === m.id && !menu.anchor) setMenu({ id: m.id, anchor: el });
                      }}
                      onClick={(e) => {
                        const anchor = e.currentTarget;
                        setMenu((cur) => (cur?.id === m.id ? null : { id: m.id, anchor }));
                      }}
                    >
                      <WhIcon name="more" size={17} />
                    </button>
                  </span>
                </>
              )}
            </div>
          </Fragment>
        );
      })}
      <button type="button" className="wh-addrow" onClick={() => onAdd()}>
        <WhIcon name="plus" size={15} />
        {t("Add another webhook")}
        <span>
          {SEP}
          {t("pick what sets it off, paste the address, test it")}
        </span>
      </button>
      {menu?.anchor && menuRow && (
        <QgPopover anchor={menu.anchor} onClose={closeMenu} align="right" label={menuRow.title} className="qwh-pop">
          <QgMenuItem
            icon={<WhIcon name="edit" size={16} />}
            onClick={() => {
              closeMenu();
              onEdit(menuRow.mapping.id);
            }}
          >
            {t("Edit")}
          </QgMenuItem>
          <QgMenuItem
            icon={<WhIcon name="play" size={16} />}
            disabled={menuRow.testing}
            onClick={() => {
              closeMenu();
              onTest(menuRow.mapping.id);
            }}
          >
            {t("Send a test")}
          </QgMenuItem>
          {otherProfiles.length > 0 && (
            <>
              <QgMenuRule />
              {otherProfiles.map((p) => (
                <QgMenuItem
                  key={`move-${p.id}`}
                  icon={<WhIcon name="right" size={16} />}
                  onClick={() => {
                    closeMenu();
                    onMoveRow(menuRow.mapping.id, p.id);
                  }}
                >
                  {t("Move to {profile}", { profile: p.name })}
                </QgMenuItem>
              ))}
              {otherProfiles.map((p) => (
                <QgMenuItem
                  key={`copy-${p.id}`}
                  icon={<WhIcon name="copy" size={16} />}
                  onClick={() => {
                    closeMenu();
                    onCopyRow(menuRow.mapping.id, p.id);
                  }}
                >
                  {t("Copy to {profile}", { profile: p.name })}
                </QgMenuItem>
              ))}
            </>
          )}
          <QgMenuRule />
          <QgMenuItem
            danger
            icon={<WhIcon name="trash" size={16} />}
            onClick={() => {
              closeMenu();
              onDelete(menuRow.mapping.id);
            }}
          >
            {t("Delete…")}
          </QgMenuItem>
        </QgPopover>
      )}
    </div>
  );
}
const IDEAS = [
  {
    kind: "lights",
    title: "Flash your room lights",
    desc: "When someone sends a Rose, run a light scene in your smart home.",
    with: "With **Home Assistant**",
    from: "gift-art",
    to: "bulb",
  },
  {
    kind: "action",
    title: "Run a stream action",
    desc: "When someone types !hype, start an action in a tool on this PC.",
    with: "With **Streamer.bot or SAMMI**",
    from: "chat",
    to: "pc",
  },
  {
    kind: "follower",
    title: "Log every new follower",
    desc: "Add a row to a spreadsheet, or start any automation you like.",
    with: "With **Zapier, Make, n8n**",
    from: "follow",
    to: "sheet",
    social: true,
  },
  {
    kind: "server",
    title: "Send to my own server",
    desc: "Anything that takes JSON. See the right panel.",
    with: "For **developers**",
    from: "gift",
    to: "code",
  },
];
function EmptyState({ onAdd, masterOn, social, giftArt }) {
  const t = useT();
  const ideas = IDEAS.filter((i) => !i.social || social);
  return (
    <>
      <ol className="wh-steps3">
        <li>
          <i>1</i>
          <span>
            <Rich text={t("**Add a webhook** · start from an idea below")} />
          </span>
        </li>
        <li>
          <i>2</i>
          <span>
            <Rich text={t("**Test it** · sends a pretend event")} />
          </span>
        </li>
        <li>
          <i>3</i>
          <span>
            <Rich
              text={
                masterOn
                  ? t("**Go LIVE** · webhooks send while you're LIVE")
                  : t("**Turn webhooks on** · press Turn on above")
              }
            />
          </span>
        </li>
      </ol>
      <div className="wh-empty">
        <div className="wh-ehd">
          <b>
            {social
              ? t("What should happen when viewers gift, follow or chat?")
              : t("What should happen when viewers gift or chat?")}
          </b>
          <span>{t("Pick an idea to get step-by-step help, or start from scratch.")}</span>
        </div>
        <div className={`wh-ideas${ideas.length === 3 ? " is-3" : ""}`}>
          {ideas.map((idea) => (
            <button key={idea.kind} type="button" className="wh-idea" onClick={() => onAdd(idea.kind)}>
              <span className="wh-pic" aria-hidden="true">
                <span className="wh-pi">
                  {idea.from === "gift-art" && giftArt ? (
                    <img src={giftArt} alt="" draggable={false} />
                  ) : (
                    <WhIcon name={idea.from === "gift-art" ? "gift" : idea.from} />
                  )}
                </span>
                <i className="wh-ln" />
                <span className="wh-pi is-hms is-sm">
                  <WhIcon name="boltf" />
                </span>
                <i className="wh-ln" />
                <span className="wh-pi">
                  <WhIcon name={idea.to} />
                </span>
              </span>
              <span className="wh-itx">
                <b>{t(idea.title)}</b>
                <span className="wh-ds">{t(idea.desc)}</span>
                <span className="wh-wk">
                  <Rich text={t(idea.with)} />
                </span>
              </span>
              <span className="wh-go">
                <span>{t("Set up")}</span>
                <WhIcon name="right" size={14} />
              </span>
            </button>
          ))}
        </div>
        <div className="wh-ebot">
          <button type="button" className="wh-btn wh-sec" onClick={() => onAdd()}>
            <WhIcon name="plus" size={17} />
            {t("Start from scratch")}
          </button>
          <span className="wh-dnote">
            <WhIcon name="warn" size={16} />
            <span>
              <Rich text={t("**Want a Discord message?** Send it to Streamer.bot or a bot and let it post for you.")} />
            </span>
          </span>
        </div>
      </div>
    </>
  );
}
function Peek(props) {
  const t = useT();
  const locale = useLocale();
  const { listState, selected, sample, platformName, isLive, hideOnLive, onEdit, onDelete } = props;
  const [mode, setMode] = useState("live");
  if (listState === "loading") {
    return (
      <aside className="wh-glass wh-peek" aria-hidden="true">
        <header className="wh-phd">
          <span className="wh-sk" style={{ width: 30, height: 30, borderRadius: 999 }} />
          <span className="wh-sk" style={{ width: 160, height: 16 }} />
        </header>
        <div className="wh-pksk">
          <span className="wh-sk is-a" />
          <span className="wh-sk is-b" />
          <span className="wh-sk is-c" />
          <span className="wh-sk is-d" />
        </div>
      </aside>
    );
  }
  if (listState !== "list" || !selected) {
    return (
      <aside className="wh-glass wh-peek" aria-label={t("What your tool gets")}>
        <header className="wh-phd">
          <h2>{t("What is a webhook?")}</h2>
        </header>
        <p className="wh-plain">
          <WhIcon name="bulb" size={17} />
          <span>
            <Rich
              text={t(
                "A short message this app sends to an address you choose, like a doorbell for your other tools. Here is one for a gift, **exactly as it is sent**.",
              )}
            />
          </span>
        </p>
        <div className="wh-shd">
          <span className="wh-cap">{t("What your tool gets")}</span>
        </div>
        <RequestPreview
          url="https://example.com/gift?name={nickname}"
          method="POST"
          trigger="gift"
          gift={sample.gift}
          mode="live"
          footnote={false}
        />
        <div className="wh-shd wh-fl">
          <span className="wh-cap">{t("Fill-ins for your address")}</span>
          <small>{t("Click to copy")}</small>
        </div>
        <FillIns platformName={platformName} />
      </aside>
    );
  }
  const m = selected.mapping;
  const info = describeAddress(m.url);
  const toolName = info.tool ?? (info.where === "online" ? info.hostname : null);
  const tool =
    info.where === "pc"
      ? toolName
        ? t("**{tool}** on this PC", { tool: plain(toolName) })
        : t("**a tool on this PC**")
      : info.where === "network"
        ? t("**{tool}** on your network", { tool: plain(toolName ?? info.hostname) })
        : t("**{tool}**", { tool: plain(toolName ?? info.hostname) });
  const whenClause =
    m.trigger === "gift"
      ? m.giftId
        ? t("When someone sends **{gift}**", { gift: plain(selected.giftLabel ?? "") })
        : t("When someone sends **any gift**")
      : m.trigger === "follower"
        ? t("When someone **follows you**")
        : m.trigger === "share"
          ? t("When someone **shares your LIVE**")
          : t("When someone types **{command}**", { command: plain(m.chatCommand ?? "") });
  const wait = formatWait(m.cooldownMs, t, locale);
  const sound = selected.audio ? plain(selected.audio.originalName) : null;
  const sentence =
    sound && m.cooldownMs > 0
      ? t("{when}, this webhook tells {tool} who did it, plays **{sound}**, then waits **{wait}**.", {
          when: whenClause,
          tool,
          sound,
          wait,
        })
      : sound
        ? t("{when}, this webhook tells {tool} who did it and plays **{sound}**. No wait between sends.", {
            when: whenClause,
            tool,
            sound,
          })
        : m.cooldownMs > 0
          ? t("{when}, this webhook tells {tool} who did it, then waits **{wait}**.", { when: whenClause, tool, wait })
          : t("{when}, this webhook tells {tool} who did it. No wait between sends.", { when: whenClause, tool });
  const liveGift =
    m.trigger === "gift" ? (selected.gift ? { id: selected.gift.id, name: selected.gift.name } : sample.gift) : null;
  return (
    <aside className="wh-glass wh-peek" aria-label={t("What your tool gets")}>
      <header className="wh-phd">
        <Tok row={selected} size={30} />
        <h2 title={selected.title}>{selected.title}</h2>
        <span className="wh-sp" />
        {!selected.locked && (
          <button
            type="button"
            className="wh-ib"
            onClick={() => onEdit(m.id)}
            aria-label={t("Edit {name}", { name: selected.title })}
          >
            <WhIcon name="edit" size={17} />
          </button>
        )}
        <button
          type="button"
          className="wh-ib is-dng"
          onClick={() => onDelete(m.id)}
          aria-label={t("Delete {name}", { name: selected.title })}
        >
          <WhIcon name="trash" size={17} />
        </button>
      </header>
      <p className="wh-plain">
        <WhIcon name="bulb" size={17} />
        <span>
          <Rich text={sentence} />
        </span>
      </p>
      <div className="wh-shd">
        <span className="wh-cap wh-ellip">
          <span className="wh-wd">{t("What your tool gets")}</span>
          <span className="wh-wn">{t("Your tool gets")}</span>
        </span>
        <fieldset className="wh-seg" aria-label={t("What your tool gets")}>
          <button
            type="button"
            aria-pressed={mode === "live"}
            className={mode === "live" ? "is-on" : undefined}
            onClick={() => setMode("live")}
          >
            {t("On LIVE")}
          </button>
          <button
            type="button"
            aria-pressed={mode === "test"}
            className={mode === "test" ? "is-on" : undefined}
            onClick={() => setMode("test")}
          >
            {t("On Test")}
          </button>
        </fieldset>
      </div>
      <RequestPreview
        url={m.url}
        method={m.method}
        trigger={m.trigger}
        gift={liveGift}
        mode={mode}
        hidden={isLive && hideOnLive}
      />
      <div className="wh-shd wh-fl">
        <span className="wh-cap">{t("Fill-ins for your address")}</span>
        <small>{t("Click to copy")}</small>
      </div>
      <FillIns platformName={platformName} />
    </aside>
  );
}
