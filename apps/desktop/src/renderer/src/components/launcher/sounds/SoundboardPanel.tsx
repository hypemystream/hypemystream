import { Fragment } from "react";
import { lockCopy, summaryWithLocked } from "../../lock-copy";
import { Switch } from "../entry/fields";
import { TRIGGER_ICON } from "../webhooks/WebhooksPageView";
import { SIcon, SPlay } from "./SndIcons";
import { Progress } from "./editors";
import { mappingName, waitText, supportedTriggers, priceText } from "./model";
import { TriggerPill, Wire, RowIcon } from "./rows";
import { tCount } from "@hms/i18n";
import { useT, useTGift } from "@hms/i18n/react";

export function SoundboardPanel({
  data,
  giftMap,
  player,
  onAdd,
  onGiftSizes,
  onEdit,
  onDelete,
  onToggle,
  onEnabled,
  onUpgrade,
}) {
  const t = useT();
  const { mappings, enabled, cap, segments } = data.soundboard;
  const empty = mappings.length === 0;
  const locked = mappings.filter((m) => m.locked).length;
  const on = mappings.filter((m) => m.enabled && !m.locked).length;
  const summary = t("Soundboard summary: {count} sounds, {on} on", { count: mappings.length, on });
  const dividerAt = new Map(segments.map((s) => [s.from, s]));
  const lock = lockCopy(t, data.paymentsEnabled);
  return (
    <section className="snd-pnl snd-sounds" aria-labelledby="snd-h-sb">
      <header className="snd-phd">
        <span className="snd-emb" aria-hidden="true">
          <SIcon name="eq" />
        </span>
        <div className="snd-ttl">
          <h2 id="snd-h-sb">{t("Soundboard")}</h2>
          {empty ? (
            <p className="snd-sum">{t("A sound when viewers do something")}</p>
          ) : (
            <p className="snd-sum ql-num" aria-label={summaryWithLocked(lock, summary, locked)}>
              <span>
                <b>{mappings.length}</b> {tCount(mappings.length, "sound", "sounds")}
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
            label={enabled ? t("Disable soundboard") : t("Enable soundboard")}
            onChange={onEnabled}
          />
        </div>
        {!empty && !mappings.some((m) => m.trigger === "gift_value") && (
          <button type="button" className="snd-btn is-sec is-sm" onClick={onGiftSizes}>
            <SIcon name="dia" />
            {t("Sounds by gift size")}
          </button>
        )}
        {!empty && (
          <button type="button" className="snd-btn is-pri is-sm" onClick={() => onAdd()}>
            <SIcon name="plus" />
            {t("Add sound")}
          </button>
        )}
      </header>
      {empty ? (
        <FirstSound data={data} onAdd={onAdd} onGiftSizes={onGiftSizes} />
      ) : (
        <>
          <div className="snd-cols snd-sbcols" aria-hidden="true">
            <span className="snd-c1">{t("When viewers send")}</span>
            <span>{t("Sound")}</span>
            <span className="snd-c4">
              <span>{t("On")}</span>
              <span>{t("Play")}</span>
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
                      usedText={(n) => t("{used} of {total} sounds used", { used: n, total: n })}
                      paymentsEnabled={data.paymentsEnabled}
                      onUpgrade={onUpgrade}
                    />
                  )}
                  <SoundRow
                    m={m}
                    data={data}
                    giftMap={giftMap}
                    player={player}
                    tier={segments.find((s) => i >= s.from && i < s.to)?.label ?? null}
                    onEdit={onEdit}
                    onDelete={onDelete}
                    onToggle={onToggle}
                    onUpgrade={onUpgrade}
                  />
                </Fragment>
              );
            })}
          </div>
          <div className="snd-pfoot">
            <SIcon name="info" />
            <span className="snd-t is-long">
              {t(
                "Press Play to hear a sound. On stream, sounds play only while you're LIVE, alongside your game events.",
              )}
            </span>
            <span className="snd-t is-short">
              {t("Press Play to hear a sound. On stream, sounds play only while you're LIVE.")}
            </span>
          </div>
        </>
      )}
    </section>
  );
}

