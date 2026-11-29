import { useState } from "react";
import { initial } from "../art";

function viewerHue(name2) {
  let hash = 0;
  for (const ch of name2) hash = (hash * 31 + (ch.codePointAt(0) ?? 0)) % 360;
  return hash;
}

export function ViewerAvatar({ name: name2, src, className, tinted }) {
  const [failedSrc, setFailedSrc] = useState(null);
  const [loadedSrc, setLoadedSrc] = useState(null);
  const picture2 = src && failedSrc !== src ? src : null;
  const shown = picture2 !== null && loadedSrc === picture2;
  return (
    <span
      className={`${className}${tinted ? " va-tint" : ""}${shown ? " has-img" : ""}`}
      style={tinted ? { "--va-h": viewerHue(name2) } : undefined}
      aria-hidden="true"
    >
      <span className="va-tx">{initial(name2)}</span>
      {picture2 && (
        <img
          key={picture2}
          className="va-img"
          src={picture2}
          alt=""
          draggable={false}
          referrerPolicy="no-referrer"
          onLoad={() => setLoadedSrc(picture2)}
          onError={() => setFailedSrc(picture2)}
        />
      )}
    </span>
  );
}
