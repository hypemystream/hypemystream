import { useState } from "react";
import { useSendGameCommand } from "../../data/games";
import { useActionError } from "./useActionError";
import { useBannerOverlayControls } from "./useBannerOverlayControls";
import { useCommandTester } from "./useCommandTester";
import { gamePageEngine, useGameConnectionState } from "./useGameConnectionState";
import { useGamePageData } from "./useGamePageData";
import { useInjectionFix } from "./useInjectionFix";
import { useKeyboardSettings } from "./useKeyboardSettings";
import { useLiveControls } from "./useLiveControls";
import { useMappingShare } from "./useMappingShare";
import { useMappingsController } from "./useMappingsController";
import { useMinecraftControls } from "./useMinecraftControls";
import { useModAuth } from "./useModAuth";
import { useRobloxLink } from "./useRobloxLink";

export function useGamePageController({
  game: game2,
  isInLibrary,
  handle: handle2,
  platform,
  onBack,
  onAdd,
  onOpenBannerOverlay,
}) {
  const data = useGamePageData({ game: game2, platform });
  const { liveGame } = data;
  const engine = gamePageEngine(game2);
  const errors = useActionError();
  const { showActionError } = errors;
  const banner = useBannerOverlayControls({
    game: game2,
    mappings: data.mappings,
    commands: data.commands,
    allGifts: data.allGifts,
    showActionError,
    onOpenBannerOverlay,
  });
  const { mutateAsync: sendGameCommand } = useSendGameCommand();
  const keyboard2 = useKeyboardSettings({ game: game2, platform });
  const mappings = useMappingsController({
    game: game2,
    liveGame,
    platform,
    visibleMappings: data.visibleMappings,
    commandsById: data.commandsById,
    audioUploadsById: data.audioUploadsById,
    isKeyboard: engine.isKeyboard,
    keyboardTestCountdownRef: keyboard2.keyboardTestCountdownRef,
    startKeyboardTest: keyboard2.startKeyboardTest,
    cancelKeyboardTest: keyboard2.cancelKeyboardTest,
    sendGameCommand,
    showActionError,
  });
  const share2 = useMappingShare(data.mappings);
  const modAuth = useModAuth(game2);
  const live = useLiveControls({
    game: game2,
    platform,
    handle: handle2,
    showActionError,
    onModAuthState: modAuth.setModAuthState,
  });
  const minecraft = useMinecraftControls({ game: game2, liveGame, showActionError });
  const connection = useGameConnectionState({ game: game2, liveGame, engine });
  const roblox = useRobloxLink({ game: game2, liveGame, isRoblox: engine.isRoblox, showActionError });
  const commands = useCommandTester({ game: game2, liveGame, commands: data.commands, sendGameCommand });
  const injection = useInjectionFix({ game: game2, liveGame, isConnected: connection.isConnected, showActionError });
  const [failedBannerUrl, setFailedBannerUrl] = useState(null);
  const [adding, setAdding] = useState(false);
  const handleAdd = async () => {
    setAdding(true);
    await onAdd(game2);
    setAdding(false);
  };
  return {
    page: {
      game: game2,
      liveGame,
      platform,
      handle: handle2,
      isInLibrary,
      isMaintenance: liveGame.releaseStatus === "maintenance",
      onBack,
      failedBannerUrl,
      markBannerFailed: setFailedBannerUrl,
      adding,
      handleAdd,
    },
    engine,
    data,
    connection,
    live,
    modAuth,
    injection,
    minecraft,
    roblox,
    banner,
    mappings,
    share: share2,
    keyboard: keyboard2,
    commands,
    errors,
  };
}
