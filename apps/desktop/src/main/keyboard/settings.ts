export async function loadKeyboardGap(getRequest, gameId, adminGapMs) {
  const result = await getRequest("/api/user-games");
  const userGame = result.ok ? result.data.userGames.find((entry) => entry.gameId === gameId) : null;
  return userGame?.keyboardGapMs ?? adminGapMs ?? 250;
}
