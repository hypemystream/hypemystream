import { fillLuckyTemplate, LUCKY_ON_STREAM_TEXT } from "@hms/lucky";

export const luckyText = {
  kindName: (kind) => (kind === "wheel" ? "Lucky Wheel" : "Lucky Cards"),
  commandName: (command) => command.name,
  attribution: (kind, name) =>
    fillLuckyTemplate(kind === "wheel" ? LUCKY_ON_STREAM_TEXT.spunBy : LUCKY_ON_STREAM_TEXT.drawnBy, { name }),
  plateTitle: (kind) => (kind === "cards" ? LUCKY_ON_STREAM_TEXT.pickedCard : null),
  upNext: (names) => fillLuckyTemplate(LUCKY_ON_STREAM_TEXT.nextUp, { names }),
  giftName: (name) => name,
};
