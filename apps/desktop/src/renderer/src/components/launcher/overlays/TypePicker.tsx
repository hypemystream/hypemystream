import { useState, useEffect, useRef } from "react";
import { QuietSheet, SheetHeader, SheetBody } from "../popups/QuietSheet";
import { FitBox, OverlayDraw } from "./FitBox";
import { useDesignAllowed, useOverlayLockCopy, useOverlaysDark, useOverlayAccess } from "./access";
import { OVERLAY_CATALOG, POPULAR_TYPES, OVERLAY_GROUPS } from "./catalog";
import { DESIGN_COPY } from "./goal-words";
import { OvlIcon } from "./icons";
import { KIND_DESIGNS, kindFamily, sampleKindState } from "./kinds-model";
import { previewState } from "./model";
import { useT } from "@hms/i18n/react";
import {
  LIKE_GOAL_DESIGNS,
  isGoalOverlayType,
  STREAM_OVERLAY_REGISTRY,
  isStreamOverlayType,
  isStreamOverlayTypeIncluded,
} from "@hms/stream-overlays";

const GIFTS = { small: { name: "Rose", image: null, value: 1 }, big: { name: "Galaxy", image: null, value: 1000 } };
const IDLE_MS = 2800;
const STAGGER_MS = 190;
const HOVER_MS = 1100;
const GOAL_DESIGNS = LIKE_GOAL_DESIGNS.map((id) => ({ id, ...DESIGN_COPY[id] }));
function designsOf(type) {
  return isGoalOverlayType(type) ? GOAL_DESIGNS : KIND_DESIGNS[kindFamily(type)];
}
function useTicker(ms, on, delay = 0) {
  const [n, setN] = useState(0);
  useEffect(() => {
    if (!on) return;
    let id;
    const start = setTimeout(() => {
      setN((x) => x + 1);
      id = setInterval(() => setN((x) => x + 1), ms);
    }, ms + delay);
    return () => {
      clearTimeout(start);
      clearInterval(id);
    };
  }, [ms, on, delay]);
  return n;
}
function prefersReducedMotion() {
  return typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}
function TypeSample({ type, design, fontSizePx = 16 }) {
  const def = STREAM_OVERLAY_REGISTRY[type];
  const state = isGoalOverlayType(type)
    ? previewState({ goal: 2000, onComplete: "add", addAmount: null }, "", 1240)
    : sampleKindState(type, { count: 3, gifts: GIFTS });
  return (
    <FitBox>
      <OverlayDraw
        type={type}
        style={design ? { ...def.defaultStyle, design } : def.defaultStyle}
        state={state}
        fontSizePx={fontSizePx}
        sampleViewer={type === "follower_alert" ? { name: "Mia", avatar: null } : undefined}
        likeGoal={isGoalOverlayType(type) ? { template: "{current} / {goal}" } : undefined}
        still
      />
    </FitBox>
  );
}
function TypeCard({
  type,
  group,
  featured = false,
  name,
  short,
  icon,
  idle,
  offset,
  disabled,
  onPick,
  buttonRef,
  typeLocked = false,
}) {
  const t = useT();
  const allowed = useDesignAllowed(type);
  const lock = useOverlayLockCopy();
  const dark = useOverlaysDark();
  const [active, setActive] = useState(false);
  const slow = useTicker(IDLE_MS, idle && !active, offset * STAGGER_MS);
  const fast = useTicker(HOVER_MS, active);
  const designs = dark ? designsOf(type).filter((d) => allowed(d.id)) : designsOf(type);
  const at = (offset + slow + fast) % designs.length;
  const design = designs[at];
  const pro = design ? !allowed(design.id) : false;
  return (
    <button
      ref={buttonRef}
      type="button"
      className={`ovl-pk-card${featured ? " is-featured" : ""}`}
      data-group={group}
      disabled={disabled}
      onClick={onPick}
      onMouseEnter={() => setActive(true)}
      onMouseLeave={() => setActive(false)}
      onFocus={() => setActive(true)}
      onBlur={() => setActive(false)}
    >
      <span className="ovl-pk-prev" aria-hidden="true">
        <span key={design?.id} className="ovl-pk-sw">
          <TypeSample type={type} design={design?.id} fontSizePx={featured ? 20 : 16} />
        </span>
        {design && designs.length > 1 && (
          <span className="ovl-pk-dz">
            <span className="ovl-pk-dn">
              {t(design.name)}
              {pro && (
                <span className="ovl-pk-pro">
                  <OvlIcon name="lock" size={10} />
                  {lock.badge}
                </span>
              )}
            </span>
            <span className="ovl-pk-dots">
              {designs.map((d, i) => (
                <i key={d.id} className={i === at ? "is-on" : undefined} />
              ))}
            </span>
          </span>
        )}
      </span>
      <span className="ovl-pk-tx">
        <span className="ovl-pk-ic">
          <OvlIcon name={icon} size={15} />
        </span>
        <span style={{ minWidth: 0 }}>
          <b>
            {name}
            {typeLocked && (
              <span className="ovl-pk-pro">
                <OvlIcon name="lock" size={10} />
                {lock.badge}
              </span>
            )}
          </b>
          <small>{short}</small>
        </span>
      </span>
    </button>
  );
}
const READY = OVERLAY_CATALOG.filter((e) => e.status === "ready");
const FEATURED = POPULAR_TYPES.flatMap((id) => READY.filter((e) => e.id === id));

