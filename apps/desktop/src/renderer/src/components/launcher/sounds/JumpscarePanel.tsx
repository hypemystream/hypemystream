import { useState, useCallback, Fragment } from "react";
import { notify } from "../../../lib/toast";
import { lockCopy, summaryWithLocked } from "../../lock-copy";
import { Switch } from "../entry/fields";
import { QgPopover } from "../quiet-game/QgPopover";
import { copyText } from "../system/runtime";
import { SIcon, SPlay } from "./SndIcons";
import { CapDivider } from "./SoundboardPanel";
import { Choice, GiftArt } from "./controls";
import { mappingName, secondsText, waitText } from "./model";
import { TriggerPill, Wire, RowIcon } from "./rows";
import { tCount } from "@hms/i18n";
import { useT, useTGift } from "@hms/i18n/react";

const OBS_WINDOW_TITLE = "HypeMyStream Jumpscare Window";

export function JumpscarePanel(p) {
  const t = useT();
  const { data } = p;
  const { mappings, enabled, cap, segments } = data.jumpscares;
  const empty = mappings.length === 0;
  const locked = mappings.filter((m) => m.locked).length;
  const on = mappings.filter((m) => m.enabled && !m.locked).length;
  const withPicture = mappings.filter((m) => m.mediaUrl).length;
  const withSound = mappings.filter((m) => m.audioUploadId).length;
  const summary = t("Jumpscare summary: {count} total, {on} on, {pictures} with a picture, {sounds} with a sound", {
    count: mappings.length,
    on,
    pictures: withPicture,
    sounds: withSound,
  });
  const dividerAt = new Map(segments.map((s) => [s.from, s]));
  const lock = lockCopy(t, data.paymentsEnabled);
  return (
    <section className={`snd-pnl snd-scares${enabled ? "" : " is-off"}`} aria-labelledby="snd-h-js">
      <header className="snd-phd">
        <span className="snd-emb" aria-hidden="true">
          <SIcon name="ghost" />
        </span>
        <div className="snd-ttl">
          <h2 id="snd-h-js">{t("Jumpscares")}</h2>
          {empty ? (
            <p className="snd-sum">{t("A picture (and a sound) over your stream")}</p>
          ) : (
            <p className="snd-sum ql-num" aria-label={summaryWithLocked(lock, summary, locked)}>
              <span>
                <b>{mappings.length}</b> {tCount(mappings.length, "jumpscare", "jumpscares")}
              </span>
              ·
              <span>
                <b>{on}</b> {t("on")}
              </span>
              {locked > 0 && (
                <span className="snd-np">
                  ·
                  <span className="snd-lk">
                    <SIcon name="lock" />
                    {data.paymentsEnabled ? (
                      <>
                        <b>{locked}</b> {t("need {tier}", { tier: segments[0]?.label ?? t("Pro") })}
                      </>
                    ) : (
                      lock.lockedCount(locked)
                    )}
                  </span>
                </span>
              )}
            </p>
          )}
        </div>
        <span className="snd-flex" />
        <div className="snd-mst">
          <span className={`snd-dot${enabled ? " is-ok" : ""}`} aria-hidden="true" />
          <span className="snd-ml" aria-hidden="true">
            {enabled ? t("On") : t("Off")}
          </span>
          <Switch
            on={enabled}
            label={enabled ? t("Disable jumpscare effects") : t("Enable jumpscare effects")}
            onChange={p.onEnabled}
          />
        </div>
        {!empty && (
          <button type="button" className="snd-btn is-pri is-sm" onClick={() => p.onAdd()}>
            <SIcon name="plus" />
            {t("Add jumpscare")}
          </button>
        )}
      </header>
      {!empty && !enabled && (
        <div className="snd-banner">
          <span className="snd-dot" aria-hidden="true" />
          <span className="snd-btx">
            <b>{t("Jumpscares are off")}</b>
            <span>{t("viewers won't see them")}</span>
          </span>
          <button type="button" className="snd-btn is-pri is-sm" onClick={() => p.onEnabled(true)}>
            {t("Turn on")}
          </button>
        </div>
      )}
      {empty ? (
        <FirstScare data={data} giftMap={p.giftMap} onAdd={p.onAdd} onMode={p.onMode} />
      ) : (
        <>
          <div className="snd-cols snd-jscols" aria-hidden="true">
            <span className="snd-c1">{t("When viewers send")}</span>
            <span>{t("What viewers see")}</span>
            <span>{t("Sound")}</span>
            <span className="snd-c4">
              <span>{t("On")}</span>
              <span>{t("Test")}</span>
            </span>
          </div>
          <div className="snd-list snd-scroll">
            {mappings.map((m, i) => {
              const seg = dividerAt.get(i);
              return (
                <Fragment key={m.id}>
                  {seg && (
                    <CapDivider
                      seg={seg}
                      cap={cap}
                      first={seg === segments[0]}
                      usedText={(n) => t("{used} of {total} jumpscares used", { used: n, total: n })}
                      paymentsEnabled={data.paymentsEnabled}
                      onUpgrade={p.onUpgrade}
                    />
                  )}
                  <ScareRow m={m} tier={segments.find((s) => i >= s.from && i < s.to)?.label ?? null} {...p} />
                </Fragment>
              );
            })}
          </div>
          <p className="snd-jsnote">
            <SIcon name="info" />
            {t("A new jumpscare replaces the one on screen.")}
          </p>
          <Where data={data} onMode={p.onMode} />
        </>
      )}
    </section>
  );
}

