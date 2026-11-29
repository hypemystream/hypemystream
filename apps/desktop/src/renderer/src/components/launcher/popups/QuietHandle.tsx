import { useId, useRef, useState, useLayoutEffect } from "react";
import { platformLabel } from "../../../data/live";
import { LivePlatformPicker } from "../../LivePlatformPicker";
import { TwitchAuthPanel } from "../../TwitchAuthPanel";
import { QuietSheet, SheetHeader, SheetBody, SheetFooter, QueueStatus, Spinner, closeDialog } from "./QuietSheet";
import { TikTokGlyph, PopIcon } from "./icons";
import { welcomeQueueText } from "./welcome-text";
import { useT } from "@hms/i18n/react";

const TIKTOK_HANDLE = /^[a-zA-Z0-9_.]{2,24}$/;
const cleanHandle = (raw) => raw.trim().replace(/^@/, "");
function handleProblem(platform, raw, t2) {
  const value = cleanHandle(raw);
  if (!value || platform !== "tiktok") return null;
  return TIKTOK_HANDLE.test(value) ? null : t2("2–24 letters, numbers, _ or . — no spaces");
}

export function QuietHandleFirst({ queue, onSave, onLater, continues = false }) {
  const t2 = useT();
  const titleId = useId();
  const ledeId = useId();
  const fieldId = useId();
  const inputRef = useRef(null);
  const [platform, setPlatform] = useState("tiktok");
  const [value, setValue] = useState("");
  const [touched, setTouched] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error2, setError] = useState(null);
  const name2 = platformLabel(platform);
  const problem = handleProblem(platform, value, t2);
  const handle2 = cleanHandle(value);
  const showProblem = problem && (touched || /\s/.test(value.trim()));
  const canSave = handle2.length > 0 && !problem && !saving;
  const submit = async () => {
    if (!canSave) return;
    setSaving(true);
    setError(null);
    try {
      await onSave(platform, handle2);
    } catch (err) {
      setError(err instanceof Error ? err.message : t2("Failed to set handle"));
      setSaving(false);
    }
  };
  return (
    <QuietSheet
      size="m"
      labelledBy={titleId}
      describedBy={ledeId}
      onEscape={saving ? undefined : onLater}
      initialFocus={inputRef}
      className="qp-handle"
    >
      <SheetHeader
        variant="welcome"
        lead={
          <div className="qp-emb qp-emb--tt" aria-hidden="true">
            {platform === "tiktok" ? <TikTokGlyph /> : <PopIcon name="link" />}
          </div>
        }
        title={
          platform === "tiktok"
            ? t2("What's your TikTok username?")
            : t2("Connect your {platform} account", { platform: name2 })
        }
        titleId={titleId}
        lede={t2(
          "Gifts sent on that account set off your events. You can change it any time from your name in the top bar.",
        )}
        ledeId={ledeId}
      />
      <SheetBody className="qp-handle-body">
        <form
          onSubmit={(event2) => {
            event2.preventDefault();
            void submit();
          }}
        >
          <LivePlatformPicker value={platform} onChange={setPlatform} disabled={saving} />
          {platform === "twitch" && <TwitchAuthPanel />}
          <label className="qp-lbl" htmlFor={fieldId}>
            {platform === "tiktok" ? t2("Your TikTok username") : t2("{platform} handle", { platform: name2 })}
          </label>
          <div className={`qp-inp${showProblem || error2 ? " qp-bad" : ""}`}>
            {platform === "tiktok" && (
              <span className="qp-tt" aria-hidden="true">
                <TikTokGlyph />
              </span>
            )}
            <span className="qp-at" aria-hidden="true">
              @
            </span>
            <input
              ref={inputRef}
              id={fieldId}
              value={value}
              onChange={(event2) => {
                setValue(event2.target.value);
                setError(null);
              }}
              onBlur={() => setTouched(true)}
              placeholder={t2("username")}
              autoComplete="off"
              spellCheck={false}
              aria-invalid={showProblem ? true : undefined}
              aria-describedby={`${fieldId}-help`}
              disabled={saving}
            />
          </div>
          {showProblem && (
            <p className="qp-error" role="alert">
              <PopIcon name="warn" />
              <span>{problem}</span>
            </p>
          )}
          {error2 && (
            <p className="qp-error" role="alert">
              <PopIcon name="warn" />
              <span>{error2}</span>
            </p>
          )}
          {platform === "tiktok" && (
            <div className="qp-where" id={`${fieldId}-help`}>
              <span className="qp-pr" aria-hidden="true">
                <span className="qp-av">{(handle2[0] ?? "?").toUpperCase()}</span>
                <span className="qp-nm">
                  <b>{t2("Your name")}</b>
                  <span className="qp-hl">@{handle2 || t2("username")}</span>
                </span>
              </span>
              <p>
                {t2("Use your @username, not your display name. It's the part after the @ on your TikTok profile.")}
              </p>
            </div>
          )}
        </form>
      </SheetBody>
      <SheetFooter>
        {queue.total > 1 && <QueueStatus {...welcomeQueueText(queue, t2)} />}
        <span className="qp-sp" />
        <button type="button" className="qp-btn qp-sec" onClick={onLater} disabled={saving}>
          {t2("Set up later")}
        </button>
        <button type="button" className="qp-btn qp-pri" onClick={() => void submit()} disabled={!canSave}>
          {saving && <Spinner />}
          {saving ? t2("Saving...") : continues ? t2("Continue") : t2("Save")}
          {!saving && continues && <PopIcon name="arrow" />}
        </button>
      </SheetFooter>
    </QuietSheet>
  );
}

