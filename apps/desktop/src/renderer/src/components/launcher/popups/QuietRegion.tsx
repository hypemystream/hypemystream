import { useId, useRef, useState, useMemo } from "react";
import { tikTokRegionSearchText } from "../../../../../shared/tiktok-region";
import { giftMarketFlagUrl } from "../../../lib/gift-flags";
import { QuietSheet, SheetHeader, SheetBody, SheetFooter, QueueStatus, Spinner } from "./QuietSheet";
import { useFold, FoldButton } from "./fold";
import { PopIcon } from "./icons";
import { welcomeQueueText } from "./welcome-text";
import { useT, useLocale } from "@hms/i18n/react";

const SEEN_KEY = "hms:giftRegionsSeen";
function readSeenRegions() {
  try {
    const raw = localStorage.getItem(SEEN_KEY);
    const parsed = raw ? JSON.parse(raw) : null;
    return Array.isArray(parsed) ? parsed.filter((c) => typeof c === "string") : null;
  } catch {
    return null;
  }
}

export function writeSeenRegions(codes) {
  try {
    localStorage.setItem(SEEN_KEY, JSON.stringify(codes));
  } catch {}
}

const LOCALE_REGION = {
  de: "de",
  fr: "fr",
  es: "es",
  it: "it",
  ja: "jp",
  ro: "ro",
  pt: "pt",
};

