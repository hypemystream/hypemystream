export const TEST_WEBHOOK_USER_PICTURE_URL = "https://api.dicebear.com/9.x/initials/png?seed=Test%20User";

export function applyWebhookUrlTokens(url, tokens) {
  const values = {
    nickname: tokens.nickname,
    username: tokens.username,
    userpicture: tokens.userPicture ?? "",
  };
  return url.replace(/\{(nickname|username|userPicture)\}/gi, (_match, token) =>
    encodeURIComponent(values[token.toLowerCase()] ?? ""),
  );
}
