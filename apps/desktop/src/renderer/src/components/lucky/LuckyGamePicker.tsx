import { useState, useRef, useEffect } from "react";
import { useT } from "@hms/i18n/react";

function GameIcon({ game }) {
  return game.iconUrl ? (
    <img className="lucky-game-icon" src={game.iconUrl} alt="" loading="lazy" decoding="async" />
  ) : (
    <span className="lucky-game-icon lucky-game-icon--blank" aria-hidden="true">
      {game.name.slice(0, 1)}
    </span>
  );
}

export function LuckyGamePicker({ games, value, onChange, liveGameId, profileGameIds }) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const rootRef = useRef(null);
  const selected = games.find((game) => game.id === value) ?? null;
  useEffect(() => {
    if (!open) return;
    const onPointer = (e) => {
      if (rootRef.current && !rootRef.current.contains(e.target)) setOpen(false);
    };
    const onKey = (e) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);
  if (games.length === 0) {
    return <p className="lucky-empty-note">{t("Add a supported game to your library to build a profile.")}</p>;
  }
  return (
    <div className="lucky-game-picker" ref={rootRef}>
      <button
        type="button"
        className="lucky-game-picker__button"
        aria-haspopup="true"
        aria-expanded={open}
        aria-label={t("Profile game: {game}", { game: selected?.name ?? "" })}
        onClick={() => setOpen((current) => !current)}
      >
        {selected ? <GameIcon game={selected} /> : null}
        <span className="lucky-game-picker__name">{selected?.name ?? t("Choose a game")}</span>
        {selected && selected.id === liveGameId && <span className="lucky-live-pill">{t("Live now")}</span>}
        <svg
          className="lucky-game-picker__chevron"
          width="10"
          height="6"
          viewBox="0 0 10 6"
          fill="none"
          aria-hidden="true"
        >
          <path d="M1 1l4 4 4-4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      </button>
      {open && (
        <div className="lucky-game-picker__menu" aria-label={t("Games in your library")}>
          {games.map((game) => (
            <button
              key={game.id}
              type="button"
              className={`lucky-game-picker__option${game.id === value ? " lucky-game-picker__option--selected" : ""}`}
              data-game-id={game.id}
              aria-current={game.id === value ? "true" : undefined}
              onClick={() => {
                setOpen(false);
                if (game.id !== value) onChange(game.id);
              }}
            >
              <GameIcon game={game} />
              <span className="lucky-game-picker__name">{game.name}</span>
              {profileGameIds.has(game.id) && <span className="lucky-profile-dot" title={t("Has events")} />}
              {game.id === liveGameId && <span className="lucky-live-pill">{t("Live now")}</span>}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
