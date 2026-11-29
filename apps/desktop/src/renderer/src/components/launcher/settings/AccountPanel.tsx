import { useRef, useState, useId, useEffect } from "react";
import { normalizeNickname } from "../../../../../shared/normalize-nickname";
import { MaskedEmail } from "../../MaskedEmail";
import { QsIcon } from "../system/icons";
import { DiscordMark } from "./icons";
import { PaymentHistoryTable, PasswordPopover, PlanPopover } from "./popovers";
import { TikTokLiveGroup } from "./TikTokLivePanel";
import { useT } from "@hms/i18n/react";

const DISCORD_URL = "https://discord.hypemystream.com";
const EXAMPLE_NICK = "𝓅𝒾𝓍𝑒𝓁𝓅𝒶𝓃𝒹𝒶 🐼✨";

export function Scope({ on }) {
  const t = useT();
  return on === "account" ? (
    <span className="qse-scope" title={t("Saved to your account — follows you to every PC")}>
      <QsIcon name="cloud" size={14} />
      {t("Your account")}
    </span>
  ) : (
    <span className="qse-scope" title={t("Saved on this PC only")}>
      <QsIcon name="pc" size={14} />
      {t("This PC")}
    </span>
  );
}

export function Toggle({ checked, labelledBy, onChange }) {
  const t = useT();
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-labelledby={labelledBy}
      className={`qse-tg${checked ? " is-on" : ""}`}
      onClick={() => onChange(!checked)}
    >
      <span className="qse-sw" aria-hidden="true" />
      <span className="qse-on-t" aria-hidden="true">
        {checked ? t("On") : t("Off")}
      </span>
    </button>
  );
}

