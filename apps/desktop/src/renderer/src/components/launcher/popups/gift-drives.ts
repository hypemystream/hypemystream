import { useGames, useUserGames } from "../../../data/games";
import { triggerMappingOpts, gameCommandOpts, soundboardOpts, jumpscareOpts } from "../../../data/mappings";
import { mediaOpts } from "../../../data/media";
import { webhookOpts } from "../../../data/webhooks";
import { squareArt } from "../art";
import { useT, useTCatalog } from "@hms/i18n/react";
import { useQueries, useQuery } from "@tanstack/react-query";

const matches = (key, giftId, logicalGiftId) =>
  (logicalGiftId != null && logicalGiftId === key.logicalGiftId) ||
  (giftId != null && (giftId === key.platformGiftId || giftId === key.logicalGiftId));

export function useGiftDrives() {
  const t2 = useT();
  const tCatalog = useTCatalog();
  const { data: games } = useGames();
  const { data: userGames } = useUserGames();
  const ids = userGames.map((ug) => ug.gameId);
  const mappingQueries = useQueries({ queries: ids.map((id) => triggerMappingOpts.list(id)) });
  const commandQueries = useQueries({ queries: ids.map((id) => gameCommandOpts.list(id)) });
  const { data: sounds2 } = useQuery(soundboardOpts.mappings());
  const { data: audio } = useQuery(mediaOpts.userAudio());
  const { data: scares } = useQuery(jumpscareOpts.mappings());
  const { data: hooks } = useQuery(webhookOpts.mappings());
  const mappingData = mappingQueries.map((q) => q.data);
  const commandData = commandQueries.map((q) => q.data);
  const gamesById = new Map(games.map((g) => [g.id, g]));
  const audioName = new Map((audio ?? []).map((a) => [a.id, a.originalName]));
  return (key) => {
    const out = [];
    ids.forEach((gameId, i) => {
      const game2 = gamesById.get(gameId);
      const commands = new Map((commandData[i] ?? []).map((c) => [c.id, c]));
      for (const m2 of mappingData[i] ?? []) {
        if (m2.trigger !== "gift" || !matches(key, m2.giftId, m2.logicalGiftId)) continue;
        const command2 = m2.commandId ? commands.get(m2.commandId) : undefined;
        out.push({
          id: m2.id,
          mappingId: m2.id,
          kind: "game",
          gameId,
          where: game2?.name ?? gameId,
          art: game2 ? squareArt(game2) : null,
          what: command2 ? tCatalog(command2.name) : t2("Keyboard keys"),
        });
      }
    });
    for (const s2 of sounds2 ?? []) {
      if (s2.trigger !== "gift" || !matches(key, s2.giftId)) continue;
      const name2 = s2.audioUploadId ? audioName.get(s2.audioUploadId) : undefined;
      out.push({
        id: s2.id,
        mappingId: s2.id,
        kind: "sound",
        where: t2("Soundboard"),
        art: null,
        what: name2 || t2("Sound"),
      });
    }
    for (const j of scares ?? []) {
      if (j.trigger !== "gift" || !matches(key, j.giftId)) continue;
      out.push({
        id: j.id,
        mappingId: j.id,
        kind: "jumpscare",
        where: t2("Jumpscares"),
        art: null,
        what: t2("Jumpscare"),
      });
    }
    for (const w of hooks ?? []) {
      if (w.trigger !== "gift" || !matches(key, w.giftId)) continue;
      out.push({
        id: w.id,
        mappingId: w.id,
        kind: "webhook",
        where: t2("Webhooks"),
        art: null,
        what: w.name || t2("Webhook"),
      });
    }
    return out;
  };
}