export function TypePicker({ onPick, onClose, disabled }) {
  const t = useT();
  const { access, onUpgrade } = useOverlayAccess();
  const dark = useOverlaysDark();
  const firstRef = useRef(null);
  const [reduced] = useState(prefersReducedMotion);
  const [only, setOnly] = useState(null);
  let first = true;
  let offset = 0;
  const card = (entry, featured = false) => {
    if (!isStreamOverlayType(entry.id)) return null;
    const typeLocked = !isStreamOverlayTypeIncluded(entry.id, access);
    if (typeLocked && dark) return null;
    const ref = first ? firstRef : undefined;
    first = false;
    offset += 1;
    const type = entry.id;
    return (
      <TypeCard
        key={entry.id}
        buttonRef={ref}
        type={type}
        group={entry.group}
        featured={featured}
        name={t(entry.meta.name)}
        short={t(entry.meta.short)}
        icon={entry.meta.icon}
        idle={!reduced}
        offset={offset}
        disabled={disabled}
        typeLocked={typeLocked}
        onPick={() => (typeLocked ? onUpgrade?.() : onPick(type))}
      />
    );
  };
  const featuredIds = new Set(only ? [] : FEATURED.map((e) => e.id));
  const shown = READY.filter((e) => !(dark && isStreamOverlayType(e.id) && !isStreamOverlayTypeIncluded(e.id, access)));
  return (
    <QuietSheet
      size="xl"
      labelledBy="ovl-picker-t"
      onEscape={onClose}
      initialFocus={firstRef}
      className="ovl-typepicker"
    >
      <SheetHeader
        titleId="ovl-picker-t"
        title={t("Add an overlay")}
        lede={t("Each one gets its own link. Everything counts this stream and starts over when you go LIVE.")}
        onClose={onClose}
      />
      <SheetBody className="ovl-pk-body">
        <div className="ovl-pk-cats">
          <button type="button" aria-pressed={only === null} onClick={() => setOnly(null)}>
            {t("All")} <span className="ovl-pk-cnt">{shown.length}</span>
          </button>
          {OVERLAY_GROUPS.filter((group) => shown.some((e) => e.group === group.id)).map((group) => (
            <button
              key={group.id}
              type="button"
              data-group={group.id}
              aria-pressed={only === group.id}
              onClick={() => setOnly(group.id)}
            >
              <span className="ovl-pk-sw-dot" aria-hidden="true" />
              {t(group.name)} <span className="ovl-pk-cnt">{shown.filter((e) => e.group === group.id).length}</span>
            </button>
          ))}
        </div>
        {FEATURED.length > 0 && !only && (
          <section className="ovl-pk-group" aria-label={t("Featured")}>
            <h3>{t("Featured")}</h3>
            <div className="ovl-pk-grid is-featured">{FEATURED.map((entry) => card(entry, true))}</div>
          </section>
        )}
        {OVERLAY_GROUPS.map((group) => {
          if (only && only !== group.id) return null;
          const entries = shown.filter((e) => e.group === group.id && !featuredIds.has(e.id));
          if (entries.length === 0) return null;
          return (
            <section key={group.id} className="ovl-pk-group" data-group={group.id} aria-label={t(group.name)}>
              <h3>
                <span className="ovl-pk-sw-dot" aria-hidden="true" />
                {t(group.name)}
              </h3>
              <div className="ovl-pk-grid">{entries.map((entry) => card(entry))}</div>
            </section>
          );
        })}
      </SheetBody>
    </QuietSheet>
  );
}
