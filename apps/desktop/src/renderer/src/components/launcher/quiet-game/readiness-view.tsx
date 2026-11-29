import { useRef, useState, useCallback } from "react";
import { createPortal } from "react-dom";
import { QlIcon } from "../icons";
import { PlayGlyph, QgIcon } from "./QgIcons";
import { tCount } from "@hms/i18n";
import { useT } from "@hms/i18n/react";

export function ReadinessView({ steps, hint, hintTone, children }) {
  const t2 = useT();
  const left = steps.filter((s2) => s2.state !== "done").length;
  const cta = steps.find((s2) => s2.state !== "done" && s2.cta)?.cta ?? null;
  return (
    <>
      <div className="qg-ready">
        <div className="qg-rhd">
          <span>{t2("Game setup")}</span>
          {left === 0 ? (
            <span className="qg-rk is-ok">
              <QlIcon name="check" size={13} />
              {t2("Ready")}
            </span>
          ) : (
            <span className="qg-rk ql-num">{tCount(left, "{count} step left", "{count} steps left")}</span>
          )}
        </div>
        <ol className="qg-steps">
          {steps.map((s2) => (
            <li key={s2.key} className={`is-${s2.state}`}>
              <span className="qg-node" aria-hidden="true">
                {s2.state === "done" ? (
                  <QlIcon name="check" size={13} />
                ) : s2.state === "warn" || s2.state === "bad" ? (
                  "!"
                ) : null}
              </span>
              <div className="qg-stx">
                {s2.extra && <span className="qg-ex">{s2.extra}</span>}
                <b>{s2.title}</b>
                {s2.detail && <span className="qg-d">{s2.detail}</span>}
                {s2.sub && <div className="qg-sx">{s2.sub}</div>}
              </div>
            </li>
          ))}
        </ol>
      </div>
      {cta && <CtaButton cta={cta} />}
      {hint && <p className={`qg-hint${hintTone ? ` is-${hintTone}` : " is-soft"}`}>{hint}</p>}
      {children}
    </>
  );
}

function CtaButton({ cta }) {
  const tone = cta.tone ?? "primary";
  return (
    <button
      type="button"
      className={`ql-btn qg-cta ${tone === "primary" ? "ql-btn-primary" : tone === "warn" ? "qg-btn-warn" : "ql-btn-secondary"}`}
      onClick={cta.onClick}
      disabled={cta.disabled}
      title={cta.title}
    >
      {cta.lead === "ring" && <span className="qg-ring" aria-hidden="true" />}
      {cta.lead === "play" && <PlayGlyph size={14} />}
      {cta.lead === "spin" && <span className="qg-spin" aria-hidden="true" />}
      {cta.lead === "wrench" && <QgIcon name="wrench" size={16} />}
      {cta.lead === "restart" && <QgIcon name="restart" size={16} />}
      {cta.lead === "wand" && <QgIcon name="wand" size={16} />}
      {cta.label}
    </button>
  );
}

export function StepIconButton({ label: label2, onClick, disabled, children, buttonRef, expanded }) {
  return (
    <button
      ref={buttonRef}
      type="button"
      className="qg-iconbtn"
      onClick={onClick}
      disabled={disabled}
      aria-label={label2}
      title={label2}
      aria-haspopup={expanded === undefined ? undefined : "menu"}
      aria-expanded={expanded}
    >
      {children}
    </button>
  );
}

export function useAnchoredMenu() {
  const ref = useRef(null);
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);
  return { ref, open, toggle: () => setOpen((o) => !o), close };
}

export function BodyPortal({ children }) {
  return createPortal(children, document.body);
}
