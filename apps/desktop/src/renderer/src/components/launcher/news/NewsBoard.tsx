import { useState } from "react";
import { Art, posterArt } from "../art";
import { QgPopover, QgMenuItem } from "../quiet-game/QgPopover";
import { Toggle } from "../settings/AccountPanel";
import { NIcon } from "./NewsIcons";
import {
  useDates,
  useNewsEnv,
  Img,
  Fan,
  BrandMark,
  Sk,
  LaneState,
  Entries,
  useTargetName,
  Hl,
  GameArt,
  GameIcon,
  OwnStatus,
  GameAction,
} from "./NewsParts";
import { shortName } from "./news-format";
import { keyed, markdownToPlain, isNewGame, parseDay, releaseMatches, postMatches } from "./news-model";
import { tCount } from "@hms/i18n";
import { useT } from "@hms/i18n/react";

export function LaneA({ postsState, posts, releasesState, appReleases, app, sideTabs, onRead }) {
  const t = useT();
  const { day } = useDates();
  const env = useNewsEnv();
  const post = posts[0];
  return (
    <section className="qn-laneA" aria-label={t("From the team and the app")}>
      {sideTabs}
      <article className="qn-glass qn-news">
        <div className="qn-nband" aria-hidden="true">
          {post?.imageUrl ? (
            <Img className="qn-nimg" src={post.imageUrl} />
          ) : (
            <div className="qn-fanw">
              <Fan count={5} />
            </div>
          )}
          <div className="qn-bm">
            <BrandMark size={24} />
            <div>
              <b>{t("From the team")}</b>
              <span>{t("HypeMyStream news")}</span>
            </div>
          </div>
        </div>
        <div className="qn-nbody">
          {postsState === "loading" ? (
            <>
              <div className="qn-meta">
                <Sk w={62} h={22} style={{ borderRadius: 999 }} />
                <Sk w={54} h={14} />
              </div>
              <Sk w="88%" h={20} />
              <Sk w="60%" h={20} />
              <div style={{ display: "flex", flexDirection: "column", gap: 9, marginTop: 6 }}>
                <Sk w="100%" h={13} />
                <Sk w="96%" h={13} />
                <Sk w="98%" h={13} />
                <Sk w="70%" h={13} />
              </div>
            </>
          ) : postsState === "error" ? (
            <LaneState
              icon="alert"
              warn
              title={t("Couldn't load news")}
              text={t("Something went wrong on our side.")}
            />
          ) : postsState === "offline" ? (
            <LaneState icon="wifi" title={t("You're offline")} text={t("News loads when you're back online.")} />
          ) : !post ? (
            <LaneState
              icon="mega"
              title={t("No news yet.")}
              text={t("Posts from the HypeMyStream team show up here.")}
            />
          ) : (
            <>
              <div className="qn-meta">
                <span className="qn-kind">
                  <NIcon name="mega" size={13} />
                  {t("News")}
                </span>
                {day(post.time)}
                {post.published > env.baseline && <span className="qn-newdot" title={t("New since your last visit")} />}
              </div>
              <h3>{post.title}</h3>
              <div className="qn-ntext">
                {keyed(post.paragraphs, (p) => p).map(({ key, item }) => (
                  <p key={key}>{item}</p>
                ))}
              </div>
              <div className="qn-nfoot">
                <button type="button" className="qn-lnk" onClick={() => onRead(post.key)}>
                  {t("Read post")}
                  <NIcon name="arrow" size={15} />
                </button>
                <span className="qn-sp" />
                {posts.length > 1 && (
                  <>
                    <span className="qn-mr qn-num">{t("1 of {count}", { count: posts.length })}</span>
                    <button type="button" className="qn-lnk" onClick={() => onRead(posts[1].key)}>
                      {t("All posts")}
                      <NIcon name="right" size={15} />
                    </button>
                  </>
                )}
              </div>
            </>
          )}
        </div>
      </article>
      <section className="qn-glass qn-app" aria-labelledby="qn-app-title">
        <div className="qn-lhd">
          <BrandMark size={17} className="qn-ai" />
          <div style={{ minWidth: 0 }}>
            <h2 id="qn-app-title">{t("HypeMyStream app")}</h2>
            {releasesState === "loading" ? (
              <div className="qn-lsub">
                <Sk w={170} h={13} />
              </div>
            ) : (
              app.line && (
                <div className="qn-lsub">
                  <span className={`qn-dot${app.tone === "ok" ? " is-ok" : ""}`} />
                  {app.line}
                </div>
              )
            )}
          </div>
        </div>
        {releasesState === "loading" ? (
          <ol className="qn-tl" aria-hidden="true">
            {[3, 1, 2].map((n) => (
              <li key={n}>
                <div className="qn-vr">
                  <Sk w={62} h={16} />
                  <Sk w={44} h={12} />
                </div>
                <div style={{ display: "flex", flexDirection: "column", gap: 8, marginTop: 9 }}>
                  {Array.from({ length: n }, (_, i) => i).map((i) => (
                    <div key={i} style={{ display: "flex", gap: 10 }}>
                      <Sk w={68} h={20} />
                      <Sk w={i % 2 ? "52%" : "70%"} h={16} />
                    </div>
                  ))}
                </div>
              </li>
            ))}
          </ol>
        ) : releasesState === "error" ? (
          <LaneState
            icon="alert"
            warn
            title={t("Couldn't load app releases")}
            text={t("Your app still works. Try again in a moment.")}
          />
        ) : releasesState === "offline" ? (
          <LaneState icon="wifi" title={t("You're offline")} text={t("Release notes load when you're back online.")} />
        ) : appReleases.length === 0 ? (
          <LaneState
            icon="inbox"
            title={t("No changelog entries yet.")}
            text={t("Release notes for the app show up here.")}
          />
        ) : (
          <>
            <ol className="qn-tl">
              {appReleases.map((r) => (
                <li key={r.key}>
                  <button type="button" className="qn-vr" onClick={() => onRead(r.key)}>
                    <b>v{r.version}</b>
                    {day(r.time)}
                    {r.published > env.baseline && (
                      <span className="qn-newdot" title={t("New since your last visit")} />
                    )}
                    <span className="qn-mr" />
                  </button>
                  {r.entries.length > 0 ? (
                    <Entries entries={r.entries} />
                  ) : (
                    r.body && (
                      <ul className="qn-ents">
                        <li>
                          <span>{markdownToPlain(r.body)}</span>
                        </li>
                      </ul>
                    )
                  )}
                </li>
              ))}
            </ol>
            <div className="qn-lfoot">
              <span data-fit="tlmore" />
              <button type="button" className="qn-lnk" onClick={() => onRead(appReleases[0].key)}>
                {t("All app releases")}
                <NIcon name="right" size={15} />
              </button>
            </div>
          </>
        )}
      </section>
    </section>
  );
}