function ScareRow({ m, data, giftMap, tier, onEdit, onDelete, onToggle, onTest, onUpgrade }) {
  const t = useT();
  const tGift = useTGift();
  const name = mappingName(m, giftMap, t, tGift);
  const lock = lockCopy(t, data.paymentsEnabled);
  const sound = m.audioUploadId ? (data.sounds.find((a) => a.id === m.audioUploadId) ?? null) : null;
  const locked = m.locked ?? false;
  const canTest = Boolean(m.mediaUrl || m.audioUploadId);
  const picture = (
    <span className="snd-pic">
      {m.mediaUrl ? (
        <img
          className="snd-thumb"
          src={m.mediaUrl}
          alt={t("{name} jumpscare picture", { name })}
          loading="lazy"
          draggable={false}
        />
      ) : (
        <span className="snd-thumb is-none" aria-hidden="true">
          <SIcon name="note" />
        </span>
      )}
      <span className="snd-tx">
        <b>{m.mediaUrl ? t("A picture") : t("Sound only")}</b>
        <span className="snd-m ql-num">
          {m.mediaUrl
            ? `${t("{seconds} s", { seconds: secondsText(m.displayDurationMs) })} · ${m.mediaSize}%`
            : t("No picture")}
          {m.cooldownMs > 0 ? ` · ${t("waits")} ${waitText(m.cooldownMs, t)}` : ""}
        </span>
      </span>
    </span>
  );
  const soundPill = (
    <span className={`snd-snd${sound ? "" : " is-none"}`}>
      <SIcon name={sound ? "note" : "mute"} />
      <span className="snd-tx">
        <b title={sound?.originalName}>{sound?.originalName ?? t("No sound")}</b>
        {sound && <span className="snd-m">{t("Volume {percent}%", { percent: Math.round(m.volume * 100) })}</span>}
      </span>
    </span>
  );
  if (locked) {
    return (
      <div className="snd-row snd-jsrow is-locked">
        <TriggerPill m={m} giftMap={giftMap} platform={data.platform} />
        <Wire state="locked" />
        {picture}
        {soundPill}
        <div className="snd-lacts">
          {data.paymentsEnabled ? (
            <button
              type="button"
              className="snd-upb"
              aria-label={t("Upgrade to unlock {name}", { name })}
              onClick={onUpgrade}
            >
              <SIcon name="lock" />
              {t("Upgrade")}
            </button>
          ) : (
            <span className="snd-upb is-inert" title={lock.overLimit}>
              <SIcon name="lock" />
              {lock.needs(tier)}
            </span>
          )}
          <RowIcon icon="trash" danger label={t("Delete {name}", { name })} onClick={() => onDelete(m)} />
        </div>
      </div>
    );
  }
  return (
    <div className={`snd-row snd-jsrow${m.enabled ? "" : " is-off"}`}>
      <TriggerPill m={m} giftMap={giftMap} platform={data.platform} />
      <Wire state={m.enabled ? "on" : "off"} />
      {picture}
      {soundPill}
      <div className="snd-acts">
        <Switch
          on={m.enabled}
          label={m.enabled ? t("Disable {name}", { name }) : t("Enable {name}", { name })}
          onChange={() => onToggle(m)}
        />
        <button
          type="button"
          className="snd-play"
          disabled={!canTest}
          aria-label={t("Test {name}", { name })}
          title={canTest ? t("Shows it full size over your desktop and plays its sound") : undefined}
          onClick={() => onTest(m)}
        >
          <SPlay />
          <span>{t("Test")}</span>
        </button>
        <RowIcon icon="edit" label={t("Edit {name}", { name })} onClick={() => onEdit(m)} />
        <RowIcon icon="trash" danger label={t("Delete {name}", { name })} onClick={() => onDelete(m)} />
      </div>
    </div>
  );
}
function ModeExplainer({ mode }) {
  const t = useT();
  if (mode === "overlay") {
    return (
      <p>
        {t(
          "Jumpscares render on top of your screen. For them to appear on stream, add your main display as a source in your streaming software.",
        )}
      </p>
    );
  }
  return (
    <p>
      {t("A transparent jumpscare window stays open so OBS can capture it. In OBS, add a")}{" "}
      <strong>{t("Window Capture")}</strong> {t("source named")} <strong>"{OBS_WINDOW_TITLE}"</strong>{" "}
      {t("and place it above your game source. Sound still plays through the app.")}
    </p>
  );
}
function WindowName() {
  const t = useT();
  const copy = () => {
    void copyText(OBS_WINDOW_TITLE).then((ok) =>
      ok
        ? notify.success(t("Copied"), { id: "snd-copy" })
        : notify.error(t("Couldn't copy. Select the name and copy it yourself."), { id: "snd-copy" }),
    );
  };
  return (
    <span className="snd-wname">
      “{OBS_WINDOW_TITLE}”
      <button type="button" className="snd-copy" aria-label={t("Copy the window name")} onClick={copy}>
        <SIcon name="copy" />
        {t("Copy")}
      </button>
    </span>
  );
}
function ObsLine() {
  const t = useT();
  const [before, after = ""] = t("In OBS, add a Window Capture of {window} above your game.").split("{window}");
  return (
    <>
      {before}
      <WindowName />
      {after}
    </>
  );
}
function Where({ data, onMode }) {
  const t = useT();
  const [how, setHow] = useState(null);
  const closeHow = useCallback(() => setHow(null), []);
  const mode = data.jumpscares.displayMode;
  return (
    <div className="snd-where">
      <div className="snd-wr1">
        <SIcon name="monitor" />
        <span className="snd-wl">
          <span className="snd-lf">{t("Where jumpscares show up")}</span>
          <span className="snd-ls">{t("Show jumpscares:")}</span>
        </span>
        <Choice
          legend={t("Where jumpscares show up")}
          className="snd-seg"
          value={mode}
          disabled={data.jumpscares.displayModeBusy}
          onChange={onMode}
          options={[
            { value: "overlay", label: t("Over my screen") },
            { value: "external", label: t("Window for OBS") },
          ]}
        />
        <span className={`snd-wh${mode === "external" ? " is-hid" : ""}`}>{t("Covers your main display")}</span>
        <button
          type="button"
          className="snd-howl"
          aria-haspopup="dialog"
          aria-expanded={how !== null}
          onClick={(e) => setHow(how ? null : e.currentTarget)}
        >
          <SIcon name="info" />
          <span className="snd-ht">{t("How it works")}</span>
        </button>
      </div>
      {mode === "external" && (
        <p className="snd-obsl">
          <ObsLine />
        </p>
      )}
      {how && (
        <QgPopover anchor={how} onClose={closeHow} align="right" label={t("How it works")} className="snd-howpop">
          <ModeExplainer mode={mode} />
        </QgPopover>
      )}
    </div>
  );
}
function FirstScare({ data, giftMap, onAdd, onMode }) {
  const t = useT();
  const mode = data.jumpscares.displayMode;
  const big = [...giftMap.values()]
    .filter((g) => g.isActive && g.coinValue >= 100)
    .sort((a, b) => a.coinValue - b.coinValue)[0];
  return (
    <>
      <div className="snd-ejs">
        <div className="snd-ejr">
          <div className="snd-tx">
            <h3>{t("Surprise your viewers")}</h3>
            <p>
              {data.platform === "youtube"
                ? t(
                    "A jumpscare pops a picture over your stream, with a sound if you like, when someone sends a gift or types a word.",
                  )
                : t(
                    "A jumpscare pops a picture over your stream, with a sound if you like, when someone sends a gift, follows, shares, likes or types a word.",
                  )}
            </p>
          </div>
          <button type="button" className="snd-btn is-pri" onClick={() => onAdd()}>
            <SIcon name="plus" />
            {t("Make your first jumpscare")}
          </button>
        </div>
        <ol className="snd-steps" aria-label={t("How to add a jumpscare")}>
          <li>
            <span className="snd-stn" aria-hidden="true">
              1
            </span>
            <span>
              <b>{t("Press Make your first jumpscare")}</b>
              {t("or Add jumpscare at the top, any time")}
            </span>
          </li>
          <li>
            <span className="snd-stn" aria-hidden="true">
              2
            </span>
            <span>
              <b>{t("Pick what sets it off")}</b>
              {data.platform === "youtube"
                ? t("a gift or a chat word")
                : t("a gift, follow, share, likes or a chat word")}
            </span>
          </li>
          <li>
            <span className="snd-stn" aria-hidden="true">
              3
            </span>
            <span>
              <b>{t("Choose a picture, a sound, or both")}</b>
              {t("then press Add jumpscare to save it")}
            </span>
          </li>
        </ol>
        <div className="snd-ideas">
          <span className="snd-lb">{t("Ideas")}</span>
          <span className="snd-idea">
            <span className="snd-ii">{big?.iconUrl ? <GiftArt src={big.iconUrl} /> : <SIcon name="gift" />}</span>
            <b>{t("Big gift")}</b>
            {" → "}
            {t("scary face + scream")}
          </span>
          <span className="snd-idea">
            <span className="snd-ii">
              <SIcon name="chat" />
            </span>
            <b>!scare</b> {t("in chat")}
            {" → "}
            {t("sound only")}
          </span>
          {data.platform !== "youtube" && (
            <span className="snd-idea">
              <span className="snd-ii">
                <SIcon name="share" />
              </span>
              <b>{t("A share")}</b>
              {" → "}
              {t("quick {seconds} s pop-up", { seconds: "1.5" })}
            </span>
          )}
        </div>
      </div>
      <div className="snd-wcards">
        <div className="snd-wch">
          <SIcon name="monitor" />
          {t("Where jumpscares show up")}
          <span>{t("Only on this PC")}</span>
        </div>
        <Choice
          legend={t("Where jumpscares show up")}
          className="snd-wrow"
          value={mode}
          disabled={data.jumpscares.displayModeBusy}
          onChange={onMode}
          options={[
            {
              value: "overlay",
              label: (
                <>
                  <span className="snd-rd" aria-hidden="true" />
                  <b>{t("Over my screen")}</b>
                  <em>{t("covers your display")}</em>
                </>
              ),
            },
            {
              value: "external",
              label: (
                <>
                  <span className="snd-rd" aria-hidden="true" />
                  <b>{t("Window for OBS")}</b>
                  <em>{t("a window OBS captures")}</em>
                </>
              ),
            },
          ]}
        />
        <p className="snd-wexp">
          {mode === "overlay" ? (
            t("Covers your main display. Viewers see it when OBS captures that display.")
          ) : (
            <>
              <ObsLine /> {t("Sound still plays from the app.")}
            </>
          )}
        </p>
      </div>
    </>
  );
}
