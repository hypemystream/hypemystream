import { useId, useRef, useState } from "react";
import { TRIGGER_ICON } from "../webhooks/WebhooksPageView";
import { SIcon } from "./SndIcons";
import { SndModal } from "./SndModal";
import { COIN_TIERS, coinRangeShort, usesTotal, mappingName, sizeText } from "./model";
import { tCount } from "@hms/i18n";
import { useT, useTGift } from "@hms/i18n/react";

export function ConfirmDelete({ title, body, confirmLabel, onConfirm, onCancel }) {
  const t = useT();
  const titleId = useId();
  const cancelRef = useRef(null);
  const [busy, setBusy] = useState(false);
  return (
    <SndModal
      className="snd-dlg"
      role="alertdialog"
      labelledBy={titleId}
      onClose={onCancel}
      initialFocus={cancelRef}
      backdropCloses
    >
      <div className="snd-dh">
        <span className="snd-dic" aria-hidden="true">
          <SIcon name="trash" />
        </span>
        <h3 id={titleId}>{title}</h3>
      </div>
      <div className="snd-dbody">{body}</div>
      <div className="snd-df">
        <button ref={cancelRef} type="button" className="snd-btn is-sec" onClick={onCancel}>
          {t("Cancel")}
        </button>
        <button
          type="button"
          className="snd-btn is-dng"
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            try {
              await onConfirm();
            } catch {
            } finally {
              setBusy(false);
            }
          }}
        >
          <SIcon name="trash" />
          {confirmLabel}
        </button>
      </div>
    </SndModal>
  );
}

export function GiftSizeSetup({ sounds, platform, room, onSave, onCancel }) {
  const t = useT();
  const titleId = useId();
  const [picked, setPicked] = useState(() => COIN_TIERS.map(() => null));
  const [busy, setBusy] = useState(false);
  const chosen = COIN_TIERS.flatMap((r, i) => {
    const id = picked[i];
    return id ? [{ min: r.min, max: r.max, audioUploadId: id }] : [];
  });
  const unit = platform === "youtube" ? t("Jewels") : t("coins");
  return (
    <SndModal className="snd-dlg snd-tierdlg" labelledBy={titleId} onClose={onCancel} backdropCloses>
      <div className="snd-dh">
        <span className="snd-dic is-acc" aria-hidden="true">
          <SIcon name="dia" />
        </span>
        <h3 id={titleId}>{t("Sounds by gift size")}</h3>
      </div>
      <div className="snd-dbody">
        <p>{t("Bigger gifts get bigger sounds. Pick a sound for each size you want; leave one blank to skip it.")}</p>
        {sounds.length === 0 ? (
          <p className="snd-warn">{t("Add a few sounds to Your sounds first, then come back here.")}</p>
        ) : (
          <div className="snd-tiers-list">
            {COIN_TIERS.map((r, i) => (
              <label key={coinRangeShort(r.min, r.max)} className="snd-tierrow">
                <span className="snd-tierr">
                  {coinRangeShort(r.min, r.max)} {unit}
                </span>
                <span className="snd-tierbar" style={{ "--w": `${(i + 1) * 20}%` }} aria-hidden="true" />
                <select
                  value={picked[i] ?? ""}
                  onChange={(e) => {
                    const next = [...picked];
                    next[i] = e.target.value || null;
                    setPicked(next);
                  }}
                >
                  <option value="">{t("No sound (skip)")}</option>
                  {sounds.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.originalName}
                    </option>
                  ))}
                </select>
              </label>
            ))}
          </div>
        )}
        <p className="snd-chint">
          <SIcon name="info" /> {t("A gift with its own sound plays that sound instead, so it never plays two.")}
        </p>
        {room !== null && chosen.length > room && (
          <p className="snd-chint snd-warn">
            <SIcon name="lock" />{" "}
            {tCount(
              room,
              "Your plan has room for {count} more sound, so the rest are saved but locked.",
              "Your plan has room for {count} more sounds, so the rest are saved but locked.",
            )}
          </p>
        )}
      </div>
      <div className="snd-df">
        <button type="button" className="snd-btn is-sec" onClick={onCancel}>
          {t("Cancel")}
        </button>
        <button
          type="button"
          className="snd-btn is-pri"
          disabled={busy || chosen.length === 0}
          onClick={async () => {
            setBusy(true);
            try {
              await onSave(chosen);
              onCancel();
            } catch {
            } finally {
              setBusy(false);
            }
          }}
        >
          {busy
            ? t("Saving…")
            : chosen.length === 0
              ? t("Add sounds")
              : tCount(chosen.length, "Add {count} sound", "Add {count} sounds")}
        </button>
      </div>
    </SndModal>
  );
}

