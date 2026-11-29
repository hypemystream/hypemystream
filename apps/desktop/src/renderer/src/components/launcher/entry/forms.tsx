import { useRef, useEffect, useState } from "react";
import { authKeys, authOpts } from "../../../data/auth";
import { QsIcon } from "../system/icons";
import { rich } from "../system/rich";
import { loginRequest, toAuthFailure, signupRequest, forgotRequest, resetRequest } from "./auth-actions";
import {
  FormNote,
  Field,
  TextInput,
  PasswordInput,
  CapsLine,
  Switch,
  SubmitButton,
  HelpRow,
  PasswordChecks,
} from "./fields";
import { suggestEmailDomain, unknownEmailTld } from "@hms/api-contract";
import { tCount } from "@hms/i18n";
import { useT } from "@hms/i18n/react";
import { useQueryClient } from "@tanstack/react-query";

function useFocusOnMount(enabled = true) {
  const ref = useRef(null);
  useEffect(() => {
    if (enabled) ref.current?.focus({ preventScroll: true });
  }, [enabled]);
  return ref;
}
function waitLabel(seconds2, t2) {
  if (seconds2 == null || !Number.isFinite(seconds2)) return t2("a few minutes");
  if (seconds2 >= 60) return tCount(Math.ceil(seconds2 / 60), "{count} minute", "{count} minutes");
  return tCount(Math.max(1, Math.round(seconds2)), "{count} second", "{count} seconds");
}
function TransportNote({ failure, onRetry }) {
  const t2 = useT();
  const retry = (
    <button type="button" className="qsys-btn qsys-btn--xs qsys-btn--sec" onClick={onRetry}>
      <QsIcon name="refresh" />
      {t2("Try again")}
    </button>
  );
  if (failure.kind === "offline") {
    return (
      <FormNote tone="warn" icon="wifiOff" title={t2("You’re offline.")} action={retry}>
        {t2("We can’t reach HypeMyStream. Check your internet connection, then try again.")}
      </FormNote>
    );
  }
  return (
    <FormNote tone="bad" icon="cloud" title={t2("Something went wrong on our side.")} action={retry}>
      {t2("It’s not you — our servers didn’t answer. Try again in a minute; your details are still here.")}
    </FormNote>
  );
}
function ResetLinkButton({ onClick }) {
  const t2 = useT();
  return (
    <button type="button" className="qsys-btn qsys-btn--xs qsys-btn--sec" onClick={onClick}>
      <QsIcon name="key" />
      {t2("Reset my password")}
    </button>
  );
}

