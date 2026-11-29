import { SystemFrame, LiveChip, LiveBand } from "../system/frame";
import { QsIcon } from "../system/icons";
import { useLiveSnapshot, isLiveOn } from "../system/runtime";
import { LoginForm } from "./forms";
import { useQlChromeRoot } from "./root-class";
import { useT } from "@hms/i18n/react";

export function ExpiredScreen({ account, onAuth, onNotYou, onForgot, live: liveOverride, initial: initial2 }) {
  const t2 = useT();
  useQlChromeRoot();
  const ipcLive = useLiveSnapshot();
  const live = liveOverride ?? ipcLive;
  const name2 = account.handle ? `@${account.handle.replace(/^@/, "")}` : account.email;
  const initialLetter = (Array.from(name2.replace(/^@/, "").trim())[0] ?? "?").toUpperCase();
  return (
    <SystemFrame chip={<LiveChip live={live} />}>
      <section className="qsys-card qsys-card--w460 qent qent-expired" aria-labelledby="qent-exp-t">
        <div className="qent-who">
          <span className="qent-av" aria-hidden="true">
            {initialLetter}
            <span className="qent-av-lk">
              <QsIcon name="lock" />
            </span>
          </span>
          <div className="qent-who-nm">
            <b>{name2}</b>
          </div>
          <span className="qsys-chip">
            <QsIcon name="clock" />
            {t2("Signed out")}
          </span>
        </div>
        <h1 id="qent-exp-t">{t2("Log in again to continue")}</h1>
        <p className="qsys-lede">
          {t2("Your session ended, which happens now and then to keep your account safe.")}
          <span className="qent-x"> {t2("Log in to get back to your games.")}</span>
        </p>
        {isLiveOn(live) && (
          <div className="qsys-blk">
            <LiveBand title={t2("Your LIVE is still running")}>{t2("Log in to get the app back.")}</LiveBand>
          </div>
        )}
        <div className="qent-exp-form">
          <LoginForm
            onAuth={onAuth}
            onForgot={onForgot}
            lockedEmail={{ email: account.email, onNotYou }}
            initial={initial2}
          />
        </div>
      </section>
    </SystemFrame>
  );
}
