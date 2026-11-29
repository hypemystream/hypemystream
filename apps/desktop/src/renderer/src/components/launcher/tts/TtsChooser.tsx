import { useState, useMemo, useRef, useEffect, useLayoutEffect } from "react";
import {
  defaultVoiceForLanguage,
  findVoiceById,
  DEFAULT_TTS_VOICE_ID,
  TTS_VOICES,
} from "../../../../../shared/tts-voices";
import { lockCopy } from "../../lock-copy";
import { QgPopover, QgMenuItem, QgMenuRule } from "../quiet-game/QgPopover";
import { rich } from "../system/rich";
import { TtsIcon } from "./TtsIcons";
import { useBoxSize, Wave, VoiceAvatar } from "./TtsParts";
import { kindVoiceLabel } from "./TtsStage";
import {
  hideLockedVoices,
  languageLabel,
  VOICE_KINDS,
  RANDOM_POOL,
  pickRandom,
  LANGUAGES_BY_SIZE,
  languageFlag,
  kindIcon,
  VOICE_TOTAL,
  isInRandomPool,
  voiceFlag,
  voiceTone,
  voiceInitials,
} from "./ttsVoices";
import { useT } from "@hms/i18n/react";

function packPages(sections, { cols, height, headH, tileH, gap }) {
  const rows = [];
  for (const sec of sections) {
    if (sec.items.length === 0) continue;
    rows.push({ type: "head", key: sec.key, cont: false });
    for (let i = 0; i < sec.items.length; i += cols)
      rows.push({ type: "tiles", key: sec.key, items: sec.items.slice(i, i + cols) });
  }
  const pages = [];
  let page = [];
  let used = 0;
  const h = (r) => (r.type === "head" ? headH : tileH);
  for (const row of rows) {
    const need = (page.length ? gap : 0) + h(row);
    const headNeed = row.type === "head" ? need + gap + tileH : need;
    if (page.length && used + headNeed > height) {
      pages.push(page);
      page = [];
      used = 0;
    }
    if (!page.length && row.type === "tiles") {
      page.push({ type: "head", key: row.key, cont: true });
      used = headH;
    }
    used += (page.length ? gap : 0) + h(row);
    page.push(row);
  }
  if (page.length) pages.push(page);
  return pages;
}
function bestTileHeight(sections, opts, isFocus) {
  let best = null;
  for (let tileH = opts.max; tileH >= opts.min; tileH--) {
    const pages = packPages(sections, { ...opts, tileH });
    const at = Math.max(
      0,
      pages.findIndex((p) => p.some((r) => r.type === "tiles" && r.items.some(isFocus))),
    );
    const used = (pages[at] ?? []).reduce(
      (sum, r, i) => sum + (r.type === "head" ? opts.headH : tileH) + (i ? opts.gap : 0),
      0,
    );
    const left = opts.height - used;
    if (!best || left < best.left - 4) best = { tileH, pages, left };
  }
  return best ?? { tileH: opts.max, pages: [] };
}
const RANDOM = "random";
const HEAD_H = 26;
const GAP = 10;
const PHRASES = ["Welcome in, grab a seat!", "Thanks for the Rose!", "GG, that was close"];
const PREVIEW_WAVE = [6, 12, 20, 14, 26, 18, 10, 22, 28, 16, 8, 14, 24, 12, 6, 10, 18, 8, 5, 9, 6, 12, 7, 5];
function matches(voice, label, query) {
  const norm = (s) => s.normalize("NFD").replace(/[-]/g, "").toLowerCase();
  const q = norm(query.trim());
  return norm(label).includes(q) || norm(voice.label).includes(q);
}