export function LoginForm({ onAuth, onForgot, initialEmail, notice, lockedEmail, initial: initial2 }) {
  const t2 = useT();
  const qc = useQueryClient();
  const [email, setEmail] = useState(lockedEmail?.email ?? initialEmail ?? "");
  const [password, setPassword] = useState(initial2?.password ?? "");
  const [remember, setRemember] = useState(initial2?.remember ?? Boolean(lockedEmail));
  const [caps, setCaps] = useState(initial2?.caps ?? false);
  const [pending2, setPending] = useState(initial2?.pending ?? false);
  const [failure, setFailure] = useState(initial2?.failure ?? null);
  const emailRef = useFocusOnMount(!lockedEmail && !initialEmail && !initial2);
  const passwordRef = useFocusOnMount(Boolean(lockedEmail || initialEmail) && !initial2);
  const submit = async () => {
    if (pending2) return;
    setFailure(null);
    setPending(true);
    try {
      const user = await loginRequest({ email: email.trim(), password, rememberMe: remember });
      await qc.invalidateQueries({ queryKey: authKeys.me() });
      onAuth(user);
    } catch (err) {
      setFailure(toAuthFailure(err));
      setPending(false);
    }
  };
  const credBad = failure?.kind === "cred";
  return (
    <form
      className="qent-form"
      onSubmit={(e) => {
        e.preventDefault();
        void submit();
      }}
    >
      {notice === "exists" && !failure && (
        <FormNote tone="info" icon="info" title={t2("We couldn’t sign you in yet.")}>
          {t2(
            "If you already have an account with this email, log in with that password instead — or set a new one by email.",
          )}
        </FormNote>
      )}
      <fieldset className="qent-fs" disabled={pending2}>
        <Field id="qent-login-email" label={t2("Email")}>
          {lockedEmail ? (
            <div className="qent-inp qent-inp--ro">
              <QsIcon name="mail" />
              <input id="qent-login-email" type="email" value={email} readOnly autoComplete="email" />
              <button type="button" className="qent-show" onClick={lockedEmail.onNotYou}>
                {t2("Not you?")}
              </button>
            </div>
          ) : (
            <TextInput
              id="qent-login-email"
              icon="mail"
              type="email"
              value={email}
              onChange={setEmail}
              placeholder={t2("you@example.com")}
              autoComplete="email"
              required
              inputRef={emailRef}
            />
          )}
        </Field>
        <Field
          id="qent-login-password"
          label={t2("Password")}
          aside={
            <button type="button" className="qent-lnk" onClick={() => onForgot(email.trim())}>
              {t2("Forgot password?")}
            </button>
          }
        >
          <PasswordInput
            id="qent-login-password"
            value={password}
            onChange={setPassword}
            placeholder={t2("Your password")}
            autoComplete="current-password"
            required
            invalid={credBad}
            describedBy={caps ? "qent-login-caps" : undefined}
            onCapsLock={setCaps}
            inputRef={passwordRef}
          />
          {caps && <CapsLine id="qent-login-caps" />}
        </Field>
      </fieldset>
      {failure?.kind === "cred" && (
        <FormNote
          tone="bad"
          icon="info"
          title={t2("Invalid email or password.")}
          action={<ResetLinkButton onClick={() => onForgot(email.trim())} />}
        >
          {t2("Check both and try again, or set a new password by email.")}
        </FormNote>
      )}
      {failure?.kind === "rate" && (
        <FormNote
          tone="warn"
          icon="clock"
          title={t2("Too many tries for now.")}
          action={<ResetLinkButton onClick={() => onForgot(email.trim())} />}
        >
          {rich(
            t2(
              "To keep your account safe, wait {time} before logging in again. You can reset your password meanwhile.",
            ),
            { time: <b className="qsys-num">{waitLabel(failure.waitSeconds, t2)}</b> },
          )}
        </FormNote>
      )}
      {(failure?.kind === "offline" || failure?.kind === "server") && (
        <TransportNote failure={failure} onRetry={() => void submit()} />
      )}
      {failure?.kind === "validation" && (
        <FormNote tone="bad" icon="info" title={t2("Please enter a valid email and password.")}>
          {t2("Use the email you signed up with and a password of 8 or more characters.")}
        </FormNote>
      )}
      {failure && (failure.kind === "other" || failure.kind === "reset-link") && (
        <FormNote tone="bad" icon="info" title={t2("Couldn’t log you in")}>
          {failure.message}
        </FormNote>
      )}
      <fieldset className="qent-fs" disabled={pending2}>
        <Switch
          checked={remember}
          onChange={setRemember}
          label={t2("Keep me signed in")}
          sub={t2("for 30 days on this PC")}
          title={t2("Off: you’ll be signed out after 24 hours.")}
        />
      </fieldset>
      <SubmitButton pending={pending2} idle={t2("Log in")} busy={t2("Logging in…")} />
      {lockedEmail && (
        <div className="qent-saved">
          <QsIcon name="check" />
          {t2("Your games and settings are saved to your account.")}
        </div>
      )}
      <HelpRow />
    </form>
  );
}

