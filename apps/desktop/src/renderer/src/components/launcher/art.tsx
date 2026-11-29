import { useState } from "react";
import { retryImageOnce } from "../../lib/asset-resilience";

export function initial(name2) {
  return (Array.from(name2.trim())[0] ?? "?").toUpperCase();
}

export function squareArt(game2) {
  return game2.iconUrl ?? game2.posterUrl ?? game2.bannerUrl;
}

export function posterArt(game2) {
  return game2.posterUrl ?? game2.bannerUrl ?? game2.iconUrl;
}

export function Art({ src, name: name2, className }) {
  const [failedSrc, setFailedSrc] = useState(null);
  if (!src || failedSrc === src) {
    return (
      <span className={`qh-art-empty ${className ?? ""}`} aria-hidden="true">
        {initial(name2)}
      </span>
    );
  }
  return (
    <img
      key={src}
      className={className}
      src={src}
      alt=""
      draggable={false}
      onError={(e) => {
        if (e.currentTarget.dataset.cbRetried === "1") setFailedSrc(src);
        else retryImageOnce(e.currentTarget);
      }}
    />
  );
}