export function TtsChooser({ model, target, narrow, upgrade, onClose, onPickedForAdd }) {
  const t = useT();
  const { settings } = model;
  const lockedChoice = (id) => settings.voiceLocked && id !== defaultVoiceForLanguage(findVoiceById(id)?.language);
  const hide = hideLockedVoices(settings, upgrade);
  const lockedId = (id) => !hide && lockedChoice(id);
  const lock = lockCopy(t, upgrade?.paymentsEnabled ?? false);
  const needsLabel = lock.needs(upgrade?.tier);
  const effectiveVoice = findVoiceById(settings.effectiveVoice) ?? findVoiceById(DEFAULT_TTS_VOICE_ID);
  const effectiveName = effectiveVoice ? t(effectiveVoice.label) : settings.effectiveVoice;
  const forViewer = target.kind !== "global";
  const savedInUse =
    target.kind === "global"
      ? settings.randomMode
        ? null
        : settings.voice
      : target.kind === "viewer"
        ? (target.override.voice ?? RANDOM)
        : (target.voice ?? RANDOM);
  const inUse = hide && savedInUse !== null && lockedChoice(savedInUse) ? settings.effectiveVoice : savedInUse;
  const inUseVoice = inUse && inUse !== RANDOM ? findVoiceById(inUse) : undefined;
  const inUseLang = inUseVoice?.language ?? settings.language;
  const [lang, setLang] = useState(inUseLang);
  const [pool, setPool] = useState(target.kind === "global" && target.pool && !hide);
  const [kind, setKind] = useState("All");
  const [query, setQuery] = useState("");
  const [candidate, setCandidate] = useState(
    inUse ?? (hide && lockedChoice(settings.voice) ? settings.effectiveVoice : settings.voice),
  );
  const [page, setPage] = useState(null);
  const [say, setSay] = useState(t(PHRASES[0]));
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const [langMenu, setLangMenu] = useState(null);
  const viewerName =
    target.kind === "viewer"
      ? `@${target.override.tiktokUsername}`
      : target.kind === "add" && target.username.trim()
        ? `@${target.username.trim().replace(/^@+/, "")}`
        : null;
  const langName = t(languageLabel(lang));
  const usable = useMemo(
    () => (hide ? TTS_VOICES.filter((v) => v.id === defaultVoiceForLanguage(v.language)) : TTS_VOICES),
    [hide],
  );
  const langCount = (code, all) => (hide ? usable.filter((v) => v.language === code).length : all);
  const langVoices = useMemo(() => usable.filter((v) => v.language === lang), [usable, lang]);
  const kindsHere = useMemo(
    () =>
      VOICE_KINDS.map((k) => ({ kind: k, count: langVoices.filter((v) => v.category === k).length })).filter(
        (k) => k.count > 0,
      ),
    [langVoices],
  );
  const listed = useMemo(() => {
    if (query.trim()) return usable.filter((v) => matches(v, t(v.label), query));
    if (pool) return RANDOM_POOL;
    return langVoices.filter((v) => kind === "All" || v.category === kind);
  }, [query, pool, usable, langVoices, kind, t]);
  const sections = useMemo(() => {
    const out = [];
    if (forViewer && !query.trim() && !pool && !hide) out.push({ key: "viewer", items: [{ id: RANDOM, voice: null }] });
    if (query.trim()) out.push({ key: "results", items: listed.map((v) => ({ id: v.id, voice: v })) });
    else if (pool) out.push({ key: "pool", items: listed.map((v) => ({ id: v.id, voice: v })) });
    else
      for (const k of VOICE_KINDS) {
        const items = listed.filter((v) => v.category === k).map((v) => ({ id: v.id, voice: v }));
        if (items.length) out.push({ key: k, items });
      }
    return out;
  }, [forViewer, query, pool, listed, hide]);
  const [gridEl, setGridEl] = useState(null);
  const box = useBoxSize(gridEl);
  const cols = box.width > 0 ? Math.max(2, Math.floor((box.width + GAP) / ((box.width < 700 ? 186 : 206) + GAP))) : 3;
  const { tileH, pages } = useMemo(
    () =>
      bestTileHeight(
        sections,
        { cols, height: box.height > 0 ? box.height : 10000, headH: HEAD_H, gap: GAP, min: 56, max: 70 },
        (it) => it.id === candidate,
      ),
    [sections, cols, box.height, candidate],
  );
  const focusPage = Math.max(
    0,
    pages.findIndex((p) => p.some((r) => r.type === "tiles" && r.items.some((it) => it.id === candidate))),
  );
  const pageAt = Math.min(page ?? focusPage, Math.max(0, pages.length - 1));
  const rows = pages[pageAt] ?? [];
  const before = {};
  for (const p of pages.slice(0, pageAt))
    for (const r of p) if (r.type === "tiles") before[r.key] = (before[r.key] ?? 0) + r.items.length;
  const here = {};
  for (const r of rows) if (r.type === "tiles") here[r.key] = (here[r.key] ?? 0) + r.items.length;
  const total = {};
  for (const s of sections) total[s.key] = s.items.length;
  const resetPage = () => setPage(null);
  const previewKey = (id) => `ch:${id}`;
  const voiceForRandom = () =>
    (settings.randomMode && !hide && target.kind === "global" ? pickRandom(RANDOM_POOL) : pickRandom(langVoices))?.id;
  const play = (id, text = say) => {
    setError(null);
    const voiceId = id === RANDOM ? voiceForRandom() : id;
    if (!voiceId) return;
    void model.preview(previewKey(id), voiceId, text.trim() || t(PHRASES[0]), "chooser");
  };
  const pick = (id) => {
    setCandidate(id);
    if (model.previewing?.key === previewKey(id)) model.stopPreview();
    else play(id);
  };
  const shuffle = () => {
    const next = pickRandom(listed.filter((v) => v.id !== candidate));
    if (!next) return;
    setCandidate(next.id);
    setPage(null);
    play(next.id);
  };
  const modelRef = useRef(model);
  modelRef.current = model;
  useEffect(
    () => () => {
      const m = modelRef.current;
      if (m.previewing?.key.startsWith("ch:")) m.stopPreview();
      if (m.previewError?.scope === "chooser") m.clearPreviewError();
    },
    [],
  );
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  useEffect(() => {
    const onKey = (e) => {
      if (e.key !== "Escape" || e.defaultPrevented) return;
      const el = document.activeElement;
      if (el instanceof HTMLInputElement && el.dataset.qtSearch === "1" && el.value) return;
      e.preventDefault();
      closeRef.current();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  const libRef = useRef(null);
  const focused = useRef(false);
  useLayoutEffect(() => {
    if (focused.current || !libRef.current || box.height === 0) return;
    const tile = libRef.current.querySelector(".qt-tile.is-sel") ?? libRef.current.querySelector(".qt-tile");
    if (tile) {
      tile.focus({ preventScroll: true });
      focused.current = true;
    }
  });
  const cand = candidate === RANDOM ? null : findVoiceById(candidate);
  const candName = cand ? t(cand.label) : t("Random (this language)");
  const candIsInUse = candidate === inUse;
  const playingCand = model.previewing?.key === previewKey(candidate);
  const globalVoice = findVoiceById(settings.voice);
  const globalName = settings.randomMode ? t("A random voice") : globalVoice ? t(globalVoice.label) : settings.voice;
  const commit = async () => {
    setError(null);
    if (target.kind === "global") {
      if (candidate === RANDOM) return;
      model.chooseVoice(candidate, { randomOff: true });
      onClose();
      return;
    }
    const voice = candidate === RANDOM ? null : candidate;
    if (target.kind === "add") {
      onPickedForAdd(voice);
      onClose();
      return;
    }
    setBusy(true);
    const res = await model.setOverrideVoice(target.override.id, voice);
    setBusy(false);
    if (res.ok) onClose();
    else setError(res.error);
  };
  const useLabel =
    target.kind === "global"
      ? t("Use {voice}", { voice: candName })
      : viewerName
        ? t("Use {voice} for {name}", { voice: candidate === RANDOM ? t("Random") : candName, name: viewerName })
        : t("Use {voice}", { voice: candidate === RANDOM ? t("Random") : candName });
  const heading = query.trim()
    ? t("Results for “{query}”", { query: query.trim() })
    : pool
      ? t("Random voice mix")
      : t("{language} voices", { language: langName });
  const langButtons = (
    <>
      {LANGUAGES_BY_SIZE.map((l) => {
        const on = !pool && l.code === lang;
        return (
          <button
            key={l.code}
            type="button"
            className={`qt-lang${on ? " is-on" : ""}`}
            aria-current={on ? "true" : undefined}
            onClick={() => {
              setLang(l.code);
              setPool(false);
              setKind("All");
              setQuery("");
              resetPage();
            }}
          >
            <span className="qt-fl">
              <img src={languageFlag(l.code)} alt="" />
            </span>
            {t(l.label)}
            {l.code === inUseLang && inUse !== null && <span className="qt-inuse-w">{t("In use")}</span>}
            <span className="qt-c ql-num">{langCount(l.code, l.count)}</span>
          </button>
        );
      })}
      {!hide && (
        <>
          <div className="qt-ldiv" />
          <button
            type="button"
            className={`qt-lang qt-lang--pool${pool ? " is-on" : ""}`}
            aria-current={pool ? "true" : undefined}
            onClick={() => {
              setPool(true);
              setQuery("");
              resetPage();
            }}
          >
            <span className="qt-fl">
              <TtsIcon name="dice" />
            </span>
            {t("Random mix")}
            <span className="qt-c ql-num">{RANDOM_POOL.length}</span>
          </button>
        </>
      )}
    </>
  );
  return (
    <section className="qt-glass qt-chooser" aria-label={t("Choose a voice")}>
      {!narrow && (
        <nav className="qt-rail" aria-label={t("Language")}>
          <header className="qt-phd">
            <h2>{t("Language")}</h2>
          </header>
          <div className="qt-langs">{langButtons}</div>
          {!pool && !query.trim() && (
            <fieldset className="qt-kinds">
              <legend className="qt-kh">{t("Kind of voice")}</legend>
              {[{ kind: "All", count: langVoices.length }, ...kindsHere].map((k) => (
                <button
                  key={k.kind}
                  type="button"
                  className={`qt-lang qt-lang--kind${kind === k.kind ? " is-on" : ""}`}
                  aria-pressed={kind === k.kind}
                  onClick={() => {
                    setKind(k.kind);
                    resetPage();
                  }}
                >
                  <span className="qt-fl">
                    <TtsIcon name={k.kind === "All" ? "wave" : kindIcon(k.kind)} />
                  </span>
                  {t(k.kind)}
                  <span className="qt-c ql-num">{k.count}</span>
                </button>
              ))}
            </fieldset>
          )}
        </nav>
      )}
      <div className="qt-lib" ref={libRef}>
        <header className="qt-phd">
          {narrow && (
            <button
              type="button"
              className={`qt-langbtn${langMenu ? " is-open" : ""}`}
              aria-haspopup="menu"
              aria-expanded={Boolean(langMenu)}
              onClick={(e) => setLangMenu(langMenu ? null : e.currentTarget)}
            >
              {pool ? (
                <TtsIcon name="dice" />
              ) : (
                <span className="qt-fl">
                  <img src={languageFlag(lang)} alt="" />
                </span>
              )}
              {pool ? t("Random mix") : langName}
              <TtsIcon name="down" />
            </button>
          )}
          <h2>{heading}</h2>
          <small className="qt-hint">{t("Press ▶ to hear one. Nothing changes until you press Use.")}</small>
          <span className="qt-sp" />
          <label className="qt-search">
            <TtsIcon name="search" />
            <input
              data-qt-search="1"
              value={query}
              placeholder={t("Search {count} voices", { count: hide ? usable.length : VOICE_TOTAL })}
              aria-label={t("Search {count} voices", { count: hide ? usable.length : VOICE_TOTAL })}
              onChange={(e) => {
                setQuery(e.currentTarget.value);
                resetPage();
              }}
              onKeyDown={(e) => {
                if (e.key === "Escape" && query) {
                  e.preventDefault();
                  setQuery("");
                  resetPage();
                }
              }}
            />
          </label>
          <button
            type="button"
            className="qt-btn qt-btn--sm qt-btn--sec qt-shuf"
            title={t("Plays a random voice from this list and selects it, so you can press Use")}
            onClick={shuffle}
          >
            <TtsIcon name="shuffle" />
            {t("Shuffle")}
          </button>
        </header>
        {narrow && !pool && !query.trim() && (
          <fieldset className="qt-chips">
            <legend className="qt-sr">{t("Kind of voice")}</legend>
            {[{ kind: "All", count: langVoices.length }, ...kindsHere].map((k) => (
              <button
                key={k.kind}
                type="button"
                className={`qt-chip${kind === k.kind ? " is-on" : ""}`}
                aria-pressed={kind === k.kind}
                onClick={() => {
                  setKind(k.kind);
                  resetPage();
                }}
              >
                {t(k.kind)} <span className="qt-k ql-num">{k.count}</span>
              </button>
            ))}
          </fieldset>
        )}
        <div
          className="qt-grid"
          ref={setGridEl}
          style={{
            gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`,
            gridTemplateRows:
              box.height > 0 ? rows.map((r) => `${r.type === "head" ? HEAD_H : tileH}px`).join(" ") : undefined,
          }}
        >
          {listed.length === 0 && (
            <p className="qt-noresults">{t("No voices match “{query}”.", { query: query.trim() })}</p>
          )}
          {rows.map((r, i) => {
            if (r.type === "head") {
              const left = (total[r.key] ?? 0) - (before[r.key] ?? 0) - (here[r.key] ?? 0);
              const b = before[r.key] ?? 0;
              return (
                <div key={`h-${r.key}-${i}`} className="qt-vsec">
                  <TtsIcon
                    name={
                      r.key === "viewer"
                        ? "star"
                        : r.key === "pool"
                          ? "dice"
                          : r.key === "results"
                            ? "search"
                            : kindIcon(r.key)
                    }
                  />
                  {r.key === "viewer"
                    ? t("For this viewer")
                    : r.key === "pool"
                      ? t("Random voice mix")
                      : r.key === "results"
                        ? t("Results")
                        : t(r.key)}
                  {r.key !== "viewer" && <span className="qt-k ql-num">{total[r.key]}</span>}
                  {b > 0 && (
                    <span className="qt-pv2">
                      {"· "}
                      {t("{count} on the page before", { count: b })}
                    </span>
                  )}
                  {left > 0 && (
                    <button type="button" className="qt-nx" onClick={() => setPage(pageAt + 1)}>
                      {"· "}
                      {t("{count} more on the next page", { count: left })}
                      <TtsIcon name="right" />
                    </button>
                  )}
                  <i />
                </div>
              );
            }
            return r.items.map((it) => (
              <Tile
                key={it.id}
                item={it}
                selected={it.id === candidate}
                inUse={it.id === inUse}
                playing={model.previewing?.key === previewKey(it.id)}
                locked={lockedId(it.id)}
                lockLabel={needsLabel}
                mix={!hide}
                showLang={Boolean(query.trim())}
                langName={langName}
                onPick={() => pick(it.id)}
              />
            ));
          })}
        </div>
        <div className="qt-lfoot">
          {!hide && (
            <>
              <TtsIcon name="dice" />
              <span>{rich(t("In the {mix}"), { mix: <b>{t("Random voice mix")}</b> })}</span>
            </>
          )}
          {pages.length > 1 && (
            <div className="qt-pager">
              <span className="ql-num">
                {pageAt + 1}
                {" / "}
                {pages.length}
              </span>
              <span className="qt-pd" aria-hidden="true">
                {pages.map((p, i) => (
                  <i key={`${i}-${p.length}`} className={i === pageAt ? "is-on" : undefined} />
                ))}
              </span>
              <button
                type="button"
                className="qt-pb"
                aria-label={t("Previous page")}
                disabled={pageAt === 0}
                onClick={() => setPage(pageAt - 1)}
              >
                <TtsIcon name="left" />
              </button>
              <button
                type="button"
                className="qt-pb"
                aria-label={t("Next page")}
                disabled={pageAt >= pages.length - 1}
                onClick={() => setPage(pageAt + 1)}
              >
                <TtsIcon name="right" />
              </button>
            </div>
          )}
        </div>
      </div>
      <aside className="qt-pv" aria-label={t("Voice preview")}>
        <div className="qt-ps">
          <div className="qt-ps-bg" aria-hidden="true" />
          <BigAvatar voice={cand ?? null} />
          <span className="qt-nm">{candName}</span>
          <span className="qt-pmeta">
            {cand
              ? `${t(languageLabel(cand.language))} · ${t(kindVoiceLabel(cand.category))}`
              : t("A new {language} voice each time", { language: langName })}
          </span>
          <Wave bars={PREVIEW_WAVE} dim={playingCand ? 0 : 10} />
        </div>
        <div className="qt-say">
          <span className="qt-lb">{t("Hear it say")}</span>
          <div className="qt-box">
            <input value={say} aria-label={t("Preview text")} onChange={(e) => setSay(e.currentTarget.value)} />
            <button
              type="button"
              className="qt-btn qt-btn--sm qt-btn--sec"
              aria-label={playingCand ? t("Stop") : t("Play")}
              onClick={() => (playingCand ? model.stopPreview() : play(candidate))}
            >
              <TtsIcon name={playingCand ? "stop" : "play"} />
              <span className="qt-lb2">{playingCand ? t("Stop") : t("Play")}</span>
            </button>
          </div>
          <div className="qt-phr">
            {PHRASES.map((p) => (
              <button
                key={p}
                type="button"
                className={say === t(p) ? "is-on" : undefined}
                onClick={() => {
                  setSay(t(p));
                  play(candidate, t(p));
                }}
              >
                {t(p)}
              </button>
            ))}
          </div>
          <span className="qt-note">
            {t("Previews play through your sound output. If you're LIVE, viewers can hear them.")}
          </span>
        </div>
        <div className="qt-facts">
          {target.kind === "global" ? (
            <>
              <div>
                <TtsIcon name="mic" />
                <span>{rich(t("Now using {voice}"), { voice: <b>{globalName}</b> })}</span>
              </div>
              {!hide && (
                <div>
                  <TtsIcon name="dice" />
                  {cand && isInRandomPool(cand.id) ? t("In the Random voice mix") : t("Not in the Random voice mix")}
                </div>
              )}
            </>
          ) : (
            <>
              <div>
                <TtsIcon name="star" />
                <span>
                  {target.kind === "viewer"
                    ? inUseVoice
                      ? rich(t("{name} has {voice} now"), { name: <b>{viewerName}</b>, voice: t(inUseVoice.label) })
                      : rich(t("{name} has a random voice now"), { name: <b>{viewerName}</b> })
                    : viewerName
                      ? rich(t("For {name}, once you add them"), { name: <b>{viewerName}</b> })
                      : t("For the viewer you're adding")}
                </span>
              </div>
              <div>
                <TtsIcon name="mic" />
                <span>{rich(t("Everyone else: {voice}"), { voice: <b>{globalName}</b> })}</span>
              </div>
            </>
          )}
        </div>
        {(error || model.previewError?.scope === "chooser") && (
          <p className="qt-perr" role="alert">
            <TtsIcon name="alert" />
            <span>{error ?? model.previewError?.message}</span>
          </p>
        )}
        {lockedId(candidate) && (
          <p className="qt-locknote">
            <TtsIcon name="lock" />
            {t("Chat is read in {voice} until you upgrade.", { voice: effectiveName })}
          </p>
        )}
        <div className={`qt-commit${forViewer ? " qt-commit--viewer" : ""}`}>
          <button type="button" className="qt-btn qt-btn--sec" onClick={onClose}>
            {t("Cancel")}
          </button>
          {lockedId(candidate) ? (
            <button type="button" className="qt-btn qt-btn--pri" onClick={upgrade?.onUpgrade}>
              <TtsIcon name="lock" />
              {t("Upgrade to use {voice}", { voice: candidate === RANDOM ? t("Random") : candName })}
            </button>
          ) : (
            <button
              type="button"
              className="qt-btn qt-btn--pri"
              disabled={
                busy || (candIsInUse && target.kind !== "add") || (target.kind === "global" && candidate === RANDOM)
              }
              onClick={() => void commit()}
            >
              {!forViewer && <TtsIcon name="check" />}
              {candIsInUse && target.kind !== "add" ? t("In use") : useLabel}
            </button>
          )}
        </div>
        {target.kind === "global" && pool && !hide && !settings.randomMode && (
          <button
            type="button"
            className="qt-userand"
            onClick={() => {
              model.setRandomMode(true);
              onClose();
            }}
          >
            <TtsIcon name="dice" />
            {t("Use the whole Random voice mix instead")}
          </button>
        )}
        <div className="qt-esc">
          <kbd className="qt-kbd">{t("Esc")}</kbd>
          {t("cancels")}
        </div>
      </aside>
      {langMenu && (
        <QgPopover anchor={langMenu} onClose={() => setLangMenu(null)} label={t("Language")} className="qt-lmenu">
          {LANGUAGES_BY_SIZE.map((l) => (
            <QgMenuItem
              key={l.code}
              checked={!pool && l.code === lang}
              icon={
                <span className="qt-fl" aria-hidden="true">
                  <img src={languageFlag(l.code)} alt="" />
                </span>
              }
              note={langCount(l.code, l.count)}
              onClick={() => {
                setLang(l.code);
                setPool(false);
                setKind("All");
                setQuery("");
                resetPage();
                setLangMenu(null);
              }}
            >
              {t(l.label)}
              {l.code === inUseLang && inUse !== null && <span className="qt-inuse-w"> {t("In use")}</span>}
            </QgMenuItem>
          ))}
          {!hide && (
            <>
              <QgMenuRule />
              <QgMenuItem
                checked={pool}
                icon={<TtsIcon name="dice" />}
                note={RANDOM_POOL.length}
                onClick={() => {
                  setPool(true);
                  setQuery("");
                  resetPage();
                  setLangMenu(null);
                }}
              >
                {t("Random mix")}
              </QgMenuItem>
            </>
          )}
        </QgPopover>
      )}
    </section>
  );
}

function Tile({ item, selected, inUse, playing, locked, lockLabel, mix, showLang, langName, onPick }) {
  const t = useT();
  const v = item.voice;
  const needs = lockLabel;
  const lockChip = locked ? (
    <span className="qt-lock">
      <TtsIcon name="lock" />
      {needs}
    </span>
  ) : null;
  if (!v) {
    return (
      <button
        type="button"
        className={`qt-tile qt-tile--rnd${selected ? " is-sel" : ""}${playing ? " is-play" : ""}${locked ? " is-locked" : ""}`}
        aria-pressed={selected}
        aria-label={`${t("Random (this language)")}${locked ? `, ${needs}` : ""}`}
        onClick={onPick}
      >
        <span className="qt-va qt-va--md qt-va--rnd" aria-hidden="true">
          <TtsIcon name="dice" />
        </span>
        <span className="qt-t">
          <b>{t("Random (this language)")}</b>
          <span>
            {playing ? (
              <>
                <Wave bars={[5, 10, 7, 12]} />
                {t("Playing")}
              </>
            ) : inUse ? (
              <span className="qt-inuse">
                <TtsIcon name="check" />
                {t("In use")}
              </span>
            ) : (
              (lockChip ?? t("A new {language} voice each time", { language: langName }))
            )}
          </span>
        </span>
        <span className="qt-pl" aria-hidden="true">
          <TtsIcon name={playing ? "stop" : "play"} />
        </span>
      </button>
    );
  }
  const name = t(v.label);
  const kindWord = t(v.category);
  return (
    <button
      type="button"
      className={`qt-tile${selected ? " is-sel" : ""}${playing ? " is-play" : ""}${inUse ? " is-cur" : ""}${locked ? " is-locked" : ""}`}
      aria-pressed={selected}
      aria-label={`${name}, ${showLang ? `${t(languageLabel(v.language))} · ` : ""}${kindWord}${inUse ? `, ${t("In use")}` : ""}${locked ? `, ${needs}` : ""}`}
      onClick={onPick}
    >
      <VoiceAvatar voice={v} />
      <span className="qt-t">
        <b>{name}</b>
        <span>
          {playing ? (
            <>
              <Wave bars={[5, 10, 7, 12]} />
              {t("Playing")}
            </>
          ) : (
            <>
              {inUse && (
                <span className="qt-inuse">
                  <TtsIcon name="check" />
                  {t("In use")}
                </span>
              )}
              {lockChip}
              {mix && isInRandomPool(v.id) && <TtsIcon name="dice" />}
              {!inUse && (showLang ? `${t(languageLabel(v.language))} · ${kindWord}` : kindWord)}
            </>
          )}
        </span>
      </span>
      <span className="qt-pl" aria-hidden="true">
        <TtsIcon name={playing ? "stop" : "play"} />
      </span>
    </button>
  );
}
function BigAvatar({ voice }) {
  if (!voice) {
    return (
      <span className="qt-big" aria-hidden="true">
        <TtsIcon name="dice" />
      </span>
    );
  }
  const flag = voiceFlag(voice);
  return (
    <span className={`qt-big${flag ? " qt-big--flag" : ` qt-big--lt qt-tone${voiceTone(voice)}`}`} aria-hidden="true">
      {flag ? <img src={flag} alt="" /> : voiceInitials(voice.label)}
      <span className="qt-cb">
        <TtsIcon name={kindIcon(voice.category)} />
      </span>
    </span>
  );
}
