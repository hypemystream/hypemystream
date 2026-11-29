import type { MuteWheelDesign } from "@hms/api-contract";
import type { MuteWheelDesignDef } from "../kit";
import { cardFan, cardPick, mysteryTiles } from "./cards";
import { miniPill, primeTime, stickerBomb } from "./show";
import { classicWheel, orbit, timeReel, timeStack } from "./wheels";

/** Every design's spinner, time box and tick count. */
export const MUTE_WHEEL_DESIGN_DEFS: Readonly<Record<MuteWheelDesign, MuteWheelDesignDef>> = {
  "classic-wheel": classicWheel,
  "time-reel": timeReel,
  "time-stack": timeStack,
  orbit,
  "card-pick": cardPick,
  "mystery-tiles": mysteryTiles,
  "card-fan": cardFan,
  "prime-time": primeTime,
  "sticker-bomb": stickerBomb,
  "mini-pill": miniPill,
};
