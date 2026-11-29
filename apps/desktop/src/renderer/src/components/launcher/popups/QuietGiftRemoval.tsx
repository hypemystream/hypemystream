import { useId, useRef } from "react";
import { useGames } from "../../../data/games";
import { Art, squareArt } from "../art";
import { useAlsoTip, GiftRowList } from "./GiftRows";
import { QuietSheet, SheetHeader, SheetFooter } from "./QuietSheet";
import { PopIcon } from "./icons";
import { tCount } from "@hms/i18n";
import { useT } from "@hms/i18n/react";

const SCOPE_ICON = {
  soundboard: "note",
  jumpscare: "scare",
  webhooks: "hook",
};

export function QuietGiftRemoval({ scope, items: items2, describeMapping, onSwapGift, onClose }) {
  const t2 = useT();
  const titleId = useId();
  const ledeId = useId();
  const bodyRef = useRef(null);
  const tip = useAlsoTip(bodyRef);
  const { data: games } = useGames();
  const gameId = scope.startsWith("game:") ? scope.slice(5) : null;
  const game2 = gameId ? games.find((g) => g.id === gameId) : undefined;
  const n = items2.length;
  const title = game2
    ? tCount(n, "{count} gift paused in {game}", "{count} gifts paused in {game}", { game: game2.name })
    : scope === "soundboard"
      ? tCount(n, "{count} gift paused on your Soundboard", "{count} gifts paused on your Soundboard")
      : scope === "jumpscare"
        ? tCount(n, "{count} gift paused in your Jumpscares", "{count} gifts paused in your Jumpscares")
        : tCount(n, "{count} gift paused in your Webhooks", "{count} gifts paused in your Webhooks");
  const toRow = (item) => ({
    key: item.mappingId,
    name: item.name,
    imageUrl: item.imageUrl,
    coinValue: item.coinValue,
    drives: [],
    drivesText: describeMapping?.(item.mappingId) ?? null,
  });
  const ended = items2.filter((i) => i.reason === "campaign_ended").map(toRow);
  const removed = items2.filter((i) => i.reason !== "campaign_ended").map(toRow);
  const swap = onSwapGift ? (mappingId) => onSwapGift(mappingId) : undefined;
  const emblem = (
    <div className={`qp-emb${game2 ? " qp-emb--art" : ""}`} aria-hidden="true">
      {game2 ? <Art src={squareArt(game2)} name={game2.name} /> : <PopIcon name={SCOPE_ICON[scope] ?? "gift"} />}
      <span className="qp-emb-tag">
        <PopIcon name="pause" />
      </span>
    </div>
  );
  const group = (rows, kind) =>
    rows.length > 0 && (
      <section className="qp-grp" aria-labelledby={`${titleId}-${kind}`}>
        <p className="qp-gh" id={`${titleId}-${kind}`}>
          <span className={`qp-d ${kind === "ended" ? "qp-d--warn" : "qp-d--grey"}`} />
          {kind === "ended" ? t2("Campaign ended") : t2("Removed by TikTok")}
          {kind === "ended" && (
            <span className="qp-k">
              {"· "}
              {t2("may come back")}
            </span>
          )}
        </p>
        <GiftRowList rows={rows} tip={tip} paused onSwap={swap ? (row) => swap(row.key) : undefined} />
      </section>
    );
  return (
    <QuietSheet size="l" labelledBy={titleId} describedBy={ledeId} onEscape={onClose} className="qp-gifts">
      <SheetHeader
        variant="calm"
        lead={emblem}
        title={title}
        titleId={titleId}
        lede={t2(
          "TikTok no longer offers these gifts in your country. Your mappings were kept and work again if the gift comes back.",
        )}
        ledeId={ledeId}
        onClose={onClose}
      />
      <div ref={bodyRef} className="qp-cols qp-cols--one">
        <section className="qp-col qp-col--gone" aria-label={t2("Paused gifts")}>
          <div className={`qp-grps${ended.length > 0 && removed.length > 0 ? "" : " qp-grps--one"}`}>
            {group(ended, "ended")}
            {group(removed, "removed")}
          </div>
        </section>
      </div>
      <SheetFooter>
        {swap && <span className="qp-hint">{t2("Swapping keeps the event's settings")}</span>}
        <span className="qp-sp" />
        <button type="button" className="qp-btn qp-pri" onClick={onClose}>
          {t2("Got it")}
        </button>
      </SheetFooter>
      {tip.node}
    </QuietSheet>
  );
}
