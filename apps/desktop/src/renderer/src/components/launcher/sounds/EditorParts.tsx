import { useState, useMemo, useRef, memo, useId } from "react";
import { SIcon, SPlay } from "./SndIcons";
import { Choice, Unit, SoundDrop, ChooseLine, Range, GiftArt } from "./controls";
import { useGridFit, useListFit } from "./fit";
import {
  pickerGifts,
  searchGifts,
  inBand,
  PRICE_BANDS,
  LIKE_STEPS,
  COIN_TIERS,
  inCoinRange,
  coinRangeShort,
  isWaitPreset,
  WAIT_PRESETS,
  waitText,
  waitFromSeconds,
  sizeText,
  clockText,
  priceText,
} from "./model";
import { tCount } from "@hms/i18n";
import { useT, useTGift } from "@hms/i18n/react";

export const TRIGGER_ICON = {
  gift: "gift",
  follower: "follow",
  share: "share",
  like: "heart",
  chat_command: "chat",
  gift_value: "gift",
};

export function useTriggerLabel() {
  const t = useT();
  return (trigger) => {
    switch (trigger) {
      case "gift":
        return t("Gift");
      case "follower":
        return t("Follow");
      case "share":
        return t("Share");
      case "like":
        return t("Likes");
      case "chat_command":
        return t("Chat word");
    }
  };
}

export function Ask({ n, title, sub, right }) {
  return (
    <div className="snd-ch">
      <span className="snd-chn" aria-hidden="true">
        {n}
      </span>
      <h3>{title}</h3>
      {sub && <span className="snd-chs">{sub}</span>}
      {right && <span className="snd-chr">{right}</span>}
    </div>
  );
}

