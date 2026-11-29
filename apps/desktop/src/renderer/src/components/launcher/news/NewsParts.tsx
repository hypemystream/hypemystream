import { createContext, useContext, useState, useRef, useLayoutEffect } from "react";
import { retryImageOnce } from "../../../lib/asset-resilience";
import { Art } from "../art";
import { NIcon } from "./NewsIcons";
import { observeResize } from "./news-fit";
import { fmtDay, fmtMonth, fmtAgo, nameHue, initials } from "./news-format";
import { splitMatches, keyed } from "./news-model";
import { useT } from "@hms/i18n/react";

const NewsEnvContext = createContext(null);
export const NewsEnvProvider = NewsEnvContext.Provider;

export function useNewsEnv() {
  const env = useContext(NewsEnvContext);
  if (!env) throw new Error("useNewsEnv must be used inside the News & updates page");
  return env;
}

export function useDates() {
  const { locale, now } = useNewsEnv();
  return {
    day: (time) => fmtDay(time, locale, now),
    month: (key) => fmtMonth(key, locale, now),
    ago: (time) => fmtAgo(time, locale, now),
  };
}

export function Hl({ text }) {
  const { q } = useNewsEnv();
  if (!q) return text;
  return splitMatches(text, q).map((part) =>
    part.hit ? <mark key={part.at}>{part.text}</mark> : <span key={part.at}>{part.text}</span>,
  );
}

const BADGES = {
  feature: { label: "New", hint: "Something you can use on stream" },
  improvement: { label: "Improved", hint: "Works better than before" },
  fix: { label: "Fixed", hint: "A problem that's gone" },
};
function Badge({ type }) {
  const t = useT();
  const b = BADGES[type] ?? BADGES.feature;
  return (
    <span className={`qn-bdg is-${BADGES[type] ? type : "feature"}`} title={t(b.hint)}>
      {t(b.label)}
    </span>
  );
}

export function Entries({ entries, className }) {
  return (
    <ul className={`qn-ents${className ? ` ${className}` : ""}`}>
      {keyed(entries, (e) => `${e.type}:${e.text}`).map(({ key, item }) => (
        <li key={key}>
          <Badge type={item.type} />
          <span>
            <Hl text={item.text} />
          </span>
        </li>
      ))}
    </ul>
  );
}

export function Img({ src, className, style }) {
  const [failed, setFailed] = useState(false);
  if (failed) return null;
  return (
    <img
      className={className}
      style={style}
      src={src}
      alt=""
      draggable={false}
      onError={(e) => {
        if (e.currentTarget.dataset.cbRetried === "1") setFailed(true);
        else retryImageOnce(e.currentTarget);
      }}
    />
  );
}

export function BrandMark({ size, className }) {
  return (
    <span className={`qn-brandmark${className ? ` ${className}` : ""}`} aria-hidden="true">
      <NIcon name="bolt" size={size} />
    </span>
  );
}

export function GameIcon({ game, className = "qn-gic" }) {
  if (!game) return <BrandMark size={17} className={className} />;
  const src = game.iconUrl ?? game.posterUrl ?? null;
  if (!src) {
    return (
      <span className={`${className} is-mono`} style={{ "--h": nameHue(game.name) }} aria-hidden="true">
        {initials(game.name)}
      </span>
    );
  }
  return (
    <span className={className} aria-hidden="true">
      <Art src={src} name={game.name} />
    </span>
  );
}

export function Fan({ count }) {
  const { posters } = useNewsEnv();
  return (
    <div className="qn-fan">
      {posters.slice(0, count).map((src) => (
        <Img key={src} src={src} />
      ))}
    </div>
  );
}

export function GameArt({ game }) {
  if (game.bannerUrl) return <BannerArt src={game.bannerUrl} />;
  if (game.posterUrl) {
    return (
      <div className="qn-pf">
        <Img className="qn-pfb" src={game.posterUrl} />
        <Img className="qn-pfp" src={game.posterUrl} />
      </div>
    );
  }
  return (
    <div className="qn-na" style={{ "--h": nameHue(game.name) }}>
      <b>{game.name}</b>
    </div>
  );
}

