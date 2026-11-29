import { useState, useRef } from "react";
import { useRobloxLinkCode, useResetRobloxLinkCode } from "../../data/setup";
import { copyText } from "../launcher/system/runtime";
import { useT } from "@hms/i18n/react";

export function useRobloxLink({ game: game2, liveGame, isRoblox, showActionError }) {
  const t2 = useT();
  const { data: robloxLinkCodeData } = useRobloxLinkCode(game2.id, isRoblox);
  const resetRobloxLinkCode = useResetRobloxLinkCode();
  const robloxCode = robloxLinkCodeData?.code ?? null;
  const robloxStatus = robloxLinkCodeData?.status ?? "pending";
  const robloxLinkedName = robloxLinkCodeData?.robloxUsername ?? null;
  const robloxGameUrl = isRoblox ? (liveGame.gameLocation?.trim() ?? "") : "";
  const [robloxCodeCopied, setRobloxCodeCopied] = useState(false);
  const [robloxCooldown, setRobloxCooldown] = useState(false);
  const robloxCooldownRef = useRef(null);
  const copyRobloxCode = async () => {
    if (!robloxCode || !(await copyText(robloxCode))) return;
    setRobloxCodeCopied(true);
    setTimeout(() => setRobloxCodeCopied(false), 2000);
  };
  const resetRobloxCode = () => {
    if (robloxCooldown || resetRobloxLinkCode.isPending) return;
    resetRobloxLinkCode.mutate(game2.id, {
      onSuccess: () => {
        setRobloxCooldown(true);
        if (robloxCooldownRef.current) clearTimeout(robloxCooldownRef.current);
        robloxCooldownRef.current = setTimeout(() => setRobloxCooldown(false), 15000);
      },
      onError: (err) => {
        showActionError(err instanceof Error ? err.message : t2("Failed to reset Roblox link code"));
      },
    });
  };
  const generateRobloxCode = () => {
    resetRobloxLinkCode.mutate(game2.id, {
      onError: (err) => {
        showActionError(err instanceof Error ? err.message : t2("Failed to generate Roblox link code"));
      },
    });
  };
  const openRobloxGame = () => {
    window.api.openUrl(robloxGameUrl);
  };
  return {
    robloxCode,
    robloxStatus,
    robloxLinkedName,
    robloxGameUrl,
    robloxCodeCopied,
    robloxCooldown,
    resetPending: resetRobloxLinkCode.isPending,
    copyRobloxCode,
    resetRobloxCode,
    generateRobloxCode,
    openRobloxGame,
  };
}
