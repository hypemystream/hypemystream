import { useId, useRef, useState, useEffect } from "react";
import { QsIcon } from "../system/icons";
import { platformLabel } from "../system/runtime";
import { QsPopover } from "./QsPopover";
import { YouTubeMark, TikTokMark } from "./icons";
import { useT } from "@hms/i18n/react";

function cleanHandle(raw) {
  return raw.trim().replace(/^@/, "");
}

export function UsernamePopover({ anchor, around, arrowAt, platform, handle, saving, onSave, onClose, defaultDraft }) {
  const t = useT();
  const errId = useId();
  const inputRef = useRef(null);
  const [draft, setDraft] = useState(defaultDraft ?? handle ?? "");
  const [error, setError] = useState(null);
  const [saved, setSaved] = useState(null);
  const name = platformLabel(platform);
  useEffect(() => {
    if (saved === null) return;
    const id = window.setTimeout(onClose, 1500);
    return () => window.clearTimeout(id);
  }, [saved, onClose]);
  const next = cleanHandle(draft);
  const canSave = !saving && next.length > 0 && next !== (handle ?? "");
  const submit = async (e) => {
    e.preventDefault();
    if (!canSave) return;
    setError(null);
    const err = await onSave(draft);
    if (err) setError(err);
    else setSaved(next);
  };
  return (
    <QsPopover
      anchor={anchor}
      around={around}
      onClose={onClose}
      label={t("Your {platform} username", { platform: name })}
      width={410}
      gap={12}
      arrowAt={arrowAt}
      initialFocus={inputRef}
      className="qse-pop-handle"
    >
      {saved !== null ? (
        <output className="qse-updok">
          <QsIcon name="check" size={17} />
          {t("Username updated. You go LIVE as @{handle}", { handle: saved })}
        </output>
      ) : (
        <form onSubmit={(e) => void submit(e)}>
          <div className="qse-ph2">
            <span className={`qse-tlg${platform === "youtube" ? " is-yt" : ""}`}>
              {platform === "youtube" ? <YouTubeMark size={22} /> : <TikTokMark size={22} />}
            </span>
            <div>
              <b>{t("Your {platform} username", { platform: name })}</b>
              <span>{t("Gifts sent on this account fire your game events.")}</span>
            </div>
          </div>
          <div className="qse-fld">
            <label htmlFor="settings-tiktok">{t("Username")}</label>
            <span className={`qse-uin${error ? " is-bad" : ""}`}>
              <span className="qse-at" aria-hidden="true">
                @
              </span>
              <input
                ref={inputRef}
                id="settings-tiktok"
                type="text"
                value={draft}
                spellCheck={false}
                autoComplete="off"
                aria-invalid={error ? true : undefined}
                aria-describedby={error ? errId : undefined}
                readOnly={saving}
                onChange={(e) => {
                  setDraft(e.target.value.replace(/^@+/, ""));
                  setError(null);
                }}
              />
              {saving && (
                <span className="qse-busy">
                  <span className="qse-spin" aria-hidden="true" />
                  {t("Saving...")}
                </span>
              )}
            </span>
          </div>
          {error ? (
            <p className="qse-uerr" id={errId} role="alert">
              <QsIcon name="warn" size={16} />
              <span>{error}</span>
            </p>
          ) : (
            <p className="qse-hint">
              <QsIcon name="info" size={17} />
              <span>
                {t(
                  "Use the name on your {platform} profile, the part after the @. You can change it any time you're not LIVE.",
                  { platform: name },
                )}
              </span>
            </p>
          )}
          <div className="qse-acts">
            <button type="button" className="qse-btn sm quiet" disabled={saving} onClick={onClose}>
              {t("Cancel")}
            </button>
            <button type="submit" className="qse-btn sm pri" disabled={!canSave}>
              {saving && <span className="qse-spin dk" aria-hidden="true" />}
              {saving ? t("Saving...") : t("Save")}
            </button>
          </div>
        </form>
      )}
    </QsPopover>
  );
}

