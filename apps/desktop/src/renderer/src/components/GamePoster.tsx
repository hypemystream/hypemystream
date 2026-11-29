import { useState } from "react";
import { retryImageOnce } from "../lib/asset-resilience";

export function GamePoster({ game: game2 }) {
  const [failed, setFailed] = useState([]);
  const [landscape, setLandscape] = useState([]);
  const poster = game2.posterUrl && !failed.includes(game2.posterUrl) ? game2.posterUrl : null;
  const legacy = game2.bannerUrl && !failed.includes(game2.bannerUrl) ? game2.bannerUrl : null;
  const icon = game2.iconUrl && !failed.includes(game2.iconUrl) ? game2.iconUrl : null;
  const source = poster ?? legacy ?? icon;
  return (
    <div className={`catalog-poster${poster && !landscape.includes(poster) ? "" : " catalog-poster--legacy"}`}>
      {source && (!poster || landscape.includes(poster)) && (
        <img src={source} alt="" className="catalog-poster-blur" aria-hidden="true" />
      )}
      {source ? (
        <img
          key={source}
          src={source}
          alt=""
          loading="lazy"
          onLoad={(event2) => {
            const image = event2.currentTarget;
            if (poster && image.naturalWidth / image.naturalHeight > 0.9)
              setLandscape((previous) => (previous.includes(poster) ? previous : [...previous, poster]));
          }}
          className={`catalog-poster-image${!poster && !legacy ? " catalog-poster-image--icon" : ""}`}
          onError={(event2) => {
            if (event2.currentTarget.dataset.cbRetried === "1") setFailed((previous) => [...previous, source]);
            else retryImageOnce(event2.currentTarget);
          }}
        />
      ) : (
        <span className="catalog-poster-placeholder" aria-hidden="true">
          {game2.name.charAt(0)}
        </span>
      )}
    </div>
  );
}
