import { Fragment } from "react";

export function rich(text2, parts2) {
  const out = [];
  let last = 0;
  let n = 0;
  for (const match of text2.matchAll(/\{(\w+)\}/g)) {
    const name2 = match[1];
    if (!(name2 in parts2)) continue;
    const at = match.index ?? 0;
    if (at > last) out.push(text2.slice(last, at));
    out.push(<Fragment key={`slot-${n++}`}>{parts2[name2]}</Fragment>);
    last = at + match[0].length;
  }
  if (last < text2.length) out.push(text2.slice(last));
  return <>{out}</>;
}
