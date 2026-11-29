import { platformLabel } from "../../../data/live";
import { LuckyKindIcon } from "../../lucky/LuckyKindIcon";
import { ViewerAvatar } from "../top/ViewerAvatar";
import { CxIcon, PlatformMark } from "./icons";
import { useT } from "@hms/i18n/react";

function badgeCount(count) {
  return count > 99 ? "99+" : String(count);
}
function AccountFace({ email, avatarUrl }) {
  return <ViewerAvatar name={email ?? "?"} src={avatarUrl} className="qlc-face" />;
}

export function AccountButton({ email, avatarUrl, unread, open, active, ring, onToggle }) {
  const t2 = useT();
  return (
    <button
      type="button"
      className={`qlc-acct${open ? " is-open" : ""}${active ? " is-on" : ""}${ring ? " has-ring" : ""}`}
      aria-haspopup="menu"
      aria-expanded={open}
      aria-label={
        unread > 0 ? t2("Account: {count} new support replies", { count: badgeCount(unread) }) : t2("Account")
      }
      title={email ?? undefined}
      onClick={(e) => onToggle(e.currentTarget)}
    >
      <AccountFace email={email} avatarUrl={avatarUrl} />
      {unread > 0 && (
        <span className="qlc-ub ql-num" aria-hidden="true">
          {badgeCount(unread)}
        </span>
      )}
    </button>
  );
}

export function AccountMenuItems({
  email,
  localDevelopment = false,
  avatarUrl,
  platform,
  handle: handle2,
  unread,
  version,
  update,
  onNavigate,
  onOpenLucky,
  onLogout,
  onUpdate,
}) {
  const t2 = useT();
  const goesLiveAs = t2("Goes LIVE as {handle}", { handle: "|h|" }).split("|h|");
  const page = (id2, icon, label2, count) => ({
    id: id2,
    icon: <CxIcon name={icon} size={18} />,
    label: label2,
    count,
    open: () => onNavigate(id2),
  });
  const lucky = (kind, label2, open) => ({
    id: `lucky-${kind}`,
    icon: (
      <span className="qlc-mlk" aria-hidden="true">
        <LuckyKindIcon kind={kind} />
      </span>
    ),
    label: label2,
    open: () => open(kind),
  });
  const items2 = [
    page("settings", "gear", t2("Settings")),
    page("webhooks", "hook", t2("Webhooks")),
    ...(onOpenLucky
      ? [lucky("wheel", t2("Lucky Wheel"), onOpenLucky), lucky("cards", t2("Lucky Cards"), onOpenLucky)]
      : []),
    page("support", "help", t2("Help & support"), unread),
    page("news", "spark", t2("News & updates")),
  ];
  return (
    <>
      <div className="qlc-who">
        <span className="qlc-acct is-static" aria-hidden="true">
          <AccountFace email={email} avatarUrl={avatarUrl} />
        </span>
        <div>
          <b>{email ?? t2("Signed in")}</b>
          <span>{localDevelopment ? "Self-hosted · runs on this computer" : t2("HypeMyStream account")}</span>
        </div>
      </div>
      <div className="qlc-asl">
        <PlatformMark platform={platform} />
        {handle2 ? (
          <span>
            {goesLiveAs[0]}
            <b>@{handle2}</b>
            {goesLiveAs[1]}
          </span>
        ) : (
          <span>{t2("No {platform} username yet", { platform: platformLabel(platform) })}</span>
        )}
      </div>
      {update && (
        <button type="button" role="menuitem" tabIndex={-1} className="qlc-mi is-upd" onClick={onUpdate}>
          {update.kind === "ready" ? (
            <>
              <span className="qlc-uring is-done is-sm" aria-hidden="true">
                <CxIcon name="restart" size={12} />
              </span>
              {t2("Restart to update")}
              <span className="qlc-nw">v{update.version}</span>
            </>
          ) : update.kind === "downloading" ? (
            <>
              <span className="qlc-uring is-sm" style={{ "--p": update.percent }} aria-hidden="true" />
              {t2("Updating {percent}%", { percent: update.percent })}
            </>
          ) : (
            <>
              <span className="qlc-uring is-fail is-sm" aria-hidden="true">
                <CxIcon name="alert" size={12} />
              </span>
              {t2("Update failed")}
            </>
          )}
        </button>
      )}
      {items2.map((item) => (
        <button key={item.id} type="button" role="menuitem" tabIndex={-1} className="qlc-mi" onClick={item.open}>
          {item.icon}
          <span className="qlc-mil">{item.label}</span>
          {item.count ? (
            <span className="qlc-cnt ql-num">{t2("{count} new", { count: badgeCount(item.count) })}</span>
          ) : null}
        </button>
      ))}
      {!localDevelopment && (
        <>
          <hr className="qlc-mdiv" />
          <button type="button" role="menuitem" tabIndex={-1} className="qlc-mi is-out" onClick={onLogout}>
            <CxIcon name="out" size={18} />
            <span className="qlc-mil">{t2("Log Out")}</span>
          </button>
        </>
      )}
      {version && (
        <div className="qlc-mver">
          <span className={`qlc-dot${update?.kind === "ready" ? " is-acc" : " is-ok"}`} aria-hidden="true" />
          {update?.kind === "ready"
            ? t2("HypeMyStream {version} · v{next} ready to install", { version, next: update.version })
            : t2("HypeMyStream {version}", { version })}
        </div>
      )}
    </>
  );
}
