import { useRef, useState, useLayoutEffect } from "react";
import { CxIcon } from "./icons";
import { bannerTone, splitBannerLink } from "./model";
import { useT } from "@hms/i18n/react";

const SITE_URL = "https://hypemystream.com";
const NETWORK_ERROR = /net::|ENOTFOUND|ECONN|ETIMEDOUT|EAI_AGAIN|getaddrinfo|socket hang up|network/i;
function NoticeRail({
  tone,
  label: label2,
  float,
  tile,
  eyebrow,
  headline,
  wrap,
  art,
  actions,
  footer,
  progress,
  attention,
}) {
  const t2 = useT();
  const ref = useRef(null);
  const hlRef = useRef(null);
  const [clamped2, setClamped] = useState(false);
  const [open, setOpen] = useState(false);
  const [noArt, setNoArt] = useState(false);
  useLayoutEffect(() => {
    const fit = () => {
      const el = ref.current;
      if (!el) return;
      const hl = hlRef.current;
      if (wrap && hl && !open) setClamped(hl.scrollHeight > hl.clientHeight + 1);
      const act = el.querySelector(".qlc-nact");
      const slot = el.querySelector(".qlc-nslot");
      if (act) el.style.setProperty("--actw", `${Math.round(act.getBoundingClientRect().width)}px`);
      if (act && slot) setNoArt(slot.getBoundingClientRect().width - act.getBoundingClientRect().width < 500);
    };
    fit();
    const ro = new ResizeObserver(fit);
    if (ref.current) ro.observe(ref.current);
    return () => ro.disconnect();
  }, [wrap, open]);
  return (
    <section
      ref={ref}
      className={`qlc-notice is-${tone}${float ? " is-float" : ""}${noArt ? " no-art" : ""}${attention ? " is-attn" : ""}`}
      aria-label={label2}
    >
      {tile}
      <output className="qlc-ncopy" aria-live="polite">
        <span className="qlc-eb">{eyebrow}</span>
        {wrap ? (
          <span
            ref={hlRef}
            className={`qlc-hl is-wrap${open ? " is-open" : ""}`}
            title={clamped2 && !open ? wrap : undefined}
          >
            {headline}
          </span>
        ) : (
          <span className="qlc-hl">{headline}</span>
        )}
        {footer}
      </output>
      <div className="qlc-nslot">
        {art}
        <div className="qlc-nact">
          {wrap && clamped2 && !open && (
            <button type="button" className="qlc-btn is-sm is-ghost is-more" onClick={() => setOpen(true)}>
              {t2("Read more")}
            </button>
          )}
          {actions}
        </div>
      </div>
      {progress != null && (
        <span className="qlc-nprog" aria-hidden="true">
          <i style={{ width: `${progress}%` }} />
        </span>
      )}
    </section>
  );
}
function Dot() {
  return <span className="qlc-dotsep" aria-hidden="true" />;
}
function WashArt({ src }) {
  if (!src) return null;
  return (
    <span className="qlc-art is-wash" aria-hidden="true">
      <img className="qlc-bg" src={src} alt="" draggable={false} />
    </span>
  );
}
function PosterFan({ posters }) {
  if (posters.length === 0) return null;
  return (
    <span className="qlc-art" aria-hidden="true">
      <span className="qlc-strip">
        {posters.slice(0, 5).map((src) => (
          <img key={src} src={src} alt="" draggable={false} />
        ))}
      </span>
    </span>
  );
}

