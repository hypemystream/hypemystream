import { useEffect } from "react";
import { featureFlagOpts, useFeatureFlag } from "../../data/feature-flags";
import { QsPanelLoading } from "../launcher/system/InlineStates";
import { useQuery } from "@tanstack/react-query";

export function LuckyGate({ onFallback, children }) {
  const { isPending } = useQuery(featureFlagOpts.snapshot());
  const on2 = useFeatureFlag("lucky.widgets");
  const decided = !isPending;
  useEffect(() => {
    if (decided && !on2) onFallback();
  }, [decided, on2, onFallback]);
  if (decided && on2) return children;
  if (!decided) {
    return (
      <div className="lkq-gate">
        <QsPanelLoading rows={4} />
      </div>
    );
  }
  return null;
}
