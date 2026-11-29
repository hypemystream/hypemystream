import { useRef, useEffect, useState } from "react";
import { useInstallUpdate, useAutoUpdateStatus } from "../../../data/system";
import { LOCALE_FLAGS } from "../../locale-flags";
import { QsBrand } from "../system/frame";
import { QsIcon, WEBSITE_URL, DISCORD_URL } from "../system/icons";
import { copyText } from "../system/runtime";
import { LOCALES, setLocale } from "@hms/i18n";
import { useT, useLocale } from "@hms/i18n/react";

function useDismiss(open, close, root, trigger2) {
  const closeRef = useRef(close);
  closeRef.current = close;
  const triggerRef = useRef(trigger2);
  triggerRef.current = trigger2;
  useEffect(() => {
    if (!open) return;
    const onDown = (e) => {
      if (root.current && !root.current.contains(e.target)) closeRef.current();
    };
    const onKey = (e) => {
      if (e.key === "Escape") {
        e.preventDefault();
        closeRef.current();
        triggerRef.current?.();
      }
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open, root]);
}

export function UpdateChip({ update, dismissed, onDismiss }) {
  const t2 = useT();
  const { mutate: install } = useInstallUpdate();
  const [details, setDetails] = useState(false);
  const [copied, setCopied] = useState(false);
  const wrap = useRef(null);
  const detailsBtn = useRef(null);
  useDismiss(
    details,
    () => setDetails(false),
    wrap,
    () => detailsBtn.current?.focus(),
  );
  if (!update) return null;
  if (update.state === "checking") {
    return (
      <output className="qent-upd qent-upd--chk">
        <span className="qsys-spin" aria-hidden="true" />
        {t2("Checking for updates…")}
      </output>
    );
  }
  if (update.state === "available" || update.state === "downloading") {
    const percent2 = update.state === "downloading" ? Math.max(0, Math.min(100, Math.round(update.info.percent))) : 0;
    const version = update.info.version;
    return (
      <output className="qent-upd" title={version ? t2("Downloading version {version}", { version }) : undefined}>
        <span className="qent-uring" style={{ "--p": percent2 }} aria-hidden="true" />
        <span className="qsys-num">{t2("Updating {percent}%", { percent: percent2 })}</span>
      </output>
    );
  }
  if (dismissed) return null;
  if (update.state === "downloaded") {
    return (
      <div className="qent-upd qent-upd--ready">
        <button
          type="button"
          className="qent-ub"
          title={t2("Restart to install version {version}", { version: update.info.version })}
          onClick={() => install()}
        >
          <span className="qent-uring qent-uring--done" aria-hidden="true">
            <QsIcon name="check" />
          </span>
          {t2("Restart to update")}
        </button>
        <button type="button" className="qent-iconbtn" aria-label={t2("Dismiss")} onClick={onDismiss}>
          <QsIcon name="x" />
        </button>
      </div>
    );
  }
  if (update.state === "error") {
    const raw = update.message;
    return (
      <div className="qent-updw" ref={wrap}>
        <div className="qent-upd qent-upd--err" title={raw}>
          <span className="qent-wic" aria-hidden="true">
            <QsIcon name="bang" />
          </span>
          <b>{t2("The update didn’t download.")}</b>
          <a href={WEBSITE_URL} target="_blank" rel="noreferrer">
            {t2("Get it from our site")}
          </a>
          <button
            ref={detailsBtn}
            type="button"
            className="qent-dtl"
            aria-expanded={details}
            aria-controls="qent-updpop"
            onClick={() => setDetails((d) => !d)}
          >
            {t2("Details")}
            <QsIcon name="down" />
          </button>
          <button type="button" className="qent-iconbtn" aria-label={t2("Dismiss")} onClick={onDismiss}>
            <QsIcon name="x" />
          </button>
        </div>
        {details && (
          <section className="qent-pop qent-updpop" id="qent-updpop" aria-label={t2("Update error details")}>
            <span className="qent-pop-k">{t2("What went wrong")}</span>
            <code>{raw}</code>
            <p>{t2("The app will try again next time it starts. If it keeps failing, send this to us on Discord.")}</p>
            <div className="qent-pop-row">
              <button
                type="button"
                className="qsys-btn qsys-btn--xs qsys-btn--sec"
                onClick={() => {
                  void copyText(raw).then(setCopied);
                }}
              >
                <QsIcon name={copied ? "check" : "copy"} />
                {copied ? t2("Copied") : t2("Copy details")}
              </button>
              <a className="qsys-btn qsys-btn--xs qsys-btn--sec" href={DISCORD_URL} target="_blank" rel="noreferrer">
                <QsIcon name="discord" />
                {t2("Ask on Discord")}
              </a>
            </div>
          </section>
        )}
      </div>
    );
  }
  return null;
}

export function LiveUpdateChip({ dismissed, onDismiss }) {
  const { data } = useAutoUpdateStatus();
  return <UpdateChip update={data} dismissed={dismissed} onDismiss={onDismiss} />;
}

function Flag({ code }) {
  return <span className="qent-flag">{LOCALE_FLAGS[code]}</span>;
}
function LanguagePicker({ initialOpen }) {
  const t2 = useT();
  const locale = useLocale();
  const [open, setOpen] = useState(Boolean(initialOpen));
  const wrap = useRef(null);
  const trigger2 = useRef(null);
  const menu = useRef(null);
  useDismiss(
    open,
    () => setOpen(false),
    wrap,
    () => trigger2.current?.focus(),
  );
  const current2 = LOCALES.find((l) => l.code === locale) ?? LOCALES[0];
  useEffect(() => {
    if (!open || initialOpen) return;
    const items2 = menu.current?.querySelectorAll("button");
    const selected = menu.current?.querySelector("button[aria-checked='true']");
    (selected ?? items2?.[0])?.focus();
  }, [open, initialOpen]);
  const choose = (value) => {
    setLocale(value);
    void window.api.setAppLanguage(value);
    setOpen(false);
    trigger2.current?.focus();
  };
  const onMenuKey = (e) => {
    if (e.key !== "ArrowDown" && e.key !== "ArrowUp" && e.key !== "Home" && e.key !== "End") return;
    e.preventDefault();
    const items2 = Array.from(menu.current?.querySelectorAll("button") ?? []);
    const at = items2.indexOf(document.activeElement);
    const next =
      e.key === "Home"
        ? 0
        : e.key === "End"
          ? items2.length - 1
          : (at + (e.key === "ArrowDown" ? 1 : -1) + items2.length) % items2.length;
    items2[next]?.focus();
  };
  if (!current2) return null;
  return (
    <div className="qent-updw" ref={wrap}>
      <button
        ref={trigger2}
        type="button"
        className={`qent-lang${open ? " qent-lang--open" : ""}`}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`${t2("Language")}: ${current2.label}`}
        onClick={() => setOpen((o) => !o)}
      >
        <Flag code={current2.code} />
        {current2.label}
        <QsIcon name="down" />
      </button>
      {open && (
        <div className="qent-pop qent-lmenu" role="menu" aria-label={t2("Language")} ref={menu} onKeyDown={onMenuKey}>
          {LOCALES.map((opt) => (
            <button
              key={opt.code}
              type="button"
              role="menuitemradio"
              aria-checked={opt.code === locale}
              lang={opt.code}
              onClick={() => choose(opt.code)}
            >
              <Flag code={opt.code} />
              {opt.label}
              {opt.code === locale && <QsIcon name="check" />}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export function AuthBar({ version, update, langOpen }) {
  return (
    <header className="qent-bar">
      <QsBrand version={version} />
      <span className="qent-sp" />
      {update}
      <LanguagePicker initialOpen={langOpen} />
    </header>
  );
}
