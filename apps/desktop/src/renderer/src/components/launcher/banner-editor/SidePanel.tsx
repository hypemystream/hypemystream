import { useState } from "react";
import { CardEditor } from "./CardEditor";
import { LookPanel } from "./LookPanel";
import { BneIcon, BannerTarget } from "./icons";
import { useT } from "@hms/i18n/react";

function MaskedLink({ masked, label }) {
  const match = /^(.*?)(•+)$/u.exec(masked);
  const host = match ? match[1] : "";
  const dots = match ? match[2].slice(0, 8) : masked;
  return (
    <code aria-label={label} title={masked}>
      {host ? <span className="bne-slink-host">{host}</span> : null}
      <span className="bne-slink-dots">{dots}</span>
    </code>
  );
}
function StreamCard({ link, game, busy, onOpenSheet }) {
  const t = useT();
  const copyLabel =
    link.copyStatus === "copied" ? t("Copied") : link.copyStatus === "error" ? t("Copy failed") : t("Copy link");
  return (
    <section className={`bne-pnl bne-scard${busy ? " is-busy" : ""}`} aria-label={t("On your stream")}>
      <div className="bne-sct">
        <b>{t("On your stream")}</b>
        <button
          type="button"
          className="bne-how"
          title={t("How to add it in OBS or TikTok LIVE Studio")}
          onClick={onOpenSheet}
        >
          {t("How to add it")}
          <BneIcon name="right" />
        </button>
      </div>
      <div className="bne-slink">
        <BneIcon name="lock" />
        <MaskedLink masked={link.maskedUrl} label={t("Your private banner link, hidden")} />
        <button
          type="button"
          className="bne-btn bne-btn--sec bne-btn--sm"
          title={t("Copying also switches the banner to this game")}
          disabled={!link.available}
          onClick={() => void link.copy()}
        >
          <BneIcon name={link.copyStatus === "copied" ? "check" : "copy"} />
          <span aria-live="polite">{copyLabel}</span>
        </button>
      </div>
      <div className="bne-snow">
        <span className={`bne-dot${link.activeGameId === game.id ? " is-on" : ""}`} aria-hidden="true" />
        <span>
          <BannerTarget link={link} gameId={game.id} gameName={game.name} />
        </span>
      </div>
    </section>
  );
}

export function BannerSidePanel({
  game,
  model,
  link,
  selected,
  selectedIndex,
  onSelectCard,
  onOpenSheet,
  onPreviewStyle,
  onTryEffect,
}) {
  const [tuneOpen, setTuneOpen] = useState(false);
  const select = (id) => {
    const leaving = selected?.id;
    onSelectCard(id);
    if (id === null && leaving) {
      requestAnimationFrame(() => {
        const grip = document.querySelector(`[data-grip="${CSS.escape(leaving)}"]`);
        grip?.parentElement?.querySelector(".bne-pick")?.focus();
      });
    }
  };
  return (
    <>
      {selected ? (
        <CardEditor model={model} card={selected} index={selectedIndex} onSelectCard={select} />
      ) : (
        <LookPanel
          model={model}
          onPreview={onPreviewStyle}
          tuneOpen={tuneOpen}
          onTune={setTuneOpen}
          onTryEffect={onTryEffect}
        />
      )}
      <StreamCard link={link} game={game} busy={Boolean(selected) || tuneOpen} onOpenSheet={onOpenSheet} />
    </>
  );
}
