import { useMemo, useCallback } from "react";
import { useMe, useTiers } from "../../data/auth";
import { useGames } from "../../data/games";
import { useReconciledCap } from "../../data/list-cap";
import { useGameCommands, useGifts, useTriggerMappings } from "../../data/mappings";
import { useUserAudio } from "../../data/media";
import { tierDividerMap } from "../TierDivider";
import { useTCatalog } from "@hms/i18n/react";

export function useGamePageData({ game: game2, platform }) {
  const tCatalog = useTCatalog();
  const { data: games } = useGames();
  const liveGame = useMemo(() => games.find((g) => g.id === game2.id) ?? game2, [games, game2]);
  const { data: commands } = useGameCommands(game2.id);
  const { data: gifts } = useGifts(platform);
  const { data: allGifts } = useGifts();
  const { data: audioUploads } = useUserAudio();
  const { data: mappings } = useTriggerMappings(game2.id);
  const { data: me } = useMe();
  const { data: tiersData } = useTiers();
  const mappingsCapFromMe = me?.activeLimits?.mappings ?? null;
  const visibleMappings = useMemo(
    () => mappings.filter((m2) => (m2.platform ?? "tiktok") === platform),
    [mappings, platform],
  );
  const mappingsCap = useReconciledCap(mappingsCapFromMe, visibleMappings);
  const mappingDividers = tierDividerMap(tiersData?.tiers, "mappings", visibleMappings.length, mappingsCap);
  const giftsById = useMemo(() => new Map(gifts.map((g) => [g.id, g])), [gifts]);
  const commandsById = useMemo(() => new Map(commands.map((c) => [c.id, c])), [commands]);
  const audioUploadsById = useMemo(() => new Map(audioUploads.map((a) => [a.id, a])), [audioUploads]);
  const describeNoticeMapping = useCallback(
    (mappingId) => {
      const mapping = mappings.find((m2) => m2.id === mappingId);
      if (!mapping) return null;
      const command2 = mapping.commandId ? commandsById.get(mapping.commandId) : undefined;
      if (command2) return command2.name ? tCatalog(command2.name) : command2.code;
      if (mapping.keyboardKeys) {
        try {
          const keys2 = JSON.parse(mapping.keyboardKeys);
          if (Array.isArray(keys2) && keys2.length > 0) return keys2.map(String).join(" + ");
        } catch {}
      }
      return mapping.audioUploadId ? (audioUploadsById.get(mapping.audioUploadId)?.originalName ?? null) : null;
    },
    [mappings, commandsById, audioUploadsById, tCatalog],
  );
  return {
    liveGame,
    commands,
    gifts,
    allGifts,
    audioUploads,
    mappings,
    mappingsCap,
    visibleMappings,
    mappingDividers,
    giftsById,
    commandsById,
    audioUploadsById,
    describeNoticeMapping,
  };
}
