import { createElement, Fragment } from "react";

const MARK = "\0";

export function slotParams(nodes) {
  return Object.fromEntries(Object.keys(nodes).map((name2) => [name2, `${MARK}${name2}${MARK}`]));
}

export function withSlots(translated, nodes) {
  const parts2 = translated.split(MARK).map((part, i) => (i % 2 === 1 ? (nodes[part] ?? part) : part));
  return createElement(Fragment, null, ...parts2);
}