export function SignupForm({ onAuth, onExists, onOpenLegal, initial: initial2 }) {
  const t2 = useT();
  const qc = useQueryClient();
  const [email, setEmail] = useState(initial2?.email ?? "");
  const [password, setPassword] = useState(initial2?.password ?? "");
  const [confirm, setConfirm] = useState(initial2?.confirm ?? "");
  const [agreed, setAgreed] = useState(initial2?.agreed ?? false);
  const [nudge, setNudge] = useState(initial2?.nudge ?? false);
  const [caps, setCaps] = useState(false);
  const [pending, setPending] = useState(false);
  const [failure, setFailure] = useState(initial2?.failure ?? null);
  const [checkEmail, setCheckEmail] = useState(false);
  const [keptEmail, setKeptEmail] = useState(null);
  const emailRef = useFocusOnMount(!initial2);
  const tosRef = useRef(null);
  const typed = email.trim();
  const found = suggestEmailDomain(typed);
  const suggestion = found && (found.certain || keptEmail !== typed) ? found : null;
  const badTld = suggestion ? null : unknownEmailTld(typed);
  useEffect(() => {
    if (initial2?.nudge) tosRef.current?.focus({ preventScroll: true });
  }, [initial2?.nudge]);
  const submit = async () => {
    if (pending) return;
    setFailure(null);
    setCheckEmail(true);
    if (suggestion || badTld !== null) {
      emailRef.current?.focus();
      return;
    }
    if (!agreed) {
      setNudge(true);
      tosRef.current?.focus();
      return;
    }
    if (password.length < 8) {
      setFailure("short");
      return;
    }
    if (password !== confirm) {
      setFailure("mismatch");
      return;
    }
    setPending(true);
    try {
      const user = await signupRequest({ email: email.trim(), password });
      const me = await qc.fetchQuery({ ...authOpts.me(), staleTime: 0 });
      if (me?.user) onAuth(user);
      else onExists(email.trim());
    } catch (err) {
      setFailure(toAuthFailure(err));
      setPending(false);
    }
  };
  const headingHidden = failure !== null;
  return (
    <form
      className="qent-form"
      onSubmit={(e) => {
        e.preventDefault();
        void submit();
      }}
    >
      {!headingHidden && (
        <div className="qent-ttl">
          <div>
            <h2>{t2("Create your account")}</h2>
            <p>{t2("Just an email and a password.")}</p>
          </div>
          <span className="qent-free">
            <QsIcon name="check" />
            {t2("Free")}
          </span>
        </div>
      )}
      {failure === "mismatch" && <FormNote tone="bad" icon="info" title={t2("Passwords do not match.")} />}
      {failure === "short" && <FormNote tone="bad" icon="info" title={t2("Password must be at least 8 characters.")} />}
      {failure !== null && typeof failure === "object" && failure.kind === "rate" && (
        <FormNote tone="warn" icon="clock" title={t2("Too many sign-ups from this network.")}>
          {rich(t2("Try again in {time}."), {
            time: <span className="qsys-num">{waitLabel(failure.waitSeconds, t2)}</span>,
          })}
        </FormNote>
      )}
      {failure !== null && typeof failure === "object" && (failure.kind === "offline" || failure.kind === "server") && (
        <TransportNote failure={failure} onRetry={() => void submit()} />
      )}
      {failure !== null && typeof failure === "object" && failure.kind === "validation" && (
        <FormNote tone="bad" icon="info" title={t2("Check your email and password.")}>
          {t2("Use a real email address and a password of 8 or more characters.")}
        </FormNote>
      )}
      {failure !== null &&
        typeof failure === "object" &&
        (failure.kind === "other" || failure.kind === "cred" || failure.kind === "reset-link") && (
          <FormNote tone="bad" icon="info" title={t2("Couldn’t create your account")}>
            {failure.message}
          </FormNote>
        )}
      <fieldset className="qent-fs" disabled={pending}>
        <Field id="qent-signup-email" label={t2("Email")}>
          <TextInput
            id="qent-signup-email"
            icon="mail"
            type="email"
            value={email}
            onChange={setEmail}
            placeholder={t2("you@example.com")}
            autoComplete="email"
            required
            inputRef={emailRef}
            invalid={checkEmail && (suggestion?.certain || badTld !== null)}
            describedBy={checkEmail && (suggestion || badTld !== null) ? "qent-signup-email-hint" : undefined}
            onBlur={() => setCheckEmail(true)}
          />
          {checkEmail && badTld !== null && (
            <div id="qent-signup-email-hint">
              <FormNote tone="bad" icon="mail" title={t2("“.{ending}” isn’t a real email ending.", { ending: badTld })}>
                {t2("Receipts and password resets go to this address, so check it’s right.")}
              </FormNote>
            </div>
          )}
          {checkEmail && suggestion && (
            <div id="qent-signup-email-hint">
              <FormNote
                tone="warn"
                icon="mail"
                title={t2("Did you mean {email}?", { email: suggestion.email })}
                action={
                  <>
                    <button
                      type="button"
                      className="qsys-btn qsys-btn--xs qsys-btn--sec"
                      onClick={() => {
                        setEmail(suggestion.email);
                        emailRef.current?.focus();
                      }}
                    >
                      <QsIcon name="check" />
                      {t2("Use that")}
                    </button>
                    {!suggestion.certain && (
                      <button
                        type="button"
                        className="qsys-btn qsys-btn--xs qsys-btn--ghost"
                        onClick={() => setKeptEmail(typed)}
                      >
                        {t2("Keep mine")}
                      </button>
                    )}
                  </>
                }
              >
                {t2("Receipts and password resets go to this address, so check it’s right.")}
              </FormNote>
            </div>
          )}
        </Field>
        <Field id="qent-signup-password" label={t2("Password")}>
          <PasswordInput
            id="qent-signup-password"
            value={password}
            onChange={setPassword}
            placeholder={t2("8 or more characters")}
            autoComplete="new-password"
            required
            minLength={8}
            invalid={failure === "short"}
            onCapsLock={setCaps}
          />
        </Field>
        <Field id="qent-signup-confirm" label={t2("Password again")}>
          <PasswordInput
            id="qent-signup-confirm"
            value={confirm}
            onChange={setConfirm}
            placeholder={t2("Type it once more")}
            autoComplete="new-password"
            required
            minLength={8}
            invalid={failure === "mismatch"}
            describedBy="qent-signup-checks"
            onCapsLock={setCaps}
          />
          {caps && <CapsLine id="qent-signup-caps" />}
          {(password.length > 0 || confirm.length > 0) && (
            <PasswordChecks id="qent-signup-checks" password={password} confirm={confirm} />
          )}
        </Field>
        <div className={`qent-tos${agreed ? " qent-tos--on" : ""}${nudge && !agreed ? " qent-tos--nudge" : ""}`}>
          <input
            ref={tosRef}
            id="qent-signup-tos"
            type="checkbox"
            className="qent-ck"
            checked={agreed}
            aria-describedby="qent-signup-tos-msg"
            onChange={(e) => {
              setAgreed(e.target.checked);
              if (e.target.checked) setNudge(false);
            }}
          />
          <div className="qent-tos-t">
            <label htmlFor="qent-signup-tos">{t2("I agree to the")}</label>{" "}
            <button type="button" className="qent-tos-lk" onClick={() => onOpenLegal("terms")}>
              {t2("Terms of Service")}
            </button>{" "}
            {t2("and the")}{" "}
            <button type="button" className="qent-tos-lk" onClick={() => onOpenLegal("privacy")}>
              {t2("Privacy Policy")}
            </button>
            {!agreed && (
              <small
                id="qent-signup-tos-msg"
                className={nudge ? "qent-tos-nudge" : "qent-tos-hint"}
                role={nudge ? "alert" : undefined}
              >
                <i />
                {nudge ? t2("Tick this box to create your account") : t2("Last step: tick this box to continue")}
              </small>
            )}
          </div>
        </div>
      </fieldset>
      <SubmitButton pending={pending} idle={t2("Create my account")} busy={t2("Creating account…")} />
      <HelpRow />
    </form>
  );
}

