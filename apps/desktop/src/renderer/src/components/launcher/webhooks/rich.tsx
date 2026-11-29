import { createElement, Fragment } from "react";

const MARK = "\0";

export function slots(nodes) {
  return Object.fromEntries(Object.keys(nodes).map((name) => [name, `${MARK}${name}${MARK}`]));
}

export function plain(text) {
  return text.replaceAll("*", "∗").replaceAll(MARK, "");
}

function withNodes(text, nodes) {
  if (!nodes) return [text];
  return text.split(MARK).map((part, i) => (i % 2 === 1 ? (nodes[part] ?? part) : part));
}
export function Rich({ text, nodes }) {
  const parts = text
    .split("**")
    .map((part, i) =>
      i % 2 === 1
        ? createElement("b", null, ...withNodes(part, nodes))
        : createElement(Fragment, null, ...withNodes(part, nodes)),
    );
  return createElement(Fragment, null, ...parts);
}
