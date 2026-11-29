import { useState, useCallback, useMemo, useRef } from "react";
import { QgPopover, QgMenuItem } from "../quiet-game/QgPopover";
import { SIcon, SPlay } from "./SndIcons";
import { SoundDrop, ChooseLine, Choice } from "./controls";
import { useListFit } from "./fit";
import { sortSounds, sizeText, clockText } from "./model";
import { tCount } from "@hms/i18n";
import { useT } from "@hms/i18n/react";

export function LibraryPanel(p) {
  const t = useT();
  const { data, player, usage, firstRun } = p;
  const total = data.sounds.length;
  const allowed = data.filesAllowed;
  const full = allowed !== null && total >= allowed;
  const pct = allowed !== null && allowed > 0 ? Math.min(100, (total / allowed) * 100) : 0;
  const countText =
    allowed === null
      ? t("{used} files", { used: total })
      : t("{used} of {total} files", { used: total, total: allowed });
  const [filter, setFilter] = useState("all");
  const [sort, setSort] = useState("newest");
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [sortMenu, setSortMenu] = useState(null);
  const closeSort = useCallback(() => setSortMenu(null), []);
  const usedCount = data.sounds.filter((a) => usage(a.id) !== null).length;
  const q = query.trim().toLowerCase();
  const list = useMemo(
    () =>
      sortSounds(data.sounds, sort).filter((a) => {
        if (filter === "used" && usage(a.id) === null) return false;
        if (filter === "unused" && usage(a.id) !== null) return false;
        return !q || a.originalName.toLowerCase().includes(q);
      }),
    [data.sounds, sort, filter, q, usage],
  );
  const wrapRef = useRef(null);
  const listRef = useRef(null);
  const fit = useListFit(wrapRef, listRef, list.length, 52);
  const shownCount = open || !fit.overflow ? list.length : list.length - fit.fit === 1 ? fit.fit - 1 : fit.fit;
  const shown = list.slice(0, Math.max(1, shownCount));
  const hidden = list.length - shown.length;
  const sortLabel = {
    newest: t("Newest"),
    oldest: t("Oldest"),
    name: t("Name"),
    largest: t("Largest"),
  };
  const searchable = total >= 12;
  const drop = (
    <SoundDrop
      className={firstRun ? "snd-bigdrop" : "snd-drop"}
      busy={p.uploading}
      disabled={full}
      onFiles={p.onDropFiles}
    >
      {(dragging) =>
        full ? (
          <>
            <span className="snd-dui">
              <SIcon name="upload" />
            </span>
            <span className="snd-dtx">
              <b>{t("No room for more files")}</b>
              <span>
                {data.paymentsEnabled ? t("Delete a sound, or get more space") : t("Delete a sound to make room")}
              </span>
            </span>
          </>
        ) : (
          <>
            <span className="snd-dui">
              <SIcon name="upload" />
            </span>
            <span className="snd-dtx">
              <b>
                {p.uploading ? (
                  t("Uploading…")
                ) : dragging ? (
                  t("Drop to add it")
                ) : (
                  <ChooseLine
                    text={firstRun && total > 0 ? t("Drop more sounds or {choose}") : t("Drop sounds or {choose}")}
                    choose={t("choose files")}
                    onChoose={p.onChoose}
                    disabled={p.uploading}
                  />
                )}
              </b>
              <span>{t("MP3, WAV, OGG or WebM")}</span>
            </span>
          </>
        )
      }
    </SoundDrop>
  );
  return (
    <section className="snd-pnl snd-lib" aria-labelledby="snd-h-lib">
      <header className="snd-phd">
        <span className="snd-emb" aria-hidden="true">
          <SIcon name="note" />
        </span>
        <div className="snd-ttl">
          <h2 id="snd-h-lib">{t("Your sounds")}</h2>
          <p className="snd-sum ql-num">
            <span>{countText}</span>
            {data.planName && (
              <>
                ·<span>{data.planName}</span>
              </>
            )}
          </p>
        </div>
      </header>
      <p className="snd-lsub">{t("One library for the soundboard, jumpscares and your games' gift events.")}</p>
      <div className="snd-quota">
        {full && (
          <div className="snd-qhead">
            <span className="snd-lim">
              <SIcon name="alert" />
              {t("Upload limit reached")}
            </span>
            {data.paymentsEnabled && (
              <button type="button" onClick={p.onUpgrade}>
                {t("Get more space")}
              </button>
            )}
          </div>
        )}
        {allowed !== null && (
          <div
            className="snd-qbar"
            role="meter"
            aria-label={t("Your sounds")}
            aria-valuemin={0}
            aria-valuemax={allowed}
            aria-valuenow={total}
            aria-valuetext={countText}
          >
            <i style={{ width: `${pct}%` }} className={full ? "is-full" : ""} />
          </div>
        )}
      </div>
      {p.uploadError && (
        <div className="snd-uperr" role="alert">
          <SIcon name="alert" />
          <span>{p.uploadError}</span>
          <button type="button" className="snd-ux" aria-label={t("Dismiss")} onClick={p.onDismissError}>
            <SIcon name="x" />
          </button>
        </div>
      )}
      {!firstRun && drop}
      {!firstRun && total > 0 && (
        <div className="snd-lfil">
          <Choice
            legend={t("Show")}
            className="snd-seg"
            value={filter}
            onChange={(f) => {
              setFilter(f);
              setOpen(false);
            }}
            options={[
              { value: "all", label: t("All"), count: total },
              {
                value: "used",
                label: t("In use"),
                count: usedCount,
                title: t("Used by the soundboard, a jumpscare, a game event or a webhook"),
              },
              {
                value: "unused",
                label: t("Not used"),
                count: total - usedCount,
                title: t("Not used by the soundboard, a jumpscare, a game event or a webhook"),
              },
            ]}
          />
          <span className="snd-flex" />
          <button
            type="button"
            className="snd-sortb"
            aria-haspopup="menu"
            aria-expanded={sortMenu !== null}
            aria-label={t("Sort: {order}", { order: sortLabel[sort] })}
            onClick={(e) => setSortMenu(sortMenu ? null : e.currentTarget)}
          >
            {sortLabel[sort]}
            <SIcon name="down" />
          </button>
        </div>
      )}
      {!firstRun && searchable && (
        <label className="snd-lsrch">
          <SIcon name="search" />
          <input
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setOpen(false);
            }}
            placeholder={tCount(total, "Search {count} sound", "Search {count} sounds")}
            aria-label={t("Search your sounds")}
          />
        </label>
      )}
      <div className={`snd-files${open ? " is-open snd-scroll" : ""}${firstRun ? " is-first" : ""}`} ref={wrapRef}>
        <div className="snd-flist" ref={listRef}>
          {shown.map((a) => {
            const key = `lib:${a.id}`;
            const playing = player.playing === key;
            const used = usage(a.id);
            return (
              <div key={a.id} className={`snd-fr${playing ? " is-air" : ""}`}>
                <button
                  type="button"
                  className="snd-fplay"
                  aria-label={
                    playing ? t("Stop {name}", { name: a.originalName }) : t("Preview {name}", { name: a.originalName })
                  }
                  onClick={() => player.toggle(key, a.url)}
                >
                  <SPlay stop={playing} />
                </button>
                <div className="snd-fn">
                  <b title={a.originalName}>{a.originalName}</b>
                  <span title={used ? `${sizeText(a.sizeBytes, t)} · ${used}` : undefined}>
                    {playing ? (
                      <i>
                        {t("Playing")}
                        {player.dur > 0 &&
                          ` · ${t("{at} of {dur}", { at: clockText(player.at), dur: clockText(player.dur) })}`}
                      </i>
                    ) : (
                      <>
                        <em className="snd-fsz">
                          {sizeText(a.sizeBytes, t)}
                          {" · "}
                        </em>
                        {used ? <i>{used}</i> : <span className="snd-nuse">{t("Not used yet")}</span>}
                      </>
                    )}
                  </span>
                </div>
                <button
                  type="button"
                  className="snd-fdel"
                  aria-label={t("Delete {name}", { name: a.originalName })}
                  onClick={() => p.onDelete(a)}
                >
                  <SIcon name="trash" />
                </button>
              </div>
            );
          })}
          {total === 0 && !firstRun && <p className="snd-lnone">{t("No audio files uploaded yet.")}</p>}
          {total > 0 && list.length === 0 && (
            <p className="snd-lnone">
              {q ? t("No sounds match “{query}”", { query: query.trim() }) : t("Nothing here yet.")}
            </p>
          )}
        </div>
        {hidden > 0 && (
          <div className="snd-more">
            <button type="button" onClick={() => setOpen(true)}>
              {t("Show {count} more", { count: hidden })}
              <SIcon name="down" />
            </button>
          </div>
        )}
      </div>
      {firstRun && drop}
      {firstRun && (
        <p className="snd-tip">
          <b>{t("Tip:")}</b>{" "}
          {t("short clips (1–3 s) work best on stream. One file can play for a gift, a jumpscare and a game event.")}
        </p>
      )}
      <div className="snd-lfoot">
        <SIcon name="shield" />
        {t("Deleting a sound asks first and names everything that uses it.")}
      </div>
      {sortMenu && (
        <QgPopover anchor={sortMenu} onClose={closeSort} align="right" label={t("Sort")}>
          {Object.keys(sortLabel).map((s) => (
            <QgMenuItem
              key={s}
              checked={s === sort}
              onClick={() => {
                setSort(s);
                setOpen(false);
                closeSort();
              }}
            >
              {sortLabel[s]}
            </QgMenuItem>
          ))}
        </QgPopover>
      )}
    </section>
  );
}
