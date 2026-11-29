import { CELEBRATE_KEYFRAMES, celebrateAnimation, CelebrateConfetti } from "./likes-goal-celebrate";
import {
  formatGoalLabel,
  getGoalLabelStyle,
  getGoalOverlayLabelStyle,
  getGoalContainerStyle,
  getGoalTrackStyle,
  getGoalFillStyle,
} from "./likes-goal-styles";

export function LikesGoalBarPreview({ config, fraction, celebrateKey = 0 }) {
  const clamped = Math.min(1, Math.max(0, fraction));
  const target = config.baseTarget;
  const current = Math.round(clamped * target);
  const percent = Math.round(clamped * 100);
  const showLabel = config.showNumbers || config.showPercent;
  const label = config.showNumbers ? formatGoalLabel(config, current, target) : `${percent}%`;
  const labelBlock = showLabel ? <div style={getGoalLabelStyle(config)}>{label}</div> : null;
  const labelOverlay = showLabel ? <div style={getGoalOverlayLabelStyle(config)}>{label}</div> : null;
  const celebrateActive = config.celebrateOnGoal && celebrateKey > 0;
  return (
    <>
      <style>{CELEBRATE_KEYFRAMES}</style>
      <div
        key={celebrateKey}
        style={{
          ...getGoalContainerStyle(config),
          position: "relative",
          animation: celebrateAnimation(config.celebrateStyle, celebrateActive),
        }}
      >
        {config.labelPosition === "above" && labelBlock}
        <div style={getGoalTrackStyle(config)}>
          <div style={getGoalFillStyle(config, clamped)} />
          {config.labelPosition === "on" && labelOverlay}
        </div>
        {config.labelPosition === "below" && labelBlock}
        <CelebrateConfetti active={celebrateActive && config.celebrateStyle === "confetti"} />
      </div>
    </>
  );
}