export function CapDivider({ seg, cap, first, usedText, paymentsEnabled, onUpgrade }) {
  const t = useT();
  if (!paymentsEnabled && !(first && cap !== null)) return null;
  const unlock = (
    <>
      <SIcon name="lock" />
      {t("Unlock {count} more", { count: seg.to - seg.from })}
      <span className="snd-cx">
        {" "}
        {t("with {tier}", { tier: seg.label })}
      </span>
    </>
  );
  return (
    <div className="snd-capdiv">
      {first && cap !== null && (
        <>
          <span className="snd-meter" aria-hidden="true">
            {Array.from({ length: Math.min(cap, 12) }, (_, n) => `m${n}`).map((k) => (
              <i key={k} />
            ))}
          </span>
          <span>{usedText(cap)}</span>
        </>
      )}
      <span className="snd-ln" />
      {paymentsEnabled && (
        <button type="button" onClick={onUpgrade}>
          {unlock}
        </button>
      )}
    </div>
  );
}

function SoundRow({ m, data, giftMap, player, tier, onEdit, onDelete, onToggle, onUpgrade }) {
  const t = useT();
  const tGift = useTGift();
  const name = mappingName(m, giftMap, t, tGift);
  const lock = lockCopy(t, data.paymentsEnabled);
  const sound = m.audioUploadId ? (data.sounds.find((a) => a.id === m.audioUploadId) ?? null) : null;
  const key = `pad:${m.id}`;
  const playing = player.playing === key;
  const locked = m.locked ?? false;
  const meta = [
    t("Volume {percent}%", { percent: Math.round(m.volume * 100) }),
    ...(m.cooldownMs > 0 ? [`${t("waits")} ${waitText(m.cooldownMs, t)}`] : []),
  ].join(" · ");
  const soundPill = sound ? (
    <span className="snd-snd">
      <SIcon name="note" />
      <span className="snd-tx">
        <b title={sound.originalName}>{sound.originalName}</b>
        <span className="snd-m">{meta}</span>
      </span>
    </span>
  ) : (
    <span className="snd-snd is-miss">
      <SIcon name="mute" />
      <span className="snd-tx">
        <b>{t("No sound")}</b>
        <span className="snd-m snd-warn">{t("No sound: pick one")}</span>
      </span>
    </span>
  );
  if (locked) {
    return (
      <div className="snd-row is-locked">
        <TriggerPill m={m} giftMap={giftMap} platform={data.platform} />
        <Wire state="locked" />
        {soundPill}
        <div className="snd-lacts">
          {data.paymentsEnabled ? (
            <button
              type="button"
              className="snd-upb"
              aria-label={t("Upgrade to play {name}", { name })}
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
    <div className={`snd-row${m.enabled ? "" : " is-off"}${playing ? " is-air" : ""}`}>
      <TriggerPill m={m} giftMap={giftMap} platform={data.platform} />
      <Wire state={m.enabled ? "on" : "off"} />
      {soundPill}
      <div className="snd-acts">
        <Switch
          on={m.enabled}
          label={m.enabled ? t("Disable {name}", { name }) : t("Enable {name}", { name })}
          onChange={() => onToggle(m)}
        />
        <button
          type="button"
          className={`snd-play${playing ? " is-on" : ""}`}
          disabled={!sound}
          aria-label={playing ? t("Stop {name}", { name }) : t("Preview {name}", { name })}
          onClick={() => sound && player.toggle(key, sound.url, m.volume)}
        >
          <SPlay stop={playing} />
          <span>{playing ? t("Stop") : t("Play")}</span>
        </button>
        <RowIcon icon="edit" label={t("Edit {name}", { name })} onClick={() => onEdit(m)} />
        <RowIcon icon="trash" danger label={t("Delete {name}", { name })} onClick={() => onDelete(m)} />
      </div>
      {playing && <Progress at={player.at} dur={player.dur} />}
    </div>
  );
}
function FirstSound({ data, onAdd, onGiftSizes }) {
  const t = useT();
  const tGift = useTGift();
  const triggers = supportedTriggers(data.caps);
  const active = data.gifts.filter((g) => g.isActive).sort((a, b) => a.coinValue - b.coinValue);
  const rose = active.find((g) => g.name.toLowerCase() === "rose") ?? active[0] ?? null;
  const big = active.find((g) => g.name.toLowerCase() === "galaxy") ?? active.find((g) => g.coinValue >= 1000) ?? null;
  const firstSound = data.sounds[0] ?? null;
  const glyph = (trigger) => (
    <span className="snd-tok is-soc">
      <SIcon name={TRIGGER_ICON[trigger]} />
    </span>
  );
  const giftTok = (g) =>
    g?.iconUrl ? (
      <span className="snd-tok is-img">
        <img src={g.iconUrl} alt="" draggable={false} />
      </span>
    ) : (
      glyph("gift")
    );
  const quick = [
    {
      key: "gift",
      title: t("A gift"),
      sub: rose ? t("{name}, or any gift", { name: tGift(rose.name) }) : t("Any gift"),
      art: giftTok(rose),
      glow: "255 72 96",
      preset: { trigger: "gift", giftId: rose?.id ?? null },
    },
    {
      key: "follower",
      title: t("A follow"),
      sub: t("Someone follows you"),
      art: glyph("follower"),
      glow: "92 150 255",
      preset: { trigger: "follower" },
    },
    {
      key: "like",
      title: t("Likes"),
      sub: t("Every 15, 30, 60… likes"),
      art: glyph("like"),
      glow: "255 92 128",
      preset: { trigger: "like" },
    },
    {
      key: "share",
      title: t("A share"),
      sub: t("Someone shares"),
      art: glyph("share"),
      glow: "80 200 150",
      preset: { trigger: "share" },
    },
    {
      key: "chat_command",
      title: t("Chat word"),
      sub: t("Like {example}", { example: "!airhorn" }),
      art: glyph("chat_command"),
      glow: "176 128 255",
      preset: { trigger: "chat_command" },
    },
  ];
  const keys = quick.filter((q) => triggers.includes(q.key));
  if (big) {
    keys.push({
      key: "big",
      title: t("A big gift"),
      sub: `${tGift(big.name)} · ${priceText(big.coinValue, data.platform, t)}`,
      art: giftTok(big),
      glow: "150 110 255",
      preset: { trigger: "gift", giftId: big.id },
    });
  }
  keys.push({
    key: "sizes",
    title: t("By gift size"),
    sub: t("5 coin tiers"),
    art: (
      <span className="snd-tok">
        <SIcon name="dia" />
      </span>
    ),
    glow: "255 190 60",
    preset: {},
    open: onGiftSizes,
  });
  return (
    <div className="snd-eboard">
      <div className="snd-ehero">
        <div className="snd-eflow" aria-hidden="true">
          {giftTok(rose)}
          <SIcon name="arrow" />
          <span className="snd-efp">
            <SIcon name="note" />
            {firstSound?.originalName ?? t("Your sound")}
          </span>
        </div>
        <div className="snd-etx">
          <h3>{t("Your first sound takes three clicks")}</h3>
          <p>
            {t(
              "Pick what viewers do, choose a sound, press Save. You can hear it right away. Nothing plays on stream until you go LIVE.",
            )}
          </p>
        </div>
      </div>
      <div className="snd-ehl">
        {t("Add a sound for…")}{" "}
        <span>
          {"· "}
          {t("most streamers start with a 1-coin gift")}
        </span>
      </div>
      <div className="snd-qpads">
        {keys.map((q) => (
          <button
            key={q.key}
            type="button"
            className="snd-qp"
            style={{ "--gl": q.glow }}
            onClick={() => (q.open ? q.open() : onAdd(q.preset))}
          >
            {q.art}
            <span className="snd-tx">
              <b>{q.title}</b>
              <span className="snd-m">{q.sub}</span>
            </span>
            <span className="snd-qpl">
              <SIcon name="plus" />
              {t("Add")}
            </span>
          </button>
        ))}
      </div>
      <div className="snd-ehint">
        <SIcon name="bulb" />
        <span className="snd-t">{t("Each sound you add appears here as a row. Press Play to hear it.")}</span>
      </div>
    </div>
  );
}
