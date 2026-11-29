import { QsIcon } from "../system/icons";
import { rich } from "../system/rich";
import { showcasePoster } from "../system/showcase";
import { useT, useTCatalog } from "@hms/i18n/react";

export function HeroCopy({ signup }) {
  const t2 = useT();
  return (
    <div className="qent-copy">
      <div className="qent-copy-v" aria-hidden={signup} inert={signup || undefined} data-on={!signup}>
        <span className="qent-eyebrow">
          <span className="qent-tt">
            <QsIcon name="tiktok" />
          </span>
          {t2("For TikTok LIVE streamers")}
        </span>
        <h1>{rich(t2("Let your viewers {highlight}"), { highlight: <em>{t2("play along.")}</em> })}</h1>
        <p className="qent-lede">
          {t2(
            "Viewers send gifts on your LIVE. HypeMyStream turns them into things that happen in the game you’re playing — no coding or modding needed.",
          )}
        </p>
      </div>
      <div className="qent-copy-v" aria-hidden={!signup} inert={!signup || undefined} data-on={signup}>
        <span className="qent-eyebrow">
          <span className="qent-tt">
            <QsIcon name="tiktok" />
          </span>
          {t2("For TikTok LIVE streamers")}
        </span>
        <h1>{rich(t2("Turn your viewers {highlight}"), { highlight: <em>{t2("into players.")}</em> })}</h1>
        <p className="qent-lede qent-lede--signup">
          {t2("Make a free account, pick a game, and the gifts on your LIVE start making things happen in it.")}
        </p>
        <div className="qent-perks">
          {[
            t2("Free to use — no credit card required"),
            t2("Set up your first game in under 5 minutes"),
            t2("Works with any TikTok LIVE account"),
          ].map((perk) => (
            <span key={perk} className="qent-perk">
              <QsIcon name="check" />
              {perk}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}

function flowPos(i, c, n) {
  let d = i - c;
  const half = Math.floor(n / 2);
  if (d > half) d -= n;
  if (d < -half) d += n;
  return d;
}

export function CoverFlow({ games, index, onIndex }) {
  const t2 = useT();
  const n = games.length;
  const front = games[index];
  if (!front) return null;
  const go = (delta) => onIndex((index + delta + n) % n);
  return (
    <div className="qent-marquee">
      <div className="qent-mq">
        <div className="qent-glow" aria-hidden="true" />
        <div className="qent-flow" aria-hidden="true">
          {games.map((game2, i) => {
            const pos = flowPos(i, index, n);
            const art = showcasePoster(game2);
            return (
              <button
                key={game2.id}
                type="button"
                tabIndex={-1}
                className="qent-p"
                data-pos={Math.abs(pos) > 2 ? "hide" : pos}
                onClick={() => onIndex(i)}
              >
                {art && <img src={art} alt="" draggable={false} />}
              </button>
            );
          })}
        </div>
        <div className="qent-mcap">
          <span className="qent-mcap-k">{t2("Games you can stream")}</span>
          {n > 1 && (
            <button type="button" className="qent-iconbtn" aria-label={t2("Previous game")} onClick={() => go(-1)}>
              <QsIcon name="left" />
            </button>
          )}
          <b aria-live="polite">{front.name}</b>
          {n > 1 && (
            <span className="qent-dots" aria-hidden="true">
              {games.map((game2, i) => (
                <i key={game2.id} className={i === index ? "qent-on" : undefined} />
              ))}
            </span>
          )}
          {n > 1 && (
            <button type="button" className="qent-iconbtn" aria-label={t2("Next game")} onClick={() => go(1)}>
              <QsIcon name="chev" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

export function HowStrip({ signup, game: game2, example }) {
  const t2 = useT();
  const tc = useTCatalog();
  const arrow = (
    <span className="qent-ar" aria-hidden="true">
      <QsIcon name="chev" />
    </span>
  );
  if (signup) {
    return (
      <div className="qent-how">
        <div className="qent-st qent-st--here">
          <span className="qent-ti qent-ti--n">1</span>
          <span className="qent-st-tx">
            <b>{t2("Make your account")}</b>
            <small className="qent-here">{t2("You’re here")}</small>
          </span>
        </div>
        {arrow}
        <div className="qent-st">
          <span className="qent-ti qent-ti--n">2</span>
          <span className="qent-st-tx">
            <b>{t2("Pick a game")}</b>
            <small>{t2("We install the mod")}</small>
          </span>
        </div>
        {arrow}
        <div className="qent-st">
          <span className="qent-ti qent-ti--n">3</span>
          <span className="qent-st-tx">
            <b>{t2("Choose what gifts do")}</b>
            <small>{t2("Test them, then go LIVE")}</small>
          </span>
        </div>
      </div>
    );
  }
  const art = game2 ? (game2.icon ?? showcasePoster(game2)) : null;
  return (
    <div className="qent-how">
      <div className="qent-st">
        <span className="qent-ti qent-ti--gift">
          <QsIcon name="gift" />
        </span>
        <span className="qent-st-tx">
          <b>{t2("A viewer sends a gift")}</b>
          <small>{t2("on your TikTok LIVE")}</small>
        </span>
      </div>
      {arrow}
      <div className="qent-st">
        <span className="qent-ti qent-ti--cmd">
          <QsIcon name="bolt" />
        </span>
        <span className="qent-st-tx">
          <b>
            {example
              ? rich(t2("It becomes {command}"), { command: <em>{tc(example.command)}</em> })
              : t2("It becomes a game event")}
          </b>
          <small>{t2("you choose what it does")}</small>
        </span>
      </div>
      {arrow}
      <div className="qent-st">
        <span className="qent-ti">{art ? <img src={art} alt="" draggable={false} /> : <QsIcon name="spark" />}</span>
        <span className="qent-st-tx">
          <b className="qent-fx">{example ? tc(example.description) : t2("It happens in your game, live")}</b>
          <small>{game2 ? t2("in {game}", { game: game2.name }) : t2("while you play")}</small>
        </span>
      </div>
    </div>
  );
}
