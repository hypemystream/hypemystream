import { useId, useRef } from "react";
import { useGames } from "../../../data/games";
import { Art, squareArt } from "../art";
import { QuietSheet, SheetHeader, SheetBadge, SheetBody, SheetFooter, Spinner } from "./QuietSheet";
import { PopIcon } from "./icons";
import { useT, useTGift } from "@hms/i18n/react";

export function QuietImportSheet(props) {
  const {
    step,
    code,
    onCodeChange,
    codeComplete,
    error: error2,
    preview,
    differentGame,
    currentMappingCount,
    mode,
    onModeChange,
    importedCount,
    importWarning,
    addGameWarning,
    lookupPending,
    importPending,
    onLookup,
    onImport,
    onBack,
    onClose,
  } = props;
  const t2 = useT();
  const tGift = useTGift();
  const titleId = useId();
  const codeId = useId();
  const codeRef = useRef(null);
  const { data: games } = useGames();
  const game2 = preview ? games.find((g) => g.id === preview.gameId) : undefined;
  if (step === "done") {
    return (
      <QuietSheet size="m" labelledBy={titleId} onEscape={onClose} className="qp-import">
        <SheetHeader
          lead={<SheetBadge icon="check" tone="success" />}
          title={t2("{count} mappings imported", { count: importedCount })}
          titleId={titleId}
          onClose={onClose}
        />
        <SheetBody>
          <p className="qp-copy">
            {importWarning
              ? t2(
                  "{count} unavailable mappings were imported disabled. Choose a gift available in {country} before enabling them.",
                  { count: importWarning.unavailableMappingCount, country: importWarning.marketName },
                )
              : t2("They're live now — if you're mid-stream, gifts trigger the new commands right away.")}
          </p>
          {addGameWarning && (
            <div className="qp-note qp-note--warn qp-gap">
              <PopIcon name="warn" />
              <span>
                {t2(
                  "The mappings were imported, but the game couldn't be added to your library — add it manually to see them.",
                )}
              </span>
            </div>
          )}
        </SheetBody>
        <SheetFooter className="qp-sf--end">
          <button type="button" className="qp-btn qp-pri" onClick={onClose}>
            {t2("Done")}
          </button>
        </SheetFooter>
      </QuietSheet>
    );
  }
  return (
    <QuietSheet
      size={step === "preview" ? "l" : "m"}
      labelledBy={titleId}
      onEscape={onClose}
      initialFocus={step === "code" ? codeRef : undefined}
      className="qp-import"
    >
      <SheetHeader
        lead={<SheetBadge icon="swap" tone="accent" />}
        title={t2("Import a friend's setup")}
        titleId={titleId}
        lede={
          step === "preview" && preview
            ? t2("Shared by {name} · updates live", { name: preview.sharerName })
            : t2("Paste the code a friend shared with you.")
        }
        onClose={onClose}
      />
      <SheetBody>
        {step === "code" && (
          <form
            onSubmit={(event2) => {
              event2.preventDefault();
              if (codeComplete && !lookupPending) onLookup();
            }}
          >
            <label className="qp-lbl" htmlFor={codeId}>
              {t2("Share code")}
            </label>
            <div className={`qp-inp qp-codeinp${error2 ? " qp-bad" : ""}`}>
              <input
                ref={codeRef}
                id={codeId}
                className="qp-mono"
                value={code}
                onChange={(event2) => onCodeChange(event2.target.value)}
                placeholder="XXXX-XXXX"
                maxLength={9}
                autoComplete="off"
                spellCheck={false}
              />
            </div>
          </form>
        )}
        {step === "preview" && preview && (
          <>
            <div className="qp-found">
              <Art src={game2 ? squareArt(game2) : null} name={preview.gameName} />
              <div>
                <b>{t2("{count} mappings for {game}", { count: preview.counts.total, game: preview.gameName })}</b>
                <span>
                  {[
                    preview.counts.tiktok > 0 ? t2("{count} TikTok", { count: preview.counts.tiktok }) : null,
                    preview.counts.youtube > 0 ? t2("{count} YouTube", { count: preview.counts.youtube }) : null,
                    preview.counts.twitch > 0 ? t2("{count} Twitch", { count: preview.counts.twitch }) : null,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </span>
              </div>
            </div>
            {preview.counts.withAudio > 0 && (
              <div className="qp-note qp-gap">
                <PopIcon name="note" />
                <span>
                  {t2(
                    "{count} of these mappings have sounds attached. Sounds aren't shared — those mappings import silent.",
                    { count: preview.counts.withAudio },
                  )}
                </span>
              </div>
            )}
            {preview.countryWarning && (
              <div className="qp-note qp-note--warn qp-gap">
                <PopIcon name="warn" />
                <span>
                  <b>
                    {t2("{count} mappings use gifts unavailable in {country}.", {
                      count: preview.countryWarning.unavailableMappingCount,
                      country: preview.countryWarning.marketName,
                    })}
                  </b>{" "}
                  {t2("They will import disabled. Choose an available gift before enabling them.")}{" "}
                  {preview.countryWarning.gifts.map((gift2) => tGift(gift2.name)).join(", ")}
                </span>
              </div>
            )}
            {differentGame && (
              <div className="qp-note qp-gap">
                <PopIcon name="info" />
                <span>{t2("This code is for {game} — the mappings import there.", { game: preview.gameName })}</span>
              </div>
            )}
            {preview.isOwn ? (
              <p className="qp-error" role="alert">
                <PopIcon name="info" />
                <span>{t2("This is your own code — nothing to import.")}</span>
              </p>
            ) : (
              <fieldset className="qp-pick">
                <legend className="qp-vh">{t2("How to import")}</legend>
                <label className={`qp-opt qp-opt--danger${mode === "replace" ? " qp-on" : ""}`}>
                  <input
                    type="radio"
                    className="qp-radio-input"
                    name="qp-import-mode"
                    checked={mode === "replace"}
                    onChange={() => onModeChange("replace")}
                  />
                  <b>{t2("Replace my mappings")}</b>
                  <span>
                    {differentGame
                      ? t2("Removes your existing mappings for {game}.", { game: preview.gameName })
                      : t2("Removes your {count} existing mappings for this game.", { count: currentMappingCount })}
                  </span>
                  <span className="qp-rd">{mode === "replace" && <PopIcon name="check" />}</span>
                </label>
                <label className={`qp-opt${mode === "merge" ? " qp-on" : ""}`}>
                  <input
                    type="radio"
                    className="qp-radio-input"
                    name="qp-import-mode"
                    checked={mode === "merge"}
                    onChange={() => onModeChange("merge")}
                  />
                  <b>{t2("Add alongside mine")}</b>
                  <span>{t2("Keeps your mappings and adds the imported ones. Watch for doubled-up gifts.")}</span>
                  <span className="qp-rd">{mode === "merge" && <PopIcon name="check" />}</span>
                </label>
              </fieldset>
            )}
          </>
        )}
        {error2 && (
          <p className="qp-error" role="alert">
            <PopIcon name="warn" />
            <span>{error2}</span>
          </p>
        )}
      </SheetBody>
      <SheetFooter>
        {step === "preview" && !preview?.isOwn && <span className="qp-hint">{t2("Live right away")}</span>}
        <span className="qp-sp" />
        {step === "code" && (
          <button type="button" className="qp-btn qp-pri" onClick={onLookup} disabled={!codeComplete || lookupPending}>
            {lookupPending && <Spinner />}
            {lookupPending ? t2("Looking up…") : t2("Look up code")}
          </button>
        )}
        {step === "preview" && (
          <>
            <button type="button" className="qp-btn qp-sec" onClick={onBack}>
              {t2("Back")}
            </button>
            {preview && !preview.isOwn && (
              <button type="button" className="qp-btn qp-pri" onClick={onImport} disabled={importPending}>
                {importPending && <Spinner />}
                {importPending ? t2("Importing…") : t2("Import {count} mappings", { count: preview.counts.total })}
              </button>
            )}
          </>
        )}
      </SheetFooter>
    </QuietSheet>
  );
}
