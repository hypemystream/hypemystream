import { useState, useLayoutEffect, useRef, useEffect, useId, useCallback, Fragment } from "react";
import { clockTime } from "../system/runtime";
import { SupIcon } from "./SupIcons";
import {
  sizeTokens,
  DISCORD_LABEL,
  statusInfo,
  filterCounts,
  isClosed,
  unreadFor,
  rowTime,
  dayMonth,
  STATUS_ORDER,
  formatFileSize,
  agentName,
  hidesBody,
  dayLabel,
  IMAGES_PER_TICKET,
  BODY_MAX,
  sortMessages,
  buildUnits,
  imageCount,
  openedOn,
  SUBJECT_MAX,
} from "./thread";
import { tCount } from "@hms/i18n";
import { useT } from "@hms/i18n/react";

function usePageSize(ref) {
  const [size, setSize] = useState({ w: "", h: "" });
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const apply = () => {
      const rect = el.getBoundingClientRect();
      const next = sizeTokens(rect.width, rect.height);
      setSize((prev) => (prev.w === next.w && prev.h === next.h ? prev : next));
    };
    apply();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(apply);
    observer.observe(el);
    return () => observer.disconnect();
  }, [ref]);
  return size;
}

export function SupportFrame({ view, ambientArt, head, guide, children, onSize }) {
  const ref = useRef(null);
  const size = usePageSize(ref);
  const onSizeRef = useRef(onSize);
  onSizeRef.current = onSize;
  useEffect(() => {
    onSizeRef.current?.(size);
  }, [size]);
  return (
    <div ref={ref} className="qsp" data-view={view} data-w={size.w} data-h={size.h}>
      {ambientArt && (
        <div className="qsp-ambient" aria-hidden="true">
          <img src={ambientArt} alt="" draggable={false} />
        </div>
      )}
      <div className="qsp-help">
        {head}
        <div className="qsp-body">
          {guide}
          {children}
        </div>
      </div>
    </div>
  );
}

export function SupportHead({ onBack, version, onCopyVersion, versionCopied, selfHosted = false }) {
  const t = useT();
  return (
    <div className="qsp-head">
      {onBack && (
        <button type="button" className="qsp-back qsp-onart" onClick={onBack} title={t("Back")}>
          <SupIcon name="left" />
          {t("Play")}
        </button>
      )}
      <h1>{t("Help & support")}</h1>
      <span className="qsp-sub">
        <b>{t("How can we help?")}</b>{" "}
        {selfHosted
          ? "Chat with the team and other streamers on Discord, or report an issue on GitHub."
          : t("Chat with the team and other streamers on Discord, or message the team privately here.")}
      </span>
      <span className="qsp-sp" />
      {version && (
        <div className="qsp-appinfo" title={t("Copies your app version to paste into a message")}>
          <span className="qsp-k">{t("Version")}</span>
          <b className="qsp-num">{version}</b>
          <button type="button" className="qsp-btn qsp-btn--sm qsp-btn--ghost" onClick={onCopyVersion}>
            <SupIcon name={versionCopied ? "check" : "copy"} />
            {versionCopied ? t("Copied") : t("Copy")}
          </button>
        </div>
      )}
    </div>
  );
}

function useScrollCut(ref) {
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const paint = () => {
      const can = el.scrollHeight > el.clientHeight + 1;
      const top = can && el.scrollTop > 1;
      const bottom = can && el.scrollTop + el.clientHeight < el.scrollHeight - 1;
      const cut = `${top ? "t" : ""}${bottom ? "b" : ""}`;
      if (cut) el.dataset.cut = cut;
      else delete el.dataset.cut;
    };
    paint();
    el.addEventListener("scroll", paint, { passive: true });
    const observer = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(paint);
    observer?.observe(el);
    const mutations = new window.MutationObserver(paint);
    mutations.observe(el, { childList: true, subtree: true, attributes: true, attributeFilter: ["hidden", "class"] });
    return () => {
      el.removeEventListener("scroll", paint);
      observer?.disconnect();
      mutations.disconnect();
    };
  }, [ref]);
}