export function PasswordPopover({ anchor, pending, submit, onClose, onDone, defaults }) {
  const t = useT();
  const ids = useId();
  const newErrId = `${ids}-new-err`;
  const confirmErrId = `${ids}-confirm-err`;
  const [current, setCurrent] = useState(defaults?.current ?? "");
  const [next, setNext] = useState(defaults?.next ?? "");
  const [confirm, setConfirm] = useState(defaults?.confirm ?? "");
  const [error, setError] = useState(defaults?.error ?? null);
  const empty = !current && !next && !confirm;
  const onSubmit = async (e) => {
    e.preventDefault();
    setError(null);
    const err = await submit(current, next, confirm);
    if (err) setError(err);
    else onDone();
  };
  return (
    <QsPopover
      anchor={anchor}
      onClose={onClose}
      label={t("Change your password")}
      width={500}
      align="right"
      modal
      canDismiss={empty && !pending}
      ghost={<span className="qse-btn sm sec">{t("Change")}</span>}
      className="qse-pop-pw"
    >
      <div className="qse-ph">
        <b>{t("Change your password")}</b>
        <span>{t("You'll stay signed in on this PC.")}</span>
      </div>
      <form className="qse-pf" onSubmit={(e) => void onSubmit(e)}>
        <div className="qse-pfl">
          <label htmlFor={`${ids}-cur`}>{t("Current password")}</label>
          <input
            id={`${ids}-cur`}
            className="qse-inp"
            type="password"
            value={current}
            autoComplete="current-password"
            onChange={(e) => setCurrent(e.target.value)}
          />
        </div>
        <div className="qse-pf2">
          <div className="qse-pfl">
            <label htmlFor={`${ids}-new`}>{t("New password")}</label>
            <input
              id={`${ids}-new`}
              className={`qse-inp${error?.field === "new" ? " is-bad" : ""}`}
              type="password"
              value={next}
              autoComplete="new-password"
              aria-invalid={error?.field === "new" || undefined}
              aria-describedby={error?.field === "new" ? newErrId : `${ids}-hint`}
              onChange={(e) => setNext(e.target.value)}
            />
            {error?.field === "new" ? (
              <span className="qse-perr" id={newErrId} role="alert">
                <QsIcon name="warn" size={14} />
                {error.message}
              </span>
            ) : (
              <span className="qse-hintl" id={`${ids}-hint`}>
                {t("At least 8 characters")}
              </span>
            )}
          </div>
          <div className="qse-pfl">
            <label htmlFor={`${ids}-confirm`}>{t("Confirm new password")}</label>
            <input
              id={`${ids}-confirm`}
              className={`qse-inp${error?.field === "confirm" ? " is-bad" : ""}`}
              type="password"
              value={confirm}
              placeholder={t("Type it again")}
              autoComplete="new-password"
              aria-invalid={error?.field === "confirm" || undefined}
              aria-describedby={error?.field === "confirm" ? confirmErrId : undefined}
              onChange={(e) => setConfirm(e.target.value)}
            />
            {error?.field === "confirm" && (
              <span className="qse-perr" id={confirmErrId} role="alert">
                <QsIcon name="warn" size={14} />
                {error.message}
              </span>
            )}
          </div>
        </div>
        {error?.field === "server" && (
          <p className="qse-serr" role="alert">
            <QsIcon name="warn" size={16} />
            <span>
              <b>{t("Could not change your password.")}</b> {error.message}
            </span>
          </p>
        )}
        <div className="qse-acts">
          <button type="button" className="qse-btn sm sec" onClick={onClose}>
            {t("Cancel")}
          </button>
          <button type="submit" className="qse-btn sm pri" disabled={pending || !current || !next || !confirm}>
            {pending ? t("Saving...") : t("Update password")}
          </button>
        </div>
      </form>
    </QsPopover>
  );
}

