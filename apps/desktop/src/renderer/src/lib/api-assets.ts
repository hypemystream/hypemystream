let apiBaseUrl = null;
window.api
  .getApiBaseUrl()
  .then(({ url }) => {
    apiBaseUrl = url.replace(/\/+$/, "");
    return apiBaseUrl;
  })
  .catch(() => {
    apiBaseUrl = "";
    return "";
  });

export function apiAssetUrl(path) {
  if (!path.startsWith("/")) return path;
  return `${apiBaseUrl ?? ""}${path}`;
}
