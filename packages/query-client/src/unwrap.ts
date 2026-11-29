export class IpcError extends Error {
  readonly code: string;
  /** Correlation id of the failed call (echoed x-request-id) — quote it to find the server-side log trail. */
  readonly requestId?: string;
  constructor(code: string, message: string, requestId?: string) {
    super(message);
    this.name = "IpcError";
    this.code = code;
    this.requestId = requestId;
  }
}

export class ApiError extends Error {
  readonly status: number;
  constructor(status: number, message: string) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

export type IpcResult<T> = { ok: true; data: T } | { ok: false; code: string; message: string; requestId?: string };
export type ApiResult<T> = { ok: true; data: T } | { ok: false; status: number; message: string };

export function unwrapIpc<T>(result: IpcResult<T>): T {
  if (result.ok) return result.data;
  throw new IpcError(result.code, result.message, result.requestId);
}

export function unwrapApi<T>(result: ApiResult<T>): T {
  if (result.ok) return result.data;
  throw new ApiError(result.status, result.message);
}