export function QuietRegion({
  regions,
  askedBefore,
  seen: seenProp,
  whyGifts = [],
  queue,
  saving,
  error: error2,
  onUse,
  onUnlisted,
  onLater,
}) {
  const t2 = useT();
  const locale = useLocale();
  const titleId = useId();
  const ledeId = useId();
  const listRef = useRef(null);
  const [query, setQuery] = useState("");
  const seen2 = useMemo(
    () => (askedBefore ? (seenProp === undefined ? readSeenRegions() : seenProp) : null),
    [askedBefore, seenProp],
  );
  const fresh = useMemo(
    () => (seen2 ? regions.filter((r) => !seen2.includes(r.code)).map((r) => r.code) : []),
    [regions, seen2],
  );
  const ordered = useMemo(
    () => [...regions].sort((a, b) => Number(fresh.includes(b.code)) - Number(fresh.includes(a.code))),
    [regions, fresh],
  );
  const [pick, setPick] = useState(() => {
    if (!askedBefore) return null;
    const mine = LOCALE_REGION[locale];
    return mine && fresh.includes(mine) ? mine : "unlisted";
  });
  const filtered = query.trim()
    ? ordered.filter((r) => tikTokRegionSearchText(r).includes(query.trim().toLowerCase()))
    : ordered;
  const fold = useFold(listRef, filtered.length, 52);
  const searchable = regions.length > 6;
  const picked = pick && pick !== "unlisted" ? regions.find((r) => r.code === pick) : undefined;
  const single = fresh.length === 1 ? regions.find((r) => r.code === fresh[0]) : undefined;
  const flagsFor = (
    askedBefore && fresh.length > 0 ? [...fresh, ...regions.map((r) => r.code)] : regions.map((r) => r.code)
  )
    .filter((code, i, all) => all.indexOf(code) === i)
    .slice(0, 3);
  const title = !askedBefore
    ? t2("Where do you go LIVE from?")
    : single
      ? t2("{country}'s gift list is here", { country: single.label })
      : t2("New TikTok gift lists are here");
  const lede = !askedBefore
    ? t2(
        "Your gift list follows this country's TikTok catalog, so the gifts you pick are the ones your viewers can send.",
      )
    : single
      ? t2(
          "{country} now has its own TikTok gift list. If you go LIVE from there, switch to it so your gifts match what viewers can send.",
          { country: single.label },
        )
      : t2(
          "More countries now have their own TikTok gift list. If you go LIVE from one of them, switch to it so your gifts match what viewers can send.",
        );
  const confirm = () => {
    if (!pick || saving) return;
    if (pick === "unlisted") onUnlisted();
    else onUse(pick);
  };
  return (
    <QuietSheet
      size="m"
      labelledBy={titleId}
      describedBy={ledeId}
      onEscape={saving ? undefined : onLater}
      className="qp-region"
    >
      <SheetHeader
        variant="welcome"
        lead={
          <div className="qp-flags" aria-hidden="true">
            {flagsFor.map((code) => (
              <img key={code} src={giftMarketFlagUrl(code)} alt="" />
            ))}
          </div>
        }
        title={title}
        titleId={titleId}
        lede={lede}
        ledeId={ledeId}
      />
      <SheetBody className="qp-reg">
        {!askedBefore && (
          <div className="qp-why">
            {whyGifts.length > 0 && (
              <span className="qp-gs" aria-hidden="true">
                {whyGifts.slice(0, 3).map((src) => (
                  <span key={src}>
                    <img src={src} alt="" />
                  </span>
                ))}
              </span>
            )}
            <p>{t2("On TikTok, gift names and coin values differ by country. We don't detect it automatically.")}</p>
          </div>
        )}
        {searchable && (
          <label className="qp-srch">
            <PopIcon name="search" />
            <input
              value={query}
              onChange={(event2) => setQuery(event2.target.value)}
              placeholder={t2("Search countries...")}
              aria-label={t2("Search countries...")}
            />
          </label>
        )}
        <fieldset className="qp-cty-set">
          <legend className="qp-vh">{t2("Country")}</legend>
          <div ref={listRef} className={`qp-cty ${fold.className}`} onScroll={fold.onScroll}>
            {filtered.slice(0, fold.shown).map((region) => {
              const on2 = pick === region.code;
              return (
                <label key={region.code} className={`qp-cc${on2 ? " qp-on" : ""}`} data-fold-item="">
                  <input
                    type="radio"
                    className="qp-radio-input"
                    name="qp-region"
                    checked={on2}
                    onChange={() => setPick(region.code)}
                    disabled={saving}
                  />
                  <img className="qp-fl" src={giftMarketFlagUrl(region.code)} alt="" />
                  <b>
                    {region.label}
                    {fresh.includes(region.code) && <span className="qp-newt">{t2("New")}</span>}
                  </b>
                  <span className="qp-cd">{region.code === "uk" ? "GB" : region.code.toUpperCase()}</span>
                  <span className="qp-rd">{on2 && <PopIcon name="check" />}</span>
                </label>
              );
            })}
            {filtered.length === 0 && <p className="qp-sub">{t2("No countries found")}</p>}
            {fold.folds && (
              <FoldButton
                open={fold.open}
                hiddenCount={fold.hiddenCount}
                onToggle={fold.toggle}
                moreLabel={t2("+{count} more countries", { count: fold.hiddenCount })}
              />
            )}
          </div>
          <label className={`qp-cc qp-cc--unl${pick === "unlisted" ? " qp-on" : ""}`}>
            <input
              type="radio"
              className="qp-radio-input"
              name="qp-region"
              checked={pick === "unlisted"}
              onChange={() => setPick("unlisted")}
              disabled={saving}
            />
            <span className="qp-gl">
              <PopIcon name="globe" />
            </span>
            <span>
              <b>{askedBefore ? t2("My country still isn't listed") : t2("My country isn't listed")}</b>
              <span className="qp-s">{t2("Use the standard gift list")}</span>
            </span>
            <span className="qp-rd">{pick === "unlisted" && <PopIcon name="check" />}</span>
          </label>
        </fieldset>
        {askedBefore ? (
          <div className="qp-note qp-note--warn qp-gap">
            <PopIcon name="warn" />
            <span>
              <b>{t2("Your events were set up on the standard list.")}</b>{" "}
              {t2(
                "After you switch, give them a quick test: a few gifts may have a different name or coin value here.",
              )}
            </span>
          </div>
        ) : (
          <p className="qp-foot-note">
            <PopIcon name="info" />
            <span>
              <b className="qp-num">{t2("{count} countries so far.", { count: regions.length })}</b>{" "}
              {t2("If yours isn't here yet, we'll ask again when its gift list arrives.")}
            </span>
          </p>
        )}
        {error2 && (
          <p className="qp-error" role="alert">
            <PopIcon name="warn" />
            <span>{error2}</span>
          </p>
        )}
      </SheetBody>
      <SheetFooter>
        {queue.total > 1 && <QueueStatus {...welcomeQueueText(queue, t2)} />}
        <span className="qp-sp" />
        <button type="button" className="qp-btn qp-sec" onClick={onLater} disabled={saving}>
          {t2("Ask me later")}
        </button>
        <button type="button" className="qp-btn qp-pri" onClick={confirm} disabled={!pick || saving}>
          {saving && <Spinner />}
          {saving
            ? t2("Saving...")
            : picked
              ? t2("Use {country}", { country: picked.label })
              : pick === "unlisted"
                ? t2("Use the standard list")
                : t2("Use this country")}
        </button>
      </SheetFooter>
    </QuietSheet>
  );
}