export function UpdateNotice({ update, artSrc, float, onRestart, onSeeChanges, onLater, onHide, onClose }) {
  const t2 = useT();
  const [details, setDetails] = useState(false);
  if (update.kind === "downloading") {
    return (
      <NoticeRail
        tone="upd"
        label={t2("App update")}
        float={float}
        progress={update.percent}
        tile={
          <span className="qlc-ntile is-ring" style={{ "--p": update.percent }}>
            <span className="qlc-pc ql-num">{update.percent}%</span>
          </span>
        }
        eyebrow={
          <>
            <span className="qlc-tag">{t2("Updating")}</span>
            {update.version && (
              <>
                <Dot />
                <span className="qlc-ver ql-num">v{update.version}</span>
              </>
            )}
            <Dot />
            <span>{t2("Downloading in the background")}</span>
          </>
        }
        headline={
          <>
            {t2("Getting the new version of HypeMyStream.")}{" "}
            <span className="qlc-sub">{t2("Keep streaming — nothing changes until you restart.")}</span>
          </>
        }
        art={<WashArt src={artSrc} />}
        actions={
          <button type="button" className="qlc-btn is-sm is-glass" onClick={onHide}>
            {t2("Hide")}
          </button>
        }
      />
    );
  }
  if (update.kind === "ready") {
    return (
      <NoticeRail
        tone="upd"
        label={t2("App update")}
        float={float}
        attention
        tile={
          <span className="qlc-ntile is-ring" style={{ "--p": 100 }}>
            <CxIcon name="spark" size={20} />
          </span>
        }
        eyebrow={
          <>
            <span className="qlc-tag">{t2("Update ready")}</span>
            <Dot />
            <span className="qlc-ver ql-num">v{update.version}</span>
            <Dot />
            <span>{t2("Downloaded in the background")}</span>
          </>
        }
        headline={
          <>
            {t2("A new version of HypeMyStream is ready.")}{" "}
            <span className="qlc-sub">
              {t2("Restart when it suits you. Your games, gift events and settings stay as they are.")}
            </span>
          </>
        }
        art={<WashArt src={artSrc} />}
        actions={
          <>
            {onSeeChanges && (
              <button type="button" className="qlc-btn is-sm is-glass is-xw" onClick={onSeeChanges}>
                {t2("See what changed")}
              </button>
            )}
            <button type="button" className="qlc-btn is-sm is-glass" onClick={onLater}>
              {t2("Later")}
            </button>
            <button type="button" className="qlc-btn is-sm is-pri" onClick={onRestart}>
              <CxIcon name="restart" size={16} />
              {t2("Restart now")}
            </button>
          </>
        }
      />
    );
  }
  const network = NETWORK_ERROR.test(update.message);
  return (
    <NoticeRail
      tone="warn"
      label={t2("App update")}
      float={float}
      tile={
        <span className="qlc-ntile">
          <CxIcon name={network ? "wifioff" : "alert"} size={20} />
        </span>
      }
      eyebrow={
        <>
          <span className="qlc-tag">{t2("Update failed")}</span>
          {network && (
            <>
              <Dot />
              <span>{t2("Couldn't reach our update server")}</span>
            </>
          )}
          {update.message && (
            <>
              <Dot />
              <button
                type="button"
                className="qlc-dtl"
                aria-expanded={details}
                title={update.message}
                onClick={() => setDetails(!details)}
              >
                {t2("Details")}
              </button>
            </>
          )}
        </>
      }
      headline={
        <>
          {t2("The update didn't download.")}{" "}
          <span className="qlc-sub">{t2("Check your internet, or get the latest version from our site.")}</span>
        </>
      }
      footer={details ? <span className="qlc-raw">{update.message}</span> : undefined}
      actions={
        <>
          <a className="qlc-btn is-sm is-glass" href={SITE_URL} target="_blank" rel="noreferrer">
            {t2("Get it from our site")}
          </a>
          <button type="button" className="qlc-btn is-sm is-ghost is-x" aria-label={t2("Dismiss")} onClick={onClose}>
            <CxIcon name="x" size={16} />
          </button>
        </>
      }
    />
  );
}

export function TeamNotice({ banner, posters, onDismiss }) {
  const t2 = useT();
  const tone = bannerTone(banner.type);
  const { text: text2, url, label: label2 } = splitBannerLink(banner.message);
  return (
    <NoticeRail
      tone={tone === "critical" ? "crit" : tone === "warning" ? "warn" : "info"}
      label={t2("Announcement from the HypeMyStream team")}
      tile={
        <span className="qlc-ntile">
          <CxIcon name={tone === "critical" ? "alert" : tone === "warning" ? "mega" : "spark"} size={20} />
        </span>
      }
      eyebrow={
        <>
          <span className="qlc-src">
            <span className="qlc-mark" aria-hidden="true">
              <svg viewBox="0 0 24 24" width={11} height={11} aria-hidden="true">
                <path d="M13.2 2 4.5 13.4h6.3L9.9 22l8.6-11.4h-6.3z" />
              </svg>
            </span>
            {t2("HypeMyStream team")}
          </span>
          {tone !== "info" && (
            <>
              <Dot />
              <span className="qlc-tag">{tone === "critical" ? t2("Important") : t2("Heads up")}</span>
            </>
          )}
        </>
      }
      wrap={text2}
      headline={text2}
      art={tone === "info" ? <PosterFan posters={posters} /> : undefined}
      actions={
        <>
          {url && (
            <a className="qlc-btn is-sm is-glass" href={url} target="_blank" rel="noreferrer" title={url}>
              {label2 === "discord" && <CxIcon name="discord" size={16} />}
              {label2 === "discord" ? t2("Open Discord") : t2("Open link")}
              <CxIcon name="ext" size={13} className="qlc-ext" />
            </a>
          )}
          {banner.dismissible ? (
            <button type="button" className="qlc-btn is-sm is-glass" onClick={onDismiss}>
              <CxIcon name="check" size={16} />
              {t2("Got it")}
            </button>
          ) : tone === "critical" ? (
            <span className="qlc-stay">
              <CxIcon name="info" size={15} />
              {t2("We'll clear this when it's fixed")}
            </span>
          ) : null}
        </>
      }
    />
  );
}
