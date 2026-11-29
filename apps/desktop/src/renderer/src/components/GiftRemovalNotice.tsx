import { memo, useState, useId } from "react";
import { useFeatureFlag } from "../data/feature-flags";
import { useGiftRemovalNotice, useAckGiftNotice } from "../data/gift-notices";
import { QuietGiftRemoval } from "./launcher/popups/QuietGiftRemoval";
import { useQuietPopups } from "./launcher/popups/useQuietPopups";
import { useT, useTGift } from "@hms/i18n/react";

export const GiftRemovalNotice = memo(function GiftRemovalNotice2({ scope, describeMapping, onSwapGift }) {
  const regionalCatalog = useFeatureFlag("gifts.regional-catalog");
  const quietLauncher = useQuietPopups();
  const noticeOnOpen = useFeatureFlag("gifts.removal-notice-on-open");
  const enabled = regionalCatalog && noticeOnOpen;
  const { data } = useGiftRemovalNotice(scope, enabled);
  const { mutate: acknowledge } = useAckGiftNotice();
  const [closedRunId, setClosedRunId] = useState(null);
  const runId = data?.runId ?? null;
  if (!enabled || !runId || !data || data.items.length === 0 || runId === closedRunId) return null;
  const close = () => {
    setClosedRunId(runId);
    acknowledge({ scope, runId });
  };
  if (quietLauncher) {
    return (
      <QuietGiftRemoval
        scope={scope}
        items={data.items}
        describeMapping={describeMapping}
        onSwapGift={
          onSwapGift
            ? (mappingId) => {
                close();
                onSwapGift(mappingId);
              }
            : undefined
        }
        onClose={close}
      />
    );
  }
  return <GiftRemovalNoticeModal items={data.items} describeMapping={describeMapping} onClose={close} />;
});

function GiftRemovalNoticeModal({ items: items2, describeMapping, onClose }) {
  const t2 = useT();
  const tGift = useTGift();
  const titleId = useId();
  return (
    <div className="modal-overlay">
      <dialog
        open
        className="modal-container"
        aria-modal="true"
        aria-labelledby={titleId}
        style={{ position: "static", margin: 0, border: "none", color: "inherit", maxWidth: 520, padding: 24 }}
      >
        <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 16 }}>
          <h2 id={titleId} className="modal-title" style={{ marginBottom: 8 }}>
            {t2("Gifts removed from your country")}
          </h2>
          <button type="button" onClick={onClose} className="modal-close" aria-label={t2("Close")}>
            ×
          </button>
        </div>
        <p style={{ fontSize: 13, color: "var(--text-secondary)", lineHeight: 1.55, margin: 0 }}>
          {t2(
            "TikTok no longer offers these gifts in your country. Your mappings were kept and work again if the gift comes back.",
          )}
        </p>
        <ul
          style={{
            listStyle: "none",
            padding: 0,
            margin: "16px 0 0",
            display: "flex",
            flexDirection: "column",
            gap: 8,
          }}
        >
          {items2.map((item) => {
            const action = describeMapping?.(item.mappingId) ?? null;
            return (
              <li key={item.mappingId} style={{ display: "flex", alignItems: "center", gap: 10 }}>
                {item.imageUrl ? (
                  <img
                    src={item.imageUrl}
                    alt=""
                    width={28}
                    height={28}
                    style={{ borderRadius: 6, objectFit: "cover", flexShrink: 0 }}
                  />
                ) : (
                  <div
                    style={{ width: 28, height: 28, borderRadius: 6, background: "var(--bg-secondary)", flexShrink: 0 }}
                  />
                )}
                <span style={{ flex: 1, minWidth: 0, fontSize: 13, overflow: "hidden", textOverflow: "ellipsis" }}>
                  <span style={{ whiteSpace: "nowrap" }}>{tGift(item.name)}</span>
                  <span style={{ color: "var(--text-secondary)" }}>
                    {" · "}
                    {item.coinValue}
                  </span>
                  {action && (
                    <span style={{ color: "var(--text-secondary)" }}>
                      {" → "}
                      {action}
                    </span>
                  )}
                </span>
                <span
                  style={{
                    fontSize: 11,
                    fontWeight: 600,
                    whiteSpace: "nowrap",
                    color: item.reason === "campaign_ended" ? "#f59e0b" : "#f87171",
                  }}
                >
                  {item.reason === "campaign_ended" ? t2("Campaign ended") : t2("Removed by TikTok")}
                </span>
              </li>
            );
          })}
        </ul>
        <button
          type="button"
          className="btn btn--primary btn--lg"
          onClick={onClose}
          style={{ marginTop: 18, width: "100%" }}
        >
          {t2("Got it")}
        </button>
      </dialog>
    </div>
  );
}