export function QuietHandleEdit({ platform, current: current2, live, onSave, onClose, onOpenSettings, anchor }) {
  const t2 = useT();
  const titleId = useId();
  const fieldId = useId();
  const ref = useRef(null);
  const inputRef = useRef(null);
  const [value, setValue] = useState(current2);
  const [saving, setSaving] = useState(false);
  const [error2, setError] = useState(null);
  const name2 = platformLabel(platform);
  const handle2 = cleanHandle(value);
  const problem = handleProblem(platform, value, t2);
  const unchanged = handle2.toLowerCase() === current2.toLowerCase();
  const canSave = !live && !saving && handle2.length > 0 && !problem && !unchanged;
  const closeRef = useRef(onClose);
  useLayoutEffect(() => {
    closeRef.current = onClose;
  });
  useLayoutEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const onCancel = (event2) => {
      event2.preventDefault();
      closeRef.current();
    };
    const onPointer = (event2) => {
      const r = dialog.getBoundingClientRect();
      const inside =
        event2.clientX >= r.left && event2.clientX <= r.right && event2.clientY >= r.top && event2.clientY <= r.bottom;
      if (!inside) closeRef.current();
    };
    dialog.addEventListener("cancel", onCancel);
    dialog.addEventListener("mousedown", onPointer);
    if (typeof dialog.showModal === "function") dialog.showModal();
    else dialog.setAttribute("open", "");
    inputRef.current?.focus({ preventScroll: true });
    inputRef.current?.select();
    return () => {
      dialog.removeEventListener("cancel", onCancel);
      dialog.removeEventListener("mousedown", onPointer);
      if (dialog.open) closeDialog(dialog);
      if (opener?.isConnected) opener.focus({ preventScroll: true });
    };
  }, []);
  const left = anchor ? Math.max(12, Math.min(anchor.left, window.innerWidth - 416)) : undefined;
  const top = anchor ? anchor.bottom + 8 : 72;
  const submit = async () => {
    if (!canSave) return;
    setSaving(true);
    setError(null);
    try {
      await onSave(handle2);
    } catch (err) {
      setError(err instanceof Error ? err.message : t2("Failed to set handle"));
      setSaving(false);
    }
  };
  return (
    <dialog
      ref={ref}
      className="qp-pop"
      aria-labelledby={titleId}
      style={{ top, left: left ?? undefined, right: left === undefined ? 16 : undefined }}
    >
      <div className="qp-ph">
        {platform === "tiktok" ? (
          <span className="qp-tt qp-tt--lg" aria-hidden="true">
            <TikTokGlyph />
          </span>
        ) : null}
        <div>
          <b id={titleId}>
            {platform === "tiktok" ? t2("Your TikTok username") : t2("{platform} handle", { platform: name2 })}
          </b>
          <span>{t2("Gifts sent on this account fire your game events.")}</span>
        </div>
      </div>
      <form
        onSubmit={(event2) => {
          event2.preventDefault();
          void submit();
        }}
      >
        <label className="qp-lbl" htmlFor={fieldId}>
          {t2("Username")}
        </label>
        <div className={`qp-inp${problem || error2 ? " qp-bad" : ""}`}>
          <span className="qp-at" aria-hidden="true">
            @
          </span>
          <input
            ref={inputRef}
            id={fieldId}
            value={value}
            onChange={(event2) => {
              setValue(event2.target.value);
              setError(null);
            }}
            autoComplete="off"
            spellCheck={false}
            disabled={live || saving}
            aria-invalid={problem ? true : undefined}
          />
          {unchanged && !problem && (
            <span className="qp-current">
              <PopIcon name="check" />
              {t2("Current")}
            </span>
          )}
        </div>
        {(problem || error2) && (
          <p className="qp-ferr" role="alert">
            <PopIcon name="warn" />
            <span>{problem ?? error2}</span>
          </p>
        )}
        <div className="qp-pop-hint">
          <PopIcon name="info" />
          <span>
            {live
              ? t2("Disconnect from TikTok Live before changing your username")
              : t2(
                  "Use the name on your TikTok profile, the part after the @. You can change it any time you're not LIVE.",
                )}
          </span>
        </div>
        <div className="qp-pf">
          {onOpenSettings && (
            <button type="button" className="qp-more-link" onClick={onOpenSettings}>
              {t2("More in Settings")}
              <PopIcon name="right" />
            </button>
          )}
          <span className="qp-sp" />
          <button type="button" className="qp-btn qp-ghost qp-sm" onClick={onClose} disabled={saving}>
            {t2("Cancel")}
          </button>
          <button type="submit" className="qp-btn qp-pri qp-sm" disabled={!canSave}>
            {saving && <Spinner />}
            {saving ? t2("Saving...") : t2("Save")}
          </button>
        </div>
      </form>
    </dialog>
  );
}