export function Board({ header, body, onRead }) {
  const t = useT();
  const { month } = useDates();
  const [moreAnchor, setMoreAnchor] = useState(null);
  return (
    <section className="qn-glass qn-board" aria-labelledby="qn-board-title">
      <div className="qn-bhd">
        <h2 id="qn-board-title">
          {header.kind === "search" ? t("Results for “{query}”", { query: header.query }) : t("Game updates")}
        </h2>
        {header.kind === "loading" ? (
          <span className="qn-count" style={{ minWidth: 30 }} />
        ) : header.kind === "months" ? (
          <span className="qn-count">{header.total}</span>
        ) : header.kind === "search" ? (
          <span className="qn-count">{header.tabs.reduce((n, tab) => n + tab.count, 0)}</span>
        ) : null}
        {header.kind === "loading" && (
          <div className="qn-months" aria-hidden="true">
            {[72, 54, 56, 52].map((w) => (
              <Sk key={w} w={w} h={26} style={{ marginRight: 8, borderRadius: 8 }} />
            ))}
          </div>
        )}
        {header.kind === "months" && (
          <>
            <nav className="qn-months" aria-label={t("Jump to month")}>
              {header.months.map((m) => (
                <button
                  key={m.key}
                  type="button"
                  data-month={m.key}
                  className={`qn-mo${m.key === header.onMonth ? " is-on" : ""}${m.count ? "" : " is-zero"}`}
                  aria-current={m.key === header.onMonth ? "true" : undefined}
                  onClick={() => header.onPickMonth(m.key)}
                >
                  {month(m.key)} <i>{m.count}</i>
                </button>
              ))}
              <button
                type="button"
                className="qn-mo is-more"
                aria-haspopup="menu"
                aria-expanded={moreAnchor ? "true" : "false"}
                onClick={(e) => setMoreAnchor(moreAnchor ? null : e.currentTarget)}
              >
                {t("Earlier")}
                <NIcon name="down" size={15} />
              </button>
            </nav>
            {moreAnchor && (
              <QgPopover anchor={moreAnchor} onClose={() => setMoreAnchor(null)} label={t("Earlier months")}>
                {header.months
                  .filter((m) => header.folded.includes(m.key))
                  .map((m) => (
                    <QgMenuItem
                      key={m.key}
                      note={m.count}
                      onClick={() => {
                        setMoreAnchor(null);
                        header.onPickMonth(m.key);
                      }}
                    >
                      {month(m.key)}
                    </QgMenuItem>
                  ))}
              </QgPopover>
            )}
            <Toggle
              on={header.mine}
              onChange={header.onMine}
              label={t("Only my games")}
              title={t("Only show updates for games in your library")}
            />
            {header.pager && <Pager {...header.pager} onPage={header.onPage} />}
          </>
        )}
        {header.kind === "search" && (
          <>
            <div className="qn-months" role="tablist" aria-label={t("Search results")}>
              {header.tabs.map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={tab.id === header.tab}
                  className={`qn-mo${tab.id === header.tab ? " is-on" : ""}${tab.count ? "" : " is-zero"}`}
                  onClick={() => header.onTab(tab.id)}
                >
                  {tab.label} <i>{tab.count}</i>
                </button>
              ))}
            </div>
            {header.pager && <Pager {...header.pager} onPage={header.onPage} />}
            <button type="button" className="qn-btn is-xs is-ghost" onClick={header.onClear}>
              <NIcon name="x" size={15} />
              {t("Clear search")}
            </button>
          </>
        )}
      </div>
      {body.kind === "loading" ? (
        <div className={`qn-grid${body.count <= 2 ? " is-one-row" : ""}`} aria-hidden="true">
          {Array.from({ length: body.count }, (_, i) => i).map((i) => (
            <SkeletonCard key={i} index={i} />
          ))}
        </div>
      ) : body.kind === "cards" ? (
        <div className={`qn-grid${body.items.length <= 2 ? " is-one-row" : ""}`}>
          {body.items.map((item, i) => (
            <FeedCard key={item.key} item={item} index={i} onRead={onRead} />
          ))}
        </div>
      ) : (
        <BoardState body={body} />
      )}
    </section>
  );
}