export function ForgotForm({ initialEmail, onBack, initial: initial2 }) {
  const t2 = useT();
  const [email, setEmail] = useState(initialEmail ?? "");
  const [sent, setSent] = useState(initial2?.sent ?? false);
  const [pending, setPending] = useState(false);
  const [failure, setFailure] = useState(initial2?.failure ?? null);
  const emailRef = useFocusOnMount(!initial2 && !sent);
  const doneRef = useFocusOnMount(sent && !initial2);
  const submit = async () => {
    if (pending) return;
    setFailure(null);
    setPending(true);
    try {
      await forgotRequest(email.trim());
      setSent(true);
    } catch (err) {
      setFailure(toAuthFailure(err));
    } finally {
      setPending(false);
    }
  };
  if (sent) {
    return (
      <div className="qent-form">
        <div className="qent-done">
          <span className="qent-big qent-big--ok">
            <QsIcon name="mail" />
          </span>
          <h2 ref={doneRef} tabIndex={-1}>
            {t2("Check your email")}
          </h2>
          <p>
            {rich(t2("If an account exists for {email}, we’ve sent it a link to set a new password."), {
              email: <b>{email}</b>,
            })}
          </p>
          <p className="qent-sub">{t2("It can take a minute to arrive. Check your spam folder too.")}</p>
        </div>
        <SubmitButton type="button" idle={t2("Back to log in")} icon="left" iconFirst onClick={onBack} />
        <button type="button" className="qsys-btn qsys-btn--sec qent-wide" onClick={() => setSent(false)}>
          {t2("Use a different email")}
        </button>
        <HelpRow />
      </div>
    );
  }
  return (
    <form
      className="qent-form"
      onSubmit={(e) => {
        e.preventDefault();
        void submit();
      }}
    >
      <button type="button" className="qent-back" onClick={onBack}>
        <QsIcon name="left" />
        {t2("Back to log in")}
      </button>
      <div className="qent-ttl">
        <div>
          <h2>{t2("Forgot your password?")}</h2>
          <p>{t2("We’ll email you a link to set a new one.")}</p>
        </div>
      </div>
      <fieldset className="qent-fs" disabled={pending}>
        <Field id="qent-forgot-email" label={t2("Email")}>
          <TextInput
            id="qent-forgot-email"
            icon="mail"
            type="email"
            value={email}
            onChange={setEmail}
            placeholder={t2("you@example.com")}
            autoComplete="email"
            required
            inputRef={emailRef}
          />
        </Field>
      </fieldset>
      {(failure?.kind === "offline" || failure?.kind === "server") && (
        <TransportNote failure={failure} onRetry={() => void submit()} />
      )}
      {failure?.kind === "rate" && (
        <FormNote tone="warn" icon="clock" title={t2("Too many tries for now.")}>
          {rich(t2("Try again in {time}."), {
            time: <span className="qsys-num">{waitLabel(failure.waitSeconds, t2)}</span>,
          })}
        </FormNote>
      )}
      {failure && failure.kind !== "offline" && failure.kind !== "server" && failure.kind !== "rate" && (
        <FormNote tone="bad" icon="info" title={t2("Couldn’t send the link")}>
          {failure.message}
        </FormNote>
      )}
      <SubmitButton pending={pending} idle={t2("Send reset link")} busy={t2("Sending…")} />
      <HelpRow />
    </form>
  );
}

