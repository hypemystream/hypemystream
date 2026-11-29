import { useRef, useLayoutEffect } from "react";
import { MwIcon, MwGem, MwCoin } from "./MwIcons";
import { soundName } from "./SoundEditor";
import { isBannerTrigger, commandFields } from "./draft";
import { tCount } from "@hms/i18n";
import { useT, useTGift, useTCatalog, useLocale } from "@hms/i18n/react";

export function Check() {
  return (
    <span className="qmw-ck" aria-hidden="true">
      <MwIcon name="check" size={13} />
    </span>
  );
}

export function Sentence({
  draft,
  isNew,
  giftChosen,
  active,
  onPick,
  gift: gift2,
  youtube,
  command: command2,
  eventCount,
  isKeyboard,
  sound: sound2,
  bannerName,
  bannerShow,
  defaultLabel,
  onOr,
}) {
  const t2 = useT();
  const tGift = useTGift();
  const tCatalog = useTCatalog();
  const locale = useLocale();
  const lineRef = useRef(null);
  const num = new Intl.NumberFormat(locale);
  const lead =
    draft.trigger === "gift" || draft.trigger === "like"
      ? t2("When a viewer sends")
      : draft.trigger === "chat_command"
        ? t2("When a viewer types")
        : t2("When someone");
  let trig;
  switch (draft.trigger) {
    case "gift":
      trig =
        gift2 !== null ? (
          <Tok
            part="trigger"
            active={active}
            onPick={onPick}
            icon={gift2.iconUrl ? <img src={gift2.iconUrl} alt="" /> : <MwIcon name="gift" />}
          >
            {tGift(gift2.name)}
            <>
              {youtube ? <MwGem /> : <MwCoin />}
              <span className="ql-num">
                {youtube
                  ? t2("{count} Jewels", { count: num.format(gift2.coinValue) })
                  : tCount(gift2.coinValue, "{count} coin", "{count} coins", { count: num.format(gift2.coinValue) })}
              </span>
            </>
          </Tok>
        ) : isNew && !giftChosen ? (
          <Tok part="trigger" active={active} onPick={onPick} icon={<MwIcon name="gift" />} empty>
            {t2("Choose a gift")}
            {t2("or likes, follows, chat")}
          </Tok>
        ) : (
          <Tok part="trigger" active={active} onPick={onPick} icon={<MwIcon name="gift" />}>
            {t2("Any gift")}
            {t2("every gift")}
          </Tok>
        );
      break;
    case "like":
      trig = (
        <Tok part="trigger" active={active} onPick={onPick} icon={<MwIcon name="like" />}>
          {tCount(draft.likesRequired, "{count} like", "{count} likes")}
          {t2("per viewer")}
        </Tok>
      );
      break;
    case "follower":
      trig = (
        <Tok part="trigger" active={active} onPick={onPick} icon={<MwIcon name="follow" />}>
          {t2("follows you")}
          {t2("new follower")}
        </Tok>
      );
      break;
    case "share":
      trig = (
        <Tok part="trigger" active={active} onPick={onPick} icon={<MwIcon name="share" />}>
          {t2("shares your LIVE")}
          {t2("share")}
        </Tok>
      );
      break;
    case "chat_command":
      trig = (
        <Tok
          part="trigger"
          active={active}
          onPick={onPick}
          icon={<MwIcon name="chat" />}
          empty={!draft.chatCommand.trim()}
        >
          <span className="qmw-mono">
            {draft.chatCommand.trim() ? `!${draft.chatCommand.trim().replace(/^!/, "")}` : t2("a command")}
          </span>
          {draft.cooldownMs > 0
            ? t2("chat · {seconds}s cooldown", { seconds: Math.round(draft.cooldownMs / 1000) })
            : t2("chat command")}
        </Tok>
      );
      break;
    default:
      trig = (
        <Tok part="trigger" active={active} onPick={onPick} icon={<MwIcon name="star" />}>
          {youtube ? t2("becomes a member") : t2("subscribes")}
          {youtube ? t2("channel membership") : t2("subscription")}
        </Tok>
      );
  }
  let ev;
  if (isKeyboard) {
    ev =
      draft.keyboardKeys.length > 0 ? (
        <Tok part="event" active={active} onPick={onPick} icon={<MwIcon name="key" />}>
          <span className="qmw-mono">{draft.keyboardKeys.map((k) => k.toUpperCase()).join(" + ")}</span>
          {t2("hold {ms} ms", { ms: num.format(draft.keyboardDurationMs) })}
        </Tok>
      ) : (
        <Tok part="event" active={active} onPick={onPick} icon={<MwIcon name="plus" />} empty>
          {t2("Set the keys")}
          {t2("keyboard")}
        </Tok>
      );
  } else if (command2 && draft.pool) {
    const total = draft.pool.events.length;
    const name2 = command2.name ? tCatalog(command2.name) : command2.code;
    const pick = Math.min(draft.pool.pick, Math.max(1, total - 1));
    ev = (
      <Tok part="event" active={active} onPick={onPick} icon={<MwIcon name="dice" />}>
        {total < 2
          ? name2
          : pick === 1
            ? t2("{event} or {count} more", { event: name2, count: total - 1 })
            : t2("{count} random events", { count: pick })}
        {total < 2
          ? t2("random · tick more events")
          : pick === 1
            ? t2("random · 1 of {total}", { total })
            : t2("random · from {total}", { total })}
      </Tok>
    );
  } else if (command2) {
    ev = (
      <Tok part="event" active={active} onPick={onPick} icon={<MwIcon name="bolt" />}>
        {command2.name ? tCatalog(command2.name) : command2.code}
        {eventSummary(command2, draft.commandParams, tCatalog) ||
          (command2.category ? tCatalog(command2.category) : t2("General"))}
      </Tok>
    );
  } else {
    ev = (
      <Tok part="event" active={active} onPick={onPick} icon={<MwIcon name="plus" />} empty>
        {isNew || draft.audioUploadId === null ? t2("Pick an event") : t2("No game event")}
        {isNew || draft.audioUploadId === null ? t2("{count} in this game", { count: eventCount }) : t2("sound only")}
      </Tok>
    );
  }
  const snd = sound2 ? (
    <Tok part="sound" active={active} onPick={onPick} icon={<MwIcon name="note" />}>
      <span className="qmw-fname">{soundName(sound2)}</span>
      {t2("sound · {percent}%", { percent: Math.round(draft.volume * 100) })}
    </Tok>
  ) : (
    <Tok part="sound" active={active} onPick={onPick} icon={<MwIcon name="plus" />} empty>
      {t2("Add a sound")}
      {t2("optional")}
    </Tok>
  );
  const label2 = bannerName.trim() || defaultLabel || "";
  let bn;
  if (!isBannerTrigger(draft.trigger)) {
    bn = (
      <Tok part="banner" active={active} onPick={onPick} icon={<MwIcon name="bannerOff" />} off>
        {t2("Not on banner")}
        {draft.trigger === "share"
          ? t2("shares have no card")
          : draft.trigger === "chat_command"
            ? t2("chat has no card")
            : t2("subs have no card")}
      </Tok>
    );
  } else if (!bannerShow) {
    bn = (
      <Tok part="banner" active={active} onPick={onPick} icon={<MwIcon name="bannerOff" />} off>
        {t2("Hidden on banner")}
        {label2 || t2("banner name")}
      </Tok>
    );
  } else if (label2) {
    bn = (
      <Tok
        part="banner"
        active={active}
        onPick={onPick}
        icon={<MiniCard gift={draft.trigger === "gift" ? gift2 : null} trigger={draft.trigger} />}
        mini
      >
        {label2}
        <>
          <span className="qmw-lng">{bannerName.trim() ? t2("custom banner name") : t2("banner name")}</span>
          <span className="qmw-sht">{t2("on banner")}</span>
        </>
      </Tok>
    );
  } else {
    bn = (
      <Tok part="banner" active={active} onPick={onPick} icon={<MwIcon name="banner" />} empty>
        {t2("Banner name")}
        {t2("optional")}
      </Tok>
    );
  }
  useLayoutEffect(() => {
    const line = lineRef.current;
    if (!line) return;
    const host = line.parentElement;
    const fit = () => {
      host?.classList.remove("is-tight");
      const over =
        line.scrollWidth > line.clientWidth + 1 ||
        Array.from(line.querySelectorAll(".qmw-tok b, .qmw-tok small")).some(
          (el) => el.scrollWidth > el.clientWidth + 1,
        );
      if (over) host?.classList.add("is-tight");
    };
    fit();
    if (typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(fit);
    ro.observe(line);
    return () => ro.disconnect();
  });
  return (
    <div className="qmw-sent">
      <div ref={lineRef} className="qmw-sline">
        <span className="qmw-w qmw-long">{lead}</span>
        {trig}
        <span className="qmw-w qmw-ar" aria-hidden="true">
          <MwIcon name="arrow" size={22} />
        </span>
        {ev}
        {onOr && command2 && !draft.pool && (
          <button
            type="button"
            className="qmw-or"
            title={t2("Add more events and pick one at random")}
            aria-label={t2("Add more events and pick one at random")}
            onClick={onOr}
          >
            <MwIcon name="dice" size={16} />
            <span>{t2("Random")}</span>
          </button>
        )}
        <span className="qmw-w" aria-hidden="true">
          +
        </span>
        {snd}
        <span className="qmw-w qmw-dv" aria-hidden="true" />
        {bn}
      </div>
    </div>
  );
}

function eventSummary(cmd, params, tCatalog) {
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
  return parts2.join(" · ");
}
function MiniCard({ gift: gift2, trigger: trigger2 }) {
  const glyph = trigger2 === "like" ? "like" : trigger2 === "follower" ? "follow" : "gift";
  return (
    <span className="qmw-mcard" aria-hidden="true">
      <span className="qmw-mfr" />
      <span className="qmw-mbd">
        {gift2?.iconUrl ? <img src={gift2.iconUrl} alt="" /> : <MwIcon name={glyph} size={12} />}
      </span>
    </span>
  );
}
function Tok({ part, active, onPick, icon, children, empty, off, mini }) {
  const [label2, meta] = children;
  const on2 = active === part;
  return (
    <button
      type="button"
      data-part={part}
      aria-pressed={on2}
      className={`qmw-tok${on2 ? " is-on" : ""}${empty ? " is-empty" : ""}${off ? " is-off" : ""}`}
      onClick={() => onPick(part)}
    >
      <span className={`qmw-ti${mini ? " is-mini" : ""}`}>{icon}</span>
      <span className="qmw-tt">
        <b>{label2}</b>
        <small>{meta}</small>
      </span>
    </button>
  );
}