export function Doors({
  posters,
  composing,
  bugSheetOpen,
  fixOpen,
  onToggleFix,
  setupGameName,
  discordCopied,
  onJoinDiscord,
  onCopyDiscord,
  onMessageTeam,
  onReportBug,
  onClearCache,
  onOpenSetup,
  selfHosted = false,
  onOpenReleases,
}) {
  const t = useT();
  const fixRef = useRef(null);
  const listId = useId();
  useEffect(() => {
    if (!fixOpen) return;
    const floating = () => {
      const list = fixRef.current?.querySelector(".qsp-fl");
      return list ? getComputedStyle(list).position === "absolute" : false;
    };
    const onDown = (e) => {
      if (floating() && !fixRef.current?.contains(e.target)) onToggleFix(false);
    };
    const onKey = (e) => {
      if (e.key === "Escape" && floating()) onToggleFix(false);
    };
    window.addEventListener("mousedown", onDown);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("mousedown", onDown);
      window.removeEventListener("keydown", onKey);
    };
  }, [fixOpen, onToggleFix]);
  const columns = Array.from({ length: 7 }, (_, n) => ({ id: `col${n}`, tiles: [] }));
  if (posters.length > 0) {
    for (let n = 0; n < 42; n++) {
      const src = posters[n % posters.length];
      columns[n % 7].tiles.push({ key: `${src}#${Math.floor(n / posters.length)}`, src });
    }
  }
  return (
    <div className="qsp-guide">
      <section className="qsp-glass qsp-door qsp-dc" aria-label="Discord">
        <div className="qsp-art" aria-hidden="true">
          <div className="qsp-mos">
            {columns.map((col) => (
              <div key={col.id} className="qsp-mos-col">
                {col.tiles.map((tile) => (
                  <img key={tile.key} src={tile.src} alt="" draggable={false} />
                ))}
              </div>
            ))}
          </div>
          <div className="qsp-tint" />
          <div className="qsp-vg">
            <span className="qsp-dcmark">
              <SupIcon name="discord" />
            </span>
          </div>
        </div>
        <div className="qsp-dbody">
          <span className="qsp-dico">
            <SupIcon name="discord" />
          </span>
          <div className="qsp-dtx">
            <span className="qsp-eb">{t("The HypeMyStream community")}</span>
            <h3>
              <span className="qsp-tl1">{t("Chat with us on Discord")}</span>
              <span className="qsp-tl2">{t("Join our Discord")}</span>
            </h3>
            <p className="qsp-long">{t("Chat with the team and other streamers.")}</p>
            <p className="qsp-short qsp-num">{DISCORD_LABEL}</p>
          </div>
          <div className="qsp-dact">
            <button type="button" className="qsp-btn qsp-btn--lg qsp-dcj" onClick={onJoinDiscord}>
              <SupIcon name="discord" />
              {t("Join our Discord")}
              <SupIcon name="ext" />
            </button>
            <button
              type="button"
              className={`qsp-cpy${discordCopied ? " is-done" : ""}`}
              onClick={onCopyDiscord}
              title={discordCopied ? t("Copied") : t("Copy link")}
              aria-label={t("Copy Discord link")}
            >
              <SupIcon name={discordCopied ? "check" : "copy"} />
            </button>
            <span className="qsp-url qsp-num">{DISCORD_LABEL}</span>
          </div>
          <SupIcon name="ext" className="qsp-chev" />
        </div>
        <button type="button" className="qsp-dc-hit" onClick={onJoinDiscord} aria-label={t("Join our Discord")} />
      </section>
      {selfHosted ? (
        <button type="button" className="qsp-glass qsp-door qsp-tk" onClick={onMessageTeam}>
          <div className="qsp-dbody">
            <span className="qsp-dico">
              <SupIcon name="chat" />
            </span>
            <div className="qsp-dtx">
              <h3>Report an issue on GitHub</h3>
              <p className="qsp-long">Private tickets need the HypeMyStream service, so they're off here.</p>
              <p className="qsp-short">Opens GitHub issues</p>
            </div>
            <SupIcon name="ext" className="qsp-chev" />
          </div>
        </button>
      ) : (
        <button
          type="button"
          className={`qsp-glass qsp-door qsp-tk${composing ? " is-on" : ""}`}
          onClick={onMessageTeam}
          aria-pressed={composing}
        >
          <div className="qsp-dbody">
            <span className="qsp-dico">
              <SupIcon name="chat" />
            </span>
            <div className="qsp-dtx">
              <h3>{t("Message the team")}</h3>
              <p className="qsp-long">{t("Opens a private ticket. Replies land here as a chat.")}</p>
              <p className="qsp-short">{t("Opens a private ticket")}</p>
            </div>
            <SupIcon name="right" className="qsp-chev" />
          </div>
        </button>
      )}
      {selfHosted ? (
        <button type="button" className="qsp-glass qsp-door qsp-bug" onClick={onOpenReleases}>
          <div className="qsp-dbody">
            <span className="qsp-dico">
              <SupIcon name="bell" />
            </span>
            <div className="qsp-dtx">
              <h3>New versions on GitHub</h3>
              <p className="qsp-long">Releases list what changed. Bug reports are off in the self-hosted version.</p>
              <p className="qsp-short">Opens GitHub Releases</p>
            </div>
            <SupIcon name="ext" className="qsp-chev" />
          </div>
        </button>
      ) : (
        <button
          type="button"
          className={`qsp-glass qsp-door qsp-bug${bugSheetOpen ? " is-on" : ""}`}
          onClick={onReportBug}
          aria-haspopup="dialog"
        >
          <div className="qsp-dbody">
            <span className="qsp-dico">
              <SupIcon name="bug" />
            </span>
            <div className="qsp-dtx">
              <h3>{t("Report a game bug")}</h3>
              <p className="qsp-long">
                {t("Sends diagnostics if you say yes. For a reply, message the team instead.")}
              </p>
              <p className="qsp-short">{t("Can send diagnostics")}</p>
            </div>
            <SupIcon name="right" className="qsp-chev" />
          </div>
        </button>
      )}
      <section ref={fixRef} className={`qsp-glass qsp-fix${fixOpen ? " is-open" : ""}`} aria-label={t("Quick fixes")}>
        <button
          type="button"
          className="qsp-fhd"
          aria-expanded={fixOpen}
          aria-controls={listId}
          onClick={() => onToggleFix(!fixOpen)}
        >
          <span className="qsp-dico">
            <SupIcon name="wand" />
          </span>
          <span>
            <b>{t("Quick fixes")}</b>{" "}
            <span className="qsp-s">
              {"· "}
              {t("try these first")}
            </span>
          </span>
          <SupIcon name="down" className="qsp-cv" />
        </button>
        <ul className="qsp-fl" id={listId}>
          <li>
            <div>
              <b>{t("Sounds or banners missing")}</b>
              <span>{t("Downloads them again and reloads the app. Settings stay.")}</span>
            </div>
            <button type="button" className="qsp-btn qsp-btn--sm qsp-btn--sec" onClick={onClearCache}>
              {t("Clear cache & reload")}
            </button>
          </li>
          {setupGameName && (
            <li>
              <div>
                <b>{t("Mod says it isn't installed")}</b>
                <span>{t("Runs {game}'s setup again.", { game: setupGameName })}</span>
              </div>
              <button type="button" className="qsp-btn qsp-btn--sm qsp-btn--sec" onClick={onOpenSetup}>
                {t("Open setup")}
              </button>
            </li>
          )}
        </ul>
      </section>
    </div>
  );
}

function StatusTag({ status }) {
  const t = useT();
  const { tone, label } = statusInfo(status, t);
  return (
    <span className={`qsp-st is-${tone}`}>
      {tone === "closed" ? <SupIcon name="check" /> : <i />}
      {label}
    </span>
  );
}

