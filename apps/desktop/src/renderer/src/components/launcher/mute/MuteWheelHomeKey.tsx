import { useTiers } from "../../../data/auth";
import { useActivePlatform } from "../../../data/live";
import { usePaymentsEnabled } from "../../../data/payments";
import { lockCopy } from "../../lock-copy";
import { MuteWheelGlyph } from "./MwIcons";
import { useMuteWheelQuery, useUpdateMuteWheel } from "./mute-data";
import { platformTriggers } from "./mute-model";
import { tCount } from "@hms/i18n";
import { useT } from "@hms/i18n/react";

export function useMuteWheelHomeKey(onOpen) {
  const t2 = useT();
  const platform = useActivePlatform();
  const query = useMuteWheelQuery(onOpen !== undefined);
  const update = useUpdateMuteWheel();
  const paymentsEnabled = usePaymentsEnabled();
  const tiersPending = useTiers().isPending;
  const lock = lockCopy(t2, paymentsEnabled);
  if (!onOpen) return [];
  const dto = query.data;
  if (dto?.locked && (tiersPending || !paymentsEnabled)) return [];
  const count = dto ? platformTriggers(dto.config.triggers, platform).filter((tr) => tr.enabled).length : 0;
  return [
    {
      id: "mute-wheel",
      name: t2("Mute Wheel"),
      icon: <MuteWheelGlyph size={22} />,
      detail: !dto
        ? query.isPending
          ? t2("Loading…")
          : t2("Unavailable")
        : dto.locked
          ? lock.feature
          : tCount(count, "{count} trigger", "{count} triggers"),
      toggle:
        dto && !dto.locked
          ? { on: dto.enabled, busy: update.isPending, flip: () => update.mutate({ enabled: !dto.enabled }) }
          : undefined,
      pro: dto?.locked ?? false,
      open: onOpen,
    },
  ];
}