const HOUSE_RATIO = 1536 / 600;
function BannerArt({ src }) {
  const [ratio, setRatio] = useState(HOUSE_RATIO);
  const center = Math.abs(ratio - HOUSE_RATIO) > 0.08;
  return (
    <>
      <Img className="qn-blur" src={src} />
      <div className={`qn-comp${center ? " is-center" : ""}`} style={{ "--ar": ratio }}>
        <img
          src={src}
          alt=""
          draggable={false}
          onLoad={(e) => {
            const { naturalWidth: w, naturalHeight: h } = e.currentTarget;
            if (w > 0 && h > 0) setRatio(w / h);
          }}
          onError={(e) => {
            if (e.currentTarget.dataset.cbRetried !== "1") retryImageOnce(e.currentTarget);
            else e.currentTarget.style.visibility = "hidden";
          }}
        />
      </div>
    </>
  );
}

export function GameAction({ game, size = "xs" }) {
  const t = useT();
  const env = useNewsEnv();
  const access = env.access(game);
  const cls = `qn-btn is-${size}`;
  if (access.kind === "owned") {
    return (
      <button type="button" className={`${cls} is-sec`} onClick={() => env.onOpenGame(game)}>
        {t("Open")}
      </button>
    );
  }
  if (access.kind === "locked") {
    return (
      <button
        type="button"
        className={`${cls} is-lock`}
        title={t("Not included in your access yet. Open the game page to see how to get it.")}
        onClick={() => env.onOpenGame(game)}
      >
        <NIcon name="lock" size={size === "xs" ? 15 : 16} />
        {t(access.label)}
      </button>
    );
  }
  const adding = env.addingId === game.id;
  return (
    <button
      type="button"
      className={`${cls} is-sec`}
      disabled={adding}
      aria-label={t("Add {name}", { name: game.name })}
      onClick={() => env.add(game)}
    >
      <NIcon name="plus" size={size === "xs" ? 15 : 16} />
      {t("Add")}
    </button>
  );
}

export function OwnStatus({ game, long = false }) {
  const t = useT();
  const env = useNewsEnv();
  if (env.liveGameId === game.id) {
    return (
      <span className="qn-lgc" title={t("Gifts go to this game")}>
        <span className="qn-dot" />
        {t("Live game")}
      </span>
    );
  }
  if (env.access(game).kind !== "owned") return null;
  return (
    <span className="qn-st">
      <span className="qn-dot is-ok" />
      {long ? t("In your library") : t("In library")}
    </span>
  );
}

export function Toggle({ on, onChange, label, title }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      className="qn-mine"
      title={title}
      onClick={() => onChange(!on)}
    >
      <span className="qn-tg" aria-hidden="true" />
      {label}
    </button>
  );
}

export function Sk({ w, h, style }) {
  return <span className="qn-sk" style={{ width: w, height: h, ...style }} aria-hidden="true" />;
}

export function LaneState({ icon, title, text, warn = false, children }) {
  return (
    <div className="qn-lstate" role={warn ? "alert" : undefined}>
      <span className={`qn-lic${warn ? " is-warn" : ""}`}>
        <NIcon name={icon} size={20} />
      </span>
      <div style={{ minWidth: 0 }}>
        <b>{title}</b>
        <p>{text}</p>
        {children}
      </div>
    </div>
  );
}

export function useTargetName() {
  const t = useT();
  return (game) => game?.name ?? t("HypeMyStream app");
}

export function useFitted(target, fit, key) {
  const fitRef = useRef(fit);
  fitRef.current = fit;
  useLayoutEffect(() => {
    fitRef.current();
  });
  useLayoutEffect(() => {
    const el = target.current;
    if (!el) return;
    return observeResize(el, () => fitRef.current());
  }, [target, key]);
}