export function ResetForm({ accessToken, refreshToken, onDone, onRequestNewLink, initial: initial2 }) {
  const t2 = useT();
  const [password, setPassword] = useState(initial2?.password ?? "");
  const [confirm, setConfirm] = useState(initial2?.confirm ?? "");
  const [done, setDone] = useState(initial2?.done ?? false);
  const [pending, setPending] = useState(false);
  const [caps, setCaps] = useState(false);
  const [failure, setFailure] = useState(initial2?.failure ?? null);
  const pwRef = useFocusOnMount(!initial2 && !done);
  const doneRef = useFocusOnMount(done && !initial2);
  const submit = async () => {
    if (pending) return;
    setFailure(null);
    if (password.length < 8) {
      setFailure("short");
      return;
    }
    if (password !== confirm) {
      setFailure("mismatch");
      return;
    }
    setPending(true);
    try {
      await resetRequest({ accessToken, refreshToken, newPassword: password });
      setDone(true);
    } catch (err) {
      setFailure(toAuthFailure(err));
    } finally {
      setPending(false);
    }
  };
  if (done) {
    return (
      <div className="qent-form">
        <div className="qent-done">
          <span className="qent-big qent-big--ok">
            <QsIcon name="check" />
          </span>
          <h2 ref={doneRef} tabIndex={-1}>
            {t2("Password updated")}
          </h2>
          <p>{t2("You can now log in with your new password.")}</p>
        </div>
        <SubmitButton type="button" idle={t2("Go to log in")} onClick={onDone} />
        <HelpRow />
      </div>
    );
  }
  return (
    <form
      className="qent-form"
      onSubmit={(e) => {
        e.preventDefault();
        void submit();
      }}
    >
      <span className="qent-kick">
        <QsIcon name="shield" />
        {t2("Opened from your email link")}
      </span>
      <div className="qent-ttl">
        <div>
          <h2>{t2("Set a new password")}</h2>
          <p>{t2("Choose one you haven’t used here before.")}</p>
        </div>
      </div>
      <fieldset className="qent-fs" disabled={pending}>
        <Field id="qent-reset-password" label={t2("New password")}>
          <PasswordInput
            id="qent-reset-password"
            value={password}
            onChange={setPassword}
            placeholder={t2("8 or more characters")}
            autoComplete="new-password"
            required
            minLength={8}
            invalid={failure === "short"}
            onCapsLock={setCaps}
            inputRef={pwRef}
          />
        </Field>
        <Field id="qent-reset-confirm" label={t2("New password again")}>
          <PasswordInput
            id="qent-reset-confirm"
            value={confirm}
            onChange={setConfirm}
            placeholder={t2("Type it once more")}
            autoComplete="new-password"
            required
            minLength={8}
            invalid={failure === "mismatch"}
            describedBy="qent-reset-checks"
            onCapsLock={setCaps}
          />
          {caps && <CapsLine id="qent-reset-caps" />}
          {(password.length > 0 || confirm.length > 0) && (
            <PasswordChecks id="qent-reset-checks" password={password} confirm={confirm} />
          )}
        </Field>
      </fieldset>
      {failure === "short" && <FormNote tone="bad" icon="info" title={t2("Password must be at least 8 characters.")} />}
      {failure === "mismatch" && <FormNote tone="bad" icon="info" title={t2("Passwords do not match.")} />}
      {failure !== null && typeof failure === "object" && (failure.kind === "offline" || failure.kind === "server") && (
        <TransportNote failure={failure} onRetry={() => void submit()} />
      )}
      {failure !== null && typeof failure === "object" && failure.kind !== "offline" && failure.kind !== "server" && (
        <FormNote
          tone="bad"
          icon="info"
          title={t2("That link didn’t work")}
          action={
            <button type="button" className="qsys-btn qsys-btn--xs qsys-btn--sec" onClick={onRequestNewLink}>
              <QsIcon name="mail" />
              {t2("Send a new link")}
            </button>
          }
        >
          {t2("Reset links work once and expire after a while. Ask for a new one and use the newest email.")}
        </FormNote>
      )}
      <SubmitButton pending={pending} idle={t2("Set new password")} busy={t2("Resetting…")} />
      <HelpRow />
    </form>
  );
}

