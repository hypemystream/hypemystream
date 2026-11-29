import { MwIcon } from "./MwIcons";
import { segmentOdds, newId, formatOdds, moveItem } from "./mute-model";
import { isMuteWheelLuckyDesign, MUTE_WHEEL_LIMITS, formatMuteSeconds } from "@hms/api-contract";
import { useT } from "@hms/i18n/react";
import { muteWheelLuckyPalette } from "@hms/mute-wheel";

export function MwWheelsTab({ config, onEdit, disabled }) {
  const t = useT();
  const { design, theme } = config.style;
  const lucky = isMuteWheelLuckyDesign(design);
  const swatch = lucky ? "fixed" : design === "mini-pill" ? "none" : "edit";
  return (
    <fieldset className="qmu-tabbody" disabled={disabled}>
      <SegmentList
        title={t("Mute wheel")}
        lede={t("Each result adds that many seconds to your mute.")}
        segments={config.muteSegments}
        palette={lucky ? [...muteWheelLuckyPalette(theme, false)] : config.style.colors.segments}
        swatch={swatch}
        nothing={config.style.text.nothingLabel}
        sign="+"
        onChange={(muteSegments) => onEdit({ muteSegments })}
      />
      <SegmentList
        title={t("Demute wheel")}
        lede={t("Each result takes that many seconds off. The timer never goes below zero.")}
        segments={config.demuteSegments}
        palette={lucky ? [...muteWheelLuckyPalette(theme, true)] : config.style.colors.demuteSegments}
        swatch={swatch}
        nothing={config.style.text.nothingLabel}
        sign="−"
        onChange={(demuteSegments) => onEdit({ demuteSegments })}
      />
    </fieldset>
  );
}

function SegmentList({ title, lede, segments, palette, swatch, nothing, sign, onChange }) {
  const t = useT();
  const odds = segmentOdds(segments);
  const L = MUTE_WHEEL_LIMITS;
  const set = (i, patch) => onChange(segments.map((s, j) => (j === i ? { ...s, ...patch } : s)));
  const noneCanLand = odds.every((o) => o === 0);
  return (
    <div className="qmu-sec">
      <div className="qmu-sec-h">
        <h3>{title}</h3>
        <span className="qmu-count ql-num">
          {segments.length}/{L.segments.max}
        </span>
        <span className="qmu-sec-sp" />
        <button
          type="button"
          className="qmu-btn qmu-btn--sec qmu-btn--sm"
          disabled={segments.length >= L.segments.max}
          onClick={() => {
            const last = segments[segments.length - 1];
            onChange([
              ...segments,
              {
                id: newId("s"),
                label: "",
                seconds: Math.min(L.segmentSeconds.max, (last?.seconds ?? 0) + 15),
                weight: 1,
                color: null,
              },
            ]);
          }}
        >
          <MwIcon name="plus" />
          {t("Add segment")}
        </button>
      </div>
      <p className="qmu-lede">{lede}</p>
      <div className="qmu-seghead" aria-hidden="true">
        <span />
        <span>{t("Shown as")}</span>
        <span>{t("Seconds")}</span>
        <span>{t("Odds")}</span>
        <span />
      </div>
      <ol className="qmu-segs">
        {segments.map((segment, i) => {
          const fallback = palette[i % Math.max(1, palette.length)] ?? "#64748b";
          const color = swatch === "fixed" ? fallback : (segment.color ?? fallback);
          const auto = segment.seconds > 0 ? `${sign}${formatMuteSeconds(segment.seconds)}` : nothing;
          return (
            <li key={segment.id} className={`qmu-seg-row${segment.weight <= 0 ? " is-zero" : ""}`}>
              {swatch === "edit" ? (
                <span className="qmu-sw qmu-sw--sm" style={{ background: color }}>
                  <input
                    type="color"
                    value={color}
                    aria-label={t("Segment colour")}
                    onChange={(e) => set(i, { color: e.target.value })}
                  />
                </span>
              ) : swatch === "fixed" ? (
                <span
                  className="qmu-sw qmu-sw--sm is-fixed"
                  style={{ background: color }}
                  title={t("Theme colour")}
                  role="img"
                  aria-label={t("Theme colour")}
                />
              ) : (
                <span aria-hidden="true" />
              )}
              <input
                className="qmu-input"
                value={segment.label}
                placeholder={auto}
                maxLength={L.segmentLabel}
                aria-label={t("Shown as")}
                onChange={(e) => set(i, { label: e.target.value })}
              />
              <input
                className="qmu-input qmu-num ql-num"
                type="number"
                min={L.segmentSeconds.min}
                max={L.segmentSeconds.max}
                value={segment.seconds}
                aria-label={t("Seconds")}
                onChange={(e) =>
                  set(i, { seconds: clampInt(e.target.value, L.segmentSeconds.min, L.segmentSeconds.max) })
                }
              />
              <span className="qmu-odds">
                <input
                  className="qmu-input qmu-num ql-num"
                  type="number"
                  min={L.weight.min}
                  max={L.weight.max}
                  value={segment.weight}
                  aria-label={t("Weight")}
                  title={t("Higher numbers land more often.")}
                  onChange={(e) => set(i, { weight: clampInt(e.target.value, L.weight.min, L.weight.max) })}
                />
                <span className="qmu-pct ql-num">{formatOdds(odds[i])}</span>
              </span>
              <span className="qmu-segact">
                <button
                  type="button"
                  className="qmu-iconbtn"
                  aria-label={t("Move up")}
                  disabled={i === 0}
                  onClick={() => onChange(moveItem(segments, i, -1))}
                >
                  <MwIcon name="up" />
                </button>
                <button
                  type="button"
                  className="qmu-iconbtn"
                  aria-label={t("Move down")}
                  disabled={i === segments.length - 1}
                  onClick={() => onChange(moveItem(segments, i, 1))}
                >
                  <MwIcon name="down" />
                </button>
                <button
                  type="button"
                  className="qmu-iconbtn"
                  aria-label={t("Remove segment")}
                  disabled={segments.length <= L.segments.min}
                  onClick={() => onChange(segments.filter((_, j) => j !== i))}
                >
                  <MwIcon name="trash" />
                </button>
              </span>
            </li>
          );
        })}
      </ol>
      {noneCanLand && <p className="qmu-warn">{t("Give at least one segment odds above 0 so the wheel can land.")}</p>}
    </div>
  );
}
function clampInt(raw, min, max) {
  const n = Math.round(Number(raw));
  if (!Number.isFinite(n)) return min;
  return Math.min(max, Math.max(min, n));
}