export function PlanPopover({ anchor, plan, onClose, defaultConfirming = false }) {
  const t = useT();
  const [confirming, setConfirming] = useState(defaultConfirming);
  const keepRef = useRef(null);
  const askId = useId();
  useEffect(() => {
    if (confirming) keepRef.current?.focus();
  }, [confirming]);
  return (
    <QsPopover
      anchor={anchor}
      onClose={onClose}
      label={t("Manage your plan")}
      width={380}
      align="right"
      modal
      canDismiss={!plan.cancelling}
      ghost={<span className="qse-btn sm sec">{t("Manage")}</span>}
      className="qse-pop-plan"
    >
      <div className="qse-ph">
        <b>
          {plan.tierLabel}
          {" — "}
          {plan.price}
        </b>
        <span className="qse-plan-st">
          <span className={`ql-dot ${plan.status === "active" && !plan.endsOn ? "ql-dot-ok" : "ql-dot-warn"}`} />
          {plan.endsOn
            ? `${t("Ends on {date}", { date: plan.endsOn })} · ${t("{tier} until then", { tier: plan.tierLabel })}`
            : plan.status === "active"
              ? t("Active")
              : plan.status}
          {plan.renewsOn && ` · ${t("Renews on {date}", { date: plan.renewsOn })}`}
          {plan.discountPercent > 0 && ` · ${t("{percent}% discount applied", { percent: plan.discountPercent })}`}
        </span>
      </div>
      {confirming && !plan.endsOn ? (
        <div className="qse-cnf">
          <div className="qse-cnf-t">
            <span className="qse-cw">
              <QsIcon name="warn" size={17} />
            </span>
            <span id={askId}>{t("Are you sure? Your benefits end at the end of your current billing period.")}</span>
          </div>
          <div className="qse-cnf-acts">
            <button
              type="button"
              className="qse-btn sm dgr solid"
              aria-describedby={askId}
              disabled={plan.cancelling}
              onClick={() =>
                void plan.onCancel().then((ok) => {
                  if (ok) onClose();
                })
              }
            >
              {plan.cancelling ? t("Cancelling...") : t("Cancel subscription")}
            </button>
            <button
              ref={keepRef}
              type="button"
              className="qse-btn sm sec"
              aria-describedby={askId}
              disabled={plan.cancelling}
              onClick={() => setConfirming(false)}
            >
              {t("Keep subscription")}
            </button>
          </div>
        </div>
      ) : (
        (plan.onManageBilling || !plan.endsOn) && (
          <div className="qse-pact">
            {plan.onManageBilling && (
              <button
                type="button"
                className="qse-btn sm sec"
                disabled={plan.billingPending}
                onClick={() => void plan.onManageBilling?.()}
              >
                {t("Manage billing")}
                <QsIcon name="ext" size={13} className="qse-ext" />
              </button>
            )}
            {!plan.endsOn && (
              <button type="button" className="qse-btn sm dgr" onClick={() => setConfirming(true)}>
                {t("Cancel subscription")}
              </button>
            )}
          </div>
        )
      )}
      {plan.billingError && (
        <p className="qse-serr" role="alert">
          <QsIcon name="warn" size={16} />
          {plan.billingError}
        </p>
      )}
      {plan.cancelError && (
        <p className="qse-serr" role="alert">
          <QsIcon name="warn" size={16} />
          <span>{plan.cancelError}</span>
        </p>
      )}
      {plan.payments.length > 0 && <PaymentHistoryTable payments={plan.payments} />}
    </QsPopover>
  );
}

export function PaymentHistoryTable({ payments }) {
  const t = useT();
  return (
    <div className="qse-hist">
      <div className="qse-hh2">{t("Payment history")}</div>
      <table>
        <thead>
          <tr>
            <th>{t("Date")}</th>
            <th>{t("Amount")}</th>
            <th>{t("Status")}</th>
          </tr>
        </thead>
        <tbody className="ql-num">
          {payments.map((p) => (
            <tr key={p.id}>
              <td>{p.date}</td>
              <td>{p.amount}</td>
              <td>
                <span className="qse-paid">{p.status}</span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