export function TriggerPicker({ value, options, onChange }) {
  const t = useT();
  const label = useTriggerLabel();
  return (
    <Choice
      legend={t("What sets it off?")}
      className="snd-trg"
      value={value}
      onChange={onChange}
      options={options.map((o) => ({ value: o, label: label(o), icon: TRIGGER_ICON[o] }))}
    />
  );
}
const ANY = "__any__";
export function GiftPicker({ gifts, platform, value, onChange }) {
  const t = useT();
  const tGift = useTGift();
  const [query, setQuery] = useState("");
  const [band, setBand] = useState("all");
  const offered = useMemo(() => pickerGifts(gifts, value), [gifts, value]);
  const chosen = value ? (offered.find((g) => g.id === value) ?? null) : null;
  const q = query.trim();
  const shown = useMemo(
    () => searchGifts(offered, q, tGift).filter((g) => inBand(g.coinValue, band)),
    [offered, q, band, tGift],
  );
  const pinned = !q && band === "all";
  const list = pinned && chosen ? [chosen, ...shown.filter((g) => g.id !== chosen.id)] : shown;
  const count = (b) => offered.filter((g) => inBand(g.coinValue, b)).length;
  const unit = platform === "youtube" ? t("{count} Jewel", { count: 1 }) : t("{count} coin", { count: 1 });
  const bandLabel = {
    all: t("All"),
    one: unit,
    low: "2–99",
    mid: "100–999",
    high: "1,000+",
  };
  const wrapRef = useRef(null);
  const fit = useGridFit(wrapRef, { minW: 118, minH: 82, gap: 6, reserve: 26 });
  const style = fit
    ? { "--gc": fit.cols, "--gh": `${fit.rowH}px`, height: fit.rows * fit.rowH + (fit.rows - 1) * 6 }
    : undefined;
  const more = fit ? list.length + (pinned ? 1 : 0) > fit.cols * fit.rows : false;
  return (
    <>
      <div className="snd-lab">
        {t("Which gift?")}
        <span className="snd-labv">{t("Selected: {name}", { name: chosen ? tGift(chosen.name) : t("Any gift") })}</span>
      </div>
      <label className="snd-search">
        <SIcon name="search" />
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Escape" && query) {
              e.preventDefault();
              e.stopPropagation();
              setQuery("");
            }
          }}
          placeholder={tCount(offered.length, "Search {count} gift", "Search {count} gifts")}
          aria-label={t("Search gifts")}
        />
      </label>
      <Choice
        legend={t("Price")}
        className="snd-bands"
        value={band}
        onChange={setBand}
        options={PRICE_BANDS.map((b) => ({ value: b, label: bandLabel[b], count: b === "all" ? undefined : count(b) }))}
      />
      <div className="snd-gwrap" ref={wrapRef}>
        <GiftGrid
          gifts={list}
          showAny={pinned}
          value={value}
          platform={platform}
          onChange={onChange}
          style={style}
          emptyText={t("No gifts found")}
        />
        <div className="snd-gfoot">
          {more ? (
            <>
              <SIcon name="sort" />
              {t("Cheapest first")}
              {" · "}
              <b>{t("scroll for all {count}", { count: offered.length })}</b> {t("or search")}
            </>
          ) : (
            list.length > 0 && (
              <>
                <SIcon name="sort" />
                {t("Cheapest first")}
              </>
            )
          )}
        </div>
      </div>
    </>
  );
}
const GiftGrid = memo(function GiftGrid2({ gifts, showAny, value, platform, onChange, style, emptyText }) {
  const t = useT();
  const tGift = useTGift();
  const name = useId();
  return (
    <fieldset className="snd-gifts snd-scroll" style={style}>
      <legend className="snd-sr">{t("Which gift?")}</legend>
      {showAny && (
        <label className={`snd-gt is-any${value === null ? " is-on" : ""}`}>
          <input
            type="radio"
            className="snd-sr"
            name={name}
            value={ANY}
            checked={value === null}
            onChange={() => onChange(null)}
          />
          <span className="snd-gai">
            <SIcon name="gift" />
          </span>
          <b>{t("Any gift")}</b>
          <span>{t("every gift")}</span>
          {value === null && <Tick />}
        </label>
      )}
      {gifts.map((g) => {
        const on = g.id === value;
        const na = g.availability === "unavailable";
        return (
          <label
            key={g.id}
            className={`snd-gt${on ? " is-on" : ""}${na ? " is-na" : ""}`}
            title={na ? t("{name} is unavailable in your country", { name: tGift(g.name) }) : undefined}
          >
            <input
              type="radio"
              className="snd-sr"
              name={name}
              value={g.id}
              checked={on}
              onChange={() => onChange(g.id)}
            />
            {g.iconUrl ? <img src={g.iconUrl} alt="" loading="lazy" draggable={false} /> : <SIcon name="gift" />}
            {na && <span className="snd-na">{t("Unavailable")}</span>}
            <b>{tGift(g.name)}</b>
            <span>
              <Unit platform={platform} />
              {g.coinValue.toLocaleString()}
            </span>
            {on && <Tick />}
          </label>
        );
      })}
      {gifts.length === 0 && !showAny && <p className="snd-gnone">{emptyText}</p>}
    </fieldset>
  );
});
function Tick() {
  return (
    <span className="snd-ck" aria-hidden="true">
      <SIcon name="check" />
    </span>
  );
}

export function LikesPicker({ value, onChange, perViewer, goesOff }) {
  const t = useT();
  const steps = LIKE_STEPS.includes(value) ? [...LIKE_STEPS] : [...LIKE_STEPS, value];
  const part = Math.max(1, Math.round(value * 0.6));
  return (
    <>
      <div className="snd-lab">
        {t("How many likes?")}
        <span className="snd-q">{t("from one viewer")}</span>
      </div>
      <Choice
        legend={t("Likes required")}
        className="snd-likes"
        value={String(value)}
        onChange={(v) => onChange(Number(v))}
        options={steps.map((n) => ({ value: String(n), label: <b className="ql-num">{n}</b>, count: t("likes") }))}
      />
      <div className="snd-how">
        <span className="snd-howt">{t("How it counts")}</span>
        <div className="snd-lane">
          <span className="snd-who" style={{ background: "#F5A55A" }} aria-hidden="true">
            K
          </span>
          <Hearts on={30} />
          <span className="snd-res is-go">
            <SIcon name="note" />
            {goesOff}
          </span>
        </div>
        <div className="snd-lane">
          <span className="snd-who" style={{ background: "#8FB3FF" }} aria-hidden="true">
            M
          </span>
          <Hearts on={Math.round((part / value) * 30)} />
          <span className="snd-res">{t("{n} of {total}", { n: part, total: value })}</span>
        </div>
        <p className="snd-howp">
          {perViewer
            ? t(
                "Each viewer's likes count on their own, so one fan tapping fast won't add to someone else's. TikTok sends likes in batches of 15.",
              )
            : t("Each viewer's likes count on their own.")}
        </p>
        <p className="snd-how1">{t("Each viewer's likes count on their own.")}</p>
      </div>
    </>
  );
}

