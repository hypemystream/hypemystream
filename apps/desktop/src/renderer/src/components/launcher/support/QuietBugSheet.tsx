import { useState, useRef, useId, useEffect, useLayoutEffect, Suspense } from "react";
import { useGames, useUserGames } from "../../../data/games";
import { useBugReportCategories, useSubmitBugReport } from "../../../data/media";
import { useLiveGame } from "../LiveGameContext";
import { Art, posterArt } from "../art";
import { SupIcon } from "./SupIcons";
import { useT } from "@hms/i18n/react";

export const DESCRIPTION_MAX = 2000;
export const SEVERITY_RANK = { fault: 0, warn: 1, info: 2 };

export function toDiagInput(game) {
  const port = game.engineConfig?.port;
  return {
    gameId: game.id,
    name: game.name,
    slug: game.modSlug ?? null,
    engine: game.engine,
    port: typeof port === "number" ? port : null,
    modSlug: game.modSlug ?? null,
    modFileUrl: game.modFileUrl ?? null,
  };
}

export function useAdvisoryText() {
  const t = useT();
  return (code, name) => {
    switch (code) {
      case "mod-not-loading":
        return t(
          "{game} is running and the mod is installed, but it didn't load — usually antivirus or Windows blocking it, or a game update.",
          { game: name },
        );
      case "smart-app-control":
        return t(
          "{game} is running and the mod is installed, but Windows Smart App Control blocked it from loading. Antivirus exclusions don't help: the game's page shows how to turn it off.",
          { game: name },
        );
      case "injection-blocked":
        return t(
          "{game} is running and the mod is installed, but Windows or your antivirus blocked it from loading. Allowing the app through your antivirus usually fixes this.",
          { game: name },
        );
      case "loader-disabled":
        return t(
          "{game}'s mod loader is turned off or was reset (often by a game update). Reinstalling the mod from the game's page should restore it.",
          { game: name },
        );
      case "mod-crashed":
        return t(
          "{game}'s mod loaded but stopped responding — it may have crashed. Restarting the game usually helps.",
          { game: name },
        );
      case "files-damaged":
        return t(
          "Some of {game}'s mod files are missing or changed (often antivirus). Try Repair on the game's page.",
          { game: name },
        );
      case "update-available":
        return t("A mod update is available for {game} — updating may fix this.", { game: name });
      case "game-not-running":
        return t("{game} isn't running. Launch it, then check the connection.", { game: name });
      case "not-installed":
        return t("The mod isn't installed for {game}. Install it from the game's page.", { game: name });
      case "wrong-build":
        return t("A different or outdated build is responding for {game}.", { game: name });
      case "mod-unreachable":
        return t("{game}'s mod isn't responding. Make sure the game is running.", { game: name });
      case "healthy":
        return null;
    }
  };
}

export function advisoriesFrom(diagnostics, text) {
  return (diagnostics?.games ?? [])
    .map((g) => ({
      id: g.gameId,
      severity: g.diagnosis?.severity ?? "info",
      text: text(g.diagnosis?.code ?? "healthy", g.name) ?? "",
    }))
    .filter((a) => a.text.length > 0)
    .sort((a, b) => (SEVERITY_RANK[a.severity] ?? 9) - (SEVERITY_RANK[b.severity] ?? 9));
}

