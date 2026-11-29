import { useState } from "react";
import { useMe } from "../data/auth";
import { primaryLiveIdentity, useSetLiveHandle, useLiveStatus, platformLabel } from "../data/live";
import { LivePlatformPicker } from "./LivePlatformPicker";
import { TwitchAuthPanel } from "./TwitchAuthPanel";
import { QuietHandleEdit, QuietHandleFirst } from "./launcher/popups/QuietHandle";
import { useQuietPopups } from "./launcher/popups/useQuietPopups";
import { useWelcomeStep } from "./launcher/popups/welcome-queue";
import { useT } from "@hms/i18n/react";

export function LiveHandleModal(props) {
  const quietLauncher = useQuietPopups();
  return quietLauncher ? <QuietLiveHandle {...props} /> : <ClassicLiveHandleModal {...props} />;
}

function QuietLiveHandle({ onComplete, onSkip, onOpenSettings }) {
  const { data: me } = useMe();
  const identity = primaryLiveIdentity(me?.liveIdentities ?? []);
  const [mode] = useState(identity?.handle ? "edit" : "first");
  const queue = useWelcomeStep(["account"], mode === "first");
  const setLiveHandle = useSetLiveHandle();
  const { data: liveStatus } = useLiveStatus();
  const live = liveStatus != null && liveStatus.state !== "disconnected";
  const save = async (platform, handle2) => {
    const result = await setLiveHandle.mutateAsync({ platform, handle: handle2 });
    onComplete(result.identity);
  };
  if (mode === "edit" && identity) {
    const anchor = document.querySelector("[data-ql-handle-anchor], .ql-who")?.getBoundingClientRect();
    return (
      <QuietHandleEdit
        platform={identity.platform}
        current={identity.handle}
        live={live}
        anchor={anchor ?? null}
        onSave={(handle2) => save(identity.platform, handle2)}
        onClose={onSkip}
        onOpenSettings={onOpenSettings}
      />
    );
  }
  if (!queue.active) return null;
  return <QuietHandleFirst queue={queue} onSave={save} onLater={onSkip} />;
}
function ClassicLiveHandleModal({ onComplete, onSkip }) {
  const t2 = useT();
  const [platform, setPlatform] = useState("tiktok");
  const [handle2, setHandle] = useState("");
  const [error2, setError] = useState(null);
  const setLiveHandle = useSetLiveHandle();
  const platformName = platformLabel(platform);
  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);
    try {
      const result = await setLiveHandle.mutateAsync({ platform, handle: handle2.replace(/^@/, "") });
      onComplete(result.identity);
    } catch (err) {
      setError(err instanceof Error ? err.message : t2("Failed to set handle"));
    }
  };
  return (
    <div className="modal-overlay">
      <div className="modal-container" style={{ maxWidth: 420, padding: 24 }}>
        <h2 className="modal-title" style={{ marginBottom: 8 }}>
          {t2("Connect your {platform} account", { platform: platformName })}
        </h2>
        <p style={{ fontSize: 13, color: "var(--text-secondary)", marginBottom: 20 }}>
          {t2(
            "Enter your {platform} handle so viewers can interact during your stream. You can always change this later in Settings.",
            { platform: platformName },
          )}
        </p>
        <form onSubmit={handleSubmit}>
          <LivePlatformPicker value={platform} onChange={setPlatform} disabled={setLiveHandle.isPending} />
          {platform === "twitch" && <TwitchAuthPanel />}
          <div className="auth-input-group">
            <label className="label" htmlFor="live-modal-handle">
              {t2("{platform} handle", { platform: platformName })}
            </label>
            <input
              id="live-modal-handle"
              type="text"
              className="input"
              value={handle2}
              onChange={(e) => setHandle(e.target.value)}
              placeholder={t2("@handle")}
            />
          </div>
          {error2 && <p className="auth-error">{error2}</p>}
          <div style={{ display: "flex", gap: 12, marginTop: 16 }}>
            <button type="button" className="btn btn--secondary btn--lg" onClick={onSkip} style={{ flex: 1 }}>
              {t2("Set up later")}
            </button>
            <button
              type="submit"
              className="btn btn--primary btn--lg"
              disabled={setLiveHandle.isPending || !handle2.trim()}
              style={{ flex: 1 }}
            >
              {setLiveHandle.isPending ? t2("Saving...") : t2("Save")}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