export function TicketList({
  tickets,
  unread,
  shownId,
  filter,
  onFilter,
  onOpen,
  draftTitle,
  composing,
  onOpenDraft,
  now,
  locale,
}) {
  const t = useT();
  const [closedOpen, setClosedOpen] = useState(false);
  const listRef = useRef(null);
  useScrollCut(listRef);
  const counts = filterCounts(tickets);
  const name = useId();
  const active = tickets.filter((ticket) => !isClosed(ticket));
  const closed = tickets.filter(isClosed);
  const row = (ticket, extra = "") => {
    const on = !composing && ticket.id === shownId;
    const count = on ? 0 : unreadFor(ticket, unread);
    const closedRow = isClosed(ticket);
    return (
      <button
        key={ticket.id}
        type="button"
        className={`qsp-tr${on ? " is-on" : ""}${count > 0 ? " is-unread" : ""}${closedRow ? " is-closed" : ""}${extra}`}
        aria-current={on ? "true" : undefined}
        title={count > 0 ? tCount(count, "{count} new reply", "{count} new replies") : undefined}
        onClick={() => onOpen(ticket.id)}
      >
        <span className="qsp-s">{ticket.subject}</span>
        <span className="qsp-tm qsp-num">{rowTime(ticket.updatedAt, now, locale, t)}</span>
        <span className="qsp-m">
          <StatusTag status={ticket.status} />
          <span className="qsp-od">
            {"· "}
            {t("Opened {date}", { date: dayMonth(ticket.createdAt, now, locale) })}
          </span>
        </span>
        {count > 0 && (
          <span className="qsp-new qsp-num">
            {t("{count} new", { count })}
            <span className="qsp-sr">
              {" · "}
              {tCount(count, "{count} new reply", "{count} new replies")}
            </span>
          </span>
        )}
      </button>
    );
  };
  const filters = [
    { id: "all", label: t("All") },
    { id: "open", label: t("Open") },
    { id: "closed", label: t("Closed") },
  ];
  const shown = filter === "open" ? active : filter === "closed" ? closed : tickets;
  const showDraft = draftTitle !== null && filter !== "closed";
  return (
    <section className="qsp-glass qsp-tix" aria-label={t("Your tickets")}>
      <div className="qsp-thd">
        <h2>{t("Your tickets")}</h2>
      </div>
      <fieldset className="qsp-seg">
        <legend className="qsp-sr">{t("Show")}</legend>
        {filters.map((f) => (
          <label key={f.id}>
            <input type="radio" name={name} value={f.id} checked={filter === f.id} onChange={() => onFilter(f.id)} />
            {f.label} <span className="qsp-n qsp-num">{counts[f.id]}</span>
          </label>
        ))}
      </fieldset>
      <div ref={listRef} className={`qsp-tl qsp-sc${closedOpen ? " is-closed-open" : ""}`}>
        {showDraft && (
          <button type="button" className={`qsp-tr is-draft${composing ? " is-on" : ""}`} onClick={onOpenDraft}>
            <span className="qsp-s">{draftTitle}</span>
            <span className="qsp-tm">{t("Now")}</span>
            <span className="qsp-m">
              <span className="qsp-st is-draft">
                <SupIcon name="pen" />
                {t("Draft")}
              </span>
              <span className="qsp-od">
                {"· "}
                {t("not sent yet")}
              </span>
            </span>
          </button>
        )}
        {filter === "all" ? (
          <>
            {active.map((ticket) => row(ticket))}
            {closed.length > 0 && (
              <>
                <div className="qsp-grp">
                  {t("Closed")} <span className="qsp-gn">{closed.length}</span>
                </div>
                {closed.map((ticket) => row(ticket, " qsp-closed-row"))}
                <button type="button" className="qsp-fold" onClick={() => setClosedOpen(true)}>
                  <span>
                    <b>{t("Closed")}</b>
                    {" · "}
                    {tCount(closed.length, "{count} ticket", "{count} tickets")}
                  </span>
                  <span className="qsp-go">
                    {t("Show")}
                    <SupIcon name="down" />
                  </span>
                </button>
              </>
            )}
          </>
        ) : (
          shown.map((ticket) => row(ticket))
        )}
        {shown.length === 0 && !showDraft && (
          <p className="qsp-tl-empty">
            <b>{filter === "closed" ? t("No closed tickets") : t("No open tickets")}</b>
            {t("Try a different filter")}
          </p>
        )}
      </div>
      <div className="qsp-tf">
        <span className="qsp-ei">
          <SupIcon name="discord" />
        </span>
        <span>{t("Discord tickets stay in Discord. Replies show here and on your profile button.")}</span>
      </div>
    </section>
  );
}

const NEXT = {
  open: { icon: "clock", title: "It's with the team", body: "They'll pick it up soon. Replies show up right here." },
  prog: { icon: "person", title: "Someone on the team is on it", body: "You'll see their reply right here." },
  wait: {
    icon: "reply",
    title: "The team asked you something",
    body: "Reply below and they'll pick it straight back up.",
  },
  closed: null,
  other: null,
};
function StatusLine({ ticket, now, locale, part }) {
  const t = useT();
  const { tone, label } = statusInfo(ticket.status, t);
  const closedOn = dayMonth(ticket.updatedAt, now, locale);
  const next = NEXT[tone];
  const line =
    tone === "open"
      ? t("It's in. The team will pick it up.")
      : tone === "prog"
        ? t("Someone on the team is on it.")
        : tone === "wait"
          ? t("The team asked you something. Reply below.")
          : tone === "closed"
            ? t("The team closed it on {date}.", { date: closedOn })
            : null;
  const steps = STATUS_ORDER.map((status) => ({ status, ...statusInfo(status, t) }));
  if (part === "pill") {
    return (
      <div className="qsp-chs">
        <span className={`qsp-badge is-${tone}`}>
          {tone === "closed" ? <SupIcon name="check" /> : <i />}
          {label}
        </span>
        {line && <span className="qsp-nl">{line}</span>}
      </div>
    );
  }
  return (
    <>
      {(next || tone === "closed") && (
        <div className={`qsp-next${tone === "closed" ? " is-closed" : tone === "wait" ? "" : " is-calm"}`}>
          <span className="qsp-ni">
            <SupIcon name={next ? next.icon : "check"} />
          </span>
          <div>
            <b>{next ? t(next.title) : t("The team closed this on {date}", { date: closedOn })}</b>
            <p>{next ? t(next.body) : t("You can still read it. To reply, message the team again.")}</p>
          </div>
          <div className="qsp-track" aria-label={t("Ticket status: {status}", { status: label })}>
            {steps.map((step, i) => (
              <Fragment key={step.status}>
                {i > 0 && <i className="qsp-ds" />}
                {step.status === ticket.status ? (
                  <span className={`qsp-k is-now is-${step.tone}`}>
                    {step.tone === "closed" ? <SupIcon name="check" /> : <i />}
                    {step.label}
                  </span>
                ) : (
                  <span className="qsp-k">{step.label}</span>
                )}
              </Fragment>
            ))}
          </div>
        </div>
      )}
    </>
  );
}

