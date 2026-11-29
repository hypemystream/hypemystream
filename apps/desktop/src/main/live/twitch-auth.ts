export const ID_BASE = "https://id.twitch.tv/oauth2";
export const TWITCH_SCOPES = ["user:read:chat", "bits:read", "channel:read:subscriptions", "moderator:read:followers"];
export const EXPIRY_MARGIN_MS = 60000;
export const DEFAULT_POLL_INTERVAL_S = 5;

export async function readIdErrorMessage(res) {
  try {
    const body = await res.json();
    return body.message || body.error || `HTTP ${res.status}`;
  } catch {
    return `HTTP ${res.status}`;
  }
}

export function form(params) {
  return {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams(params).toString(),
  };
}

export async function requestDeviceCode(clientId, scopes = TWITCH_SCOPES, fetchFn = fetch) {
  const res = await fetchFn(`${ID_BASE}/device`, form({ client_id: clientId, scopes: scopes.join(" ") }));
  if (!res.ok) throw new Error(`Twitch device code request failed: ${await readIdErrorMessage(res)}`);
  const body = await res.json();
  return {
    deviceCode: body.device_code,
    userCode: body.user_code,
    verificationUri: body.verification_uri,
    expiresIn: body.expires_in,
    intervalSeconds: body.interval ?? DEFAULT_POLL_INTERVAL_S,
  };
}

export async function pollDeviceCodeOnce(
  clientId,
  deviceCode,
  scopes = TWITCH_SCOPES,
  fetchFn = fetch,
  now = Date.now(),
) {
  const res = await fetchFn(
    `${ID_BASE}/token`,
    form({
      client_id: clientId,
      scopes: scopes.join(" "),
      device_code: deviceCode,
      grant_type: "urn:ietf:params:oauth:grant-type:device_code",
    }),
  );
  if (res.ok) {
    const body = await res.json();
    return { status: "authorized", record: recordFromTokenResponse(clientId, body, now) };
  }
  const message = (await readIdErrorMessage(res)).toLowerCase();
  if (message.includes("pending")) return { status: "pending" };
  if (message.includes("slow")) return { status: "slow_down" };
  if (message.includes("denied")) return { status: "denied" };
  if (message.includes("invalid device code") || message.includes("expired")) return { status: "expired" };
  throw new Error(`Twitch device token poll failed: ${message}`);
}

export function recordFromTokenResponse(clientId, body, now) {
  return {
    clientId,
    accessToken: body.access_token,
    refreshToken: body.refresh_token,
    scopes: Array.isArray(body.scope) ? body.scope : (body.scope ?? "").split(" ").filter(Boolean),
    expiresIn: body.expires_in,
    obtainmentTimestamp: now,
    userId: null,
    login: null,
  };
}

export async function refreshTokenRecord(record, fetchFn = fetch, now = Date.now()) {
  const res = await fetchFn(
    `${ID_BASE}/token`,
    form({ client_id: record.clientId, grant_type: "refresh_token", refresh_token: record.refreshToken }),
  );
  if (!res.ok) {
    throw new Error(`Twitch session expired (${await readIdErrorMessage(res)}) — reconnect your Twitch account`);
  }
  const body = await res.json();
  return { ...recordFromTokenResponse(record.clientId, body, now), userId: record.userId, login: record.login };
}

export async function validateToken(accessToken, fetchFn = fetch) {
  const res = await fetchFn(`${ID_BASE}/validate`, { headers: { authorization: `OAuth ${accessToken}` } });
  if (!res.ok) throw new Error(`Twitch token validation failed: ${await readIdErrorMessage(res)}`);
  const body = await res.json();
  return { userId: body.user_id, login: body.login, scopes: body.scopes ?? [] };
}

export function toAccessToken(record) {
  return {
    accessToken: record.accessToken,
    refreshToken: record.refreshToken,
    scope: record.scopes,
    expiresIn: record.expiresIn,
    obtainmentTimestamp: record.obtainmentTimestamp,
    userId: record.userId ?? "",
  };
}

export function isWithinExpiryMargin(record) {
  return Date.now() >= record.obtainmentTimestamp + record.expiresIn * 1000 - EXPIRY_MARGIN_MS;
}

