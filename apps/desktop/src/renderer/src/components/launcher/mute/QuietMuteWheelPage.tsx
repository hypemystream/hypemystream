import "../../../assets/QuietMuteWheelPage-fYIic70_.css";
import { useMemo, useEffect, useCallback, useRef } from "react";
import { useTiers } from "../../../data/auth";
import { useActivePlatform } from "../../../data/live";
import { usePaymentsEnabled } from "../../../data/payments";
import { useOverlayTests } from "../../../lib/overlay-tests-pref";
import { notify } from "../../../lib/toast";
import { useUpgrade } from "../../UpgradeModal";
import { platformLabel } from "../system/runtime";
import { MuteWheelPageView } from "./MuteWheelPageView";
import {
  useMuteWheelQuery,
  useUpdateMuteWheel,
  useRegenerateMuteWheelUrl,
  useMuteWheelLiveState,
  useMuteWheelDraft,
  useMuteWheelLiveFrame,
  sendMuteWheelTestFrame,
  controlMuteWheel,
} from "./mute-data";
import { useT } from "@hms/i18n/react";

export function QuietMuteWheelPage({ onBack }) {
  const t = useT();
  const query = useMuteWheelQuery();
  const update = useUpdateMuteWheel();
  const regenerate = useRegenerateMuteWheelUrl();
  const live = useMuteWheelLiveState();
  const platform = useActivePlatform();
  const paymentsEnabled = usePaymentsEnabled();
  const { openUpgrade } = useUpgrade();
  const words = useMemo(
    () => ({
      muteTitle: t("Mute wheel"),
      demuteTitle: t("Demute wheel"),
      mutedLabel: t("Muted"),
      unmutedLabel: t("Unmuted"),
      nothingLabel: t("Safe"),
    }),
    [t],
  );
  const draft = useMuteWheelDraft(query.data, words, update.mutateAsync);
  const tiersPending = useTiers().isPending;
  const locked = query.data?.locked === true;
  const hidden = locked && !tiersPending && !paymentsEnabled;
  const undecided = locked && tiersPending;
  useEffect(() => {
    if (hidden) onBack?.();
  }, [hidden, onBack]);
  const copyLink = useCallback(async () => {
    let dto = query.data;
    if (!dto?.exists || !dto.obsUrl) dto = await draft.flush();
    const url = dto?.obsUrl ?? null;
    if (!url) return { url: null, copied: false };
    try {
      const result = await window.api.copyText(url);
      return { url, copied: result.ok };
    } catch {
      return { url, copied: false };
    }
  }, [query.data, draft]);
  const [overlayOn, setOverlayOn] = useOverlayTests("mute");
  const liveFrame = useMuteWheelLiveFrame(overlayOn);
  const flushDraft = draft.flush;
  const overlayFailed = useRef(false);
  const overlayTests = useMemo(
    () => ({
      on: overlayOn,
      onChange: setOverlayOn,
      liveFrame,
      prepare: async () => {
        await flushDraft();
      },
      sendFrame: (frame) => {
        void sendMuteWheelTestFrame(frame).then((status) => {
          if (frame === null) return;
          const delivered = status === "sent" || status === "live";
          if (!delivered && !overlayFailed.current) {
            notify.error(t("Couldn't show the test on your overlay. Try again."));
          }
          overlayFailed.current = !delivered;
        });
      },
      spin: (action) => {
        void controlMuteWheel({ op: "spin", action }).then((ok) => {
          if (!ok) notify.error(t("That didn't work. Try again."));
        });
      },
    }),
    [overlayOn, setOverlayOn, liveFrame, flushDraft, t],
  );
  if (hidden || undecided) return null;
  return (
    <MuteWheelPageView
      state={query.isPending ? "loading" : query.isError || !query.data ? "error" : "ready"}
      error={query.error ?? undefined}
      onRetry={() => void query.refetch()}
      retrying={query.isFetching}
      dto={query.data ?? null}
      config={draft.config}
      saveStatus={draft.status}
      onRetrySave={() => void draft.flush()}
      live={live}
      platform={platform}
      platformName={platformLabel(platform)}
      onBack={onBack}
      onEdit={draft.edit}
      onToggle={(enabled) =>
        update.mutate({ enabled }, { onError: () => notify.error(t("Couldn't switch Mute Wheel. Try again.")) })
      }
      toggleBusy={update.isPending}
      copyLink={copyLink}
      regenerate={async () => {
        try {
          await regenerate.mutateAsync();
          notify.success(t("New link made. Paste it into your streaming app."));
          return true;
        } catch {
          notify.error(t("Couldn't make a new link. Try again."));
          return false;
        }
      }}
      regenerating={regenerate.isPending}
      onControl={async (op) => {
        if (!(await controlMuteWheel({ op }))) notify.error(t("That didn't work. Try again."));
      }}
      overlayTests={overlayTests}
      onUpgrade={paymentsEnabled ? openUpgrade : undefined}
    />
  );
}
