import { useState } from "react";
import { useAddUserGame } from "../data/games";
import { useLookupMappingShare, useImportMappingShare } from "../data/mappings";
import { QuietImportSheet } from "./launcher/popups/QuietImport";
import { useQuietPopups } from "./launcher/popups/useQuietPopups";
import { useT, useTGift } from "@hms/i18n/react";

const NON_SHARE_CODE_CHARS = /[^ABCDEFGHJKMNPQRSTUVWXYZ23456789]/g;
function formatCodeInput(raw) {
  const cleaned = raw.toUpperCase().replace(NON_SHARE_CODE_CHARS, "").slice(0, 8);
  return cleaned.length > 4 ? `${cleaned.slice(0, 4)}-${cleaned.slice(4)}` : cleaned;
}

export function MappingImportModal({ currentGameId, currentMappingCount, onImported, onClose }) {
  const t2 = useT();
  const tGift = useTGift();
  const lookup = useLookupMappingShare();
  const importShare = useImportMappingShare();
  const addUserGame = useAddUserGame();
  const [step, setStep] = useState("code");
  const [code, setCode] = useState("");
  const [error2, setError] = useState(null);
  const [preview, setPreview] = useState(null);
  const [mode, setMode] = useState("merge");
  const [importedCount, setImportedCount] = useState(0);
  const [importWarning, setImportWarning] = useState(null);
  const [addGameWarning, setAddGameWarning] = useState(false);
  const quietLauncher = useQuietPopups();
  const codeComplete = code.replace(/-/g, "").length === 8;
  const handleLookup = async () => {
    setError(null);
    setAddGameWarning(false);
    try {
      const p = await lookup.mutateAsync(code);
      setPreview(p);
      setStep("preview");
    } catch (err) {
      setError(err instanceof Error ? err.message : t2("Code not found — check it and try again."));
    }
  };
  const handleImport = async () => {
    setError(null);
    try {
      const result = await importShare.mutateAsync({ code, mode });
      if (result.gameId !== currentGameId) {
        try {
          await addUserGame.mutateAsync(result.gameId);
        } catch {
          setAddGameWarning(true);
        }
      }
      setImportedCount(result.mappings.length);
      setImportWarning(result.countryWarning);
      onImported(
        result.gameId,
        result.mappings.map((m2) => m2.id),
      );
      setStep("done");
    } catch (err) {
      setError(err instanceof Error ? err.message : t2("Import failed"));
    }
  };
  const differentGame = preview !== null && preview.gameId !== currentGameId;
  if (quietLauncher) {
    return (
      <QuietImportSheet
        step={step}
        code={code}
        onCodeChange={(raw) => {
          setCode(formatCodeInput(raw));
          setError(null);
        }}
        codeComplete={codeComplete}
        error={error2}
        preview={preview}
        differentGame={differentGame}
        currentMappingCount={currentMappingCount}
        mode={mode}
        onModeChange={setMode}
        importedCount={importedCount}
        importWarning={importWarning}
        addGameWarning={addGameWarning}
        lookupPending={lookup.isPending}
        importPending={importShare.isPending}
        onLookup={() => void handleLookup()}
        onImport={() => void handleImport()}
        onBack={() => {
          setAddGameWarning(false);
          setStep("code");
        }}
        onClose={onClose}
      />
    );
  }
  return (
    <div className="modal-overlay" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal-container mapping-share-modal">
        <div className="modal-header">
          <div className="modal-title">{t2("Import a friend's setup")}</div>
          <button type="button" className="modal-close" onClick={onClose}>
            ✕
          </button>
        </div>
        {step === "code" && (
          <div className="modal-body">
            <input
              className="mapping-import-code-input"
              value={code}
              onChange={(e) => {
                setCode(formatCodeInput(e.target.value));
                setError(null);
              }}
              placeholder="XXXX-XXXX"
              maxLength={9}
              autoComplete="off"
              spellCheck={false}
              aria-label={t2("Share code")}
            />
            {error2 && <div className="mapping-share-error">{error2}</div>}
            <div className="mapping-share-actions">
              <button
                type="button"
                className="btn btn--primary"
                onClick={handleLookup}
                disabled={!codeComplete || lookup.isPending}
              >
                {lookup.isPending ? t2("Looking up…") : t2("Look up code")}
              </button>
            </div>
          </div>
        )}
        {step === "preview" && preview && (
          <div className="modal-body">
            <div className="mapping-import-preview">
              <div className="mapping-import-preview-title">{preview.gameName}</div>
              <div className="mapping-import-preview-sub">
                {t2("Shared by {name} · updates live", { name: preview.sharerName })}
              </div>
              <div className="mapping-import-preview-pills">
                <span>{t2("{count} mappings", { count: preview.counts.total })}</span>
                {preview.counts.tiktok > 0 && <span>{t2("{count} TikTok", { count: preview.counts.tiktok })}</span>}
                {preview.counts.youtube > 0 && <span>{t2("{count} YouTube", { count: preview.counts.youtube })}</span>}
                {preview.counts.twitch > 0 && <span>{t2("{count} Twitch", { count: preview.counts.twitch })}</span>}
              </div>
            </div>
            {preview.counts.withAudio > 0 && (
              <div className="mapping-import-callout">
                {t2(
                  "{count} of these mappings have sounds attached. Sounds aren't shared — those mappings import silent.",
                  { count: preview.counts.withAudio },
                )}
              </div>
            )}
            {preview.countryWarning && (
              <div className="mapping-import-callout">
                <strong>
                  {t2("{count} mappings use gifts unavailable in {country}.", {
                    count: preview.countryWarning.unavailableMappingCount,
                    country: preview.countryWarning.marketName,
                  })}
                </strong>{" "}
                {t2("They will import disabled. Choose an available gift before enabling them.")}
                <div>{preview.countryWarning.gifts.map((gift2) => tGift(gift2.name)).join(", ")}</div>
              </div>
            )}
            {differentGame && (
              <div className="mapping-import-callout">
                {t2("This code is for {game} — the mappings import there.", { game: preview.gameName })}
              </div>
            )}
            {preview.isOwn ? (
              <div className="mapping-share-error">{t2("This is your own code — nothing to import.")}</div>
            ) : (
              <>
                <label className={`mapping-import-mode${mode === "replace" ? " mapping-import-mode--selected" : ""}`}>
                  <input
                    type="radio"
                    name="import-mode"
                    checked={mode === "replace"}
                    onChange={() => setMode("replace")}
                  />
                  <span>
                    <span className="mapping-import-mode-title">{t2("Replace my mappings")}</span>
                    <span className="mapping-import-mode-desc">
                      {differentGame
                        ? t2("Removes your existing mappings for {game}.", { game: preview.gameName })
                        : t2("Removes your {count} existing mappings for this game.", { count: currentMappingCount })}
                    </span>
                  </span>
                </label>
                <label className={`mapping-import-mode${mode === "merge" ? " mapping-import-mode--selected" : ""}`}>
                  <input type="radio" name="import-mode" checked={mode === "merge"} onChange={() => setMode("merge")} />
                  <span>
                    <span className="mapping-import-mode-title">{t2("Add alongside mine")}</span>
                    <span className="mapping-import-mode-desc">
                      {t2("Keeps your mappings and adds the imported ones. Watch for doubled-up gifts.")}
                    </span>
                  </span>
                </label>
              </>
            )}
            {error2 && <div className="mapping-share-error">{error2}</div>}
            <div className="mapping-share-actions">
              <button
                type="button"
                className="btn btn--secondary"
                onClick={() => {
                  setAddGameWarning(false);
                  setStep("code");
                }}
              >
                {t2("Back")}
              </button>
              {!preview.isOwn && (
                <button
                  type="button"
                  className="btn btn--primary"
                  onClick={handleImport}
                  disabled={importShare.isPending}
                >
                  {importShare.isPending
                    ? t2("Importing…")
                    : t2("Import {count} mappings", { count: preview.counts.total })}
                </button>
              )}
            </div>
          </div>
        )}
        {step === "done" && (
          <div className="modal-body">
            <div className="mapping-import-done">
              <div className="mapping-import-done-ring">✓</div>
              <h3>{t2("{count} mappings imported", { count: importedCount })}</h3>
              {importWarning ? (
                <p>
                  {t2(
                    "{count} unavailable mappings were imported disabled. Choose a gift available in {country} before enabling them.",
                    {
                      count: importWarning.unavailableMappingCount,
                      country: importWarning.marketName,
                    },
                  )}
                </p>
              ) : (
                <p>{t2("They're live now — if you're mid-stream, gifts trigger the new commands right away.")}</p>
              )}
            </div>
            {addGameWarning && (
              <div className="mapping-import-callout">
                {t2(
                  "The mappings were imported, but the game couldn't be added to your library — add it manually to see them.",
                )}
              </div>
            )}
            <div className="mapping-share-actions">
              <button type="button" className="btn btn--primary" onClick={onClose}>
                {t2("Done")}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
