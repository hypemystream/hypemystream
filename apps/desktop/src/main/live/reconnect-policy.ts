export const DEFAULT_RECONNECT_POLICY = {
  maxAttempts: 5,
  delaysMs: [2000, 4000, 8000, 16000, 30000],
};

export const RELAY_RECONNECT_POLICY = {
  maxAttempts: 12,
  delaysMs: [2000, 4000, 5000],
  maxElapsedMs: 120000,
  jitterMs: 500,
};
