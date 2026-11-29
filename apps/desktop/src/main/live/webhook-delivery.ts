export const WEBHOOK_DELIVERY_ID_HEADER = "x-hypemystream-delivery-id";
const WEBHOOK_REQUEST_TIMEOUT_MS = 10000;
const DEFAULT_RETRY_DELAYS_MS = [250, 750];
function delay(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
function isRetryableWebhookStatus(status) {
  return status === 408 || status === 425 || status === 429 || status >= 500;
}

export async function deliverWebhook(fetchRequest, url, init, options = {}) {
  const timeoutMs = options.timeoutMs ?? WEBHOOK_REQUEST_TIMEOUT_MS;
  const retryDelaysMs2 = options.retryDelaysMs ?? DEFAULT_RETRY_DELAYS_MS;
  const maxAttempts = retryDelaysMs2.length + 1;
  let lastError;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const response = await fetchRequest(url, { ...init, signal: controller.signal });
      if (!isRetryableWebhookStatus(response.status) || attempt === maxAttempts) {
        return { response, attempts: attempt };
      }
    } catch (error) {
      lastError = error;
      if (attempt === maxAttempts) {
        const detail2 = error instanceof Error ? error.message : String(error);
        throw new Error(`Webhook request failed after ${attempt} attempts: ${detail2}`, { cause: error });
      }
    } finally {
      clearTimeout(timeout);
    }
    await delay(retryDelaysMs2[attempt - 1] ?? 0);
  }
  const detail = lastError instanceof Error ? lastError.message : String(lastError ?? "Unknown error");
  throw new Error(`Webhook request failed: ${detail}`, { cause: lastError });
}
