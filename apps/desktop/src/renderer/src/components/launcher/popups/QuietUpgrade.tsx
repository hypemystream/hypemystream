import { useId, useState, useEffect } from "react";
import { Art } from "../art";
import { QuietSheet, CloseButton, Spinner, SheetBadge } from "./QuietSheet";
import { PopIcon } from "./icons";
import { useT, useLocale } from "@hms/i18n/react";

export const WALL_COLUMNS = 5;
export const WALL_ROWS = 3;
const SPOTLIGHT_MS = 4000;
const LIMIT_ROWS = [
  { key: "mappings", label: "Gift events per game" },
  { key: "soundboard", label: "Soundboard sounds" },
  { key: "webhooks", label: "Webhooks" },
];

export function QuietUpgrade({
  state: state2,
  tiers,
  loading,
  hasLiveSubscription,
  currentTierRoleKey,
  quote = null,
  quoteLoading = false,
  why,
  onChoose,
  onReopen,
  onStopWaiting,
  onBackToPlans,
  onClose,
}) {
  const t2 = useT();
  const titleId = useId();
  const ledeId = useId();
  const free = tiers.find((tier2) => tier2.roleKey === "everyone") ?? null;
  const paid = tiers.filter((tier2) => tier2.roleKey !== "everyone");
  const [chosen, setChosen] = useState(null);
  const tier = paid.find((p) => p.roleKey === chosen) ?? paid[0] ?? null;
  const plan = tier?.label ?? t2("Pro");
  const busy = state2.kind === "starting";
  const plans = state2.kind === "idle" || state2.kind === "starting";
  const quoted = quote && quote.percent > 0 && tier && tier.roleKey === paid[0]?.roleKey ? quote : null;
  const money = useMoney(tier?.price?.currency ?? "GBP");
  const listPrice = tier?.price ? money(tier.price.amount) : "";
  const intro = quoted?.intro === true && tier?.price != null;
  const rows = tier
    ? LIMIT_ROWS.map((row) => ({ ...row, from: free?.limits[row.key] ?? null, to: tier.limits[row.key] })).filter(
        (row) => row.from !== null && row.from !== row.to,
      )
    : [];
  return (
    <QuietSheet
      size="xl"
      labelledBy={titleId}
      describedBy={ledeId}
      onEscape={busy ? undefined : onClose}
      className={`qp-up${rows.length === 0 || !plans ? " qp-up--compact" : ""}`}
    >
      <UpgradeArt
        why={why}
        plan={plan}
        freeLimits={free?.limits ?? null}
        raises={rows.length > 0}
        artOnly={state2.kind === "success"}
      />
      <div className="qp-upr">
        {plans ? (
          <>
            <header className="qp-sh qp-upr-sh">
              <div className="qp-sh-tx">
                <h2 id={titleId}>{t2("Upgrade to {plan}", { plan })}</h2>
                {tier?.price &&
                  (quoteLoading && !hasLiveSubscription ? (
                    <PriceSkeleton />
                  ) : (
                    <Price price={tier.price} quote={quoted} />
                  ))}
                <p id={ledeId}>
                  {hasLiveSubscription ? (
                    t2("You already have a subscription. Manage it from Settings.")
                  ) : (
                    <>
                      {intro && <b>{t2("Then {price}/month.", { price: listPrice })} </b>}
                      {t2("Billed monthly. Pay securely in your browser — cancel anytime from Settings.")}
                    </>
                  )}
                </p>
              </div>
              {paid.length > 1 && (
                <fieldset className="qp-seg">
                  <legend className="qp-vh">{t2("Plan")}</legend>
                  {paid.map((p) => (
                    <label key={p.roleKey} className={p.roleKey === tier?.roleKey ? "qp-on" : undefined}>
                      <input
                        type="radio"
                        className="qp-radio-input"
                        name={`${titleId}-plan`}
                        checked={p.roleKey === tier?.roleKey}
                        onChange={() => setChosen(p.roleKey)}
                      />
                      {p.label}
                    </label>
                  ))}
                </fieldset>
              )}
              <CloseButton onClick={onClose} />
            </header>
            <div className="qp-sb qp-upr-sb">
              {loading && <p className="qp-sub">{t2("Loading…")}</p>}
              {!loading && !tier && (
                <p className="qp-sub">{t2("Plans are not available right now. Please try again later.")}</p>
              )}
              {rows.length > 0 && (
                <ul className="qp-feat">
                  {rows.map(({ key, label: label2, from, to: to2 }) => {
                    const hit = why.kind === key;
                    return (
                      <li key={key} className={hit ? "qp-hit" : undefined}>
                        <span className="qp-ck">
                          <PopIcon name="check" />
                        </span>
                        <span>
                          <b>{t2(label2)}</b>
                          {hit && <span className="qp-tag">{t2("Unlocks this")}</span>}
                        </span>
                        <span className="qp-q">
                          <span className="qp-fr">{t2("Free {count}", { count: from })}</span>
                          <PopIcon name="arrow" />
                          <b>{to2 === null ? t2("Unlimited") : to2}</b>
                        </span>
                      </li>
                    );
                  })}
                </ul>
              )}
              <div className="qp-cur">
                <PopIcon name="info" />
                <span>
                  {hasLiveSubscription
                    ? t2("Your plan is active. Change or cancel it in Settings.")
                    : t2("You're on {plan}. Nothing you've set up is deleted either way.", {
                        plan: t2("Free"),
                      })}
                </span>
              </div>
              {intro && !hasLiveSubscription && (
                <p className="qp-fine">
                  {t2("*New subscribers only. Renews at {price} / month.", { price: listPrice })}
                </p>
              )}
            </div>
            <footer className="qp-sf">
              <span className="qp-hint">{t2("Opens your browser")}</span>
              <span className="qp-sp" />
              <button type="button" className="qp-btn qp-sec" onClick={onClose} disabled={busy}>
                {t2("Not now")}
              </button>
              {tier && (
                <button
                  type="button"
                  className="qp-btn qp-pri"
                  onClick={() => onChoose(tier.roleKey)}
                  disabled={busy || hasLiveSubscription}
                >
                  {busy && <Spinner />}
                  {hasLiveSubscription && currentTierRoleKey === tier.roleKey
                    ? t2("Current plan")
                    : busy
                      ? t2("Starting...")
                      : intro && quoted
                        ? t2("Get {plan} for {price}", { plan, price: money(quoted.firstMonth) })
                        : t2("Upgrade to {plan}", { plan })}
                  {!busy && !hasLiveSubscription && <PopIcon name="ext" />}
                </button>
              )}
            </footer>
          </>
        ) : (
          <CheckoutState
            state={state2}
            plan={plan}
            titleId={titleId}
            ledeId={ledeId}
            onReopen={onReopen}
            onStopWaiting={onStopWaiting}
            onBackToPlans={onBackToPlans}
            onClose={onClose}
          />
        )}
      </div>
    </QuietSheet>
  );
}