const CELLS = Array.from({ length: 30 }, (_, i) => `cell${i}`);
function Hearts({ on }) {
  return (
    <span className="snd-hearts" aria-hidden="true">
      {CELLS.map((cell, i) => (
        <i key={cell} className={i < on ? "is-on" : ""} />
      ))}
    </span>
  );
}

export function CoinRangePicker({ gifts, platform, min, max, onChange, overlaps, error }) {
  const t = useT();
  const tGift = useTGift();
  const id = useId();
  const unitWord = platform === "youtube" ? t("Jewels") : t("coins");
  const tier = COIN_TIERS.findIndex((r) => r.min === min && r.max === max);
  const matched = useMemo(
    () =>
      gifts.filter((g) => g.isActive && inCoinRange(g.coinValue, min, max)).sort((a, b) => a.coinValue - b.coinValue),
    [gifts, min, max],
  );
  const examples = matched.slice(0, 3).map((g) => tGift(g.name));
  const num = (text) => Math.max(0, Math.floor(Number(text) || 0));
  return (
    <>
      <Choice
        legend={t("Coin range")}
        className="snd-bands snd-tiers"
        value={tier >= 0 ? String(tier) : "custom"}
        onChange={(v) => {
          if (v === "custom") return;
          const r = COIN_TIERS[Number(v)];
          onChange(r.min, r.max);
        }}
        options={[
          ...COIN_TIERS.map((r, i) => ({ value: String(i), label: coinRangeShort(r.min, r.max) })),
          { value: "custom", label: t("Custom") },
        ]}
      />
      <div className={`snd-crange${error ? " is-bad" : ""}`}>
        <label htmlFor={`${id}-min`}>{t("Gifts worth")}</label>
        <input
          id={`${id}-min`}
          inputMode="numeric"
          value={min || ""}
          onChange={(e) => onChange(num(e.target.value), max)}
          aria-invalid={error ? true : undefined}
        />
        <label htmlFor={`${id}-max`}>{t("to")}</label>
        <input
          id={`${id}-max`}
          inputMode="numeric"
          value={max ?? ""}
          placeholder={t("and up")}
          onChange={(e) => onChange(min, e.target.value.trim() === "" ? null : num(e.target.value))}
          aria-invalid={error ? true : undefined}
        />
        <span>{unitWord}</span>
      </div>
      {error && (
        <div className="snd-verr" role="alert">
          <SIcon name="alert" />
          {error}
        </div>
      )}
      <p className="snd-chint">
        <SIcon name="gift" />{" "}
        {matched.length === 0
          ? t("No gifts cost this much right now.")
          : examples.length < matched.length
            ? tCount(matched.length, "{count} gift matches, like {names}.", "{count} gifts match, like {names}.", {
                names: examples.join(", "),
              })
            : tCount(matched.length, "{count} gift matches: {names}.", "{count} gifts match: {names}.", {
                names: examples.join(", "),
              })}
      </p>
      <p className="snd-chint">
        <SIcon name="info" /> {t("A gift with its own sound plays that sound instead, so it never plays two.")}
      </p>
      {overlaps.length > 0 && (
        <p className="snd-chint snd-warn">
          <SIcon name="alert" />{" "}
          {t("This overlaps your {ranges} sound. Gifts in both play the higher tier.", {
            ranges: overlaps.join(", "),
          })}
        </p>
      )}
    </>
  );
}

