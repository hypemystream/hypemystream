import { useId, useMemo, useRef, useState, useEffect } from "react";
import { QsIcon } from "../system/icons";
import { Scope } from "./AccountPanel";
import { BIG_SLOT, simulateOverlap, TIMELINE_SECONDS } from "./timeline";
import { useT, useLocale, useTGift } from "@hms/i18n/react";

const MODE_ICONS = {
  off: "layers",
  bouncer: "door",
  priority: "crown",
  cooldown: "timer",
};
const PREFERRED = [
  ["Doughnut"],
  ["Finger Heart"],
  ["Money Gun"],
  ["Rose"],
  ["Galaxy"],
  ["GG"],
  ["Hand Hearts", "Hand Heart"],
];
const LANE_PX = 24;
function burstGifts(catalog) {
  const byName = new Map(catalog.map((g) => [g.name.toLowerCase(), g]));
  const used = new Set();
  const slots = PREFERRED.map((names) => {
    const g = names.map((n) => byName.get(n.toLowerCase())).find((x) => x !== undefined);
    if (!g) return null;
    used.add(g.id);
    return { name: g.name, icon: g.iconUrl };
  });
  if (slots.every((s) => s !== null)) return slots;
  if (catalog.length === 0) return PREFERRED.map((names) => ({ name: names[0], icon: null }));
  const rest = [...catalog].filter((g) => !used.has(g.id)).sort((a, b) => a.coinValue - b.coinValue);
  return slots.map((s, i) => {
    if (s) return s;
    const g = (i === BIG_SLOT ? rest.pop() : rest.shift()) ?? null;
    return g ? { name: g.name, icon: g.iconUrl } : { name: PREFERRED[i][0], icon: null };
  });
}

export function OverlapPanel({ model }) {
  const t = useT();
  const { settings, onSet } = model.overlap;
  const mode = settings.mode;
  const name = useId();
  const modes = [
    { value: "off", title: t("Play them all"), desc: t("All play, layered") },
    { value: "bouncer", title: t("Limit how many"), desc: t("Only a few at once") },
    { value: "priority", title: t("Big sounds win"), desc: t("Big gifts cut through") },
    { value: "cooldown", title: t("Space them out"), desc: t("A gap between sounds") },
  ];
  return (
    <section className={`qse-glass qse-pnl qse-pnl-ovl is-${mode}`}>
      <header className="qse-ghd">
        <span className="qse-gi">
          <QsIcon name="waves" size={17} />
        </span>
        <span className="qse-ht">
          <h2>{t("When gifts pile up")}</h2>
          <small>{t("How sounds share the room when lots fire at once")}</small>
        </span>
        <Scope on="account" />
      </header>
      <fieldset className="qse-modes" id="sound-overlap-mode">
        <legend className="qse-sr">{t("Sound overlap")}</legend>
        {modes.map((m) => (
          <label key={m.value} className={`qse-mode${mode === m.value ? " is-on" : ""}`}>
            <input
              type="radio"
              name={name}
              value={m.value}
              checked={mode === m.value}
              onChange={() => onSet("mode", m.value)}
            />
            <span className="qse-mi" aria-hidden="true">
              <QsIcon name={MODE_ICONS[m.value]} size={19} />
            </span>
            <span className="qse-mt">
              <b>{m.title}</b>
              <span className="d">
                {m.desc}
                {m.value === "off" && (
                  <i className="def">
                    {" · "}
                    {t("Default")}
                  </i>
                )}
              </span>
            </span>
            <span className="qse-rad" aria-hidden="true" />
          </label>
        ))}
      </fieldset>
      <Hear settings={settings} gifts={model.gifts} />
      {mode === "bouncer" && (
        <div className="qse-tune">
          <Slider
            label={t("Most sounds at once")}
            min={1}
            max={10}
            step={1}
            value={settings.bouncer_max}
            onCommit={(v) => onSet("bouncer_max", v)}
          />
          <Segmented
            label={t("When the limit is hit")}
            value={settings.bouncer_overflow}
            onChange={(v) => onSet("bouncer_overflow", v)}
            options={[
              { value: "stop-oldest", label: t("Stop the oldest") },
              { value: "drop-new", label: t("Drop the new one") },
            ]}
          />
        </div>
      )}
      {mode === "priority" && (
        <div className="qse-tune">
          <Slider
            label={t("Starting priority for new gift events")}
            min={0}
            max={100}
            step={1}
            value={settings.priority_default}
            onCommit={(v) => onSet("priority_default", v)}
            bands
          />
          <Segmented
            label={t("A smaller sound lands during a bigger one")}
            value={settings.priority_overlap}
            onChange={(v) => onSet("priority_overlap", v)}
            options={[
              { value: "duck", label: t("Play it quietly") },
              { value: "skip", label: t("Skip it") },
            ]}
          />
        </div>
      )}
      {mode === "cooldown" && (
        <div className="qse-tune">
          <Slider
            label={t("Gap between sounds")}
            min={0}
            max={5000}
            step={100}
            value={settings.cooldown_ms}
            onCommit={(v) => onSet("cooldown_ms", v)}
            seconds
          />
          <Segmented
            label={t("Keep the gap between")}
            value={settings.cooldown_scope}
            onChange={(v) => onSet("cooldown_scope", v)}
            options={[
              { value: "same-sound", label: t("The same sound") },
              { value: "category", label: t("Any two sounds") },
            ]}
          />
        </div>
      )}
      <p className="qse-note">
        <QsIcon name="info" size={16} />
        <span className="nl">{t("Jumpscares and chat text to speech are never affected.")}</span>
        <span className="ns">{t("Jumpscares and TTS are never affected.")}</span>
      </p>
    </section>
  );
}

