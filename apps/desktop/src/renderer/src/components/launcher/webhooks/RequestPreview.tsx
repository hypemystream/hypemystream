import { createElement, Fragment, useMemo } from "react";
import { notify } from "../../../lib/toast";
import { Rich } from "../banner-editor/text";
import { copyText } from "../system/runtime";
import { WhIcon } from "./WhIcons";
import {
  SAMPLE_VIEWER,
  TEST_VIEWER,
  livePayload,
  testPayload,
  requestUrl,
  applyUrlTokens,
  splitUrlTokens,
  TOKEN_NAMES,
} from "./model";
import { slots } from "./rich";
import { useT } from "@hms/i18n/react";

const JSON_NULL = "null";
function breakable(text) {
  const pieces = text.split(/(?<=[/?&])/);
  const children = [];
  for (const piece of pieces) {
    if (children.length > 0) children.push(createElement("wbr"));
    children.push(piece);
  }
  return createElement(Fragment, null, ...children);
}
function literal(value) {
  if (value === null) return <span className="wh-jn">{JSON_NULL}</span>;
  if (typeof value === "number" || typeof value === "boolean") return <span className="wh-jn">{String(value)}</span>;
  return <span className="wh-js">{JSON.stringify(value)}</span>;
}

export function RequestPreview({ url, method, trigger, gift, mode, hidden = false, footnote = true }) {
  const t = useT();
  const now = useMemo(() => Date.now(), []);
  const viewer = mode === "live" ? SAMPLE_VIEWER : TEST_VIEWER;
  const fields2 = mode === "live" ? livePayload(trigger, gift, now) : testPayload(trigger, now);
  const template = url.trim();
  const finalUrl = requestUrl(template, method, viewer, fields2);
  const filled = applyUrlTokens(template, viewer);
  const query = new URLSearchParams(
    fields2.flatMap((f) => (f.value === null ? [] : [[f.key, String(f.value)]])),
  ).toString();
  const composed = method === "GET" ? `${filled}${filled.includes("?") ? "&" : "?"}${query}` : filled;
  const exact = composed === finalUrl;
  const uses = new Set(splitUrlTokens(template).flatMap((p) => (p.token ? [p.token] : [])));
  const address = () => {
    if (hidden) return <span className="wh-hid">{t("Address hidden while you're LIVE")}</span>;
    if (!template) return <span className="wh-hid">{t("Add an address")}</span>;
    if (!exact) return breakable(finalUrl ?? filled);
    const parts = splitUrlTokens(template);
    return (
      <>
        {parts.map((p) => {
          if (p.token) {
            const value = applyUrlTokens(p.text, viewer);
            return (
              <span key={p.at} className="wh-tk">
                {value || " "}
              </span>
            );
          }
          const scheme = p.at === 0 ? /^https?:\/\//i.exec(p.text)?.[0] : undefined;
          return (
            <Fragment key={p.at}>
              {scheme && <span className="wh-dim">{scheme}</span>}
              {breakable(scheme ? p.text.slice(scheme.length) : p.text)}
            </Fragment>
          );
        })}
        {method === "GET" && <span className="wh-q">{breakable(`${filled.includes("?") ? "&" : "?"}${query}`)}</span>}
      </>
    );
  };
  return (
    <div className="wh-req">
      <div className="wh-rline">
        <span className="wh-rmeth">{method}</span>
        <span className="wh-ru">
          <code>{address()}</code>
          {!hidden && uses.has("nickname") && (
            <small>
              <Rich text={t("spaces become {code}", slots({ code: true }))} nodes={{ code: <b>%20</b> }} />
            </small>
          )}
        </span>
      </div>
      {method === "POST" ? (
        <div className="wh-ann">
          <div className="wh-br">
            <span>{"{"}</span>
          </div>
          {fields2.map((f, i) => (
            <div key={f.key}>
              <span className="wh-ind">
                <span className="wh-jk">{JSON.stringify(f.key)}</span>
                {": "}
                {literal(f.value)}
                {i < fields2.length - 1 ? "," : ""}
              </span>
              <i>{t(f.note)}</i>
            </div>
          ))}
          <div className="wh-br">
            <span>{"}"}</span>
          </div>
        </div>
      ) : (
        <div className="wh-ann">
          <p className="wh-annh">{t("No body: the details ride in the address.")}</p>
          {fields2
            .filter((f) => f.value !== null)
            .map((f) => (
              <div key={f.key}>
                <span>
                  <span className="wh-jk">{f.key}</span>=<span className="wh-js">{String(f.value)}</span>
                </span>
                <i>{t(f.note)}</i>
              </div>
            ))}
        </div>
      )}
      {footnote && (
        <div className="wh-dev">
          <span className="wh-dt">{t("For developers")}</span>
          <span>
            {mode === "live" ? (
              <Rich
                text={t("No answer? We retry twice. Repeats carry the same {header} header.", slots({ header: true }))}
                nodes={{ header: <code>x-hypemystream-delivery-id</code> }}
              />
            ) : (
              t("A test is sent once, with no retries and no delivery id.")
            )}
          </span>
        </div>
      )}
    </div>
  );
}

export function FillIns({ platformName, compact = false }) {
  const t = useT();
  const copy = (token) => {
    const text = `{${token}}`;
    void copyText(text).then((ok) => {
      if (ok) notify.success(t("Copied {token}", { token: text }));
    });
  };
  const what = {
    nickname: <Rich text={t("Their display name · **{name}**", { name: SAMPLE_VIEWER.nickname })} />,
    username: (
      <Rich
        text={t("Their {platform} handle · **{handle}**", { platform: platformName, handle: SAMPLE_VIEWER.username })}
      />
    ),
    userPicture: t("A link to their profile picture"),
  };
  const short = {
    nickname: t("name"),
    username: t("handle"),
    userPicture: t("picture"),
  };
  return (
    <ul className={`wh-fills${compact ? " is-compact" : ""}`} aria-label={t("Fill-ins for your address")}>
      {TOKEN_NAMES.map((token) => (
        <li key={token} className="wh-fill">
          <button
            type="button"
            className="wh-fcode"
            onClick={() => copy(token)}
            aria-label={t("Copy {token}", { token })}
          >
            <code>{`{${token}}`}</code>
            <span className="wh-fnm">{short[token]}</span>
          </button>
          <span className="wh-fwhat">{what[token]}</span>
          <button
            type="button"
            className="wh-ib wh-fcopy"
            onClick={() => copy(token)}
            aria-label={t("Copy {token}", { token })}
            tabIndex={-1}
          >
            <WhIcon name="copy" size={15} />
          </button>
        </li>
      ))}
    </ul>
  );
}
