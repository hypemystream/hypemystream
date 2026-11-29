import { useRef, useLayoutEffect } from "react";
import { QsMark, QsIcon } from "../system/icons";
import { useT } from "@hms/i18n/react";

function EntrySheet({ labelledBy, onClose, className, children }) {
  const ref = useRef(null);
  const closeRef = useRef(onClose);
  useLayoutEffect(() => {
    closeRef.current = onClose;
  });
  useLayoutEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    const active = document.activeElement;
    const opener = active instanceof HTMLElement && active !== document.body ? active : null;
    const onCancel = (e) => {
      e.preventDefault();
      closeRef.current();
    };
    const onClick = (e) => {
      if (e.target === dialog) closeRef.current();
    };
    dialog.addEventListener("cancel", onCancel);
    dialog.addEventListener("click", onClick);
    if (!dialog.open) {
      if (typeof dialog.showModal === "function") {
        try {
          dialog.showModal();
        } catch {
          dialog.setAttribute("open", "");
        }
      } else {
        dialog.setAttribute("open", "");
      }
    }
    return () => {
      dialog.removeEventListener("cancel", onCancel);
      dialog.removeEventListener("click", onClick);
      if (dialog.open) dialog.close();
      if (opener?.isConnected) opener.focus({ preventScroll: true });
    };
  }, []);
  return (
    <dialog ref={ref} className={`qent-dlg${className ? ` ${className}` : ""}`} aria-labelledby={labelledBy}>
      <div className="qent-sheet">{children}</div>
    </dialog>
  );
}
function EscClose({ onClose }) {
  const t2 = useT();
  return (
    <>
      <span className="qent-sp" />
      <kbd className="qent-kbd">Esc</kbd>
      <button type="button" className="qsys-btn qsys-btn--sec" onClick={onClose}>
        {t2("Close")}
      </button>
    </>
  );
}

export function ArticleSheet({ item, onClose }) {
  const t2 = useT();
  return (
    <EntrySheet labelledBy="qent-art-t" onClose={onClose} className="qent-dlg--article">
      <header className={`qent-sh${item.hero ? "" : " qent-sh--plain"}`}>
        {item.hero && <img className="qent-sh-bg" src={item.hero} alt="" draggable={false} />}
        <div className="qent-sh-in">
          {item.thumb ? (
            <img className="qent-sh-ic" src={item.thumb} alt="" draggable={false} />
          ) : (
            <QsMark className="qent-sh-app" />
          )}
          <div>
            <div className="qent-sh-k">
              {item.version && <em className="qent-tag qsys-num">v{item.version}</em>}
              {item.kindLabel}
              {" · "}
              {item.when}
            </div>
            <h2 id="qent-art-t">{item.title}</h2>
          </div>
        </div>
        <button type="button" className="qent-iconbtn qent-sh-x" aria-label={t2("Close")} onClick={onClose}>
          <QsIcon name="x" />
        </button>
      </header>
      <div className="qent-sb">
        {item.body
          ?.split(/\n{2,}/)
          .map((para) => para.trim())
          .filter(Boolean)
          .map((para) => (
            <p key={para}>{para}</p>
          ))}
        {item.entries.length > 0 && (
          <ul className="qent-ent">
            {item.entries.map((entry) => (
              <li key={`${entry.type}:${entry.text}`}>
                <span className={`qent-bdg qent-bdg--${entry.type}`}>
                  {entry.type === "feature" ? t2("New") : entry.type === "fix" ? t2("Fix") : t2("Improved")}
                </span>
                <span>{entry.text}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
      <footer className="qent-sf">
        {item.kind !== "news" && <span>{t2("Log in to see what changed in your own games.")}</span>}
        <EscClose onClose={onClose} />
      </footer>
    </EntrySheet>
  );
}