const MAX_ROWS = 5;

export function DeleteSoundDialog({ sound, uses, giftMap, onConfirm, onCancel }) {
  const t = useT();
  const tGift = useTGift();
  const titleId = useId();
  const cancelRef = useRef(null);
  const [busy, setBusy] = useState(false);
  const total = usesTotal(uses);
  const rows = [
    ...uses.soundboard.map((m) => ({
      key: `sb:${m.id}`,
      art: <SIcon name="eq" />,
      name: mappingName(m, giftMap, t, tGift),
      effect: t("Its soundboard key plays nothing"),
    })),
    ...uses.jumpscares.map((m) => ({
      key: `js:${m.id}`,
      art: m.mediaUrl ? <img src={m.mediaUrl} alt="" draggable={false} /> : <SIcon name={TRIGGER_ICON[m.trigger]} />,
      name: mappingName(m, giftMap, t, tGift),
      effect: m.mediaUrl ? t("Keeps its picture, no sound") : t("Sound only, so it shows nothing"),
      warn: !m.mediaUrl,
    })),
    ...uses.games.map((g) => ({
      key: `game:${g.gameId}`,
      art: <SIcon name="gift" />,
      name: g.name,
      effect: tCount(g.count, "{count} gift event plays no sound", "{count} gift events play no sound"),
    })),
    ...(uses.webhooks > 0
      ? [
          {
            key: "webhooks",
            art: <SIcon name="arrow" />,
            name: t("Webhooks"),
            effect: tCount(uses.webhooks, "{count} webhook plays no sound", "{count} webhooks play no sound"),
          },
        ]
      : []),
  ];
  const visible = rows.length > MAX_ROWS ? rows.slice(0, MAX_ROWS - 1) : rows;
  return (
    <SndModal
      className="snd-dlg"
      role="alertdialog"
      labelledBy={titleId}
      onClose={onCancel}
      initialFocus={cancelRef}
      backdropCloses
    >
      <div className="snd-dh">
        <span className="snd-dic" aria-hidden="true">
          <SIcon name="trash" />
        </span>
        <div>
          <h3 id={titleId}>{t("Delete {name}?", { name: sound.originalName })}</h3>
          <span className="snd-dsub">
            {sizeText(sound.sizeBytes, t)}
            {" · "}
            {t("from Your sounds")}
          </span>
        </div>
      </div>
      {total === 0 ? (
        <p className="snd-dp">{t("Nothing uses it. This can't be undone.")}</p>
      ) : (
        <>
          <p className="snd-dp">
            {tCount(
              total,
              "{count} thing uses it. Here's what happens to it:",
              "{count} things use it. Here's what happens to each:",
            )}
          </p>
          <div className="snd-uses">
            {visible.map((r) => (
              <div key={r.key} className="snd-use">
                <span className="snd-ut">{r.art}</span>
                <b>{r.name}</b>
                <span className={`snd-ue${r.warn ? " is-w" : ""}`}>{r.effect}</span>
              </div>
            ))}
            {visible.length < rows.length && (
              <div className="snd-use is-more">{t("and {count} more", { count: rows.length - visible.length })}</div>
            )}
          </div>
        </>
      )}
      <div className="snd-df">
        <button ref={cancelRef} type="button" className="snd-btn is-sec" onClick={onCancel}>
          {t("Cancel")}
        </button>
        <button
          type="button"
          className="snd-btn is-dng"
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            try {
              await onConfirm();
            } catch {
            } finally {
              setBusy(false);
            }
          }}
        >
          <SIcon name="trash" />
          {t("Delete sound")}
        </button>
      </div>
    </SndModal>
  );
}
