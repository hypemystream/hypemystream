import { useRef, useState, Suspense } from "react";
import { useUserAudio } from "../../../data/media";
import { QlSelect } from "../QlSelect";
import { Rich } from "../banner-editor/text";
import { UpgradePill } from "../quiet-game/GiftEventsPanel";
import { FitBox, OverlayDraw } from "./FitBox";
import { LookFields } from "./LookFields";
import {
  useOverlayAccess,
  useOverlayLockCopy,
  useDesignAllowed,
  useOverlaysDark,
  useShownStyle,
  PlanNote,
} from "./access";
import { OvlIcon } from "./icons";
import { KIND_DESIGNS, hasTitleField, hasLookFields } from "./kinds-model";
import { insertToken } from "./model";
import { OvlSwitch } from "./parts";
import { useT } from "@hms/i18n/react";
import {
  FOLLOWER_ALERT_LIMITS,
  OVERLAY_TITLE_MAX_LENGTH,
  COIN_JAR_LIMITS,
  GIFT_RAIN_LIMITS,
  BALLOON_POP_LIMITS,
  LEADER_LIMITS,
} from "@hms/stream-overlays";

export function KindDesignTab({ type, family, style, onChange, state, art }) {
  const t = useT();
  const { access, onUpgrade } = useOverlayAccess();
  const lock = useOverlayLockCopy();
  const allowed = useDesignAllowed(type);
  const dark = useOverlaysDark();
  const shownStyle = useShownStyle(type, style);
  const designId = dark ? shownStyle.design : style.design;
  const designs = dark ? KIND_DESIGNS[family].filter((d) => allowed(d.id)) : KIND_DESIGNS[family];
  const current = designs.find((d) => d.id === designId) ?? designs[0];
  const inputRef = useRef(null);
  const [typed, setTyped] = useState(null);
  const alertWords = typed ?? style.template ?? "";
  const sample = family === "alert" ? { name: "Mia", avatar: null } : undefined;
  return (
    <div className="ovl-sbody" role="tabpanel" aria-label={t("Design")}>
      <PlanNote goal={false} />
      <div className="ovl-fld">
        <div className="ovl-flab">
          {t("Design")} <span className="ovl-fv">{current ? t(current.name) : ""}</span>
          {!access.designs && <UpgradePill />}
        </div>
        <fieldset className={`ovl-dgrid ovl-kgrid is-${designs.length}`} aria-label={t("Design")}>
          {designs.map((design) => {
            const on = design.id === designId;
            const locked = !allowed(design.id);
            return (
              <button
                key={design.id}
                type="button"
                aria-pressed={on}
                aria-label={locked ? `${t(design.name)}: ${lock.customise}` : undefined}
                className={`ovl-dt${locked ? " is-locked" : ""}`}
                onClick={() => (locked ? onUpgrade?.() : onChange({ design: design.id }))}
              >
                <span className="ovl-dprev" aria-hidden="true">
                  {art && <img src={art} alt="" draggable={false} />}
                  <span className="ovl-kthumb">
                    <FitBox>
                      <OverlayDraw
                        type={type}
                        style={{ ...style, design: design.id }}
                        state={state}
                        fontSizePx={16}
                        sampleViewer={sample}
                        still
                      />
                    </FitBox>
                  </span>
                </span>
                <span className="ovl-dn">
                  {t(design.name)}
                  <span className="ovl-lvl">{t(design.level)}</span>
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
      {family === "alert" ? (
        <div className="ovl-fld">
          <div className="ovl-flab">
            {t("Words")} <span className="ovl-fv">{t("The name tag is the new follower")}</span>
          </div>
          <label className="ovl-input">
            <input
              ref={inputRef}
              value={alertWords}
              aria-label={t("Words")}
              maxLength={FOLLOWER_ALERT_LIMITS.templateMaxLength}
              onChange={(e) => {
                const value = e.currentTarget.value;
                setTyped(value);
                if (value.trim()) onChange({ template: value });
              }}
              onBlur={() => setTyped(null)}
            />
          </label>
          <div className="ovl-tokens">
            <span>{t("Add")}</span>
            <button
              type="button"
              className="ovl-tokbtn"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => {
                const input = inputRef.current;
                const caret = input && document.activeElement === input ? input.selectionStart : null;
                const { text: text2 } = insertToken(alertWords, "name", caret);
                if (text2.length > FOLLOWER_ALERT_LIMITS.templateMaxLength) return;
                if (caret !== null) setTyped(text2);
                onChange({ template: text2 });
              }}
            >
              <OvlIcon name="plus" size={12} />
              {t("name")}
            </button>
          </div>
        </div>
      ) : !hasTitleField(family) ? null : (
        <div className="ovl-fld">
          <div className="ovl-flab">
            {t("Title")} <span className="ovl-fv">{t("Leave it empty to hide it")}</span>
          </div>
          <label className="ovl-input">
            <input
              value={style.title ?? ""}
              aria-label={t("Title")}
              placeholder={t("No title")}
              maxLength={OVERLAY_TITLE_MAX_LENGTH}
              onChange={(e) => onChange({ title: e.currentTarget.value })}
            />
            <span className="ovl-ic">
              {[...(style.title ?? "")].length}/{OVERLAY_TITLE_MAX_LENGTH}
            </span>
          </label>
        </div>
      )}
      {(family === "leader" || family === "leaderList") && (
        <div className="ovl-evt ovl-krow">
          <div className="ovl-evhead">
            <div>
              <div className="ovl-et">{t("Show the numbers")}</div>
              <div className="ovl-es">
                {type === "top_liker" || type === "top_likers"
                  ? t("Each viewer's likes this stream")
                  : t("Each viewer's coins this stream")}
              </div>
            </div>
            <OvlSwitch
              checked={style.showValues !== false}
              label={t("Show the numbers")}
              onChange={(showValues) => onChange({ showValues })}
            />
          </div>
        </div>
      )}
      {family === "king" && (
        <div className="ovl-evt ovl-krow">
          <div className="ovl-evhead">
            <div>
              <div className="ovl-et">{t("Show the next challenger")}</div>
              <div className="ovl-es">{t("Who's closest to stealing the crown, and how close")}</div>
            </div>
            <OvlSwitch
              checked={style.showChallenger !== false}
              label={t("Show the next challenger")}
              onChange={(showChallenger) => onChange({ showChallenger })}
            />
          </div>
        </div>
      )}
      {hasLookFields(family) && <LookFields look={style} onChange={onChange} colorsHint={t("Accent, then text")} />}
    </div>
  );
}

function Stepper({ value, min, max, unit, label, quick, onChange }) {
  const t = useT();
  const set = (v) => onChange(Math.min(max, Math.max(min, Math.round(v))));
  return (
    <>
      <div className="ovl-stepper">
        <button type="button" aria-label={t("Less")} disabled={value <= min} onClick={() => set(value - 1)}>
          <OvlIcon name="minus" size={16} />
        </button>
        <input
          className="ovl-num"
          inputMode="numeric"
          aria-label={label}
          value={value}
          onChange={(e) => {
            const digits = e.currentTarget.value.replace(/[^\d]/g, "");
            if (digits) set(Number(digits));
          }}
        />
        <span className="ovl-unit">{unit}</span>
        <button type="button" aria-label={t("More")} disabled={value >= max} onClick={() => set(value + 1)}>
          <OvlIcon name="plus" size={16} />
        </button>
      </div>
      <div className="ovl-quick">
        {quick.map((q) => (
          <button key={q} type="button" aria-pressed={value === q} onClick={() => set(q)}>
            {q}
          </button>
        ))}
      </div>
    </>
  );
}
function SoundPicker({ sound, onChange }) {
  const t = useT();
  const { data: sounds } = useUserAudio();
  const options = [
    { value: "", label: t("No sound") },
    ...sounds.map((s) => ({ value: s.id, label: s.originalName })),
    // A saved sound that left the library stays selectable until changed.
    ...(sound && !sounds.some((s) => s.id === sound.id) ? [{ value: sound.id, label: sound.name }] : []),
  ];
  return (
    <>
      <QlSelect
        value={sound?.id ?? ""}
        label={t("Sound")}
        options={options}
        className="ovl-font"
        onChange={(id) => {
          if (!id) return onChange(null);
          const picked = sounds.find((s) => s.id === id);
          if (picked) onChange({ id: picked.id, url: picked.url, name: picked.originalName });
        }}
      />
      {sounds.length === 0 && (
        <div className="ovl-ghelp">{t("Add sounds in Sounds & Scares, then pick one here.")}</div>
      )}
    </>
  );
}
function PercentSlider({ label, hint, value, min, max, step, onChange }) {
  return (
    <div className="ovl-fld">
      <div className="ovl-flab">
        {label} <span className="ovl-fv ovl-num">{value}%</span>
      </div>
      <div className="ovl-krange">
        <input
          type="range"
          min={min}
          max={max}
          step={step}
          aria-label={label}
          value={value}
          onChange={(e) => onChange(Number(e.currentTarget.value))}
        />
      </div>
      {hint && <p className="ovl-es">{hint}</p>}
    </div>
  );
}
function CoinJarSettings({ style, onStyle }) {
  const t = useT();
  const { volume, giftSize, bigGiftSize } = COIN_JAR_LIMITS;
  const soundOn = style.sound !== false;
  return (
    <>
      <div className="ovl-evt ovl-krow">
        <div className="ovl-evhead">
          <div>
            <div className="ovl-et">{t("Sound")}</div>
            <div className="ovl-es">{t("A soft clink as each gift lands")}</div>
          </div>
          <OvlSwitch checked={soundOn} label={t("Sound")} onChange={(sound) => onStyle({ sound })} />
        </div>
      </div>
      {soundOn && (
        <PercentSlider
          label={t("Volume")}
          value={style.volume ?? volume.default}
          min={volume.min}
          max={volume.max}
          step={5}
          onChange={(v) => onStyle({ volume: v })}
        />
      )}
      <PercentSlider
        label={t("Gift size")}
        hint={t("Every gift, bigger or smaller.")}
        value={style.giftSize ?? giftSize.default}
        min={giftSize.min}
        max={giftSize.max}
        step={5}
        onChange={(v) => onStyle({ giftSize: v })}
      />
      <PercentSlider
        label={t("Big gift size")}
        hint={t(
          "How big the biggest gifts get. Gifts of 199 coins and up grow towards it; 100% keeps them the same size as the rest.",
        )}
        value={style.bigGiftSize ?? bigGiftSize.default}
        min={bigGiftSize.min}
        max={bigGiftSize.max}
        step={10}
        onChange={(v) => onStyle({ bigGiftSize: v })}
      />
      <div className="ovl-srcnote">
        <OvlIcon name="info" size={16} />
        <p>
          <Rich
            text={t("The jar **starts empty each time you go LIVE**. When it's full, gifts overflow down the sides.")}
          />
        </p>
      </div>
    </>
  );
}
function GiftRainSettings({ style, onStyle }) {
  const t = useT();
  const { giftSize, bigGiftSize, speed } = GIFT_RAIN_LIMITS;
  return (
    <>
      <PercentSlider
        label={t("Gift size")}
        hint={t("Every gift, bigger or smaller.")}
        value={style.giftSize ?? giftSize.default}
        min={giftSize.min}
        max={giftSize.max}
        step={5}
        onChange={(v) => onStyle({ giftSize: v })}
      />
      <PercentSlider
        label={t("Big gift size")}
        hint={t(
          "How big the biggest gifts get. Gifts of 199 coins and up grow towards it; 100% keeps them the same size as the rest.",
        )}
        value={style.bigGiftSize ?? bigGiftSize.default}
        min={bigGiftSize.min}
        max={bigGiftSize.max}
        step={10}
        onChange={(v) => onStyle({ bigGiftSize: v })}
      />
      <PercentSlider
        label={t("Fall speed")}
        hint={t("How fast the gifts fall.")}
        value={style.speed ?? speed.default}
        min={speed.min}
        max={speed.max}
        step={10}
        onChange={(v) => onStyle({ speed: v })}
      />
      <div className="ovl-srcnote">
        <OvlIcon name="info" size={16} />
        <p>
          <Rich
            text={t(
              "Every gift falls **as its own picture**. Gifts of 1,000 coins and up bring a golden shower of small ones.",
            )}
          />
        </p>
      </div>
    </>
  );
}
function BalloonSettings({ style, onStyle, config, onConfig }) {
  const t = useT();
  const { volume, giftSize, popRoses } = BALLOON_POP_LIMITS;
  const soundOn = style.sound !== false;
  return (
    <>
      <div className="ovl-fld">
        <div className="ovl-flab">
          {t("Balloon size")} <span className="ovl-fv">{t("Bigger gifts add more air")}</span>
        </div>
        <Stepper
          value={config.popRoses ?? popRoses.default}
          min={popRoses.min}
          max={popRoses.max}
          unit={t("Roses to pop")}
          label={t("Balloon size")}
          quick={[10, 30, 100, 300]}
          onChange={(v) => onConfig({ popRoses: v })}
        />
      </div>
      <div className="ovl-evt ovl-krow">
        <div className="ovl-evhead">
          <div>
            <div className="ovl-et">{t("Likes add air")}</div>
            <div className="ovl-es">
              {t("Every {n} likes blow it up as much as a Rose", { n: BALLOON_POP_LIMITS.likesPerRose })}
            </div>
          </div>
          <OvlSwitch
            checked={config.likes !== false}
            label={t("Likes add air")}
            onChange={(likes) => onConfig({ likes })}
          />
        </div>
      </div>
      <div className="ovl-evt ovl-krow">
        <div className="ovl-evhead">
          <div>
            <div className="ovl-et">{t("Sound")}</div>
            <div className="ovl-es">{t("A pop when it bursts")}</div>
          </div>
          <OvlSwitch checked={soundOn} label={t("Sound")} onChange={(sound) => onStyle({ sound })} />
        </div>
      </div>
      {soundOn && (
        <PercentSlider
          label={t("Volume")}
          value={style.volume ?? volume.default}
          min={volume.min}
          max={volume.max}
          step={5}
          onChange={(v) => onStyle({ volume: v })}
        />
      )}
      <PercentSlider
        label={t("Gift size")}
        hint={t("The gifts flying in, bigger or smaller.")}
        value={style.giftSize ?? giftSize.default}
        min={giftSize.min}
        max={giftSize.max}
        step={5}
        onChange={(v) => onStyle({ giftSize: v })}
      />
    </>
  );
}

export function playOverlaySound(sound, volume) {
  if (!sound) return;
  try {
    const audio = new Audio(sound.url);
    audio.volume = Math.min(1, Math.max(0, volume / 100));
    void audio.play().catch(() => {});
  } catch {}
}

export function SoundFields({ hint, sound, volume, onChange }) {
  const t = useT();
  return (
    <>
      <div className="ovl-fld">
        <div className="ovl-flab">
          {t("Sound")} <span className="ovl-fv">{hint}</span>
        </div>
        <Suspense fallback={<div className="ovl-input" aria-busy="true" />}>
          <SoundPicker sound={sound} onChange={(picked) => onChange({ sound: picked })} />
        </Suspense>
      </div>
      {sound && (
        <div className="ovl-fld">
          <div className="ovl-flab">
            {t("Volume")} <span className="ovl-fv ovl-num">{volume}%</span>
          </div>
          <div className="ovl-krange">
            <input
              type="range"
              min={0}
              max={100}
              step={5}
              aria-label={t("Volume")}
              value={volume}
              onChange={(e) => onChange({ volume: Number(e.currentTarget.value) })}
            />
            <button type="button" className="ovl-btn ovl-btn-sec" onClick={() => playOverlaySound(sound, volume)}>
              <OvlIcon name="play" size={14} />
              {t("Listen")}
            </button>
          </div>
        </div>
      )}
    </>
  );
}

export function KindSettingsTab({ type, style, onStyle, config, onConfig }) {
  const t = useT();
  const list = type === "top_gifters" || type === "top_likers";
  const keeps = "keepForDay" in config;
  return (
    <div className="ovl-sbody" role="tabpanel" aria-label={t("Settings")}>
      {type === "coin_jar" && <CoinJarSettings style={style} onStyle={onStyle} />}
      {type === "gift_rain" && <GiftRainSettings style={style} onStyle={onStyle} />}
      {type === "balloon_pop" && (
        <BalloonSettings style={style} onStyle={onStyle} config={config} onConfig={onConfig} />
      )}
      {type === "follower_alert" && (
        <>
          <div className="ovl-fld">
            <div className="ovl-flab">
              {t("Show each alert for")} <span className="ovl-fv">{t("They wait their turn, never overlapping")}</span>
            </div>
            <Stepper
              value={style.displaySeconds ?? FOLLOWER_ALERT_LIMITS.displaySeconds.default}
              min={FOLLOWER_ALERT_LIMITS.displaySeconds.min}
              max={FOLLOWER_ALERT_LIMITS.displaySeconds.max}
              unit={t("seconds")}
              label={t("Show each alert for")}
              quick={[3, 5, 8, 10]}
              onChange={(displaySeconds) => onStyle({ displaySeconds })}
            />
          </div>
          <SoundFields
            hint={t("Plays on your stream with each alert")}
            sound={typeof style.sound === "object" ? style.sound : null}
            volume={style.volume ?? 80}
            onChange={(patch) => onStyle(patch)}
          />
          <div className="ovl-srcnote">
            <OvlIcon name="info" size={16} />
            <p>
              <Rich
                text={t(
                  "Each new follower gets **one alert per stream**. Unfollowing and following again doesn't repeat it.",
                )}
              />
            </p>
          </div>
        </>
      )}
      {list && (
        <div className="ovl-fld">
          <div className="ovl-flab">
            {t("How many people")} <span className="ovl-fv">{t("Up to 10")}</span>
          </div>
          <Stepper
            value={config.count ?? LEADER_LIMITS.count.default}
            min={LEADER_LIMITS.count.min}
            max={LEADER_LIMITS.count.max}
            unit={t("people")}
            label={t("How many people")}
            quick={[1, 3, 5, 10]}
            onChange={(count) => onConfig({ count })}
          />
        </div>
      )}
      {keeps && (
        <div className="ovl-evt ovl-krow">
          <div className="ovl-evhead">
            <div>
              <div className="ovl-et">{t("Keep for the day")}</div>
              <div className="ovl-es">{t("Carries today's best into your next stream. Starts over tomorrow.")}</div>
            </div>
            <OvlSwitch
              checked={config.keepForDay === true}
              label={t("Keep for the day")}
              onChange={(keepForDay) => onConfig({ keepForDay })}
            />
          </div>
        </div>
      )}
      {type !== "follower_alert" && (
        <div className="ovl-srcnote">
          <OvlIcon name="info" size={16} />
          <p>
            <Rich
              text={
                config.keepForDay
                  ? t("Counts **today's streams**. It starts over on a new day.")
                  : t("Counts **this stream only**. It starts over each time you go LIVE.")
              }
            />
          </p>
        </div>
      )}
    </div>
  );
}