export class TwitchDeviceAuthProvider {
  constructor(storage, fetchFn = fetch) {
    this.storage = storage;
    this.fetchFn = fetchFn;
    const record = storage.load();
    if (!record) throw new Error("Twitch account not connected — connect your Twitch account before going live");
    this.clientId = record.clientId;
  }
  clientId;
  /**
   * The one in-flight refresh, shared by every concurrent caller. Twitch INVALIDATES a refresh
   * token on first use, and twurple fires all EventSub subscription creations concurrently on
   * `session_welcome` — without this memo, a near-expiry (re)connect would race N refresh POSTs
   * with the same soon-to-be-rotated token and every loser would surface as a bogus
   * "session expired". (twurple's own RefreshingAuthProvider ships the same de-dup via its
   * TokenFetcher; this provider replaces it only because it hard-requires a clientSecret.)
   */
  inFlightRefresh = null;
  getCurrentScopesForUser() {
    return this.storage.load()?.scopes ?? [];
  }
  async getAccessTokenForUser() {
    return await this.currentToken();
  }
  async getAnyAccessToken() {
    return await this.currentToken();
  }
  /** twurple calls this on a 401 — force a refresh regardless of the local expiry estimate. */
  async refreshAccessTokenForUser() {
    return toAccessToken(await this.sharedRefresh(true));
  }
  requireRecord() {
    const record = this.storage.load();
    if (!record) throw new Error("Twitch account not connected — connect your Twitch account before going live");
    return record;
  }
  async currentToken() {
    let record = this.requireRecord();
    if (isWithinExpiryMargin(record)) record = await this.sharedRefresh(false);
    return toAccessToken(record);
  }
  /**
   * Refresh the stored record, de-duplicating concurrent callers onto one POST. The record is
   * RE-LOADED inside the critical section: a caller that checked expiry against a stale snapshot
   * (because another caller's refresh completed in between) must use the rotated token — or skip
   * the refresh entirely when the fresh record is no longer near expiry.
   */
  sharedRefresh(force) {
    this.inFlightRefresh ??= (async () => {
      const record = this.requireRecord();
      if (!force && !isWithinExpiryMargin(record)) return record;
      const refreshed = await refreshTokenRecord(record, this.fetchFn);
      this.storage.save(refreshed);
      return refreshed;
    })().finally(() => {
      this.inFlightRefresh = null;
    });
    return this.inFlightRefresh;
  }
}

export class TwitchDeviceAuthSession {
  constructor(storage, fetchFn = fetch) {
    this.storage = storage;
    this.fetchFn = fetchFn;
  }
  pending = null;
  terminal = null;
  timer = null;
  generation = 0;
  getStatus() {
    if (this.pending) return { state: "pending", ...this.pending };
    if (this.terminal) return this.terminal;
    const record = this.storage.load();
    return record ? { state: "connected", login: record.login } : { state: "disconnected" };
  }
  async start(clientId) {
    this.cancelPolling();
    this.terminal = null;
    const grant = await requestDeviceCode(clientId, TWITCH_SCOPES, this.fetchFn);
    this.pending = { userCode: grant.userCode, verificationUri: grant.verificationUri };
    this.schedulePoll(clientId, grant, grant.intervalSeconds, Date.now() + grant.expiresIn * 1000);
    return grant;
  }
  /** Forget the stored grant entirely (the "Disconnect" button). */
  disconnect() {
    this.cancelPolling();
    this.terminal = null;
    this.storage.clear();
  }
  cancelPolling() {
    this.generation++;
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
    this.pending = null;
  }
  schedulePoll(clientId, grant, intervalSeconds, deadline) {
    const generation = this.generation;
    this.timer = setTimeout(async () => {
      if (generation !== this.generation) return;
      if (Date.now() >= deadline) {
        this.settle({ state: "expired" });
        return;
      }
      let nextIntervalSeconds = intervalSeconds;
      try {
        const result = await pollDeviceCodeOnce(clientId, grant.deviceCode, TWITCH_SCOPES, this.fetchFn);
        if (generation !== this.generation) return;
        switch (result.status) {
          case "authorized": {
            await this.completeGrant(result.record);
            return;
          }
          case "denied":
            this.settle({ state: "denied" });
            return;
          case "expired":
            this.settle({ state: "expired" });
            return;
          case "slow_down":
            nextIntervalSeconds += 5;
            break;
          case "pending":
            break;
        }
      } catch (err) {
        if (generation !== this.generation) return;
        this.settle({ state: "error", message: err.message });
        return;
      }
      this.schedulePoll(clientId, grant, nextIntervalSeconds, deadline);
    }, intervalSeconds * 1000);
  }
  async completeGrant(record) {
    let stamped = record;
    try {
      const identity = await validateToken(record.accessToken, this.fetchFn);
      stamped = { ...record, userId: identity.userId, login: identity.login };
    } catch {}
    this.storage.save(stamped);
    this.settle(null);
  }
  settle(terminal) {
    this.cancelPolling();
    this.terminal = terminal;
  }
}