export function AttachmentCard({ attachment, onOpen, refreshUrl }) {
  const t = useT();
  const [src, setSrc] = useState(attachment.fileUrl);
  const refreshed = useRef(false);
  const isImage = attachment.contentType.startsWith("image/");
  const open = async () => {
    const fresh = await refreshUrl().catch(() => null);
    if (fresh) setSrc(fresh);
    onOpen(fresh ?? src);
  };
  return (
    <div className="qsp-att">
      {isImage && (
        <button type="button" className="qsp-att-img" onClick={open} title={t("Open full size")}>
          <img
            src={src}
            alt={attachment.fileName}
            draggable={false}
            onError={async () => {
              if (refreshed.current) return;
              refreshed.current = true;
              const fresh = await refreshUrl().catch(() => null);
              if (fresh) setSrc(fresh);
            }}
          />
        </button>
      )}
      <span className="qsp-ai">
        <span className="qsp-an">
          <b title={attachment.fileName}>{attachment.fileName}</b>
          <span className="qsp-num">{formatFileSize(attachment.fileSize, t)}</span>
        </span>
        <button type="button" className="qsp-op" onClick={open} aria-label={t("Open full size")}>
          <SupIcon name="ext" />
        </button>
      </span>
    </div>
  );
}

function AgentAvatar({ src }) {
  const [failed, setFailed] = useState(false);
  return (
    <span className="qsp-av">
      {src && !failed ? (
        <img className="qsp-av-img" src={src} alt="" draggable={false} onError={() => setFailed(true)} />
      ) : (
        <SupIcon name="boltFill" />
      )}
    </span>
  );
}
function Message({ unit, locale, renderAttachment }) {
  const t = useT();
  const { message, self } = unit;
  if (unit.system) {
    return (
      <div className="qsp-sys" role="note">
        <span className="qsp-sys-text">{message.body}</span>
        <span className="qsp-num">{clockTime(message.createdAt, locale)}</span>
      </div>
    );
  }
  const agent = self ? null : agentName(message);
  return (
    <div className={`qsp-msg ${self ? "is-you" : "is-them"}`}>
      {!self && <AgentAvatar src={agent ? message.authorAvatar : null} />}
      <div className="qsp-col">
        <span className="qsp-who">
          <b>{self ? t("You") : (agent ?? t("HypeMyStream team"))}</b>
          <span className="qsp-num">{clockTime(message.createdAt, locale)}</span>
        </span>
        {!hidesBody(message) && <div className="qsp-bb">{message.body}</div>}
        {(message.attachments ?? []).map((attachment) => (
          <Fragment key={attachment.id}>{renderAttachment(attachment)}</Fragment>
        ))}
      </div>
    </div>
  );
}
function Thread({ units, resetKey, closedLabel, now, locale, newCount, renderAttachment }) {
  const t = useT();
  const ref = useRef(null);
  useScrollCut(ref);
  const [expanded, setExpanded] = useState(false);
  const [hidden, setHidden] = useState(0);
  const [measuring, setMeasuring] = useState(true);
  const [lastKey, setLastKey] = useState(resetKey);
  if (lastKey !== resetKey) {
    setLastKey(resetKey);
    setExpanded(false);
    setMeasuring(true);
  }
  const signature = `${resetKey}:${units.length}:${units[units.length - 1]?.message.id ?? ""}:${closedLabel ?? ""}`;
  const [lastSignature, setLastSignature] = useState(signature);
  if (lastSignature !== signature) {
    setLastSignature(signature);
    setMeasuring(true);
  }
  useLayoutEffect(() => {
    if (!measuring) return;
    const el = ref.current;
    if (!el) return;
    if (expanded) {
      setHidden(0);
      setMeasuring(false);
      el.scrollTop = el.scrollHeight;
      return;
    }
    const style = getComputedStyle(el);
    const gap = Number.parseFloat(style.rowGap) || 12;
    const avail = el.clientHeight - Number.parseFloat(style.paddingTop) - Number.parseFloat(style.paddingBottom);
    const nodes = Array.from(el.querySelectorAll(":scope > .qsp-unit"));
    const heights = nodes.map((node) => node.offsetHeight);
    const pill = el.querySelector(":scope > .qsp-earlier");
    const pillH = (pill?.offsetHeight || 32) + gap;
    const dayH = (el.querySelector(".qsp-day")?.offsetHeight || 18) + gap;
    const tail = el.querySelector(":scope > .qsp-day.is-end");
    const tailH = tail ? tail.offsetHeight + gap : 0;
    let fold = 0;
    if (avail > 0) {
      const total = (from) => {
        const rest = heights.slice(from);
        let sum = rest.reduce((a, b) => a + b, 0) + gap * Math.max(0, rest.length - 1) + tailH;
        if (from > 0) sum += pillH + (units[from] && !units[from].newDay ? dayH : 0);
        return sum;
      };
      while (fold < heights.length - 1 && total(fold) > avail + 0.5) fold++;
    }
    setHidden(fold);
    setMeasuring(false);
  }, [measuring, expanded, units]);
  useLayoutEffect(() => {
    if (measuring) return;
    const el = ref.current;
    if (el && !expanded) el.scrollTop = el.scrollHeight;
  }, [measuring, expanded]);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    let lastH = el.clientHeight;
    let lastW = el.clientWidth;
    const observer = new ResizeObserver(() => {
      if (el.clientHeight === lastH && el.clientWidth === lastW) return;
      lastH = el.clientHeight;
      lastW = el.clientWidth;
      setMeasuring(true);
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  const shownHidden = measuring ? 0 : hidden;
  const expand = () => {
    const el = ref.current;
    const before = el ? el.scrollHeight : 0;
    setExpanded(true);
    setHidden(0);
    requestAnimationFrame(() => {
      if (!el) return;
      const added = el.scrollHeight - before;
      el.scrollTop = Math.max(0, added - el.clientHeight / 3);
    });
  };
  return (
    <div ref={ref} className="qsp-thread qsp-sc" data-measuring={measuring ? "" : undefined}>
      <button type="button" className="qsp-earlier" hidden={shownHidden === 0} onClick={expand}>
        <SupIcon name="up" />
        {tCount(shownHidden, "Show {count} earlier message", "Show {count} earlier messages")}
      </button>
      {units.map((unit, i) => {
        const carry = i === shownHidden && shownHidden > 0 && !unit.newDay;
        return (
          <div key={unit.message.id} className="qsp-unit" hidden={i < shownHidden}>
            {(unit.newDay || carry) && (
              <div className="qsp-day">{dayLabel(unit.message.createdAt, now, locale, t)}</div>
            )}
            {unit.firstNew && <div className="qsp-day is-new">{tCount(newCount, "New reply", "New replies")}</div>}
            <Message unit={unit} locale={locale} renderAttachment={renderAttachment} />
          </div>
        );
      })}
      {closedLabel && (
        <div className="qsp-day is-end">
          <SupIcon name="check" />
          {closedLabel}
        </div>
      )}
    </div>
  );
}

export function Composer({
  value,
  onChange,
  onSend,
  sending,
  uploading,
  imagesLeft,
  note,
  onAttach,
  onRetrySend,
  onSendAsNew,
  locked,
  textareaRef,
}) {
  const t = useT();
  const canSend = !locked && !sending && !uploading && value.trim().length > 0;
  const noteNode = (() => {
    if (!note) return null;
    switch (note.kind) {
      case "send-failed":
        return (
          <div className="qsp-cmsg is-err" role="alert">
            <SupIcon name="info" />
            <span>
              <b>{t("Couldn't send.")}</b> {note.detail ?? t("Check your connection. Your reply is still here.")}
            </span>
            <button type="button" className="qsp-act" onClick={onRetrySend}>
              {t("Try again")}
            </button>
          </div>
        );
      case "too-large":
        return (
          <div className="qsp-cmsg is-err" role="alert">
            <SupIcon name="image" />
            <span>
              <b>{t("That image is over 5 MB.")}</b> {t("Images can be up to 5 MB.")}
            </span>
            <button type="button" className="qsp-act" onClick={onAttach}>
              {t("Choose another")}
            </button>
          </div>
        );
      case "bad-type":
        return (
          <div className="qsp-cmsg is-err" role="alert">
            <SupIcon name="image" />
            <span>
              <b>{t("That file can't be sent.")}</b> {t("Images can be PNG, JPG, GIF or WebP.")}
            </span>
            <button type="button" className="qsp-act" onClick={onAttach}>
              {t("Choose another")}
            </button>
          </div>
        );
      case "images-used":
        return (
          <output className="qsp-cmsg is-inf">
            <SupIcon name="info" />
            <span>
              <b>{t("{count} of {max} images used.", { count: IMAGES_PER_TICKET, max: IMAGES_PER_TICKET })}</b>{" "}
              {t("Describe the rest in words, or message the team in a new ticket.")}
            </span>
          </output>
        );
      case "closed":
        return (
          <div className="qsp-cmsg is-err" role="alert">
            <SupIcon name="lock" />
            <span>
              <b>{t("The team closed this ticket.")}</b> {t("Your text is still here.")}
            </span>
            <button type="button" className="qsp-act" onClick={onSendAsNew}>
              {t("Send as a new message")}
            </button>
          </div>
        );
      case "upload-failed":
        return (
          <div className="qsp-cmsg is-err" role="alert">
            <SupIcon name="image" />
            <span>
              <b>{t("Couldn't add the image.")}</b> {note.detail ?? t("Check your connection and try again.")}
            </span>
            <button type="button" className="qsp-act" onClick={onAttach}>
              {t("Try again")}
            </button>
          </div>
        );
      case "rate-limited":
        return (
          <div className="qsp-cmsg is-err" role="alert">
            <SupIcon name="clock" />
            <span>
              <b>{t("Too many images at once.")}</b> {t("Wait a few minutes, then add it again.")}
            </span>
          </div>
        );
    }
  })();
  const isErr = note !== null && note.kind !== "images-used";
  return (
    <div className={`qsp-composer${isErr ? " is-err" : value.trim() ? " has-text" : ""}`}>
      <textarea
        ref={textareaRef}
        aria-label={t("Your reply")}
        placeholder={t("Write a reply…")}
        value={value}
        maxLength={BODY_MAX}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
            e.preventDefault();
            if (canSend) onSend();
          }
        }}
      />
      {uploading && (
        <output className="qsp-upl">
          <span className="qsp-spin" />
          {t("Uploading image…")}
        </output>
      )}
      {noteNode}
      <div className="qsp-cbar">
        <button
          type="button"
          className="qsp-btn qsp-btn--sm qsp-btn--ghost qsp-atb"
          onClick={onAttach}
          disabled={locked || uploading || imagesLeft <= 0}
          title={t("Add screenshot (PNG, JPG, GIF, WebP — up to 5 MB · {count} left)", { count: imagesLeft })}
          aria-label={t("Add screenshot")}
        >
          <SupIcon name="image" />
          <span className="qsp-atl">{t("Add screenshot")}</span>
        </button>
        {!locked && (
          <span className="qsp-lim qsp-num">
            {imagesLeft > 0 ? t("{count} left · up to 5 MB", { count: imagesLeft }) : t("0 left")}
          </span>
        )}
        <span className="qsp-sp" />
        <span className="qsp-hint">{withKeys(t("{enter} to send · {shift}+{enter} new line"))}</span>
        <button type="button" className="qsp-btn qsp-btn--pri" onClick={onSend} disabled={!canSend}>
          <SupIcon name="send" />
          {sending ? t("Sending…") : t("Send")}
        </button>
      </div>
    </div>
  );
}