export function ChatWordField({ value, onChange, error, placeholder, ideas }) {
  const t = useT();
  const id = useId();
  return (
    <>
      <label className="snd-lab" htmlFor={id}>
        {t("Which chat word?")}
      </label>
      <div className={`snd-cword${error ? " is-bad" : ""}`}>
        <SIcon name="chat" />
        <input
          id={id}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${id}-err` : undefined}
        />
      </div>
      {error && (
        <div className="snd-verr" id={`${id}-err`} role="alert">
          <SIcon name="alert" />
          {error}
        </div>
      )}
      <p className="snd-chint">
        {t("Goes off when a viewer's whole chat message is this word. Capitals don't matter.")}
      </p>
      <div className="snd-cex">
        {ideas.map((idea) => (
          <button key={idea} type="button" onClick={() => onChange(idea)}>
            {idea}
          </button>
        ))}
      </div>
    </>
  );
}

export function TriggerNote({ trigger }) {
  const t = useT();
  if (trigger !== "follower" && trigger !== "share") return null;
  return (
    <div className="snd-how snd-tnote">
      <SIcon name={trigger === "follower" ? "follow" : "share"} />
      <p className="snd-howp">
        {trigger === "follower"
          ? t("Goes off each time someone new follows you while you're LIVE.")
          : t("Goes off each time a viewer shares your LIVE.")}
      </p>
    </div>
  );
}

export function WaitPicker({ value, onChange, label }) {
  const t = useT();
  const [other, setOther] = useState(!isWaitPreset(value));
  const [text, setText] = useState(String(value / 1000));
  const id = useId();
  const key = other ? "other" : String(value);
  return (
    <div className="snd-cool">
      <div className="snd-lab">{label}</div>
      <Choice
        legend={label}
        className="snd-chips"
        value={key}
        onChange={(v) => {
          if (v === "other") {
            setOther(true);
            setText(String(value / 1000));
            return;
          }
          setOther(false);
          onChange(Number(v));
        }}
        options={[
          ...WAIT_PRESETS.map((ms) => ({
            value: String(ms),
            label: ms === 0 ? t("None") : waitText(ms, t),
          })),
          { value: "other", label: t("Other"), title: t("Other wait time") },
        ]}
      />
      {other && (
        <div className="snd-other">
          <input
            id={id}
            className="snd-inp ql-num"
            inputMode="numeric"
            value={text}
            onChange={(e) => {
              setText(e.target.value);
              onChange(waitFromSeconds(e.target.value));
            }}
            aria-label={t("Wait in seconds")}
          />
          <label htmlFor={id}>{t("seconds")}</label>
          <span className="snd-otherv">
            {"= "}
            {waitText(value, t)}
          </span>
        </div>
      )}
      <p className="snd-hint">
        {t("After it goes off, it waits this long before it can go off again. Up to 24 hours.")}
      </p>
    </div>
  );
}

export function SoundPicker({
  sounds,
  value,
  onChange,
  allowNone,
  usage,
  player,
  volume,
  onVolume,
  onUpload,
  onDropFiles,
  uploading,
  uploadError,
  error,
}) {
  const t = useT();
  const name = useId();
  const wrapRef = useRef(null);
  const listRef = useRef(null);
  const rows = sounds.length + (allowNone ? 1 : 0);
  const fit = useListFit(wrapRef, listRef, rows, 40);
  const [scrolled, setScrolled] = useState(0);
  const below = fit.overflow ? Math.max(0, rows - fit.fit - scrolled) : 0;
  const listStyle = fit.overflow && fit.pitch ? { height: fit.fit * fit.pitch - 4 } : undefined;
  return (
    <>
      {error && (
        <div className="snd-verr" role="alert">
          <SIcon name="alert" />
          {error}
        </div>
      )}
      <div className="snd-swrap" ref={wrapRef}>
        <fieldset
          className="snd-snds snd-scroll"
          ref={listRef}
          style={listStyle}
          onScroll={(e) => fit.pitch && setScrolled(Math.round(e.currentTarget.scrollTop / fit.pitch))}
        >
          <legend className="snd-sr">{t("Sound")}</legend>
          {allowNone && (
            <div className={`snd-srow${value === null ? " is-on" : ""}`}>
              <label className="snd-srl">
                <input
                  type="radio"
                  className="snd-sr"
                  name={name}
                  checked={value === null}
                  onChange={() => onChange(null)}
                />
                <span className="snd-rd" aria-hidden="true" />
                <span className="snd-snm">
                  <b>{t("No sound")}</b>
                  <span>{t("Just the picture")}</span>
                </span>
              </label>
              <span className="snd-smi" aria-hidden="true">
                <SIcon name="mute" />
              </span>
            </div>
          )}
          {sounds.map((a) => {
            const on = a.id === value;
            const key = `pick:${a.id}`;
            const playing = player.playing === key;
            const used = usage(a.id);
            return (
              <div key={a.id} className={`snd-srow${on ? " is-on" : ""}`} title={a.originalName}>
                <label className="snd-srl">
                  <input type="radio" className="snd-sr" name={name} checked={on} onChange={() => onChange(a.id)} />
                  <span className="snd-rd" aria-hidden="true" />
                  <span className="snd-snm">
                    <b>{a.originalName}</b>
                    <span>
                      <em className="snd-ssz">
                        {sizeText(a.sizeBytes, t)}
                        {" · "}
                      </em>
                      {playing
                        ? player.dur > 0
                          ? `${t("Playing")} · ${t("{at} of {dur}", { at: clockText(player.at), dur: clockText(player.dur) })}`
                          : t("Playing")
                        : (used ?? <span className="snd-nuse">{t("Not used yet")}</span>)}
                    </span>
                  </span>
                </label>
                <button
                  type="button"
                  className={`snd-pp${playing ? " is-on" : ""}`}
                  aria-label={
                    playing ? t("Stop {name}", { name: a.originalName }) : t("Preview {name}", { name: a.originalName })
                  }
                  onClick={() => player.toggle(key, a.url, on ? volume : 1)}
                >
                  <SPlay stop={playing} />
                </button>
              </div>
            );
          })}
          {sounds.length === 0 && <p className="snd-snone">{t("No audio files uploaded yet.")}</p>}
        </fieldset>
        {below > 0 && (
          <button
            type="button"
            className="snd-smore"
            onClick={() =>
              listRef.current?.scrollBy({
                top: fit.pitch * fit.fit,
                behavior: window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
              })
            }
          >
            <SIcon name="down" />
            {t("{count} more · scroll", { count: below })}
          </button>
        )}
      </div>
      <SoundDrop className="snd-sdrop" busy={uploading} onFiles={onDropFiles}>
        {(dragging) => (
          <>
            <SIcon name="upload" />
            <span>
              <b>
                {uploading ? (
                  t("Uploading…")
                ) : dragging ? (
                  t("Drop to add it")
                ) : (
                  <ChooseLine
                    text={t("Drop a sound or {choose}")}
                    choose={t("choose one")}
                    onChoose={onUpload}
                    disabled={uploading}
                  />
                )}
              </b>
              <span className="snd-sdx">{t("MP3, WAV, OGG or WebM · joins Your sounds")}</span>
            </span>
          </>
        )}
      </SoundDrop>
      {uploadError && (
        <div className="snd-verr" role="alert">
          <SIcon name="alert" />
          {uploadError}
        </div>
      )}
      <div className="snd-slr">
        <div className="snd-lab">
          <SIcon name="speaker" className="snd-labi" />
          {t("How loud")}
          <span className="snd-labv ql-num">{Math.round(volume * 100)}%</span>
        </div>
        <Range
          value={Math.round(volume * 100)}
          min={0}
          max={100}
          label={t("How loud")}
          onChange={(v) => onVolume(v / 100)}
        />
      </div>
    </>
  );
}

export function SentenceTile({ art, title, sub, missing, className }) {
  return (
    <div className={`snd-st${missing ? " is-miss" : ""}${className ? ` ${className}` : ""}`}>
      <span className="snd-sti">{art}</span>
      <div>
        <b>{title}</b>
        <span>{sub}</span>
      </div>
    </div>
  );
}

export function TriggerTile({ trigger, gift, platform, likes, chat, name, byValue = false }) {
  const t = useT();
  if (trigger === "gift") {
    return (
      <SentenceTile
        art={gift ? <GiftArt src={gift.iconUrl} /> : <SIcon name={byValue ? "dia" : "gift"} />}
        title={name}
        sub={
          byValue ? (
            t("By coin value")
          ) : gift ? (
            <>
              <Unit platform={platform} />
              {priceText(gift.coinValue, platform, t)}
            </>
          ) : (
            t("every gift")
          )
        }
      />
    );
  }
  if (trigger === "like")
    return (
      <SentenceTile
        className="is-orb"
        art={<SIcon name="heart" />}
        title={t("{count} likes", { count: likes })}
        sub={t("counted per viewer")}
      />
    );
  if (trigger === "chat_command")
    return (
      <SentenceTile
        art={<SIcon name="chat" />}
        title={chat.trim() || t("A chat word")}
        sub={chat.trim() ? t("whole message") : t("not set yet")}
        missing={!chat.trim()}
      />
    );
  return (
    <SentenceTile
      art={<SIcon name={trigger === "follower" ? "follow" : "share"} />}
      title={trigger === "follower" ? t("A new follower") : t("A stream share")}
      sub={trigger === "follower" ? t("someone follows you") : t("someone shares your LIVE")}
    />
  );
}