function useSeconds() {
  const locale = useLocale();
  return useMemo(() => {
    const f = new Intl.NumberFormat(locale, { maximumFractionDigits: 1 });
    return (ms) => f.format(ms / 1000);
  }, [locale]);
}
function Hear({ settings, gifts }) {
  const t = useT();
  const tGift = useTGift();
  const secs = useSeconds();
  const slots = useMemo(() => burstGifts(gifts), [gifts]);
  const timeline = useMemo(() => simulateOverlap(settings), [settings]);
  const { kinds } = timeline;
  let lead;
  let rest;
  switch (settings.mode) {
    case "bouncer":
      lead =
        settings.bouncer_max === 1
          ? t("One sound at a time.")
          : t("At most {count} at once.", { count: settings.bouncer_max });
      rest =
        settings.bouncer_overflow === "drop-new"
          ? t("A gift that lands while it's full is skipped.")
          : t("One more stops the oldest, so the newest gift is always heard.");
      break;
    case "priority":
      lead = t("The biggest sound wins.");
      rest =
        settings.priority_overlap === "skip"
          ? t("Smaller sounds that land during it are skipped.")
          : t("Smaller sounds that land during it play quietly underneath.");
      break;
    case "cooldown":
      if (settings.cooldown_ms === 0) {
        lead = t("No gap.");
        rest = t("Every sound plays the moment its gift lands.");
      } else if (settings.cooldown_scope === "same-sound") {
        lead = t("{seconds} s between repeats.", { seconds: secs(settings.cooldown_ms) });
        rest = t("The same sound can't start again inside the gap; other sounds play as normal.");
      } else {
        lead = t("{seconds} s between sounds.", { seconds: secs(settings.cooldown_ms) });
        rest = t("A gift that lands inside the gap is skipped, not saved for later.");
      }
      break;
    default:
      lead = t("Every sound plays the moment its gift lands.");
      rest = t("It layers on top of whatever is playing. Great for chaos; a big gift train can stack up.");
  }
  const tlRef = useRef(null);
  const [fit, setFit] = useState(5);
  useEffect(() => {
    const el = tlRef.current;
    if (!el) return;
    const measure = () => setFit(Math.max(1, Math.floor((el.clientHeight + 4) / LANE_PX)));
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const lanes = Math.min(timeline.lanes, fit);
  const laneH = 100 / lanes;
  return (
    <div className="qse-hear">
      <div className="qse-hh">
        <span className="qse-capt">{t("What you'll hear")}</span>
        <span className="qse-lg">
          <span>
            <i className="k-play" />
            {t("Plays")}
          </span>
          {kinds.has("cut") && (
            <span>
              <i className="k-cut" />
              {t("Stopped early")}
            </span>
          )}
          {(kinds.has("quiet") || kinds.has("duck")) && (
            <span className="opt2">
              <i className="k-duck" />
              {t("Plays quietly")}
            </span>
          )}
          {kinds.has("skip") && (
            <span>
              <i className="k-skip" />
              {t("Skipped")}
            </span>
          )}
        </span>
      </div>
      <div className="qse-tl" ref={tlRef} aria-hidden="true">
        <div className="qse-tl-grid" />
        {timeline.bars
          .filter((bar) => bar.lane < lanes)
          .map((bar) => (
            <Bar
              key={`${bar.slot}-${bar.start}`}
              bar={bar}
              top={bar.lane * laneH}
              height={laneH}
              gift={slots[bar.slot]}
              label={tGift(slots[bar.slot].name)}
            />
          ))}
      </div>
      <div className="qse-axis">
        <span>{t("Gifts land")}</span>
        <span>{t("{seconds} s later", { seconds: TIMELINE_SECONDS })}</span>
      </div>
      <p className="qse-say">
        <b>{lead}</b> {rest}
      </p>
    </div>
  );
}
function Bar({ bar, top, height, gift, label }) {
  const pct = (s) => (s / TIMELINE_SECONDS) * 100;
  const width = pct(bar.end - bar.start);
  const duck =
    bar.duckFrom !== null && bar.duckTo !== null
      ? {
          left: `${((bar.duckFrom - bar.start) / (bar.end - bar.start)) * 100}%`,
          width: `${((bar.duckTo - bar.duckFrom) / (bar.end - bar.start)) * 100}%`,
        }
      : null;
  return (
    <div className="qse-lane" style={{ top: `${top}%`, height: `${height}%` }}>
      <span
        className={`qse-snd is-${bar.kind}${bar.big ? " is-big" : ""}`}
        style={{ left: `${pct(bar.start)}%`, width: `${width}%` }}
      >
        {duck && <span className="qse-duckpart" style={duck} />}
        {gift.icon ? <img src={gift.icon} alt="" draggable={false} /> : null}
        <span className="qse-tx">
          {label}
          {bar.big ? " · 90" : ""}
        </span>
      </span>
    </div>
  );
}
function Slider({ label, min, max, step, value, onCommit, seconds = false, bands = false }) {
  const t = useT();
  const id = useId();
  const secs = useSeconds();
  const [draft, setDraft] = useState(null);
  const shown = draft ?? value;
  const p = ((shown - min) / (max - min)) * 100;
  const commit = () => {
    if (draft === null) return;
    if (draft !== value) onCommit(draft);
    setDraft(null);
  };
  const fmtEnd = (n) => (seconds ? t("{seconds} s", { seconds: secs(n) }) : String(n));
  const band =
    shown <= 30 ? 0 : shown >= 40 && shown <= 60 ? 1 : shown >= 70 && shown <= 90 ? 2 : shown === 100 ? 3 : -1;
  return (
    <div className="qse-sl">
      <div className="qse-sl-top">
        <label htmlFor={id}>{label}</label>
        <output htmlFor={id} className="ql-num">
          {seconds ? secs(shown) : shown}
          {seconds && <small>s</small>}
        </output>
      </div>
      <div className={`qse-trk${bands ? " with-bands" : ""}`}>
        <span className="ql-num">{fmtEnd(min)}</span>
        <input
          id={id}
          type="range"
          min={min}
          max={max}
          step={step}
          value={shown}
          aria-valuetext={seconds ? t("{seconds} s", { seconds: secs(shown) }) : undefined}
          style={{ "--p": `${p}%` }}
          onChange={(e) => setDraft(Number(e.target.value))}
          onPointerUp={commit}
          onKeyUp={commit}
          onBlur={commit}
        />
        <span className="ql-num qse-trk-max">{fmtEnd(max)}</span>
      </div>
      {bands && (
        <div className="qse-trk qse-bandrow" aria-hidden="true">
          <span className="ql-num">{fmtEnd(min)}</span>
          <div className="qse-bands">
            <span className={`qse-bd${band === 0 ? " is-here" : ""}`} style={{ left: "0%", width: "30%" }}>
              {t("0–30 quiet")}
            </span>
            <span className={`qse-bd${band === 1 ? " is-here" : ""}`} style={{ left: "40%", width: "20%" }}>
              {t("40–60 normal")}
            </span>
            <span className={`qse-bd${band === 2 ? " is-here" : ""}`} style={{ left: "70%", width: "20%" }}>
              {t("70–90 big")}
            </span>
            <span className={`qse-bd qse-bd-end${band === 3 ? " is-here" : ""}`}>
              <span>100</span>
              <span>{t("must-hear")}</span>
            </span>
          </div>
          <span className="ql-num">{fmtEnd(max)}</span>
        </div>
      )}
    </div>
  );
}
function Segmented({ label, value, options, onChange }) {
  return (
    <fieldset className="qse-segf">
      <legend className="qse-segl">{label}</legend>
      <div className="qse-seg">
        {options.map((o) => (
          <button
            key={o.value}
            type="button"
            aria-pressed={value === o.value}
            className={value === o.value ? "is-on" : undefined}
            onClick={() => onChange(o.value)}
          >
            {o.label}
          </button>
        ))}
      </div>
    </fieldset>
  );
}
