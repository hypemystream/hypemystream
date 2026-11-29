const GAME_SCOPE = /^game:[A-Za-z0-9][A-Za-z0-9._-]{0,127}$/;

export function isGiftNoticeScope(value) {
  return (
    value === "soundboard" ||
    value === "jumpscare" ||
    value === "webhooks" ||
    (typeof value === "string" && GAME_SCOPE.test(value))
  );
}
