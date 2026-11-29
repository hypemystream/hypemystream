import { useState, useRef } from "react";
import { UpgradePill } from "../quiet-game/GiftEventsPanel";
import { SoundFields } from "./KindTabs";
import { LikeGoalTextFields } from "./LikeGoalTextFields";
import { LookFields } from "./LookFields";
import {
  useOverlayAccess,
  useOverlayLockCopy,
  useDesignAllowed,
  useOverlaysDark,
  useShownStyle,
  PlanNote,
} from "./access";
import { DESIGN_COPY, TOKEN_LABEL, TOKENS, EFFECTS } from "./goal-words";
import { OvlIcon } from "./icons";
import { insertToken } from "./model";
import { LikeGoalDraw } from "./parts";
import { useT } from "@hms/i18n/react";
import { LIKE_GOAL_DESIGNS, splitLikeGoalTemplate, LIKE_GOAL_LIMITS } from "@hms/stream-overlays";

export function LikeGoalDesignTab({ style, onChange, state, art, onSeeBig, narrow, words }) {
  const t = useT();
  const { access, onUpgrade } = useOverlayAccess();
  const lock = useOverlayLockCopy();
  const allowed = useDesignAllowed("like_goal");
  const dark = useOverlaysDark();
  const shownDesign = useShownStyle("like_goal", style).design;
  const designId = dark ? shownDesign : style.design;
  const designs = dark ? LIKE_GOAL_DESIGNS.filter((design) => allowed(design)) : LIKE_GOAL_DESIGNS;
  const [editing, setEditing] = useState(false);
  const [typed, setTyped] = useState(null);
  const templateText = typed ?? style.template;
  const inputRef = useRef(null);
  const caretRef = useRef(null);
  let offset = 0;
  const parts = splitLikeGoalTemplate(style.template).map((part) => {
    const at = offset;
    offset += part.kind === "token" ? part.token.length + 2 : part.text.length;
    return { ...part, at };
  });
  const addToken = (token) => {
    const { text: text2, caret } = insertToken(templateText, token, editing ? caretRef.current : null);
    if (text2.length > LIKE_GOAL_LIMITS.templateMaxLength) return;
    if (editing) setTyped(text2);
    onChange({ template: text2 });
    caretRef.current = caret;
    if (editing) {
      requestAnimationFrame(() => {
        inputRef.current?.focus();
        inputRef.current?.setSelectionRange(caret, caret);
      });
    }
  };
  return (
    <div className="ovl-sbody" role="tabpanel" aria-label={t("Design")}>
      <PlanNote goal />
      <div className="ovl-fld">
        <div className="ovl-flab">
          {t("Design")} <span className="ovl-fv">{t(DESIGN_COPY[designId].name)}</span>
          {!access.designs && <UpgradePill />}
          <button type="button" className="ovl-fr" onClick={onSeeBig}>
            {t("See them big")}
            <OvlIcon name="right" size={13} />
          </button>
        </div>
        <fieldset className="ovl-dgrid" aria-label={t("Design")}>
          {designs.map((design) => {
            const on = design === designId;
            const locked = !allowed(design);
            return (
              <button
                key={design}
                type="button"
                aria-pressed={on}
                aria-label={locked ? `${t(DESIGN_COPY[design].name)}: ${lock.customise}` : undefined}
                className={`ovl-dt${locked ? " is-locked" : ""}`}
                onClick={() => (locked ? onUpgrade?.() : onChange({ design }))}
              >
                <span className="ovl-dprev" aria-hidden="true">
                  {art && <img src={art} alt="" draggable={false} />}
                  <span className="ovl-mini">
                    <LikeGoalDraw
                      style={{ ...style, design }}
                      state={state}
                      variant="mini"
                      fontSizePx={13}
                      template={narrow ? "{current}" : "{current} / {goal}"}
                      still
                      icon={words.glyph}
                    />
                  </span>
                </span>
                <span className="ovl-dn">
                  {t(DESIGN_COPY[design].name)}
                  <span className="ovl-lvl">{t(DESIGN_COPY[design].level)}</span>
                </span>
                {on && (
                  <span className="ovl-ck" aria-hidden="true">
                    <OvlIcon name="check" size={12} />
                  </span>
                )}
                {locked && (
                  <span className="ovl-ck is-lock" aria-hidden="true">
                    <OvlIcon name="lock" size={11} />
                  </span>
                )}
              </button>
            );
          })}
        </fieldset>
      </div>
      <div className="ovl-fld">
        <div className="ovl-flab">
          {t("Words")} <span className="ovl-fv">{t("Use the tags to drop in your numbers")}</span>
        </div>
        {editing ? (
          <input
            ref={inputRef}
            className="ovl-tpl-input"
            aria-label={t("Words")}
            value={templateText}
            maxLength={LIKE_GOAL_LIMITS.templateMaxLength}
            onFocus={(e) => {
              caretRef.current = e.currentTarget.selectionStart;
            }}
            onSelect={(e) => {
              caretRef.current = e.currentTarget.selectionStart;
            }}
            onChange={(e) => {
              caretRef.current = e.currentTarget.selectionStart;
              const value = e.currentTarget.value;
              setTyped(value);
              if (value.trim()) onChange({ template: value });
            }}
            onBlur={(e) => {
              if (e.relatedTarget instanceof HTMLElement && e.relatedTarget.dataset.ovlToken) return;
              setEditing(false);
              setTyped(null);
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === "Escape") {
                setEditing(false);
                setTyped(null);
              }
            }}
          />
        ) : (
          <button
            type="button"
            className="ovl-tpl"
            aria-label={`${t("Words")}: ${style.template}`}
            onClick={() => {
              setEditing(true);
              caretRef.current = style.template.length;
              requestAnimationFrame(() => {
                const input = inputRef.current;
                if (!input) return;
                input.focus();
                input.setSelectionRange(style.template.length, style.template.length);
              });
            }}
          >
            {parts.map((part) =>
              part.kind === "token" ? (
                <span key={part.at} className="ovl-tk">
                  {part.token === "left"
                    ? words.leftTag
                    : TOKEN_LABEL[part.token]
                      ? t(TOKEN_LABEL[part.token])
                      : part.token}
                </span>
              ) : (
                <span key={part.at} className="ovl-tx">
                  {part.text}
                </span>
              ),
            )}
          </button>
        )}
        <div className="ovl-tokens">
          <span>{t("Add")}</span>
          {TOKENS.map((tok) => (
            <button
              key={tok.token}
              type="button"
              className="ovl-tokbtn"
              data-ovl-token={tok.token}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => addToken(tok.token)}
            >
              <OvlIcon name="plus" size={12} />
              {tok.token === "left" ? words.leftTag : t(tok.label)}
            </button>
          ))}
        </div>
      </div>
      <LookFields look={style} onChange={onChange} colorsHint={t("Bar, then text")} />
      <LikeGoalTextFields style={style} onChange={onChange} design={designId} />
      {!(dark && !access.styling) && (
        <div className="ovl-fld">
          <div className="ovl-flab">
            {t("When a goal is reached")}
            {!access.styling && (
              <span className="ovl-lockic" title={lock.customise}>
                <OvlIcon name="lock" size={12} />
              </span>
            )}
          </div>
          <fieldset className="ovl-cel" aria-label={t("When a goal is reached")}>
            {EFFECTS.map((effect) => (
              <button
                key={effect.id}
                type="button"
                aria-pressed={style.celebrate === effect.id}
                disabled={!access.styling}
                onClick={() => onChange({ celebrate: effect.id })}
              >
                <OvlIcon name={effect.icon} size={14} />
                {t(effect.label)}
              </button>
            ))}
          </fieldset>
        </div>
      )}
      <SoundFields
        hint={t("Plays on your stream each time a goal is reached")}
        sound={style.sound}
        volume={style.volume}
        onChange={onChange}
      />
    </div>
  );
}
