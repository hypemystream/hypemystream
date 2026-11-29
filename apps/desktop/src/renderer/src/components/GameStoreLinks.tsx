import { capabilitiesForEngine } from "../../../shared/game-connection-types";
import { resolveStoreLinks, STORE_LINK_KEYS } from "@hms/game-manifest";
import { useT } from "@hms/i18n/react";

export function GameStoreLinks({ game: game2 }) {
  const t2 = useT();
  const links = resolveStoreLinks(game2);
  const stores = STORE_LINK_KEYS.filter((key) => links[key]);
  if (stores.length === 0) return null;
  const labels = { steam: "Steam", epic: "Epic Games", xbox: "Xbox", website: t2("Official website") };
  const label2 = capabilitiesForEngine(game2.engine)?.steamOnly ? t2("Steam version only") : t2("Where to buy");
  return (
    <nav className="game-store-links" aria-label={label2}>
      <span className="game-store-links-label">{label2}</span>
      <div className="game-store-links-buttons">
        {stores.map((store) => (
          <a key={store} href={links[store]} target="_blank" rel="noopener noreferrer">
            {labels[store]} <span aria-hidden="true">↗</span>
          </a>
        ))}
      </div>
    </nav>
  );
}
