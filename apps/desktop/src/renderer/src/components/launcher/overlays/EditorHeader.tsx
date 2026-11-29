import { useState, useRef } from "react";
import {
  useDuplicateStreamOverlay,
  useDeleteStreamOverlay,
  getStreamOverlayUrl,
  regenerateStreamOverlayUrl,
} from "../../../data/stream-overlays";
import { notify } from "../../../lib/toast";
import { QgPopover, QgMenuItem, QgMenuRule, QgConfirm } from "../quiet-game/QgPopover";
import { copyText } from "../system/runtime";
import { CopyGuide } from "./CopyGuide";
import { OvlIcon } from "./icons";
import { copyGuideHidden } from "./model";
import { OvlSwitch } from "./parts";
import { useT } from "@hms/i18n/react";

export function EditorHeader({
  overlayId,
  name,
  fallbackName,
  onName,
  enabled,
  onEnabled,
  icon,
  typeName,
  meta,
  linkBase,
  sourceSize,
  onDeleted,
  onSelect,
  initialGuide,
  children,
}) {
  const t = useT();
  const duplicate = useDuplicateStreamOverlay();
  const remove = useDeleteStreamOverlay();
  const [renaming, setRenaming] = useState(false);
  const [menu, setMenu] = useState(null);
  const [confirm, setConfirm] = useState(null);
  const [guide, setGuide] = useState(initialGuide ? { copied: true } : null);
  const nameRef = useRef(null);
  const startRename = () => {
    setRenaming(true);
    requestAnimationFrame(() => nameRef.current?.select());
  };
  const copyLink = async (fromGuide) => {
    try {
      const url = await getStreamOverlayUrl(overlayId);
      if (!(await copyText(url))) throw new Error("clipboard unavailable");
      if (fromGuide || !copyGuideHidden()) setGuide({ copied: true });
      else notify.success(t("Copied"), { description: t("Paste the link into OBS or TikTok LIVE Studio.") });
    } catch {
      notify.error(t("Couldn't copy the link"), { description: t("Check your connection and try again.") });
    }
  };
  return (
    <section className="ovl-pnl ovl-editor" aria-label={name}>
      <header className="ovl-ehead">
        <span className="ovl-etile" aria-hidden="true">
          <OvlIcon name={icon} size={22} />
        </span>
        <div className="ovl-etitle">
          <div className="ovl-ename">
            {renaming ? (
              <input
                ref={nameRef}
                aria-label={t("Overlay name")}
                value={name}
                maxLength={40}
                onChange={(e) => onName(e.currentTarget.value)}
                onBlur={() => {
                  setRenaming(false);
                  if (!name.trim()) onName(fallbackName);
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === "Escape") e.currentTarget.blur();
                }}
              />
            ) : (
              <>
                <span>{name}</span>
                <button type="button" aria-label={t("Rename")} title={t("Rename")} onClick={startRename}>
                  <OvlIcon name="edit" size={16} />
                </button>
              </>
            )}
          </div>
          <div className="ovl-emeta">
            <span className="ovl-chip">
              <OvlIcon name={icon} size={13} />
              {typeName}
            </span>
            <span className="ovl-gm">{meta}</span>
          </div>
        </div>
        <div className="ovl-togrow">
          <span className="ovl-tl">
            {t("On stream")}
            <small>{t("Shows and counts")}</small>
          </span>
          <OvlSwitch checked={enabled} label={t("On stream")} onChange={onEnabled} />
        </div>
        <div className="ovl-linkbox" title={t("Your overlay's private link")}>
          <OvlIcon name="lock" size={15} />
          <span className="ovl-u">
            {linkBase ?? t("overlay")}/<b>••••••••••</b>
          </span>
          <button type="button" className="ovl-btn ovl-btn-pri" onClick={() => void copyLink(false)}>
            <OvlIcon name="copy" size={16} />
            {t("Copy link")}
          </button>
        </div>
        <button type="button" className="ovl-howto" onClick={() => setGuide({ copied: false })}>
          {t("How to add it")}
          <OvlIcon name="right" size={14} />
        </button>
        <button
          type="button"
          className="ovl-iconbtn"
          aria-label={t("More")}
          aria-haspopup="menu"
          aria-expanded={menu !== null}
          onClick={(e) => setMenu(e.currentTarget)}
        >
          <OvlIcon name="dots" size={18} />
        </button>
        {menu && (
          <QgPopover anchor={menu} onClose={() => setMenu(null)} align="right" label={t("More")} className="ovl-pop">
            <QgMenuItem
              icon={<OvlIcon name="edit" size={16} />}
              onClick={() => {
                setMenu(null);
                startRename();
              }}
            >
              {t("Rename")}
            </QgMenuItem>
            <QgMenuItem
              icon={<OvlIcon name="dup" size={16} />}
              disabled={duplicate.isPending}
              onClick={() => {
                setMenu(null);
                duplicate.mutate(overlayId, {
                  onSuccess: (copy) => onSelect(copy.id),
                  onError: () =>
                    notify.error(t("Couldn't duplicate the overlay"), {
                      description: t("You may have the most overlays you can make."),
                    }),
                });
              }}
            >
              {t("Duplicate")}
            </QgMenuItem>
            <QgMenuItem
              icon={<OvlIcon name="restart" size={16} />}
              onClick={() => {
                setMenu(null);
                setConfirm("regenerate");
              }}
            >
              {t("Get a new link")}
              <span className="ovl-mi-sub">{t("The old link stops working in OBS")}</span>
            </QgMenuItem>
            <QgMenuRule />
            <QgMenuItem
              icon={<OvlIcon name="trash" size={16} />}
              danger
              onClick={() => {
                setMenu(null);
                setConfirm("delete");
              }}
            >
              {t("Delete overlay")}
              <span className="ovl-mi-sub">{t("Remove it from OBS too")}</span>
            </QgMenuItem>
          </QgPopover>
        )}
      </header>
      {children}
      {guide && (
        <CopyGuide
          name={name}
          size={sourceSize}
          copied={guide.copied}
          onCopy={() => void copyLink(true)}
          onClose={() => setGuide(null)}
        />
      )}
      {confirm === "regenerate" && (
        <QgConfirm
          title={t("Get a new link?")}
          body={t("The old link stops working right away. Paste the new one into OBS or LIVE Studio.")}
          confirmLabel={t("Get a new link")}
          onCancel={() => setConfirm(null)}
          onConfirm={async () => {
            setConfirm(null);
            try {
              const url = await regenerateStreamOverlayUrl(overlayId);
              await copyText(url);
              notify.success(t("New link ready"), { description: t("It's copied. Paste it into your streaming app.") });
            } catch {
              notify.error(t("Couldn't make a new link"), { description: t("Please try again.") });
            }
          }}
        />
      )}
      {confirm === "delete" && (
        <QgConfirm
          title={t("Delete {name}?", { name })}
          body={t("It disappears from your stream right away and its link stops working. This can't be undone.")}
          confirmLabel={t("Delete overlay")}
          onCancel={() => setConfirm(null)}
          onConfirm={() => {
            setConfirm(null);
            remove.mutate(overlayId, {
              onSuccess: onDeleted,
              onError: () => notify.error(t("Couldn't delete the overlay"), { description: t("Please try again.") }),
            });
          }}
        />
      )}
    </section>
  );
}