export function GamePicker({ games, selectedIds, liveGameId, onToggleGame, onNoGame }) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const wrapRef = useRef(null);
  const listId = useId();
  const selected = games.filter((game) => selectedIds.includes(game.id));
  const first = selected[0] ?? null;
  useEffect(() => {
    if (!open) return;
    const onDown = (e) => {
      if (!wrapRef.current?.contains(e.target)) setOpen(false);
    };
    window.addEventListener("mousedown", onDown);
    return () => window.removeEventListener("mousedown", onDown);
  }, [open]);
  return (
    <div className="qbr-gwrap" ref={wrapRef} data-open={open ? "" : undefined}>
      <button
        type="button"
        className="qbr-gsel"
        aria-expanded={open}
        aria-controls={listId}
        onClick={() => setOpen((value) => !value)}
        onKeyDown={(e) => {
          if (e.key === "Escape" && open) {
            e.preventDefault();
            e.stopPropagation();
            setOpen(false);
          }
        }}
      >
        {first ? (
          <Art src={posterArt(first)} name={first.name} className="qbr-gart" />
        ) : (
          <span className="qbr-gart qbr-gnone">
            <SupIcon name="x" />
          </span>
        )}
        <span className="qbr-gn">
          <b>
            {first
              ? selected.length > 1
                ? t("{game} + {count} more", { game: first.name, count: selected.length - 1 })
                : first.name
              : t("Not about a game")}
          </b>
          <span>{first ? t("Can attach diagnostics") : t("No diagnostics")}</span>
        </span>
        {first && first.id === liveGameId && selected.length === 1 && (
          <span className="qbr-now">
            <i />
            {t("Playing now")}
          </span>
        )}
        <SupIcon name="down" className="qbr-gcv" />
      </button>
      {open && (
        <div
          className="qbr-glist"
          id={listId}
          onKeyDown={(e) => {
            if (e.key === "Escape") {
              e.preventDefault();
              e.stopPropagation();
              setOpen(false);
            }
          }}
        >
          <button
            type="button"
            className={`qbr-gopt qbr-gopt--none${selected.length === 0 ? " is-on" : ""}`}
            onClick={() => {
              onNoGame();
              setOpen(false);
            }}
          >
            <span className="qbr-gart qbr-gnone">
              <SupIcon name="x" />
            </span>
            <span className="qbr-gn">
              <b>{t("Not about a game")}</b>
              <span>{t("Sends without diagnostics")}</span>
            </span>
            {selected.length === 0 && <SupIcon name="check" className="qbr-gck" />}
          </button>
          <fieldset className="qbr-gset">
            <legend>{t("Your games (pick one or more)")}</legend>
            {games.map((game) => {
              const on = selectedIds.includes(game.id);
              return (
                <label key={game.id} className={`qbr-gopt${on ? " is-on" : ""}`}>
                  <input type="checkbox" checked={on} onChange={() => onToggleGame(game.id)} />
                  <Art src={posterArt(game)} name={game.name} className="qbr-gart" />
                  <span className="qbr-gn">
                    <b>{game.name}</b>
                    {game.id === liveGameId && <span className="qbr-gnow">{t("Playing now")}</span>}
                  </span>
                  <span className="qbr-gbox" aria-hidden="true">
                    {on && <SupIcon name="check" />}
                  </span>
                </label>
              );
            })}
          </fieldset>
        </div>
      )}
    </div>
  );
}

