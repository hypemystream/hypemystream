import { get } from "./api-client";

const CATALOG_TTL_MS = 30000;
let currentUser = null;
let entry = null;

export function getCatalog(opts) {
  const user = currentUser;
  if (!opts?.fresh && entry && entry.user === user && Date.now() - entry.at < CATALOG_TTL_MS) return entry.result;
  const result = get("/api/games", { timeoutMs: 15000 });
  const created = { user, at: Date.now(), result };
  entry = created;
  void result.then((res) => {
    if (!res.ok && entry === created) entry = null;
  });
  return result;
}

export function setCatalogUser(userId) {
  if (userId === currentUser) return;
  currentUser = userId;
  entry = null;
}

export function invalidateCatalogCache() {
  entry = null;
}
