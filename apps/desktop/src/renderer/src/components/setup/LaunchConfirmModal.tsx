import { useState } from "react";
import { gtaProfileForGame } from "../../../../shared/game-connection-types";
import { useGameOpenFolder } from "../../data/setup";
import { Modal } from "../Modal";
import { QuietConfirm } from "../launcher/popups/QuietConfirm";
import { PopIcon } from "../launcher/popups/icons";
import { useQuietPopups } from "../launcher/popups/useQuietPopups";
import { GtaSafetyNotice } from "./GtaSafetyNotice";
import { EacBypassBanner } from "./banners/EacBypassBanner";
import { useT } from "@hms/i18n/react";

export function getAntiCheat(game2) {
  const cfg = game2.engineConfig;
  if (!cfg || typeof cfg !== "object") return null;
  const antiCheat = cfg.antiCheat;
  if (!antiCheat || typeof antiCheat !== "object") return null;
  const type2 = antiCheat.type;
  return type2 === "launch-flag" || type2 === "direct-exe" ? antiCheat : null;
}

function hasStoreDeclaration(game2, store) {
  const cfg = game2.engineConfig;
  if (!cfg || typeof cfg !== "object") return false;
  const stores = cfg.stores;
  if (!stores || typeof stores !== "object") return false;
  const raw = stores[store];
  if (!raw || typeof raw !== "object") return false;
  const o = raw;
  return (
    o.antiCheat === null &&
    (o.launch === "gdk-registered-exe" || o.launch === "launcher-only" || o.launch === "epic-launcher-uri")
  );
}

export function getAntiCheatForStore(game2, store) {
  if (store !== "steam" && hasStoreDeclaration(game2, store)) return null;
  return getAntiCheat(game2);
}

export function LaunchConfirmModal({ game: game2, antiCheat, store = "steam", onConfirm, onCancel }) {
  const t2 = useT();
  const [acknowledged, setAcknowledged] = useState(false);
  const openFolder = useGameOpenFolder(game2.id);
  const isGtaV = gtaProfileForGame(game2) === "gta-v" && antiCheat.type === "launch-flag";
  const quietLauncher = useQuietPopups();
  if (quietLauncher) {
    return (
      <QuietConfirm
        size="m"
        icon={isGtaV ? "shield" : "warn"}
        tone="warning"
        title={isGtaV ? t2("GTA mod safety") : t2("Launch without {label}?", { label: antiCheat.label })}
        lede={
          isGtaV
            ? t2("HypeMyStream GTA mods are for Story Mode only. BattlEye must be disabled for mods to load.")
            : undefined
        }
        confirmLabel={t2("Launch")}
        onConfirm={onConfirm}
        onCancel={onCancel}
        confirmDisabled={!acknowledged}
        footerStart={
          isGtaV ? (
            <button
              type="button"
              className="qp-btn qp-ghost qp-flush"
              onClick={() => openFolder.mutate()}
              disabled={openFolder.isPending}
            >
              <PopIcon name="folder" />
              {openFolder.isPending ? t2("Opening…") : t2("Open install folder")}
            </button>
          ) : (
            <span className="qp-hint">{t2("Tick the box to launch")}</span>
          )
        }
      >
        {isGtaV ? (
          <GtaSafetyNotice
            acknowledged={acknowledged}
            onAcknowledgedChange={setAcknowledged}
            launchFlag={store === "steam" ? antiCheat.flag : undefined}
            showLauncherInstructions={store !== "steam"}
            hideHeading
          />
        ) : (
          <>
            <EacBypassBanner />
            <label className="qp-chk">
              <input
                type="checkbox"
                checked={acknowledged}
                onChange={(event2) => setAcknowledged(event2.target.checked)}
              />
              <span>
                {t2("I understand — launch {name} without {label}", { name: game2.name, label: antiCheat.label })}
              </span>
            </label>
          </>
        )}
      </QuietConfirm>
    );
  }
  return (
    <Modal
      title={isGtaV ? t2("GTA mod safety") : t2("Launch without {label}?", { label: antiCheat.label })}
      onClose={onCancel}
    >
      <div className="launch-confirm">
        {isGtaV ? (
          <>
            <GtaSafetyNotice
              acknowledged={acknowledged}
              onAcknowledgedChange={setAcknowledged}
              launchFlag={store === "steam" ? antiCheat.flag : undefined}
              showLauncherInstructions={store !== "steam"}
            />
            <button
              type="button"
              className="btn btn--secondary"
              onClick={() => openFolder.mutate()}
              disabled={openFolder.isPending}
            >
              {openFolder.isPending ? t2("Opening…") : t2("Open install folder")}
            </button>
          </>
        ) : (
          <>
            <EacBypassBanner />
            <label className="launch-confirm__ack">
              <input
                type="checkbox"
                checked={acknowledged}
                onChange={(event2) => setAcknowledged(event2.target.checked)}
              />
              <span>
                {t2("I understand — launch {name} without {label}", { name: game2.name, label: antiCheat.label })}
              </span>
            </label>
          </>
        )}
        <div className="launch-confirm__actions">
          <button type="button" className="btn btn--secondary" onClick={onCancel}>
            {t2("Cancel")}
          </button>
          <button type="button" className="btn btn--primary" onClick={onConfirm} disabled={!acknowledged}>
            {t2("Launch")}
          </button>
        </div>
      </div>
    </Modal>
  );
}