export function BugSheetPanel(props) {
  const t = useT();
  const {
    step,
    games,
    selectedIds,
    categories,
    loadingCategories,
    category,
    onCategory,
    description,
    onDescription,
    error,
    collecting,
    sending,
    diagnostics,
    advisories,
    sentWithDiagnostics,
  } = props;
  const descId = useId();
  const selected = games.filter((game) => selectedIds.includes(game.id));
  const withGame = selected.length > 0;
  const showSteps = withGame || step !== "describe" || sentWithDiagnostics;
  const categoryLabel = categories.find((c) => c.value === category)?.label ?? category;
  const canContinue = !collecting && !sending && (description.trim().length > 0 || withGame);
  const stepState = (n) => {
    if (n === 1) return step === "describe" ? "on" : "dn";
    if (step === "consent") return "on";
    if (step === "thanks" && sentWithDiagnostics) return "dn";
    return "";
  };
  return (
    <>
      <div className="qbr-hd">
        <span className="qbr-dico">
          <SupIcon name="bug" />
        </span>
        <div className="qbr-hdt">
          <h2>{t("Report a game bug")}</h2>
          <p>{t("Goes straight to the team. Bug reports don't get a reply, so for help, message the team.")}</p>
          {showSteps && (
            <div className="qbr-steps">
              {[1, 2].map((n) => {
                const state = stepState(n);
                return (
                  <span key={n} className="qbr-stepwrap">
                    {n === 2 && <span className="qbr-sl" />}
                    <span className={`qbr-sn${state ? ` is-${state}` : ""}`}>
                      <i>{state === "dn" ? <SupIcon name="check" /> : n}</i>
                      {n === 1 ? t("Describe") : t("Diagnostics")}
                    </span>
                  </span>
                );
              })}
            </div>
          )}
        </div>
        <button type="button" className="qbr-xb" onClick={props.onCancel} aria-label={t("Close")}>
          <SupIcon name="x" />
        </button>
      </div>
      {step === "describe" && (
        <>
          <div className="qbr-body">
            {games.length > 0 && (
              <div>
                <div className="qbr-bl">{t("Which game?")}</div>
                <GamePicker
                  games={games}
                  selectedIds={selectedIds}
                  liveGameId={props.liveGameId}
                  onToggleGame={props.onToggleGame}
                  onNoGame={props.onNoGame}
                />
                {withGame && (
                  <div className="qbr-note">
                    <SupIcon name="info" />
                    {t('Pick "Not about a game" in the list to skip diagnostics.')}
                  </div>
                )}
              </div>
            )}
            <fieldset className="qbr-catset">
              <legend className="qbr-bl">{t("What kind of problem?")}</legend>
              <div className="qbr-cats">
                {loadingCategories ? (
                  <span className="qbr-loading">{t("Loading categories…")}</span>
                ) : (
                  categories.map((cat) => (
                    <label key={cat.value} className={`qbr-cat${category === cat.value ? " is-on" : ""}`}>
                      <input
                        type="radio"
                        name="qbr-category"
                        value={cat.value}
                        checked={category === cat.value}
                        onChange={() => onCategory(cat.value)}
                      />
                      {category === cat.value && <SupIcon name="check" />}
                      {cat.label}
                    </label>
                  ))
                )}
              </div>
            </fieldset>
            <div className="qbr-desc">
              <label className="qbr-bl" htmlFor={descId}>
                {t("What happened?")}
                {withGame && <small>{t("optional with a game")}</small>}
                <span className="qbr-cc qbr-num">
                  {description.length}
                  {" / "}
                  {DESCRIPTION_MAX}
                </span>
              </label>
              <div className="qbr-tbox">
                <textarea
                  id={descId}
                  value={description}
                  maxLength={DESCRIPTION_MAX}
                  placeholder={t("Describe what happened and how to reproduce it...")}
                  onChange={(e) => onDescription(e.target.value)}
                />
              </div>
            </div>
            {error && (
              <div className="qbr-err" role="alert">
                <SupIcon name="info" />
                {error}
              </div>
            )}
          </div>
          <div className="qbr-foot">
            {withGame && <span className="qbr-st2">{t("Step 1 of 2")}</span>}
            <span className="qbr-sp" />
            <button type="button" className="qbr-btn qbr-btn--ghost" onClick={props.onCancel}>
              {t("Cancel")}
            </button>
            <button
              type="button"
              className="qbr-btn qbr-btn--pri qbr-btn--lg"
              onClick={props.onContinue}
              disabled={!canContinue}
            >
              {collecting ? (
                t("Gathering info...")
              ) : sending ? (
                t("Sending...")
              ) : withGame ? (
                <>
                  {t("Continue")}
                  <SupIcon name="right" />
                </>
              ) : (
                <>
                  <SupIcon name="send" />
                  {t("Send report")}
                </>
              )}
            </button>
          </div>
        </>
      )}
      {step === "consent" && (
        <>
          <div className="qbr-body">
            {advisories.length > 0 && (
              <div className="qbr-found">
                <SupIcon name="info" />
                <div>
                  <b>{t("What we found")}</b>
                  {advisories.map((a) => (
                    <span key={a.id} className={`qbr-adv is-${a.severity}`}>
                      {a.text}
                    </span>
                  ))}
                </div>
              </div>
            )}
            <div>
              <div className="qbr-bl">{t("Attach diagnostics?")}</div>
              {diagnostics ? (
                <div className="qbr-inc">
                  <div className="qbr-ih">
                    {selected[0] && <Art src={posterArt(selected[0])} name={selected[0].name} className="qbr-iart" />}
                    <div>
                      <b>{selected.map((game) => game.name).join(", ")}</b>
                      <span>{t("Helps the team see what went wrong")}</span>
                    </div>
                  </div>
                  <ul>
                    {[
                      t("Your app version"),
                      t("The game's install folder"),
                      t("Whether the mod is running"),
                      t("Recent error logs"),
                    ].map((item) => (
                      <li key={item}>
                        <SupIcon name="check" />
                        {item}
                      </li>
                    ))}
                  </ul>
                </div>
              ) : (
                <p className="qbr-nodiag">
                  {t("We couldn't gather diagnostics this time — you can still send your report.")}
                </p>
              )}
            </div>
            {diagnostics && (
              <div className="qbr-priv">
                <SupIcon name="lock" />
                <span>{t("Nothing is sent until you choose.")}</span>
              </div>
            )}
            {error && (
              <div className="qbr-err" role="alert">
                <SupIcon name="info" />
                {error}
              </div>
            )}
          </div>
          <div className="qbr-foot">
            <button
              type="button"
              className="qbr-btn qbr-btn--ghost qbr-bk"
              onClick={props.onBack}
              aria-label={t("Back")}
              title={t("Back")}
            >
              <SupIcon name="left" />
            </button>
            <span className="qbr-sp" />
            <button
              type="button"
              className={`qbr-btn qbr-btn--lg ${diagnostics ? "qbr-btn--sec" : "qbr-btn--pri"}`}
              disabled={sending}
              onClick={() => props.onSend(false)}
            >
              {diagnostics ? t("Send without") : sending ? t("Sending...") : t("Send report")}
            </button>
            {diagnostics && (
              <button
                type="button"
                className="qbr-btn qbr-btn--pri qbr-btn--lg"
                disabled={sending}
                onClick={() => props.onSend(true)}
              >
                <SupIcon name="send" />
                {sending ? t("Sending...") : t("Send with diagnostics")}
              </button>
            )}
          </div>
        </>
      )}
      {step === "thanks" && (
        <>
          <div className="qbr-thx">
            <span className="qbr-ok">
              <SupIcon name="check" />
            </span>
            <h3>{t("Thanks for the report!")}</h3>
            <p>{t("It's with the team. Bug reports don't get a reply here. If you'd like one, message the team.")}</p>
            <span className="qbr-sum">
              {selected[0] && <Art src={posterArt(selected[0])} name={selected[0].name} className="qbr-sart" />}
              <span>
                <b>{categoryLabel}</b>
                {selected.length > 0 && ` · ${selected.map((game) => game.name).join(", ")}`}
                {selected.length > 0 && ` · ${sentWithDiagnostics ? t("with diagnostics") : t("without diagnostics")}`}
              </span>
            </span>
          </div>
          <div className="qbr-foot">
            {props.onMessageTeam && (
              <button type="button" className="qbr-btn qbr-btn--sec qbr-btn--lg" onClick={props.onMessageTeam}>
                <SupIcon name="chat" />
                {t("Message the team")}
              </button>
            )}
            <span className="qbr-sp" />
            <button type="button" className="qbr-btn qbr-btn--pri qbr-btn--lg" onClick={props.onDone}>
              {t("Done")}
            </button>
          </div>
        </>
      )}
    </>
  );
}

