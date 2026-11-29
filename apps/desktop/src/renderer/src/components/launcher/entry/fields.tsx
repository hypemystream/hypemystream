import { useState } from "react";
import { QsIcon, DISCORD_URL } from "../system/icons";
import { useT } from "@hms/i18n/react";

export function Field({ id: id2, label: label2, aside, children }) {
  return (
    <div className="qent-fld">
      <div className="qent-lab">
        <label htmlFor={id2}>{label2}</label>
      </div>
      {children}
      {aside && <div className="qent-aside">{aside}</div>}
    </div>
  );
}

export function TextInput({
  id: id2,
  icon,
  type: type2 = "text",
  value,
  onChange,
  placeholder,
  autoComplete,
  invalid,
  describedBy,
  required,
  minLength,
  inputRef,
  trailing,
  onKeyEvent,
  onBlur,
}) {
  return (
    <div className={`qent-inp${invalid ? " qent-inp--bad" : ""}`}>
      <QsIcon name={icon} />
      <input
        id={id2}
        ref={inputRef}
        type={type2}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        autoComplete={autoComplete}
        aria-invalid={invalid || undefined}
        aria-describedby={describedBy}
        required={required}
        minLength={minLength}
        spellCheck={false}
        onKeyDown={onKeyEvent}
        onKeyUp={onKeyEvent}
        onBlur={onBlur}
      />
      {trailing}
    </div>
  );
}

export function PasswordInput({ onCapsLock, ...props }) {
  const t2 = useT();
  const [shown, setShown] = useState(false);
  return (
    <TextInput
      {...props}
      icon="lock"
      type={shown ? "text" : "password"}
      onKeyEvent={(e) => onCapsLock?.(e.getModifierState("CapsLock"))}
      trailing={
        <button
          type="button"
          className="qent-show"
          aria-pressed={shown}
          aria-label={shown ? t2("Hide password") : t2("Show password")}
          onClick={() => setShown((s2) => !s2)}
        >
          <QsIcon name={shown ? "eyeOff" : "eye"} />
          {shown ? t2("Hide") : t2("Show")}
        </button>
      }
    />
  );
}

export function CapsLine({ id: id2 }) {
  const t2 = useT();
  return (
    <output className="qent-caps" id={id2}>
      <QsIcon name="caps" />
      {t2("Caps Lock is on")}
    </output>
  );
}

export function PasswordChecks({ password, confirm, id: id2 }) {
  const t2 = useT();
  const long = password.length >= 8;
  const match = confirm.length > 0 && password === confirm;
  return (
    <div className="qent-checks" id={id2} aria-live="polite">
      <span className={long ? "qent-ok" : undefined}>
        <QsIcon name={long ? "check" : "x"} />
        {t2("8 or more characters")}
      </span>
      {confirm.length > 0 && (
        <span className={match ? "qent-ok" : undefined}>
          <QsIcon name={match ? "check" : "x"} />
          {t2("Both passwords match")}
        </span>
      )}
    </div>
  );
}

export function Switch({ checked, onChange, label: label2, sub, title }) {
  return (
    <label className="qent-keep" title={title}>
      <input
        type="checkbox"
        role="switch"
        className="qent-sw-input"
        checked={checked}
        aria-checked={checked}
        onChange={(e) => onChange(e.target.checked)}
      />
      <span className="qent-sw" aria-hidden="true" />
      <span className="qent-keep-t">
        {label2}
        <small>{sub}</small>
      </span>
    </label>
  );
}

export function FormNote({ tone = "bad", icon = "info", title, children, action }) {
  return (
    <div className={`qent-ferr qent-ferr--${tone}`} role={tone === "info" ? "status" : "alert"}>
      <QsIcon name={icon} />
      <div className="qent-ferr-m">
        <b>{title}</b>
        {children && <span>{children}</span>}
        {action && <div className="qent-ferr-act">{action}</div>}
      </div>
    </div>
  );
}

export function HelpRow() {
  const t2 = useT();
  return (
    <a className="qent-help" href={DISCORD_URL} target="_blank" rel="noreferrer">
      <span className="qent-dc">
        <QsIcon name="discord" />
      </span>
      <span className="qent-help-t">
        <b>{t2("Need help?")}</b> {t2("Ask us on Discord")}
      </span>
      <QsIcon name="ext" className="qent-ext" />
    </a>
  );
}

export function SubmitButton({
  pending: pending2,
  idle,
  busy,
  icon = "arrow",
  iconFirst,
  type: type2 = "submit",
  onClick,
}) {
  return (
    <button
      type={type2}
      className={`qsys-btn qsys-btn--pri qent-go${pending2 ? " qent-go--busy" : ""}`}
      aria-busy={pending2 || undefined}
      onClick={onClick}
    >
      {pending2 ? (
        <>
          <span className="qsys-spin qent-go-spin" aria-hidden="true" />
          {busy ?? idle}
        </>
      ) : (
        <>
          {iconFirst && <QsIcon name={icon} />}
          {idle}
          {!iconFirst && <QsIcon name={icon} />}
        </>
      )}
    </button>
  );
}