export function AccountPanel({ model, defaultPop, defaultPassword }) {
  const t = useT();
  const { account, nicknames } = model;
  const { password, plan } = account;
  const pwRef = useRef(null);
  const planRef = useRef(null);
  const [pop, setPop] = useState(null);
  const fancyId = useId();
  const emojiId = useId();
  useEffect(() => {
    if (defaultPop === "password") setPop("password");
    else if (defaultPop === "plan" || defaultPop === "plan-confirm") setPop("plan");
  }, [defaultPop]);
  const example = normalizeNickname(EXAMPLE_NICK, { normalize: nicknames.normalize, stripEmoji: nicknames.strip });
  return (
    <section className="qse-glass qse-pnl qse-pnl-acct">
      <div className="qse-grp">
        <header className="qse-ghd">
          <span className="qse-gi">
            <QsIcon name="user" size={17} />
          </span>
          <h2>{t("Account")}</h2>
          <Scope on="account" />
        </header>
        <div className="qse-row">
          <div className="qse-lab">
            <b>{t("Email")}</b>
            <span className="h3e">{t("Hidden while you stream · hover to see it")}</span>
          </div>
          <MaskedEmail email={account.email} className="qse-val qse-mask" />
        </div>
        {!account.localDevelopment && (
          <div className="qse-row">
            <div className="qse-lab">
              <b>{t("Password")}</b>
              <span className="h3e">{t("Used to sign in to HypeMyStream.")}</span>
            </div>
            {password.success ? (
              <output className="qse-fok" title={t("Password changed successfully.")}>
                <QsIcon name="check" size={15} />
                <span className="fl">{t("Password changed successfully.")}</span>
                <span className="fs">{t("Changed")}</span>
              </output>
            ) : (
              <span className="qse-val qse-pw" aria-hidden="true">
                ••••••••
              </span>
            )}
            <button
              ref={pwRef}
              type="button"
              className="qse-btn sm sec"
              aria-haspopup="dialog"
              aria-expanded={pop === "password"}
              onClick={() => {
                password.onOpen();
                setPop("password");
              }}
            >
              {t("Change")}
            </button>
          </div>
        )}
        {plan?.kind === "free" && (plan.canUpgrade || plan.justCancelled) && (
          <div className="qse-row qse-plan">
            <div className="qse-lab">
              <b>{t("Plan")}</b>
              <span className="h3e">
                {plan.justCancelled
                  ? t("Cancelled — your benefits end at the end of your billing period.")
                  : t("See what upgrading adds")}
              </span>
            </div>
            <span className="qse-val">{t("Free")}</span>
            {plan.canUpgrade && (
              <button type="button" className="qse-btn sm pri" onClick={plan.onUpgrade}>
                <QsIcon name="spark" size={16} />
                {t("Upgrade")}
              </button>
            )}
          </div>
        )}
        {plan?.kind === "sub" && (
          <div className="qse-row qse-plan">
            <div className="qse-lab">
              <b>{t("Plan")}</b>
              {plan.endsOn || plan.renewsOn ? (
                <span className="h3e">
                  {plan.endsOn
                    ? t("{tier} until then", { tier: plan.tierLabel })
                    : t("Renews on {date}", { date: plan.renewsOn ?? "" })}
                  {plan.discountPercent > 0 &&
                    ` · ${t("{percent}% discount applied", { percent: plan.discountPercent })}`}
                </span>
              ) : plan.discountPercent > 0 ? (
                <span className="h3e">{t("{percent}% discount applied", { percent: plan.discountPercent })}</span>
              ) : (
                plan.lastPayment && (
                  <span className="h3e">
                    {t("Last payment {date} · {amount}", {
                      date: plan.lastPayment.date,
                      amount: plan.lastPayment.amount,
                    })}
                  </span>
                )
              )}
            </div>
            <span className="qse-val">
              {plan.tierLabel}{" "}
              <i className="qse-pmo">
                {"— "}
                {plan.price}
              </i>
            </span>
            <span className={`qse-actv${plan.status === "active" && !plan.endsOn ? "" : " is-warn"}`}>
              <span className={`ql-dot ${plan.status === "active" && !plan.endsOn ? "ql-dot-ok" : "ql-dot-warn"}`} />
              {plan.endsOn
                ? t("Ends on {date}", { date: plan.endsOn })
                : plan.status === "active"
                  ? t("Active")
                  : plan.status}
            </span>
            <button
              ref={planRef}
              type="button"
              className="qse-btn sm sec"
              aria-haspopup="dialog"
              aria-expanded={pop === "plan"}
              onClick={() => setPop("plan")}
            >
              {t("Manage")}
            </button>
          </div>
        )}
        {plan?.kind === "free" && plan.payments.length > 0 && (
          <div className="qse-row qse-plan">
            <PaymentHistoryTable payments={plan.payments} />
          </div>
        )}
      </div>
      <div className="qse-grp">
        <header className="qse-ghd">
          <span className="qse-gi">
            <QsIcon name="chat" size={17} />
          </span>
          <h2>{t("Viewer names")}</h2>
          <Scope on="pc" />
        </header>
        <div className="qse-row">
          <div className="qse-lab">
            <b id={fancyId}>{t("Make fancy letters plain")}</b>
            <span className="h3">
              <span className="hl">
                {t("{fancy} → {plain}, so the game can show it", { fancy: "𝓴𝓪𝓲", plain: "kai" })}
              </span>
              <span className="hs">{t("{fancy} → {plain} for the game", { fancy: "𝓴𝓪𝓲", plain: "kai" })}</span>
            </span>
          </div>
          <Toggle checked={nicknames.normalize} labelledBy={fancyId} onChange={nicknames.onNormalize} />
        </div>
        <div className="qse-row">
          <div className="qse-lab">
            <b id={emojiId}>{t("Remove emoji")}</b>
            <span className="h3">
              <span className="hl">{t("Game fonts can't draw most emoji")}</span>
              <span className="hs">{t("Games can't draw most emoji")}</span>
            </span>
          </div>
          <Toggle checked={nicknames.strip} labelledBy={emojiId} onChange={nicknames.onStrip} />
        </div>
        <figure className="qse-vg">
          <figcaption className="qse-exl">{t("Example")}</figcaption>
          <div className="qse-vf in">
            <span>
              <QsIcon name="chat" size={14} />
              {t("Viewer")}
            </span>
            <div className="qse-box">{EXAMPLE_NICK}</div>
          </div>
          <QsIcon name="arrow" size={18} className="qse-vg-arrow" />
          <div className="qse-vf out">
            <span>
              <QsIcon name="game" size={14} />
              {t("Game")}
            </span>
            <div className="qse-box">{example}</div>
          </div>
        </figure>
      </div>
      {model.tiktokLive && <TikTokLiveGroup tiktok={model.tiktokLive} />}
      <div className="qse-dsc">
        <span>{t("Still stuck?")}</span>
        <a className="qse-dl" href={DISCORD_URL} target="_blank" rel="noopener noreferrer">
          <span className="qse-dlogo">
            <DiscordMark size={14} />
          </span>
          {t("Ask us on Discord")}
          <QsIcon name="ext" size={13} className="qse-ext" />
        </a>
        <span className="qse-sp" />
        <span className="qse-url">discord.hypemystream.com</span>
      </div>
      {pop === "password" && pwRef.current && (
        <PasswordPopover
          anchor={pwRef.current}
          pending={password.pending}
          submit={password.submit}
          onClose={() => setPop(null)}
          onDone={() => setPop(null)}
          defaults={defaultPassword}
        />
      )}
      {pop === "plan" && plan?.kind === "sub" && planRef.current && (
        <PlanPopover
          anchor={planRef.current}
          plan={plan}
          onClose={() => setPop(null)}
          defaultConfirming={defaultPop === "plan-confirm"}
        />
      )}
    </section>
  );
}