export function VerifyCard({ user, onVerified, onLogout, initial: initial2 }) {
  const t2 = useT();
  const qc = useQueryClient();
  const [checking, setChecking] = useState(false);
  const [failure, setFailure] = useState(initial2?.failure ?? null);
  const check = async () => {
    if (checking) return;
    setFailure(null);
    setChecking(true);
    try {
      const data = await qc.fetchQuery({ ...authOpts.me(), staleTime: 0 });
      if (data?.user.emailVerifiedAt) {
        qc.setQueryData(authKeys.me(), data);
        onVerified(data.user);
      } else {
        setFailure("unverified");
      }
    } catch (err) {
      setFailure(toAuthFailure(err));
    } finally {
      setChecking(false);
    }
  };
  return (
    <div className="qent-form">
      <div className="qent-done">
        <span className="qent-big qent-big--acc">
          <QsIcon name="mail" />
        </span>
        <h2>{t2("Verify your email")}</h2>
        <p>
          {rich(t2("We sent a link to {email}. Click it, then come back and check again."), {
            email: <b>{user.email}</b>,
          })}
        </p>
      </div>
      {failure === "unverified" && (
        <FormNote tone="warn" icon="info" title={t2("Not verified yet.")}>
          {t2("Open the link in the email first — it can take a minute to arrive.")}
        </FormNote>
      )}
      {failure !== null && failure !== "unverified" && (
        <FormNote tone="bad" icon="info" title={t2("Check failed")}>
          {failure.message}
        </FormNote>
      )}
      <SubmitButton
        type="button"
        pending={checking}
        idle={t2("I’ve verified — check again")}
        busy={t2("Checking…")}
        icon="refresh"
        iconFirst
        onClick={() => void check()}
      />
      <div className="qent-alt">
        <span>{t2("Wrong email, or not your account?")}</span>
        <button type="button" className="qsys-btn qsys-btn--sec qent-wide" onClick={onLogout}>
          <QsIcon name="logout" />
          {t2("Log out and use a different account")}
        </button>
      </div>
      <HelpRow />
    </div>
  );
}