function useMoney(currency) {
  const locale = useLocale();
  return (amount) =>
    new Intl.NumberFormat(locale, {
      style: "currency",
      currency,
      currencyDisplay: "narrowSymbol",
      minimumFractionDigits: amount % 100 === 0 ? 0 : 2,
    }).format(amount / 100);
}
function PriceSkeleton() {
  return (
    <div className="qp-price qp-price--skel" aria-hidden="true">
      <b className="qp-num" />
      <span />
    </div>
  );
}
function Price({ price, quote }) {
  const t2 = useT();
  const money = useMoney(price.currency);
  const per =
    price.intervalUnit === "weekly"
      ? t2("/week")
      : price.intervalUnit === "yearly"
        ? t2("/year")
        : price.intervalUnit === "monthly"
          ? t2("/month")
          : `/${price.intervalUnit}`;
  if (!quote) {
    return (
      <div className="qp-price">
        <b className="qp-num">{money(price.amount)}</b>
        <span>{per}</span>
      </div>
    );
  }
  return (
    <div className={`qp-price qp-price--quote${quote.intro ? " qp-price--intro" : ""}`}>
      <b className="qp-num">{money(quote.firstMonth)}</b>
      <span>{quote.intro ? t2("first month") : per}</span>
      <s className="qp-was qp-num">{money(price.amount)}</s>
      <span className={`qp-offer${quote.intro ? " qp-offer--intro" : ""}`}>
        {quote.intro
          ? t2("Launch offer · {percent}% off", { percent: quote.percent })
          : t2("{percent}% discount applied", { percent: quote.percent })}
      </span>
    </div>
  );
}
function UpgradeArt({ why, plan, freeLimits, raises, artOnly = false }) {
  const t2 = useT();
  const limit = why.kind === "mappings" ? (freeLimits?.mappings ?? null) : null;
  const slots = why.slots ?? [];
  const kind =
    (why.kind === "mappings" && limit === null) ||
    (why.kind === "soundboard" && freeLimits?.soundboard == null) ||
    (why.kind === "webhooks" && freeLimits?.webhooks == null)
      ? "generic"
      : why.kind;
  return (
    <div className={`qp-upart${why.wall ? " qp-upart--wall" : why.art ? "" : " qp-upart--plain"}`}>
      {why.wall ? (
        <PosterWall tiles={why.wall.tiles} />
      ) : (
        why.art && <img className="qp-upart-bg" src={why.art} alt="" />
      )}
      {!artOnly && (
        <>
          {why.wall && why.wall.spotlight.length > 0 && <JustAdded games={why.wall.spotlight} />}
          {why.kind === "mappings" && limit !== null && (
            <>
              <ul className="qp-slots" aria-label={t2("Your gift events on {game}", { game: why.gameName ?? "" })}>
                {slots.slice(0, 4).map((slot) => (
                  <li key={slot.key} className="qp-slot">
                    <span className="qp-gi">
                      {slot.icon ? <img src={slot.icon} alt="" /> : <PopIcon name="gift" />}
                    </span>
                    <b>{slot.gift}</b>
                    <PopIcon name="arrow" className="qp-ar" />
                    <span className="qp-slot-ev">{slot.event}</span>
                    <span className="qp-on">
                      <i />
                      {t2("On")}
                    </span>
                  </li>
                ))}
                <li className="qp-slot qp-slot--lk">
                  <span className="qp-gi">
                    <PopIcon name="lock" />
                  </span>
                  {t2("Gift event {count}", { count: (why.used ?? slots.length) + 1 })}
                  <span className="qp-on">{plan}</span>
                </li>
              </ul>
              <div className="qp-meter" aria-hidden="true">
                {Array.from({ length: Math.min(limit, 8) }, (_, i) => i).map((i) => (
                  <i key={i} className={i < (why.used ?? 0) ? undefined : "qp-x"} />
                ))}
              </div>
            </>
          )}
          <span className="qp-lockp">
            <PopIcon name="lock" />
            {kind === "generic" || kind === "game" ? t2("You're on Free") : t2("Limit reached on Free")}
          </span>
          <h3>
            {why.kind === "mappings" && limit !== null
              ? t2("Gift events · {used} of {limit} used on {game}", {
                  used: why.used ?? 0,
                  limit,
                  game: why.gameName ?? "",
                })
              : kind === "soundboard"
                ? t2("Soundboard sounds · {limit} on Free", { limit: freeLimits?.soundboard ?? 0 })
                : kind === "webhooks"
                  ? t2("Webhooks · {limit} on Free", { limit: freeLimits?.webhooks ?? 0 })
                  : kind === "game"
                    ? t2("{game} is part of {plan}", { game: why.gameName ?? "", plan })
                    : t2("Do more with {plan}", { plan })}
          </h3>
          {kind === "mappings" && limit !== null ? (
            <p>
              {t2(
                "Free covers {limit} gift events per game. These keep working; {plan} lets you add as many as you like.",
                {
                  limit,
                  plan,
                },
              )}
            </p>
          ) : raises ? (
            <p>
              {kind === "generic"
                ? t2("More gift events, sounds and webhooks. Everything you've set up keeps working.")
                : t2("What you have keeps working; {plan} lets you add more.", { plan })}
            </p>
          ) : null}
        </>
      )}
    </div>
  );
}
function PosterWall({ tiles }) {
  const t2 = useT();
  return (
    <div className="qp-wall" aria-hidden="true">
      {Array.from({ length: WALL_COLUMNS }, (_, column) => column).map((column) => (
        <div key={column} className="qp-wall-col">
          {tiles
            .filter((_, i) => i % WALL_COLUMNS === column)
            .map((tile) => (
              <span key={tile.key} className={`qp-wall-card${tile.isNew ? " qp-new" : ""}`}>
                <img src={tile.art} alt="" draggable={false} />
                {tile.isNew && <b>{t2("New")}</b>}
              </span>
            ))}
        </div>
      ))}
    </div>
  );
}
function JustAdded({ games }) {
  const t2 = useT();
  const [index, setIndex] = useState(0);
  useEffect(() => {
    const reduced =
      typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced || games.length < 2) return;
    const id = window.setInterval(() => setIndex((i) => (i + 1) % games.length), SPOTLIGHT_MS);
    return () => window.clearInterval(id);
  }, [games.length]);
  const game2 = games[index % games.length];
  return (
    <div className="qp-spot">
      <div key={game2.id} className="qp-spot-it">
        <Art src={game2.art} name={game2.name} className="qp-spot-art" />
        <span className="qp-spot-tx">
          <span className="qp-spot-k">{t2("Just added")}</span>
          <b>{game2.name}</b>
        </span>
      </div>
      {games.length > 1 && (
        <span className="qp-spot-dots" aria-hidden="true">
          {games.map((g, i) => (
            <i key={g.id} className={i === index % games.length ? "qp-on" : undefined} />
          ))}
        </span>
      )}
    </div>
  );
}
function CheckoutState({ state: state2, plan, titleId, ledeId, onReopen, onStopWaiting, onBackToPlans, onClose }) {
  const t2 = useT();
  let badge;
  let title;
  let body;
  let foot;
  const back = (
    <>
      <button type="button" className="qp-btn qp-ghost" onClick={onClose}>
        {t2("Close")}
      </button>
      <button type="button" className="qp-btn qp-sec" onClick={onBackToPlans}>
        {t2("Back to plans")}
      </button>
    </>
  );
  const make = (icon, tone) => <SheetBadge icon={icon} tone={tone} />;
  switch (state2.kind) {
    case "awaiting":
      badge = (
        <span className="qp-badge qp-badge--accent" aria-hidden="true">
          <Spinner />
        </span>
      );
      title = t2("Complete setup in your browser");
      body = t2("We opened a secure checkout page in your browser. This updates automatically once you finish.");
      foot = (
        <>
          <span className="qp-hint">{t2("Page closed?")}</span>
          <span className="qp-sp" />
          <button type="button" className="qp-btn qp-ghost" onClick={onStopWaiting}>
            {t2("Cancel")}
          </button>
          <button type="button" className="qp-btn qp-sec" onClick={() => onReopen(state2.checkoutUrl)}>
            {t2("Reopen page")}
            <PopIcon name="ext" />
          </button>
        </>
      );
      break;
    case "success":
      badge = make("check", "success");
      title = t2("You're on {plan}", { plan });
      body = t2("Your new limits are active. Manage your subscription anytime from Settings.");
      foot = (
        <>
          <span className="qp-sp" />
          <button type="button" className="qp-btn qp-pri" onClick={onClose}>
            {t2("Done")}
          </button>
        </>
      );
      break;
    case "cancelled":
      badge = make("x", "neutral");
      title = t2("Checkout cancelled");
      body =
        state2.source === "hosted"
          ? t2("Nothing was charged. You can try again anytime.")
          : t2(
              "If you finished setup in your browser, your upgrade will still activate shortly. Otherwise nothing was charged — you can try again anytime.",
            );
      foot = (
        <>
          <span className="qp-sp" />
          {back}
        </>
      );
      break;
    case "timed-out":
      badge = make("info", "neutral");
      title = t2("Still waiting on your bank");
      body = t2(
        "If you completed setup, your upgrade will activate shortly — no need to pay again. Otherwise you can retry.",
      );
      foot = (
        <>
          <span className="qp-sp" />
          {back}
        </>
      );
      break;
    default: {
      const code = state2.kind === "error" ? state2.code : "UNKNOWN";
      const already = code === "ALREADY_SUBSCRIBED";
      badge = already ? make("spark", "accent") : make("warn", "danger");
      title = already ? t2("You already have a plan") : t2("Checkout didn't start");
      body = already
        ? t2("You already have a subscription. Manage it from Settings.")
        : code === "RATE_LIMITED"
          ? t2("Too many checkout attempts — please wait a while and try again.")
          : code === "PAYMENTS_DISABLED"
            ? t2("Plans are not available right now. Please try again later.")
            : state2.kind === "error"
              ? state2.message
              : "";
      foot = (
        <>
          <span className="qp-sp" />
          {back}
        </>
      );
    }
  }
  return (
    <>
      <header className="qp-sh qp-upr-sh">
        {badge}
        <div className="qp-sh-tx">
          <h2 id={titleId}>{title}</h2>
        </div>
        <CloseButton onClick={onClose} />
      </header>
      <div className="qp-sb qp-upr-sb">
        <p id={ledeId} className="qp-copy">
          {body}
        </p>
      </div>
      <footer className="qp-sf">{foot}</footer>
    </>
  );
}
