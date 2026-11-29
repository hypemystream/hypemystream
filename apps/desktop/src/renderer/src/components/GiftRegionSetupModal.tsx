import { useState } from "react";
import { useSetTikTokRegion } from "../data/gift-market";
import { useSetLiveHandle } from "../data/live";
import { giftOpts } from "../data/mappings";
import { TikTokRegionSelect } from "./TikTokRegionSelect";
import { QuietHandleFirst } from "./launcher/popups/QuietHandle";
import { writeSeenRegions, QuietRegion } from "./launcher/popups/QuietRegion";
import { useQuietPopups } from "./launcher/popups/useQuietPopups";
import { useWelcomeStep } from "./launcher/popups/welcome-queue";
import { useT } from "@hms/i18n/react";
import { useQuery } from "@tanstack/react-query";

const WHY_GIFTS = ["rose", "galaxy", "lion"];

export function GiftRegionSetupModal(props) {
  const quietLauncher = useQuietPopups();
  return quietLauncher ? <QuietGiftRegionSetup {...props} /> : <ClassicGiftRegionSetupModal {...props} />;
}

function QuietGiftRegionSetup({ needsUsername, regions, askedBefore = false, onComplete, onUnlisted, onLater }) {
  const t2 = useT();
  const [ownsAccount] = useState(needsUsername);
  const [step, setStep] = useState(ownsAccount ? "account" : "country");
  const [skipped, setSkipped] = useState(false);
  const queue = useWelcomeStep(ownsAccount ? ["account", "country"] : ["country"], !skipped);
  const [saving, setSaving] = useState(false);
  const [error2, setError] = useState(null);
  const setLiveHandle = useSetLiveHandle();
  const setTikTokRegion = useSetTikTokRegion();
  const { data: gifts } = useQuery(giftOpts.list("tiktok"));
  const whyGifts = WHY_GIFTS.map((name2) => gifts?.find((g) => g.name.toLowerCase() === name2)?.iconUrl).filter((src) =>
    Boolean(src),
  );
  if (skipped || !queue.active) return null;
  if (step === "account") {
    const next = () => {
      queue.finish("account");
      setStep("country");
    };
    return (
      <QuietHandleFirst
        queue={queue}
        continues
        onSave={async (platform, handle2) => {
          await setLiveHandle.mutateAsync({ platform, handle: handle2 });
          next();
        }}
        onLater={next}
      />
    );
  }
  const run = async (region) => {
    setSaving(true);
    setError(null);
    try {
      await setTikTokRegion.mutateAsync(region);
      if (region) onComplete();
      else {
        writeSeenRegions(regions.map((r) => r.code));
        onUnlisted();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : t2("Could not save your streaming country"));
      setSaving(false);
    }
  };
  return (
    <QuietRegion
      regions={regions}
      askedBefore={askedBefore}
      whyGifts={whyGifts}
      queue={queue}
      saving={saving}
      error={error2}
      onUse={(region) => void run(region)}
      onUnlisted={() => void run(null)}
      onLater={() => {
        queue.finish("country");
        if (onLater) onLater();
        else setSkipped(true);
      }}
    />
  );
}
function ClassicGiftRegionSetupModal({ needsUsername, regions, askedBefore = false, onComplete, onUnlisted }) {
  const t2 = useT();
  const [region, setRegion] = useState("");
  const [username2, setUsername] = useState("");
  const [error2, setError] = useState(null);
  const [saving, setSaving] = useState(false);
  const setLiveHandle = useSetLiveHandle();
  const setTikTokRegion = useSetTikTokRegion();
  const save = async () => {
    if (!region || (needsUsername && !username2.trim())) return;
    setSaving(true);
    setError(null);
    try {
      if (needsUsername) await setLiveHandle.mutateAsync({ platform: "tiktok", handle: username2.replace(/^@/, "") });
      await setTikTokRegion.mutateAsync(region);
      onComplete();
    } catch (err) {
      setError(err instanceof Error ? err.message : t2("Could not save your streaming country"));
    } finally {
      setSaving(false);
    }
  };
  const markUnlisted = async () => {
    setSaving(true);
    setError(null);
    try {
      await setTikTokRegion.mutateAsync(null);
      onUnlisted();
    } catch (err) {
      setError(err instanceof Error ? err.message : t2("Could not save your streaming country"));
    } finally {
      setSaving(false);
    }
  };
  return (
    <div className="modal-overlay">
      <div className="modal-container gift-region-setup-modal" style={{ maxWidth: 520, padding: 24 }}>
        <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 16 }}>
          <div>
            <h2 className="modal-title" style={{ marginBottom: 8 }}>
              {t2("Where do you stream from?")}
            </h2>
            <p style={{ fontSize: 13, color: "var(--text-secondary)", lineHeight: 1.55, margin: 0 }}>
              {t2(
                "TikTok gifts can have different IDs, values and availability in each country. Choose your TikTok streaming country so your mappings listen for the right gifts.",
              )}
            </p>
          </div>
          <button
            type="button"
            onClick={() => void markUnlisted()}
            disabled={saving}
            className="modal-close"
            aria-label={t2("My country isn't listed")}
          >
            ×
          </button>
        </div>
        <div className="auth-input-group" style={{ marginTop: 20 }}>
          <label className="label" htmlFor="gift-streaming-region">
            {t2("TikTok streaming country")}
          </label>
          <TikTokRegionSelect id="gift-streaming-region" value={region} onChange={setRegion} regions={regions} />
        </div>
        {needsUsername && (
          <div className="auth-input-group">
            <label className="label" htmlFor="gift-tiktok-username">
              {t2("TikTok username")}
            </label>
            <input
              id="gift-tiktok-username"
              className="input"
              value={username2}
              onChange={(event2) => setUsername(event2.target.value)}
              placeholder="@username"
              autoComplete="off"
            />
          </div>
        )}
        {askedBefore && (
          <div
            role="note"
            style={{
              borderRadius: 8,
              padding: 12,
              marginBottom: 12,
              background: "var(--orange-soft)",
              color: "var(--text-primary)",
              fontSize: 12,
              lineHeight: 1.5,
            }}
          >
            {t2(
              "Your existing gift mappings were set up with the legacy gift list. Gift IDs can differ by country, so after choosing a country, test your gift mappings and pick again any gift that no longer triggers.",
            )}
          </div>
        )}
        <div
          style={{
            borderRadius: 8,
            padding: 12,
            background: "var(--bg-secondary)",
            color: "var(--text-secondary)",
            fontSize: 12,
            lineHeight: 1.5,
          }}
        >
          {t2(
            "Only countries with a published gift catalog are shown. If yours is not listed, your existing mappings keep using the legacy catalog and we'll ask again when a new country becomes available.",
          )}
        </div>
        {error2 && <p className="auth-error">{error2}</p>}
        <div style={{ display: "flex", gap: 12, marginTop: 18 }}>
          <button
            type="button"
            className="btn btn--secondary btn--lg"
            disabled={saving}
            onClick={() => void markUnlisted()}
            style={{ flex: 1 }}
          >
            {t2("My country isn't listed")}
          </button>
          <button
            type="button"
            className="btn btn--primary btn--lg"
            disabled={saving || !region || (needsUsername && !username2.trim())}
            onClick={() => void save()}
            style={{ flex: 1 }}
          >
            {saving ? t2("Saving...") : t2("Use this country")}
          </button>
        </div>
      </div>
    </div>
  );
}
