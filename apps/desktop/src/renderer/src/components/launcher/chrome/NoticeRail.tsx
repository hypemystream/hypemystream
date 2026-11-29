import { useBanner } from "../../../data/media";
import { useAutoUpdateStatus, useInstallUpdate } from "../../../data/system";
import { useNoticeState, updateView, pickNotice, noticeActions } from "./model";
import { UpdateNotice, TeamNotice } from "./notices";

export function useChromeNotices() {
  const { data: autoUpdate } = useAutoUpdateStatus();
  const { data: banner } = useBanner();
  const state = useNoticeState();
  const update = updateView(autoUpdate);
  return { update, banner: banner ?? null, ...pickNotice(update, banner ?? null, state) };
}

export function NoticeRailView({ rail, update, banner, artSrc, posters, float, onRestart, onSeeChanges }) {
  if (rail === "update" && update) {
    return (
      <UpdateNotice
        update={update}
        artSrc={artSrc}
        float={float}
        onRestart={onRestart}
        onSeeChanges={onSeeChanges}
        onLater={() => update.kind === "ready" && noticeActions.later(update.version)}
        onHide={noticeActions.hideDownload}
        onClose={() => update.kind === "failed" && noticeActions.closeFailure(update.message)}
      />
    );
  }
  if (rail === "banner" && banner) {
    return (
      <TeamNotice banner={banner} posters={posters} onDismiss={() => noticeActions.dismissBanner(banner.message)} />
    );
  }
  return null;
}

export function FloatingUpdateNotice() {
  const { data: autoUpdate } = useAutoUpdateStatus();
  const { mutate: installUpdate } = useInstallUpdate();
  const state = useNoticeState();
  const update = updateView(autoUpdate);
  const { rail } = pickNotice(update, null, state);
  return (
    <NoticeRailView
      rail={rail}
      update={update}
      banner={null}
      artSrc={null}
      posters={[]}
      float
      onRestart={() => installUpdate()}
    />
  );
}