function withKeys(text) {
  const parts = text.split(/(\{enter\}|\{shift\})/);
  let n = 0;
  return parts.map((part) => {
    n += 1;
    if (part === "{enter}")
      return (
        <kbd key={`k${n}`} className="qsp-kbd">
          Enter
        </kbd>
      );
    if (part === "{shift}")
      return (
        <kbd key={`k${n}`} className="qsp-kbd">
          Shift
        </kbd>
      );
    return part ? <span key={`t${n}`}>{part}</span> : null;
  });
}

export function Conversation({
  ticket,
  firstNewId,
  newCount,
  now,
  locale,
  composer,
  onMessageAgain,
  onJoinDiscord,
  renderAttachment,
}) {
  const t = useT();
  const messages = sortMessages(ticket.messages);
  const units = buildUnits(messages, ticket.userId, firstNewId);
  const images = imageCount(ticket);
  const closed = isClosed(ticket);
  return (
    <section className="qsp-glass qsp-pane qsp-conv" aria-label={ticket.subject}>
      <div className="qsp-ch">
        <div className="qsp-cht">
          <h2>{ticket.subject}</h2>
          <div className="qsp-meta">
            <span className="qsp-priv">
              <SupIcon name="lock" />
              {t("Private")}
            </span>
            <i />
            <span>{t("Opened {date}", { date: openedOn(ticket.createdAt, now, locale) })}</span>
            <i />
            <span>{tCount(messages.length, "{count} message", "{count} messages")}</span>
            {images > 0 && (
              <>
                <i className="qsp-hide-n" />
                <span className="qsp-hide-n">
                  {t("{count} of {max} images", { count: images, max: IMAGES_PER_TICKET })}
                </span>
              </>
            )}
          </div>
        </div>
        <span className="qsp-sp" />
        <StatusLine ticket={ticket} now={now} locale={locale} part="pill" />
      </div>
      <StatusLine ticket={ticket} now={now} locale={locale} part="banner" />
      <Thread
        units={units}
        resetKey={ticket.id}
        closedLabel={
          closed && !composer
            ? t("Closed by the team · {date}", { date: dayMonth(ticket.updatedAt, now, locale) })
            : null
        }
        now={now}
        locale={locale}
        newCount={newCount}
        renderAttachment={renderAttachment}
      />
      {composer ?? (
        <div className="qsp-closedbar">
          <span className="qsp-ci">
            <SupIcon name="lock" />
          </span>
          <div className="qsp-cbt">
            <b>{t("This ticket is closed")}</b>
            <span>{t("Still happening? Message the team again and they'll pick it up.")}</span>
          </div>
          <span className="qsp-sp" />
          <button type="button" className="qsp-btn qsp-btn--sec qsp-btn--lg" onClick={onJoinDiscord}>
            <SupIcon name="discord" />
            {t("Join our Discord")}
            <SupIcon name="ext" />
          </button>
          <button type="button" className="qsp-btn qsp-btn--pri qsp-btn--lg" onClick={onMessageAgain}>
            <SupIcon name="plus" />
            {t("Message the team again")}
          </button>
        </div>
      )}
    </section>
  );
}

