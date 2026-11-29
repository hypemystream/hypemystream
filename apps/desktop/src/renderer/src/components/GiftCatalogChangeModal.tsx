import { useMe } from "../data/auth";
import { QuietGiftChanges } from "./launcher/popups/QuietGiftChanges";
import { useGiftDrives } from "./launcher/popups/gift-drives";
import { useQuietPopups } from "./launcher/popups/useQuietPopups";
import { useWelcomeStep } from "./launcher/popups/welcome-queue";
import { useT } from "@hms/i18n/react";

function ChangeList({ title, items: items2, tone }) {
  return (
    <div style={{ marginTop: 16 }}>
      <div
        style={{
          fontSize: 12,
          fontWeight: 600,
          letterSpacing: 0.3,
          textTransform: "uppercase",
          color: tone === "added" ? "#22c55e" : "#f87171",
        }}
      >
        {title}
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 6, marginTop: 8 }}>
        {items2.map((item) => (
          <div key={item.platformGiftId} style={{ display: "flex", alignItems: "center", gap: 10 }}>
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
            <span style={{ flex: 1, fontSize: 13, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
              {item.name}
            </span>
            <span style={{ fontSize: 12, color: "var(--text-secondary)" }}>{item.coinValue}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

export function GiftCatalogChangeModal(props) {
  const quietLauncher = useQuietPopups();
  return quietLauncher ? <QuietGiftCatalogChange {...props} /> : <ClassicGiftCatalogChange {...props} />;
}

function QuietGiftCatalogChange({ added, removed, onClose, onSwapGift }) {
  const queue = useWelcomeStep(["gifts"]);
  const { data: me } = useMe();
  const drivesFor = useGiftDrives();
  const code = me?.giftSettings?.marketCode ?? null;
  const market = code ? me?.giftSettings?.availableMarkets?.find((m2) => m2.code === code) : undefined;
  if (!queue.active) return null;
  return (
    <QuietGiftChanges
      added={added}
      removed={removed}
      country={code ? { code, name: market?.name ?? code.toUpperCase() } : null}
      drivesFor={drivesFor}
      queue={queue}
      onClose={onClose}
      onSwapGift={onSwapGift}
    />
  );
}
function ClassicGiftCatalogChange({ added, removed, onClose }) {
  const t2 = useT();
  return (
    <div className="modal-overlay">
      <div className="modal-container" style={{ maxWidth: 520, padding: 24 }}>
        <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 16 }}>
          <h2 className="modal-title" style={{ marginBottom: 8 }}>
            {t2("Your gift list changed")}
          </h2>
          <button type="button" onClick={onClose} className="modal-close" aria-label={t2("Close")}>
            ×
          </button>
        </div>
        <p style={{ fontSize: 13, color: "var(--text-secondary)", lineHeight: 1.55, margin: 0 }}>
          {t2("TikTok changed some of the gifts you map in your country. Your mappings were kept.")}
        </p>
        {added.length > 0 && <ChangeList title={t2("Newly available")} items={added} tone="added" />}
        {removed.length > 0 && <ChangeList title={t2("No longer available")} items={removed} tone="removed" />}
        <button
          type="button"
          className="btn btn--primary btn--lg"
          onClick={onClose}
          style={{ marginTop: 18, width: "100%" }}
        >
          {t2("Got it")}
        </button>
      </div>
    </div>
  );
}