function Pager({ from, to, total, onPage }) {
  const t = useT();
  return (
    <div className="qn-pager">
      <b className="qn-num">
        {from}–{to}
      </b>
      <span>{t("of {total}", { total })}</span>
      <button type="button" className="qn-pg" disabled={from <= 1} aria-label={t("Newer")} onClick={() => onPage(-1)}>
        <NIcon name="left" size={16} />
      </button>
      <button type="button" className="qn-pg" disabled={to >= total} aria-label={t("Older")} onClick={() => onPage(1)}>
        <NIcon name="right" size={16} />
      </button>
    </div>
  );
}
function SkeletonCard({ index }) {
  return (
    <article className={`qn-rc ${index < 2 ? "is-r1" : "is-r2"}${index === 0 ? " is-lead" : ""}`}>
      <div className="qn-art">
        <span className="qn-sk" style={{ position: "absolute", inset: 0, borderRadius: 0 }} />
      </div>
      <div className="qn-gr">
        <Sk w={index ? 32 : 46} h={index ? 32 : 46} style={{ borderRadius: 10, flex: "none" }} />
        <div className="qn-gn" style={{ display: "flex", flexDirection: "column", gap: 7, paddingTop: 3 }}>
          <Sk w={index ? "70%" : "36%"} h={15} />
          <Sk w={index ? "44%" : "22%"} h={12} />
        </div>
      </div>
      <div className="qn-nts" style={{ display: "flex", flexDirection: "column", gap: 9 }}>
        {[0, 1].map((k) => (
          <div key={k} style={{ display: "flex", gap: 10 }}>
            <Sk w={68} h={20} />
            <Sk w={k ? "48%" : "74%"} h={16} />
          </div>
        ))}
      </div>
      <div className="qn-cf">
        <Sk w={84} h={14} />
        <span className="qn-sp" />
        <Sk w={58} h={28} style={{ borderRadius: 8 }} />
      </div>
    </article>
  );
}
function matchFirst(list, hit) {
  return [...list.filter(hit), ...list.filter((x) => !hit(x))];
}
function FeedCard({ item, index, onRead }) {
  const t = useT();
  const env = useNewsEnv();
  const { day } = useDates();
  const name = useTargetName();
  const lead = index === 0;
  const row = index < 2 ? "is-r1" : "is-r2";
  const isNew = item.published > env.baseline;
  const has = (s) => Boolean(env.q) && s.toLocaleLowerCase().includes(env.q);
  const newDot = isNew && <span className="qn-newdot" title={t("New since your last visit")} />;
  if (item.kind === "post") {
    const paragraphs = matchFirst(item.paragraphs, has);
    return (
      <article className={`qn-rc ${row}${lead ? " is-lead" : ""}`}>
        <div className="qn-art">
          <div className="qn-pband">
            <div className="qn-fanw">
              <Fan count={7} />
            </div>
          </div>
        </div>
        <div className="qn-gr">
          <span className="qn-gic qn-th is-news">
            <NIcon name="mega" size={18} />
          </span>
          <div className="qn-gn">
            <b>
              <Hl text={item.title} />
            </b>
            <div className="qn-vr">
              <em>{t("News")}</em>
              <span>{day(item.time)}</span>
              {newDot}
            </div>
          </div>
        </div>
        <div className="qn-nts">
          <p>
            <Hl text={paragraphs.join(" ")} />
          </p>
        </div>
        <div className="qn-cf">
          <span className="qn-mr" />
          <button type="button" className="qn-lnk" onClick={() => onRead(item.key)}>
            {t("Read post")}
            <NIcon name="arrow" size={15} />
          </button>
        </div>
      </article>
    );
  }
  const game = item.game;
  const entries = env.q ? matchFirst(item.entries, (e) => has(e.text)) : item.entries;
  const notes = item.body ? markdownToPlain(item.body) : "";
  const noteText = env.q ? matchFirst(notes.split(" · "), has).join(" · ") : notes;
  const showNotes = entries.length === 0 || (Boolean(env.q) && !item.entries.some((e) => has(e.text)) && has(notes));
  return (
    <article className={`qn-rc ${row}${lead ? " is-lead" : ""}`}>
      <div className="qn-art">
        {game ? (
          <GameArt game={game} />
        ) : (
          <div className="qn-pband">
            <div className="qn-fanw">
              <Fan count={7} />
            </div>
          </div>
        )}
      </div>
      <div className="qn-gr">
        <GameIcon game={game} />
        <div className="qn-gn">
          {game ? (
            <button type="button" onClick={() => env.onOpenGame(game)}>
              <Hl text={game.name} />
            </button>
          ) : (
            <b>{name(null)}</b>
          )}
          <div className="qn-vr">
            <em>
              <Hl text={`v${item.version}`} />
            </em>
            <span>{day(item.time)}</span>
            {newDot}
            {isNewGame(game, env.now) && game && (
              <span
                className="qn-ngc"
                title={t("Added to HypeMyStream {date}", { date: day(parseDay(game.createdAt)) })}
              >
                {t("New game")}
              </span>
            )}
          </div>
        </div>
        {lead && game && (
          <div className="qn-stbox">
            <OwnStatus game={game} />
          </div>
        )}
      </div>
      {!showNotes ? (
        <Entries entries={entries} />
      ) : (
        <div className="qn-nts">
          <p>{noteText ? <Hl text={noteText} /> : t("No notes for this release.")}</p>
        </div>
      )}
      <div className="qn-cf">
        <span className="qn-mr" />
        <button type="button" className="qn-lnk" onClick={() => onRead(item.key)}>
          {t("Read notes")}
          <NIcon name="arrow" size={15} />
        </button>
        <span className="qn-sp" />
        {game && <GameAction game={game} />}
      </div>
    </article>
  );
}
function BoardState({ body }) {
  const { month } = useDates();
  const t = useT();
  const art = body.variant === "empty" || body.variant === "mine-month" || body.variant === "mine-none";
  const icon =
    body.variant === "error"
      ? "alert"
      : body.variant === "offline"
        ? "wifi"
        : body.variant === "empty"
          ? "inbox"
          : body.variant === "no-results"
            ? "search"
            : "filter";
  return (
    <div className={`qn-bstate${art ? "" : " is-calm"}`} role={body.variant === "error" ? "alert" : undefined}>
      {art && (
        <div className="qn-fanbg" aria-hidden="true">
          <Fan count={7} />
        </div>
      )}
      <div className="qn-in">
        <span className={`qn-bic${body.variant === "error" ? " is-warn" : ""}`}>
          <NIcon name={icon} size={26} />
        </span>
        <h3>{body.title}</h3>
        <p>{body.text}</p>
        {body.actions.length > 0 && (
          <div className="qn-acts">
            {body.actions.map((a) => (
              <button key={a.label} type="button" className="qn-btn is-sm is-sec" onClick={a.onClick}>
                {a.icon && <NIcon name={a.icon} size={16} />}
                {a.label}
              </button>
            ))}
          </div>
        )}
        {body.jump && body.jump.months.length > 0 && (
          <div className="qn-jump">
            {t("Your games updated in")}
            {body.jump.months.map((m) => (
              <button key={m.key} type="button" className="qn-mo" onClick={() => body.jump?.onPick(m.key)}>
                {month(m.key)} <i>{m.count}</i>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export function NewGamesLane({ state, games, recentCount, onBoard, sideTabs, onBrowseGames }) {
  const t = useT();
  const env = useNewsEnv();
  const { day } = useDates();
  const featured = games.slice(0, 2);
  const rest = games.slice(2);
  const isNew = (g) => parseDay(g.createdAt) > env.baseline;
  return (
    <section className="qn-glass qn-ng" aria-labelledby="qn-ng-title">
      {sideTabs}
      <div className="qn-lhd">
        <h2 id="qn-ng-title">{t("New games")}</h2>
        {state === "ready" && recentCount > 0 && <span className="qn-count">{recentCount}</span>}
      </div>
      {state === "offline" || games.length === 0 ? (
        <LaneState
          icon={state === "offline" ? "wifi" : "game"}
          title={state === "offline" ? t("You're offline") : t("No new games yet")}
          text={
            state === "offline"
              ? t("New games load when you're back online.")
              : t("Games that join HypeMyStream show up here.")
          }
        />
      ) : (
        <>
          <div className="qn-feat">
            {featured.map((g) => (
              <div key={g.id} className="qn-tile">
                <button type="button" className="qn-poster" onClick={() => env.onOpenGame(g)} aria-label={g.name}>
                  <Art src={posterArt(g)} name={g.name} />
                </button>
                <button type="button" className="qn-tn" onClick={() => env.onOpenGame(g)}>
                  {g.name}
                </button>
                <div className="qn-tm">
                  {isNew(g) && <span className="qn-newdot" title={t("New since your last visit")} />}
                  {t("Added {date}", { date: day(parseDay(g.createdAt)) })}
                </div>
                <GameAction game={g} />
              </div>
            ))}
          </div>
          {rest.length > 0 && <div className="qn-sub2">{t("Earlier")}</div>}
          <ul className="qn-nl">
            {rest.map((g) => (
              <li key={g.id}>
                <button type="button" className="qn-poster" onClick={() => env.onOpenGame(g)} aria-label={g.name}>
                  <Art src={posterArt(g)} name={g.name} />
                </button>
                <div style={{ minWidth: 0 }}>
                  <button type="button" className="qn-tn" onClick={() => env.onOpenGame(g)}>
                    {g.name}
                  </button>
                  <span className="qn-m">
                    {isNew(g) && <span className="qn-newdot" title={t("New since your last visit")} />}
                    <span>{day(parseDay(g.createdAt))}</span>
                    {env.access(g).kind === "owned" && (
                      <>
                        <span>·</span>
                        <OwnStatus game={g} />
                      </>
                    )}
                  </span>
                </div>
                <GameAction game={g} />
              </li>
            ))}
          </ul>
          {onBoard.length > 0 && (
            <div className="qn-onb">
              <span className="qn-onb-small">
                <span className="qn-stk">
                  {onBoard.map((g) => (
                    <Art key={g.id} src={g.iconUrl ?? posterArt(g)} name={g.name} />
                  ))}
                </span>
                <span>
                  {tCount(
                    onBoard.length,
                    "{count} more new game has updates in Game updates",
                    "{count} more new games have updates in Game updates",
                  )}
                </span>
              </span>
              <span className="qn-onb-big">
                <span className="qn-oh">{t("Also new · updated on the board")}</span>
                <span className="qn-chs">
                  {onBoard.map((g) => (
                    <button key={g.id} type="button" className="qn-ch" onClick={() => env.onOpenGame(g)}>
                      <Art src={g.iconUrl ?? posterArt(g)} name={g.name} />
                      <span>{shortName(g.name)}</span>
                    </button>
                  ))}
                </span>
              </span>
            </div>
          )}
          <div className="qn-gap" />
        </>
      )}
      <div className="qn-lfoot">
        <span>
          {state === "ready" && recentCount > 0 ? t("{count} in {days} days", { count: recentCount, days: 30 }) : ""}
        </span>
        {onBrowseGames && (
          <button type="button" className="qn-lnk" onClick={onBrowseGames}>
            {t("Browse all games")}
            <NIcon name="right" size={15} />
          </button>
        )}
      </div>
    </section>
  );
}

export function searchResults(q, gameReleases, posts, appReleases, appName) {
  return {
    game: gameReleases.filter((r) => releaseMatches(r, q, appName)),
    post: posts.filter((p) => postMatches(p, q)),
    app: appReleases.filter((r) => releaseMatches(r, q, appName)),
  };
}