export function BugSheetDialog({ onClose, children }) {
  const t = useT();
  const ref = useRef(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  const [top, setTop] = useState(74);
  useLayoutEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    const opener = document.activeElement;
    const bar = document.querySelector(".ql-topbar");
    if (bar) setTop(Math.round(bar.getBoundingClientRect().bottom) + 10);
    if (!dialog.open && typeof dialog.showModal === "function") dialog.showModal();
    const onBackdrop = (e) => {
      if (e.target !== dialog) return;
      const r = dialog.getBoundingClientRect();
      if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) onCloseRef.current();
    };
    dialog.addEventListener("click", onBackdrop);
    return () => {
      dialog.removeEventListener("click", onBackdrop);
      if (dialog.open) dialog.close();
      if (opener?.isConnected) opener.focus();
    };
  }, []);
  return (
    <dialog
      ref={ref}
      className="qbr-sheet"
      aria-label={t("Report a game bug")}
      style={{ top, maxHeight: `calc(100vh - ${top}px - 16px)` }}
      onCancel={(e) => {
        e.preventDefault();
        onCloseRef.current();
      }}
    >
      {children}
    </dialog>
  );
}

export function SheetContent({ source, activeGameId, onClose, onMessageTeam }) {
  const t = useT();
  const { data: categories, isLoading: loadingCategories } = useBugReportCategories();
  const { data: games } = useGames();
  const { data: userGames } = useUserGames();
  const { liveGame } = useLiveGame();
  const submit = useSubmitBugReport();
  const advisoryText = useAdvisoryText();
  const byId = new Map(games.map((g) => [g.id, g]));
  const libraryGames = userGames.map((ug) => byId.get(ug.gameId)).filter((g) => Boolean(g));
  const effectiveCategories = categories ?? [];
  const [category, setCategory] = useState(effectiveCategories[0]?.value ?? "");
  useEffect(() => {
    if (!category && effectiveCategories.length > 0) setCategory(effectiveCategories[0].value);
  }, [category, effectiveCategories]);
  const [description, setDescription] = useState("");
  const [selectedIds, setSelectedIds] = useState(() => {
    const preferred = [activeGameId, liveGame?.id].find((id) => id && libraryGames.some((g) => g.id === id));
    return preferred ? [preferred] : [];
  });
  const [step, setStep] = useState("describe");
  const [diagnostics, setDiagnostics] = useState(null);
  const [collecting, setCollecting] = useState(false);
  const [sentWith, setSentWith] = useState(false);
  const [error, setError] = useState(null);
  const selectedGames = libraryGames.filter((g) => selectedIds.includes(g.id));
  const doSubmit = async (withDiagnostics) => {
    setError(null);
    try {
      await submit.mutateAsync({
        description: description.trim(),
        category,
        source,
        diagnostics: withDiagnostics ? (diagnostics ?? undefined) : undefined,
      });
      setSentWith(withDiagnostics && diagnostics !== null);
      setStep("thanks");
    } catch (err) {
      setError(err instanceof Error ? err.message : t("Submit failed"));
    }
  };
  const onContinue = async () => {
    if (!description.trim() && selectedGames.length === 0) {
      setError(t("Add a description, or pick the game this is about."));
      return;
    }
    if (selectedGames.length === 0) {
      await doSubmit(false);
      return;
    }
    setError(null);
    setCollecting(true);
    try {
      const res = await window.api.collectDiagnostics(selectedGames.map(toDiagInput));
      setDiagnostics(res.ok ? res.data : null);
    } catch {
      setDiagnostics(null);
    } finally {
      setCollecting(false);
      setStep("consent");
    }
  };
  return (
    <BugSheetPanel
      step={step}
      games={libraryGames}
      selectedIds={selectedIds}
      liveGameId={liveGame?.id ?? null}
      onToggleGame={(id) =>
        setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]))
      }
      onNoGame={() => setSelectedIds([])}
      categories={effectiveCategories}
      loadingCategories={loadingCategories}
      category={category}
      onCategory={setCategory}
      description={description}
      onDescription={(value) => {
        setDescription(value);
        if (error) setError(null);
      }}
      error={error}
      collecting={collecting}
      sending={submit.isPending}
      diagnostics={diagnostics}
      advisories={advisoriesFrom(diagnostics, advisoryText)}
      sentWithDiagnostics={sentWith}
      onContinue={() => void onContinue()}
      onCancel={onClose}
      onBack={() => {
        setError(null);
        setStep("describe");
      }}
      onSend={(withDiagnostics) => void doSubmit(withDiagnostics)}
      onMessageTeam={onMessageTeam}
      onDone={onClose}
    />
  );
}

export function QuietBugSheet({ source, activeGameId, onClose, onMessageTeam }) {
  const t = useT();
  return (
    <BugSheetDialog onClose={onClose}>
      <Suspense fallback={<div className="qbr-loadingbox">{t("Loading…")}</div>}>
        <SheetContent source={source} activeGameId={activeGameId} onClose={onClose} onMessageTeam={onMessageTeam} />
      </Suspense>
    </BugSheetDialog>
  );
}
