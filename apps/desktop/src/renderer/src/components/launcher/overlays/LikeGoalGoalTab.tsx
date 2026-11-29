import { useRef, useState, useLayoutEffect, useMemo, Suspense } from "react";
import { formatLikeCount } from "../../../../../shared/banner-v2/types";
import { useGameCommands } from "../../../data/mappings";
import { Art, squareArt } from "../art";
import { Rich } from "../banner-editor/text";
import { FieldControl } from "../mapping-window/controls";
import { QgPopover, QgMenuItem } from "../quiet-game/QgPopover";
import { withSlots } from "../quiet-game/slots";
import { EventPicker, isSensitiveCommand } from "./EventPicker";
import { OvlIcon } from "./icons";
import { sameTarget, OTHER_GAMES, goalStep, shortCount, gamesWithoutGoal } from "./model";
import { OvlSwitch } from "./parts";
import { useT, useLocale, useTCatalog } from "@hms/i18n/react";
import { LIKE_GOAL_LIMITS, likeGoalLadder, renderLikeGoalWords } from "@hms/stream-overlays";

function GoalStrip({ strip, target, onTarget, addable, onAdd }) {
  const t = useT();
  const rowRef = useRef(null);
  const [visible, setVisible] = useState(strip.length);
  const [menu, setMenu] = useState(null);
  const selectedIndex = target.kind === "game" ? strip.findIndex((s) => s.gameId === target.gameId) : -1;
  const stripKey = strip.map((s) => s.gameId).join(",");
  useLayoutEffect(() => {
    const row = rowRef.current;
    if (!row) return;
    row.dataset.strip = stripKey;
    const fit2 = () => {
      const chips = Array.from(row.querySelectorAll("[data-ovl-chip]"));
      const fixed = Array.from(row.querySelectorAll("[data-ovl-fixed]"));
      const gap = 6;
      const fixedW = fixed.reduce((w, el) => w + el.offsetWidth + gap, 0);
      const moreW = 52;
      let used = fixedW;
      let count = 0;
      for (const chip2 of chips) {
        const w = chip2.offsetWidth + gap;
        const needMore = count + 1 < chips.length ? moreW : 0;
        if (used + w + needMore > row.clientWidth) break;
        used += w;
        count += 1;
      }
      setVisible(Math.max(1, count));
    };
    setVisible(strip.length);
    if (typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(fit2);
    ro.observe(row);
    requestAnimationFrame(fit2);
    return () => ro.disconnect();
  }, [stripKey, strip.length]);
  const shownIdx = new Set();
  for (let i = 0; i < Math.min(visible, strip.length); i++) shownIdx.add(i);
  if (selectedIndex >= visible && visible > 0) {
    shownIdx.delete(visible - 1);
    shownIdx.add(selectedIndex);
  }
  const hidden = strip.filter((_, i) => !shownIdx.has(i));
  const chip = (s) => {
    const name = s.game?.name ?? t("A game you removed");
    return (
      <button
        key={s.gameId}
        type="button"
        data-ovl-chip
        className="ovl-gchip"
        aria-pressed={sameTarget(target, { kind: "game", gameId: s.gameId })}
        title={s.own ? name : t("{game} uses the Other games goal", { game: name })}
        onClick={() => onTarget({ kind: "game", gameId: s.gameId })}
      >
        {s.game ? <Art src={squareArt(s.game)} name={name} className="ovl-gart-sm" /> : <span className="ovl-gi" />}
        <span>{name}</span>
        {s.live && (
          <span className="ovl-lv">
            <span className="ovl-dot is-ok" style={{ width: 6, height: 6 }} />
            <span className="ovl-lt">{t("Live")}</span>
          </span>
        )}
      </button>
    );
  };
  return (
    <div className="ovl-games" ref={rowRef}>
      {strip.map((s, i) => (shownIdx.has(i) ? chip(s) : null))}
      {hidden.length > 0 && (
        <button
          type="button"
          data-ovl-fixed
          className="ovl-gchip is-more"
          aria-haspopup="menu"
          aria-expanded={menu?.kind === "more"}
          onClick={(e) => setMenu({ kind: "more", anchor: e.currentTarget })}
        >
          +{hidden.length}
        </button>
      )}
      <button
        type="button"
        data-ovl-fixed
        className="ovl-gchip"
        aria-pressed={target.kind === "other"}
        title={t("Every game without its own goal")}
        onClick={() => onTarget(OTHER_GAMES)}
      >
        <span className="ovl-gi">
          <OvlIcon name="pad" size={16} />
        </span>
        <span>{t("Other games")}</span>
      </button>
      <button
        type="button"
        data-ovl-fixed
        className="ovl-gchip is-add"
        aria-label={t("Set a goal for another game")}
        title={t("Set a goal for another game")}
        aria-haspopup="menu"
        aria-expanded={menu?.kind === "add"}
        disabled={addable.length === 0}
        onClick={(e) => setMenu({ kind: "add", anchor: e.currentTarget })}
      >
        <OvlIcon name="plus" size={15} />
      </button>
      {menu && (
        <QgPopover
          anchor={menu.anchor}
          onClose={() => setMenu(null)}
          align="right"
          label={menu.kind === "add" ? t("Set a goal for another game") : t("More games")}
          className="ovl-pop"
        >
          {(menu.kind === "add" ? addable.map((g) => ({ gameId: g.id, game: g })) : hidden).map((s) => (
            <QgMenuItem
              key={s.gameId}
              onClick={() => {
                setMenu(null);
                if (menu.kind === "add") onAdd(s.gameId);
                else onTarget({ kind: "game", gameId: s.gameId });
              }}
            >
              {s.game?.name ?? t("A game you removed")}
            </QgMenuItem>
          ))}
        </QgPopover>
      )}
    </div>
  );
}
function RuleEditor({ config, onChange, sample, words }) {
  const t = useT();
  const locale = useLocale();
  const n = (v) => formatLikeCount(v, locale);
  const [goalText, setGoalText] = useState(null);
  const step = goalStep(config.goal);
  const setGoal = (goal) => {
    const clamped = Math.min(LIKE_GOAL_LIMITS.goal.max, Math.max(LIKE_GOAL_LIMITS.goal.min, Math.round(goal)));
    onChange({ goal: clamped });
  };
  const addAmount = config.addAmount ?? config.goal;
  const options = [
    {
      id: "stop",
      icon: "stop",
      title: t("Stop"),
      ladder: withSlots(t("Stays full at {goal}"), { goal: <b>{n(config.goal)}</b> }),
    },
    {
      id: "add",
      icon: "plus",
      title: t("Add more"),
      ladder: <Ladder values={likeGoalLadder({ ...config, onComplete: "add" })} />,
    },
    {
      id: "double",
      icon: "x2",
      title: t("Double it"),
      ladder: <Ladder values={likeGoalLadder({ ...config, onComplete: "double" })} />,
    },
  ];
  const shown = renderLikeGoalWords("{current} / {goal} - {label}", { ...sample, label: config.label }, locale);
  return (
    <>
      <div className="ovl-goalrow">
        <div className="ovl-fld">
          <div className="ovl-flab">{t("Goal")}</div>
          <div className="ovl-stepper">
            <button type="button" aria-label={t("Lower goal")} onClick={() => setGoal(config.goal - step)}>
              <OvlIcon name="minus" size={16} />
            </button>
            <input
              className="ovl-num"
              inputMode="numeric"
              aria-label={t("Goal")}
              value={goalText ?? n(config.goal)}
              onFocus={() => setGoalText(String(config.goal))}
              onChange={(e) => {
                const digits = e.currentTarget.value.replace(/[^\d]/g, "");
                setGoalText(digits);
                if (digits) setGoal(Number(digits));
              }}
              onBlur={() => setGoalText(null)}
            />
            <span className="ovl-unit">{words.unit}</span>
            <button type="button" aria-label={t("Higher goal")} onClick={() => setGoal(config.goal + step)}>
              <OvlIcon name="plus" size={16} />
            </button>
          </div>
          <div className="ovl-quick">
            {words.quick.map((goal) => (
              <button key={goal} type="button" aria-pressed={config.goal === goal} onClick={() => setGoal(goal)}>
                {shortCount(goal)}
              </button>
            ))}
          </div>
        </div>
        <div className="ovl-fld">
          <div className="ovl-flab">
            {t("Label")} <span className="ovl-fv">{t("the label tag")}</span>
          </div>
          <label className="ovl-input">
            <input
              value={config.label}
              aria-label={t("Label")}
              maxLength={LIKE_GOAL_LIMITS.labelMaxLength}
              onChange={(e) => onChange({ label: e.currentTarget.value })}
            />
            <span className="ovl-ic">
              {[...config.label].length}/{LIKE_GOAL_LIMITS.labelMaxLength}
            </span>
          </label>
          <div className="ovl-ghelp">
            {withSlots(t("Shows as {words}"), { words: <b className="ovl-num">{shown}</b> })}
          </div>
        </div>
      </div>
      <fieldset className="ovl-fld">
        <legend className="ovl-flab" style={{ marginBottom: 8 }}>
          {t("When it's reached")}
        </legend>
        <div className="ovl-done">
          {options.map((opt) => {
            const on = config.onComplete === opt.id;
            const editAmount = on && opt.id === "add";
            return (
              <div key={opt.id} className={`ovl-dopt${on ? " is-on" : ""}`}>
                <label className="ovl-dopt-hit">
                  <input
                    type="radio"
                    name="ovl-oncomplete"
                    checked={on}
                    onChange={() => onChange({ onComplete: opt.id })}
                  />
                  <span className="ovl-dh">
                    <OvlIcon name={opt.icon} size={16} />
                    <span>{opt.title}</span>
                    <span className="ovl-rd" />
                  </span>
                  {!editAmount && <span className="ovl-ladder">{opt.ladder}</span>}
                </label>
                {editAmount && (
                  <span className="ovl-addamt">
                    +
                    <input
                      inputMode="numeric"
                      className="ovl-num"
                      aria-label={words.addEach}
                      value={addAmount}
                      onChange={(e) => {
                        const digits = e.currentTarget.value.replace(/[^\d]/g, "");
                        const v = Number(digits);
                        onChange({ addAmount: !digits || v === config.goal ? null : Math.max(1, v) });
                      }}
                    />
                    <span className="ovl-each">{t("each time")}</span>
                  </span>
                )}
              </div>
            );
          })}
        </div>
      </fieldset>
    </>
  );
}
function Ladder({ values }) {
  const locale = useLocale();
  return (
    <>
      {values.map((v, i) => (
        <span key={v} style={{ display: "contents" }}>
          {i > 0 && <OvlIcon name="right" size={11} />}
          <b>{formatLikeCount(v, locale)}</b>
        </span>
      ))}
    </>
  );
}
function parseFields(command) {
  try {
    const raw = JSON.parse(command.fields || "[]");
    return Array.isArray(raw) ? raw : [];
  } catch {
    return [];
  }
}
function EventSection({ game, config, onChange }) {
  const t = useT();
  const tCatalog = useTCatalog();
  const { data: commands } = useGameCommands(game.id);
  const [picking, setPicking] = useState(false);
  const event = config.event;
  const command = useMemo(
    () =>
      event
        ? (commands.find((c) => c.id === event.commandId) ?? commands.find((c) => c.code === event.commandCode) ?? null)
        : null,
    [commands, event],
  );
  const [on, setOn] = useState(event !== null);
  const fields = command ? parseFields(command) : [];
  const pick2 = (cmd) => {
    const params = {};
    for (const f of parseFields(cmd)) if (f.defaultValue !== undefined) params[f.name] = String(f.defaultValue);
    const next = {
      commandId: cmd.id,
      commandCode: cmd.code,
      commandParams: params,
      times: event?.times ?? 1,
    };
    onChange({ event: next });
    setPicking(false);
  };
  const setTimes = (times) => {
    if (!event) return;
    onChange({ event: { ...event, times: Math.min(LIKE_GOAL_LIMITS.times.max, Math.max(1, times)) } });
  };
  return (
    <div className="ovl-evt">
      {picking && (
        <EventPicker
          commands={commands}
          selectedId={command?.id ?? null}
          gameName={game.name}
          onPick={pick2}
          onClose={() => setPicking(false)}
        />
      )}
      <div className="ovl-evhead">
        <div>
          <div className="ovl-et">{t("Run a game event too")}</div>
          <div className="ovl-es">
            {t("Each time the goal is reached, while {game} is your live game", { game: game.name })}
          </div>
        </div>
        <OvlSwitch
          checked={on}
          label={t("Run a game event too")}
          onChange={(next) => {
            setOn(next);
            if (!next) onChange({ event: null });
            else if (!event) setPicking(true);
          }}
        />
      </div>
      {on &&
        (event ? (
          <>
            <div className="ovl-evcard">
              <Art src={squareArt(game)} name={game.name} className="ovl-evart" />
              <div>
                <div className="ovl-en">
                  {command ? tCatalog(command.name) : event.commandCode}
                  {command?.category && (
                    <span className="ovl-cat">
                      {" · "}
                      {tCatalog(command.category)}
                    </span>
                  )}
                </div>
                <div className="ovl-ed">
                  {command ? tCatalog(command.description) : t("This event is no longer in the game. Pick another.")}
                </div>
              </div>
              <span className="ovl-mstep" title={t("How many times it runs")}>
                <button type="button" aria-label={t("Fewer times")} onClick={() => setTimes(event.times - 1)}>
                  <OvlIcon name="minus" size={14} />
                </button>
                <output className="ovl-num">×{event.times}</output>
                <button type="button" aria-label={t("More times")} onClick={() => setTimes(event.times + 1)}>
                  <OvlIcon name="plus" size={14} />
                </button>
              </span>
              <button
                type="button"
                className="ovl-btn ovl-btn-sec"
                data-ovl-picker-anchor
                aria-expanded={picking}
                onClick={() => setPicking((p) => !p)}
              >
                {t("Change")}
              </button>
            </div>
            {command && isSensitiveCommand(command) && (
              <p className="ovl-warn">
                <OvlIcon name="alert" size={15} />
                <span
                  title={t(
                    "This is a harsh event: it can set the streamer back a lot. Pick it only if you're happy for likes to do that.",
                  )}
                >
                  {t(
                    "This is a harsh event: it can set the streamer back a lot. Pick it only if you're happy for likes to do that.",
                  )}
                </span>
              </p>
            )}
            {fields.length > 0 && (
              <div className="ovl-evfields">
                {fields.map((field) => (
                  <div key={field.name} className="ovl-evfield">
                    {field.label ? tCatalog(field.label) : field.name}
                    <FieldControl
                      id={`ovl-f-${field.name}`}
                      field={field}
                      value={event.commandParams[field.name] ?? String(field.defaultValue ?? "")}
                      onChange={(v) =>
                        onChange({ event: { ...event, commandParams: { ...event.commandParams, [field.name]: v } } })
                      }
                    />
                  </div>
                ))}
              </div>
            )}
          </>
        ) : (
          <button type="button" className="ovl-pickbtn" data-ovl-picker-anchor onClick={() => setPicking(true)}>
            <OvlIcon name="plus" size={16} />
            {t("Pick an event")}
          </button>
        ))}
    </div>
  );
}

export function LikeGoalGoalTab({
  strip,
  target,
  onTarget,
  libraryGames,
  liveGameId,
  overlayGames,
  gameConfig,
  onGameChange,
  defaultConfig,
  onDefaultChange,
  onCreateGame,
  onRemoveGame,
  sample,
  words,
}) {
  const t = useT();
  const game =
    target.kind === "game"
      ? (libraryGames.find((g) => g.id === target.gameId) ??
        strip.find((s) => s.gameId === target.gameId)?.game ??
        null)
      : null;
  const addable = gamesWithoutGoal({ games: overlayGames }, libraryGames, liveGameId);
  return (
    <div className="ovl-sbody ovl-goaltab" role="tabpanel" aria-label={t("Goal & event")}>
      <div className="ovl-fld">
        <div className="ovl-flab">
          {t("Goal for")}
          <span className="ovl-fv ovl-src-short">{words.sourceShort}</span>
          {target.kind === "game" && gameConfig && (
            <button type="button" className="ovl-linkbtn" onClick={() => onRemoveGame(target.gameId)}>
              {t("Use Other games instead")}
            </button>
          )}
        </div>
        <GoalStrip strip={strip} target={target} onTarget={onTarget} addable={addable} onAdd={onCreateGame} />
        <div className="ovl-ghelp">
          <Rich text={t("Switch game and the bar **switches to that game's goal** by itself.")} />
        </div>
      </div>
      {target.kind === "game" && !gameConfig ? (
        <div className="ovl-uses">
          <p>{t("{game} uses the Other games goal, with no event.", { game: game?.name ?? t("This game") })}</p>
          <button type="button" className="ovl-btn ovl-btn-pri" onClick={() => onCreateGame(target.gameId)}>
            <OvlIcon name="plus" size={15} />
            {t("Give it its own goal")}
          </button>
        </div>
      ) : target.kind === "game" && gameConfig ? (
        <>
          <RuleEditor config={gameConfig} onChange={onGameChange} sample={sample} words={words} />
          {game && (
            <Suspense fallback={<div className="ovl-evt" aria-busy="true" />}>
              <EventSection key={game.id} game={game} config={gameConfig} onChange={onGameChange} />
            </Suspense>
          )}
        </>
      ) : (
        <RuleEditor config={defaultConfig} onChange={onDefaultChange} sample={sample} words={words} />
      )}
      <div className="ovl-srcnote">
        <OvlIcon name="info" size={16} />
        <p>
          <Rich text={words.sourceLong} />
          <span className="ovl-sn2"> {words.sourceMore}</span>
        </p>
      </div>
    </div>
  );
}
