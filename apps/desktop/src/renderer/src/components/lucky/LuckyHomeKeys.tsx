import { useTiers } from "../../data/auth";
import { useFeatureFlag } from "../../data/feature-flags";
import { useActivePlatform } from "../../data/live";
import { useLuckyWidgetsQuery, useLuckyTriggersQuery, useUpdateLuckyWidget } from "../../data/lucky";
import { usePaymentsEnabled } from "../../data/payments";
import { lockCopy } from "../lock-copy";
import { LuckyKindIcon } from "./LuckyKindIcon";
import { activePlatformTriggers } from "./readiness";
import { tCount } from "@hms/i18n";
import { useT } from "@hms/i18n/react";

export function useLuckyHomeKeys(onOpen) {
  const t2 = useT();
  const flag = useFeatureFlag("lucky.widgets");
  const on2 = flag && onOpen !== undefined;
  const platform = useActivePlatform();
  const widgets = useLuckyWidgetsQuery(on2);
  const wheelTriggers = useLuckyTriggersQuery("wheel", on2);
  const cardsTriggers = useLuckyTriggersQuery("cards", on2);
  const update = useUpdateLuckyWidget();
  const paymentsEnabled = usePaymentsEnabled();
  const tiersPending = useTiers().isPending;
  const lock = lockCopy(t2, paymentsEnabled);
  if (!on2 || !onOpen) return [];
  const kinds = ["wheel", "cards"];
  const keys2 = kinds.map((kind) => {
    const widget = widgets.data?.widgets[kind] ?? null;
    const known = widgets.data !== undefined;
    const enabled = widget?.enabled ?? false;
    const locked = widget?.locked ?? false;
    const triggers = (kind === "wheel" ? wheelTriggers : cardsTriggers).data;
    const count = activePlatformTriggers(triggers, platform).filter((trigger2) => trigger2.enabled).length;
    return {
      hidden: locked && (tiersPending || !paymentsEnabled),
      kind,
      name: kind === "wheel" ? t2("Lucky Wheel") : t2("Lucky Cards"),
      glyph: <LuckyKindIcon kind={kind} />,
      detail: !known
        ? widgets.isPending
          ? t2("Loading…")
          : t2("Unavailable")
        : locked
          ? lock.feature
          : triggers === undefined
            ? ""
            : tCount(count, "{count} trigger", "{count} triggers"),
      toggle:
        known && !locked
          ? { on: enabled, busy: update.isPending, flip: () => update.mutate({ kind, enabled: !enabled }) }
          : undefined,
      open: () => onOpen(kind),
    };
  });
  return keys2.filter((key) => !key.hidden).map(({ hidden: _hidden, ...key }) => key);
}
