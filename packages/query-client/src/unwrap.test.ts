import { describe, expect, it } from "vitest";
import { ApiError, IpcError, unwrapApi, unwrapIpc } from "./unwrap";

describe("unwrapIpc", () => {
  it("returns data when ok is true", () => {
    const result = { ok: true as const, data: { hello: "world" } };
    expect(unwrapIpc(result)).toEqual({ hello: "world" });
  });

  it("throws IpcError with code and message when ok is false", () => {
    const result = { ok: false as const, code: "UNAUTHORIZED", message: "Not logged in" };
    expect(() => unwrapIpc(result)).toThrow(IpcError);
    try {
      unwrapIpc(result);
    } catch (err) {
      expect(err).toBeInstanceOf(IpcError);
      expect((err as IpcError).code).toBe("UNAUTHORIZED");
      expect((err as IpcError).message).toBe("Not logged in");
    }
  });

  it("IpcError has name 'IpcError'", () => {
    const err = new IpcError("X", "msg");
    expect(err.name).toBe("IpcError");
  });
});

describe("unwrapApi", () => {
  it("returns data when ok is true", () => {
    const result = { ok: true as const, data: [1, 2, 3] };
    expect(unwrapApi(result)).toEqual([1, 2, 3]);
  });

  it("throws ApiError with status and message when ok is false", () => {
    const result = { ok: false as const, status: 401, message: "Unauthorized" };
    expect(() => unwrapApi(result)).toThrow(ApiError);
    try {
      unwrapApi(result);
    } catch (err) {
      expect(err).toBeInstanceOf(ApiError);
      expect((err as ApiError).status).toBe(401);
    }
  });

  it("ApiError has name 'ApiError'", () => {
    const err = new ApiError(500, "server error");
    expect(err.name).toBe("ApiError");
  });
});