function Legend({ variant }) {
  const t = useT();
  const rows = [
    {
      key: "open",
      tone: "open",
      title: t("Open"),
      body: variant === "legend" ? t("It lands in Your tickets.") : t("It's in. The team will pick it up."),
    },
    { key: "prog", tone: "prog", title: t("In progress"), body: t("Someone on the team is on it.") },
    { key: "wait", tone: "wait", title: t("Waiting on you"), body: t("They asked something. Reply in the chat.") },
    { key: "closed", tone: "closed", title: t("Closed"), body: t("The team closes it when it's done.") },
  ];
  return (
    <ol className={variant === "legend" ? "qsp-legend" : "qsp-hsteps"}>
      {rows.map((row) => (
        <li key={row.key} className={variant === "legend" && row.key === "open" ? "is-now" : undefined}>
          <span className={`qsp-lk is-${row.tone}`}>{row.tone === "closed" ? <SupIcon name="check" /> : <i />}</span>
          <div>
            <b>{row.title}</b>
            <span>{row.body}</span>
          </div>
        </li>
      ))}
    </ol>
  );
}

export function NewTicketForm({
  draft,
  onChange,
  onCancel,
  onDiscard,
  onSend,
  sending,
  uploading = null,
  onAddImages,
  onRemoveImage,
  picking = false,
  imageNote = null,
  error,
  liveGameName,
  onReportBug,
}) {
  const t = useT();
  const titleId = useId();
  const bodyId = useId();
  const bodyRef = useRef(null);
  const canSend = !sending && draft.title.trim().length > 0 && draft.body.trim().length > 0;
  const hasText = Boolean(draft.title.trim() || draft.body.trim());
  const addPrompt = useCallback(
    (prompt) => {
      const body = draft.body;
      const sep = body.length === 0 || body.endsWith("\n") ? "" : "\n";
      const next = `${body}${sep}${prompt}`.slice(0, BODY_MAX);
      onChange({ ...draft, body: next });
      requestAnimationFrame(() => {
        const el = bodyRef.current;
        if (!el) return;
        el.focus();
        el.setSelectionRange(el.value.length, el.value.length);
        el.scrollTop = el.scrollHeight;
      });
    },
    [draft, onChange],
  );
  const hints = [
    {
      key: "game",
      label: t("Which game"),
      prompt: liveGameName ? t("Game: {game}", { game: liveGameName }) : t("Game: "),
    },
    { key: "expected", label: t("Expected"), prompt: t("What I expected: ") },
    { key: "started", label: t("When it started"), prompt: t("When it started: ") },
    { key: "tried", label: t("What you tried"), prompt: t("What I tried: ") },
  ];
  return (
    <section className="qsp-glass qsp-pane qsp-newt" aria-label={t("Message the team")}>
      <div className="qsp-nhd">
        <div>
          <h2>{t("Message the team")}</h2>
          <p>{t("Private between you and the HypeMyStream team. Their replies show up right here as a chat.")}</p>
        </div>
      </div>
      <div className="qsp-nbody">
        <div className="qsp-form">
          <div className="qsp-fld">
            <div className="qsp-lab">
              <span className="qsp-no" aria-hidden="true">
                1
              </span>
              <label htmlFor={titleId}>{t("Give it a short title")}</label>
              <span className="qsp-cc qsp-num">
                {draft.title.length}
                {" / "}
                {SUBJECT_MAX}
              </span>
            </div>
            <input
              id={titleId}
              className="qsp-inp"
              value={draft.title}
              maxLength={SUBJECT_MAX}
              placeholder={t("e.g. Sounds stop after an hour of LIVE")}
              onChange={(e) => onChange({ ...draft, title: e.target.value })}
            />
          </div>
          <div className="qsp-fld is-grow">
            <div className="qsp-lab">
              <span className="qsp-no" aria-hidden="true">
                2
              </span>
              <label htmlFor={bodyId}>{t("Tell us what happened")}</label>
              <span className="qsp-cc qsp-num">
                {draft.body.length}
                {" / "}
                {BODY_MAX}
              </span>
            </div>
            <div className="qsp-tbox">
              <textarea
                id={bodyId}
                ref={bodyRef}
                value={draft.body}
                maxLength={BODY_MAX}
                placeholder={t("What happened, in which game, and what you expected instead")}
                onChange={(e) => onChange({ ...draft, body: e.target.value })}
              />
              <div className="qsp-hints">
                <span className="qsp-hl">{t("Include")}</span>
                {hints.map((hint) => (
                  <button key={hint.key} type="button" className="qsp-hc" onClick={() => addPrompt(hint.prompt)}>
                    <SupIcon name="plus" />
                    {hint.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
          <div className="qsp-fld">
            <div className="qsp-lab">
              <span className="qsp-no" aria-hidden="true">
                3
              </span>
              {t("Add screenshots")} <span className="qsp-opt">{t("optional")}</span>
              <span className="qsp-cc qsp-num">
                {draft.images.length > 0
                  ? t("{count} of {max}", { count: draft.images.length, max: IMAGES_PER_TICKET })
                  : t("up to {count}", { count: IMAGES_PER_TICKET })}
              </span>
            </div>
            <div className="qsp-shots">
              {draft.images.length > 0 && (
                <ul className="qsp-shotlist" aria-label={t("Screenshots to send")}>
                  {draft.images.map((image) => (
                    <li key={image.token} className="qsp-shot">
                      {image.thumbnail ? (
                        <img src={image.thumbnail} alt="" draggable={false} />
                      ) : (
                        <span className="qsp-shot-ph" aria-hidden="true">
                          <SupIcon name="image" />
                        </span>
                      )}
                      <button
                        type="button"
                        className="qsp-shot-x"
                        aria-label={t("Remove {name}", { name: image.fileName })}
                        title={t("Remove")}
                        onClick={() => onRemoveImage(image.token)}
                        disabled={sending}
                      >
                        <SupIcon name="x" />
                      </button>
                      <span className="qsp-shot-nm">
                        <b title={image.fileName}>{image.fileName}</b>
                        <span className="qsp-num">{formatFileSize(image.fileSize, t)}</span>
                      </span>
                    </li>
                  ))}
                </ul>
              )}
              {draft.images.length < IMAGES_PER_TICKET && (
                <button
                  type="button"
                  className="qsp-add"
                  onClick={onAddImages}
                  disabled={picking || sending}
                  aria-busy={picking || undefined}
                >
                  <SupIcon name="image" />
                  {t("Add image")}
                  <small>{t("up to 5 MB")}</small>
                </button>
              )}
              {draft.images.length <= 1 && (
                <span className="qsp-cap">{t("PNG, JPG, GIF or WebP. They're sent straight after your message.")}</span>
              )}
            </div>
            {imageNote && (
              <p className="qsp-shotnote" role="alert">
                <SupIcon name="info" />
                {imageNote}
              </p>
            )}
          </div>
        </div>
        <aside className="qsp-side">
          <div className="qsp-card2 qsp-pvw">
            <h4>{t("How the team sees it")}</h4>
            <div className="qsp-pv">
              <span className="qsp-who">{t("Preview · not sent yet")}</span>
              <div className="qsp-bb">
                <span className={`qsp-pt${draft.title.trim() ? "" : " qsp-pe"}`}>
                  {draft.title.trim() || t("Your title")}
                </span>
                <span className={`qsp-pb${draft.body.trim() ? "" : " qsp-pe"}`}>
                  {draft.body.trim() || t("What happened")}
                </span>
              </div>
              {draft.images[0]?.thumbnail ? (
                <span className="qsp-pimg is-img">
                  <img src={draft.images[0].thumbnail} alt="" draggable={false} />
                  {draft.images.length > 1 && <b className="qsp-num">+{draft.images.length - 1}</b>}
                </span>
              ) : (
                draft.images.length > 0 && (
                  <span className="qsp-pimg">
                    <SupIcon name="image" />
                    {t("Screenshots follow")}
                  </span>
                )
              )}
            </div>
          </div>
          <div className="qsp-card2">
            <h4>{t("What happens next")}</h4>
            <Legend variant="legend" />
          </div>
          <div className="qsp-card2 qsp-tip is-t2">
            <SupIcon name="bell" />
            <div>
              <b>{t("You'll see when they reply")}</b>
              <span>{t("A number on your profile button, top right, and on the ticket.")}</span>
            </div>
          </div>
        </aside>
      </div>
      <div className="qsp-nfoot">
        {error ? (
          <div className="qsp-cmsg is-err" role="alert">
            <SupIcon name="info" />
            <span>
              <b>{t("Couldn't send.")}</b> {error} {t("Your draft is saved.")}
            </span>
          </div>
        ) : (
          <span className="qsp-note">
            <SupIcon name="info" />
            <span>
              {t("Game acting up?")}{" "}
              <button type="button" className="qsp-link" onClick={onReportBug}>
                {t("Report a game bug")}
              </button>
              <span className="qsp-nl"> {t("instead — it can include diagnostics.")}</span>
            </span>
          </span>
        )}
        <span className="qsp-sp" />
        {hasText && (
          <button type="button" className="qsp-btn qsp-btn--ghost" onClick={onDiscard} disabled={sending}>
            {t("Discard")}
          </button>
        )}
        <button type="button" className="qsp-btn qsp-btn--ghost" onClick={onCancel}>
          {t("Cancel")}
        </button>
        <button type="button" className="qsp-btn qsp-btn--pri qsp-btn--lg" onClick={onSend} disabled={!canSend}>
          <SupIcon name="send" />
          {uploading
            ? t("Adding screenshots {count} of {total}…", {
                count: Math.min(uploading.total, uploading.done + 1),
                total: uploading.total,
              })
            : sending
              ? t("Sending…")
              : t("Send to the team")}
        </button>
      </div>
    </section>
  );
}

const DEMO_IMAGE = { name: "sound-settings.png", size: 288 * 1024 };

/** The self-hosted version has no ticket inbox (tickets go to the HypeMyStream service): GitHub and Discord instead. */
export function SelfHostedHelp({ onOpenIssues, onJoinDiscord }) {
  const t = useT();
  return (
    <section className="qsp-glass qsp-welcome" aria-label="Self-hosted version">
      <div className="qsp-wgrid">
        <div className="qsp-whero">
          <div className="qsp-wtext">
            <div>
              <span className="qsp-eb2">
                <SupIcon name="info" />
                Self-hosted version
              </span>
              <h2>
                <span>No private tickets here.</span>
                <span>GitHub and Discord are open.</span>
              </h2>
              <p className="qsp-lead">
                Tickets and bug reports go to the HypeMyStream service, so this version doesn't send them. Report
                problems on GitHub, or ask other streamers on Discord.
              </p>
            </div>
            <div className="qsp-wcta">
              <button type="button" className="qsp-btn qsp-btn--pri qsp-btn--lg" onClick={onOpenIssues}>
                <SupIcon name="ext" />
                Open GitHub issues
              </button>
              <button type="button" className="qsp-btn qsp-btn--sec qsp-btn--lg" onClick={onJoinDiscord}>
                <SupIcon name="discord" />
                {t("Join our Discord")}
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

export function Welcome({ onMessageTeam, demoArt }) {
  const t = useT();
  return (
    <section className="qsp-glass qsp-welcome" aria-label={t("No tickets yet")}>
      <div className="qsp-wgrid">
        <div className="qsp-whero">
          <div className="qsp-wtext">
            <div>
              <span className="qsp-eb2">
                <SupIcon name="chat" />
                {t("Your tickets")}
              </span>
              <h2>
                <span>{t("No tickets yet.")}</span>
                <span>{t("We're here when you need us.")}</span>
              </h2>
              <p className="qsp-lead">
                {t("Message the team privately and the conversation shows up right here, as a chat.")}{" "}
                <span className="qsp-l2">{t("Or chat with the team and other streamers on Discord.")}</span>
              </p>
            </div>
            <div className="qsp-wcta">
              <button type="button" className="qsp-btn qsp-btn--pri qsp-btn--lg" onClick={onMessageTeam}>
                <SupIcon name="plus" />
                {t("Message the team")}
              </button>
            </div>
          </div>
          <div className="qsp-demo" aria-hidden="true">
            <div className="qsp-dh">
              <SupIcon name="lock" />
              <b>{t("Private chat with the team")}</b>
              <span className="qsp-tag">{t("Example")}</span>
            </div>
            <div className="qsp-dt">
              <div className="qsp-msg is-you">
                <div className="qsp-col">
                  <span className="qsp-who">
                    <b>{t("You")}</b>
                  </span>
                  <div className="qsp-bb">{t("My gift sounds stop after about an hour of LIVE.")}</div>
                </div>
              </div>
              <div className="qsp-msg is-them">
                <span className="qsp-av">
                  <SupIcon name="boltFill" />
                </span>
                <div className="qsp-col">
                  <span className="qsp-who">
                    <b>{t("HypeMyStream team")}</b>
                  </span>
                  <div className="qsp-bb">
                    {t("Thanks! Which game were you playing? A screenshot of your sound settings would help too.")}
                  </div>
                </div>
              </div>
              <div className="qsp-msg is-you qsp-dx">
                <div className="qsp-col">
                  <span className="qsp-who">
                    <b>{t("You")}</b>
                  </span>
                  <div className="qsp-bb">{t("Here are my settings.")}</div>
                  <span className="qsp-dimg">
                    <span className="qsp-dthumb">
                      {demoArt ? <img src={demoArt} alt="" draggable={false} /> : <SupIcon name="image" />}
                    </span>
                    <span>
                      <b>{DEMO_IMAGE.name}</b>
                      <span className="qsp-num">{formatFileSize(DEMO_IMAGE.size, t)}</span>
                    </span>
                  </span>
                </div>
              </div>
              <div className="qsp-day is-new qsp-dy">{t("New reply")}</div>
              <div className="qsp-msg is-them qsp-dy">
                <span className="qsp-av">
                  <SupIcon name="boltFill" />
                </span>
                <div className="qsp-col">
                  <span className="qsp-who">
                    <b>{t("HypeMyStream team")}</b>
                  </span>
                  <div className="qsp-bb">
                    {t(
                      "Got it, thank you. We found the cause. Could you try the next app update and tell us if the sound stays on?",
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
        <div className="qsp-wrow">
          <div className="qsp-card2">
            <h4>{t("How a ticket moves")}</h4>
            <Legend variant="steps" />
          </div>
          <div className="qsp-card2">
            <h4>{t("Good to include")}</h4>
            <div className="qsp-tchips">
              {[t("Which game"), t("When it started"), t("What you tried"), t("A screenshot")].map((label) => (
                <span key={label}>
                  <SupIcon name="check" />
                  {label}
                </span>
              ))}
            </div>
            <p className="qsp-tnote">{t("When they reply, you'll see a number on your profile button, top right.")}</p>
          </div>
        </div>
      </div>
    </section>
  );
}

export function ColumnWait({ className, label }) {
  return (
    <section className={`qsp-glass ${className}`} aria-busy="true" aria-label={label}>
      <div className="qsp-wait">
        <span className="qsp-spin" />
      </div>
    </section>
  );
}

export function ColumnError({ className, title, onRetry }) {
  const t = useT();
  return (
    <section className={`qsp-glass ${className}`} aria-label={title}>
      <div className="qsp-wait" role="alert">
        <div>
          <b>{title}</b>
          {t("Check your connection and try again.")}
        </div>
        <button type="button" className="qsp-btn qsp-btn--sec" onClick={onRetry}>
          {t("Try again")}
        </button>
      </div>
    </section>
  );
}

export function ClearCacheDialog({ unsent, onKeep, onConfirm }) {
  const t = useT();
  const ref = useRef(null);
  const keepRef = useRef(null);
  const onKeepRef = useRef(onKeep);
  onKeepRef.current = onKeep;
  useLayoutEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    const opener = document.activeElement;
    if (!dialog.open && typeof dialog.showModal === "function") dialog.showModal();
    keepRef.current?.focus();
    const onBackdrop = (e) => {
      if (e.target !== dialog) return;
      const r = dialog.getBoundingClientRect();
      if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) onKeepRef.current();
    };
    dialog.addEventListener("click", onBackdrop);
    return () => {
      dialog.removeEventListener("click", onBackdrop);
      if (dialog.open) dialog.close();
      if (opener?.isConnected) opener.focus();
    };
  }, []);
  return (
    <dialog
      ref={ref}
      className="qsp-dlg"
      aria-label={t("Clear cache and reload?")}
      onCancel={(e) => {
        e.preventDefault();
        onKeepRef.current();
      }}
    >
      <span className="qsp-ci2">
        <SupIcon name="info" />
      </span>
      <div>
        <h2>{t("Clear cache and reload?")}</h2>
        <p>
          {t(
            "The app reloads to download banners and sounds again. Your settings stay, but this unsent text will be lost:",
          )}
        </p>
        <span className="qsp-q">“{unsent}”</span>
      </div>
      <div className="qsp-bs">
        <button ref={keepRef} type="button" className="qsp-btn qsp-btn--sec qsp-btn--lg" onClick={onKeep}>
          {t("Keep writing")}
        </button>
        <button type="button" className="qsp-btn qsp-btn--pri qsp-btn--lg" onClick={onConfirm}>
          {t("Clear cache & reload")}
        </button>
      </div>
    </dialog>
  );
}
