import { useGames, useUserGames } from "../../../data/games";
import { triggerMappingOpts, gameCommandOpts, giftOpts } from "../../../data/mappings";
import { matchesSection } from "../../../lib/catalog-discovery";
import { posterArt } from "../art";
import { WALL_COLUMNS, WALL_ROWS } from "./QuietUpgrade";
import { useTGift, useTCatalog } from "@hms/i18n/react";
import { useQuery } from "@tanstack/react-query";

const SPOTLIGHT_MAX = 3;
function buildUpgradeWall(games, ownedIds) {
  const withArt = (g) => posterArt(g) !== null;
  const owned = new Set(ownedIds);
  const newest = games
    .filter((g) => matchesSection(g, "new") && !owned.has(g.id) && withArt(g))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, SPOTLIGHT_MAX);
  const newIds = new Set(newest.map((g) => g.id));
  const mine = ownedIds.map((id2) => games.find((g) => g.id === id2)).filter((g) => !!g && withArt(g));
  const filler = games
    .filter((g) => !owned.has(g.id) && !newIds.has(g.id) && matchesSection(g, "available") && withArt(g))
    .sort((a, b) => (a.displayOrder ?? 0) - (b.displayOrder ?? 0));
  const rest = [...mine, ...filler];
  const pool = [];
  for (let i = 0; i < Math.min(Math.max(newest.length, rest.length), WALL_COLUMNS * WALL_ROWS); i++) {
    if (newest.length > 0) pool.push({ game: newest[i % newest.length], isNew: true });
    if (rest.length > 0) pool.push({ game: rest[i % rest.length], isNew: false });
  }
  if (pool.length === 0) return null;
  const tiles = Array.from({ length: WALL_COLUMNS * WALL_ROWS }, (_, i) => {
    const { game: game2, isNew } = pool[i % pool.length];
    return { key: `${i}-${game2.id}`, art: posterArt(game2), isNew };
  });
  return {
    tiles,
    spotlight: newest.map((g) => ({ id: g.id, name: g.name, art: posterArt(g) })),
  };
}

export function useUpgradeWhy(reason) {
  const tGift = useTGift();
  const tCatalog = useTCatalog();
  const { data: games } = useGames();
  const { data: userGames } = useUserGames();
  const gameId = reason && "gameId" in reason ? reason.gameId : null;
  const wantsSlots = reason?.kind === "mappings" && gameId !== null;
  const { data: mappings } = useQuery({ ...triggerMappingOpts.list(gameId ?? "-"), enabled: wantsSlots });
  const { data: commands } = useQuery({ ...gameCommandOpts.list(gameId ?? "-"), enabled: wantsSlots });
  const { data: gifts } = useQuery({ ...giftOpts.list("tiktok"), enabled: wantsSlots });
  const game2 = gameId ? games.find((g) => g.id === gameId) : undefined;
  const firstOwned = userGames.length > 0 ? games.find((g) => g.id === userGames[0].gameId) : undefined;
  const shown = game2 ?? firstOwned;
  const art = shown ? posterArt(shown) : null;
  if (!reason || (reason.kind !== "mappings" && reason.kind !== "game")) {
    const wall = buildUpgradeWall(
      games,
      userGames.map((ug) => ug.gameId),
    );
    return { kind: reason?.kind ?? "generic", art, ...(wall ? { wall } : {}) };
  }
  if (reason.kind !== "mappings") return { kind: reason.kind, art, gameName: game2?.name };
  const giftMappings = (mappings ?? []).filter((m2) => m2.trigger === "gift" && !m2.locked);
  const slots = giftMappings.map((m2) => {
    const gift2 = gifts?.find((g) => g.id === m2.giftId || (m2.logicalGiftId && g.logicalGiftId === m2.logicalGiftId));
    const command2 = commands?.find((c) => c.id === m2.commandId);
    return {
      key: m2.id,
      gift: gift2 ? tGift(gift2.name) : "",
      icon: gift2?.iconUrl ?? null,
      event: command2 ? tCatalog(command2.name) : "",
    };
  });
  return { kind: "mappings", art, gameName: game2?.name, used: giftMappings.length, slots };
}
