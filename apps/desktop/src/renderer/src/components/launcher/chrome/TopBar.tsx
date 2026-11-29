import { useRef } from "react";
import { UpdateChip } from "../QuietFrame";
import { AccountButton } from "./AccountMenu";
import { LiveCapsule, CapsuleGhosts } from "./LiveCapsule";
import { StreamDock } from "./StreamDock";
import { useBarFit, fitClasses } from "./useBarFit";
import { useT } from "@hms/i18n/react";

const TABS = [
  { tab: "dashboard", label: "Play" },
  { tab: "library", label: "Library" },
  { tab: "soundboard", label: "Sounds & Scares" },
  { tab: "overlays", label: "Overlays" },
  { tab: "tts", label: "TTS" },
];

export function TopBarView(props) {
  const t2 = useT();
  const barRef = useRef(null);
  const { capsule, dock, chip } = props;
  const streaming = capsule.kind === "live" || capsule.kind === "reconnecting";
  const contentKey = [
    t2("Go LIVE"),
    props.onUpgrade ? t2("Upgrade to {tier}", { tier: "Pro" }) : "",
    dock.platform,
    dock.handle ?? "",
    dock.game?.name ?? "",
    dock.game ? "g" : "",
    capsule.giftUnit,
    chip ? `${chip.kind}:${capsule.kind}` : "",
  ].join("|");
  const fit = useBarFit(barRef, contentKey, { present: chip !== null, streaming });
  return (
    <header ref={barRef} className={`ql-topbar${fitClasses(fit)}`}>
      <button type="button" className="qlc-brand" aria-label="HypeMyStream" onClick={() => props.onTab("dashboard")}>
        <span className="qlc-mark" aria-hidden="true">
          <svg viewBox="0 0 24 24" width={16} height={16} aria-hidden="true">
            <path d="M13.2 2 4.5 13.4h6.3L9.9 22l8.6-11.4h-6.3z" />
          </svg>
        </span>
        <span className="qlc-wm">
          HypeMyStream{props.version && <span className="qlc-bver ql-num">{props.version}</span>}
        </span>
      </button>
      <nav className="qlc-tabs" aria-label={t2("Main")}>
        {TABS.map(({ tab, label: label2 }) => (
          <button
            key={tab}
            type="button"
            className={`qlc-tab${props.activeTab === tab ? " is-on" : ""}`}
            aria-current={props.activeTab === tab ? "page" : undefined}
            onClick={() => props.onTab(tab)}
          >
            {t2(label2)}
          </button>
        ))}
      </nav>
      {props.onUpgrade && (
        <button
          type="button"
          className="qlc-upgrade"
          aria-label={t2("Upgrade to {tier}", { tier: "Pro" })}
          title={t2("Upgrade to {tier}", { tier: "Pro" })}
          onClick={props.onUpgrade}
        >
          <svg className="qlc-upgrade-crown qlc-i" width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
            <path d="m3 6 5 4 4-6 4 6 5-4-2 12H5zM6 21h12" />
          </svg>
          <span className="qlc-upgrade-full">{t2("Upgrade to {tier}", { tier: "Pro" })}</span>
          <span className="qlc-upgrade-short" aria-hidden="true">
            {t2("Upgrade")}
          </span>
          <svg className="qlc-upgrade-arrow qlc-i" width="15" height="15" viewBox="0 0 24 24" aria-hidden="true">
            <path d="M5 12h14m-6-6 6 6-6 6" />
          </svg>
        </button>
      )}
      <span className="qlc-sp" />
      <div className="qlc-cluster">
        <LiveCapsule model={capsule} actions={props.capsuleActions} />
        <CapsuleGhosts platform={capsule.platform} handle={capsule.handle} giftUnit={capsule.giftUnit} />
        <StreamDock
          model={dock}
          actions={props.dockActions}
          switchMenu={props.switchMenu}
          switchWrapRef={props.switchWrapRef}
        />
        {chip && <UpdateChip update={chip} onClick={props.onChip} />}
        <AccountButton
          email={props.account.email}
          avatarUrl={props.account.avatarUrl}
          unread={props.account.unread}
          open={props.account.open}
          active={props.account.active}
          ring={chip !== null && fit.chip === 21}
          onToggle={props.onToggleAccount}
        />
      </div>
    </header>
  );
}
