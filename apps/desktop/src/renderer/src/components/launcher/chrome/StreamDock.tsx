import { platformLabel } from "../../../data/live";
import { Art } from "../art";
import { PlatformMark, CxIcon } from "./icons";
import { useT } from "@hms/i18n/react";

export function StreamDock({ model, actions, switchMenu, switchWrapRef }) {
  const t2 = useT();
  const p = platformLabel(model.platform);
  const { game: game2 } = model;
  return (
    <div className={`qlc-dock${model.switchError ? " is-am" : ""}`}>
      {model.handle ? (
        <button
          type="button"
          className={`qlc-hchip${model.editing ? " is-open" : ""}${model.locked ? " is-locked" : ""}`}
          aria-haspopup="dialog"
          aria-expanded={model.editing}
          aria-disabled={model.locked || undefined}
          aria-label={
            model.locked
              ? t2("{platform} username {handle}. Locked while you're LIVE. End LIVE to change it.", {
                  platform: p,
                  handle: `@${model.handle}`,
                })
              : t2("{platform} username {handle}. Click to edit", { platform: p, handle: `@${model.handle}` })
          }
          title={
            model.locked
              ? t2("Locked while you're LIVE. End LIVE to change it.")
              : t2("Edit your {platform} username", { platform: p })
          }
          onClick={(e) => {
            if (!model.locked) actions.onEditHandle(e.currentTarget);
          }}
        >
          <PlatformMark platform={model.platform} />
          <span className="qlc-h">@{model.handle}</span>
          <CxIcon name="edit" size={15} className="qlc-pen" />
          <CxIcon name="lock" size={14} className="qlc-lk" />
        </button>
      ) : (
        <button
          type="button"
          className={`qlc-hchip is-add${model.editing ? " is-open" : ""}`}
          aria-haspopup="dialog"
          aria-expanded={model.editing}
          onClick={(e) => actions.onEditHandle(e.currentTarget)}
        >
          <PlatformMark platform={model.platform} />
          <span className="qlc-h">{t2("Add {platform} username", { platform: p })}</span>
          <CxIcon name="plus" size={15} className="qlc-plus" />
        </button>
      )}
      <span className="qlc-dsep" aria-hidden="true" />
      {game2 ? (
        <div
          className="qlc-gcell"
          title={
            model.switchError
              ? t2("Couldn't switch game. Try again.")
              : model.switched
                ? t2("Switched. Your LIVE is still going.")
                : model.noEvents
                  ? t2("{game} has no gift events yet — viewers' gifts won't do anything. Open the game to add some.", {
                      game: game2.name,
                    })
                  : game2.running
                    ? t2("{game} · game running, mod connected", { game: game2.name })
                    : game2.name
          }
        >
          <span className="qlc-th" aria-hidden="true">
            <Art src={game2.art} name={game2.name} />
            {model.switched ? (
              <span className="qlc-md is-okc">
                <CxIcon name="check" size={10} />
              </span>
            ) : model.switchError || model.noEvents ? (
              <span className="qlc-md is-wn" />
            ) : game2.running ? (
              <span className="qlc-md" />
            ) : null}
          </span>
          <span className="qlc-two">
            {model.switchError ? (
              <span className="qlc-lb is-wn">{t2("Couldn't switch")}</span>
            ) : model.switched ? (
              <span className="qlc-lb is-ok">
                <CxIcon name="check" size={12} />
                {t2("Switched")}
              </span>
            ) : model.noEvents ? (
              <span className="qlc-lb is-wn">{t2("No gift events")}</span>
            ) : (
              <span className="qlc-lb">{t2("Playing")}</span>
            )}
            <span className="qlc-vl">{game2.name}</span>
          </span>
          <span ref={switchWrapRef} className="qlc-swwrap">
            <button
              type="button"
              className={`qlc-sw${model.switchOpen ? " is-open" : ""}`}
              aria-haspopup="dialog"
              aria-expanded={model.switchOpen}
              aria-label={t2("Switch the game gifts go to")}
              onClick={actions.onToggleSwitch}
            >
              <span className="qlc-w">{t2("Switch")}</span>
              <CxIcon name="down" size={16} />
            </button>
            {switchMenu}
          </span>
        </div>
      ) : (
        <button type="button" className="qlc-addg" title={t2("Gifts need a game to go to")} onClick={actions.onAddGame}>
          <span className="qlc-ag" aria-hidden="true">
            <CxIcon name="plus" size={16} />
          </span>
          {t2("Add a game")}
        </button>
      )}
    </div>
  );
}
