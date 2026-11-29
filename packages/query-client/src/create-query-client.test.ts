import { useMutation, useQuery } from "@tanstack/react-query";
import { renderHook, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { createQueryClient } from "./create-query-client";
import { qcWrapper } from "./test-utils";
import { ApiError, IpcError } from "./unwrap";

describe("createQueryClient", () => {
  it("calls onUnauthorized when a query throws IpcError with code UNAUTHORIZED", async () => {
    const onUnauthorized = vi.fn();
    const onMutationError = vi.fn();
    const qc = createQueryClient({ onUnauthorized, onMutationError });

    renderHook(
      () =>
        useQuery({
          queryKey: ["test-unauth"],
          queryFn: () => {
            throw new IpcError("UNAUTHORIZED", "no session");
          },
        }),
      { wrapper: qcWrapper(qc) },
    );

    await waitFor(() => expect(onUnauthorized).toHaveBeenCalledTimes(1));
    expect(onMutationError).not.toHaveBeenCalled();
  });

  it("calls onUnauthorized when a query throws ApiError with status 401", async () => {
    const onUnauthorized = vi.fn();
    const qc = createQueryClient({ onUnauthorized, onMutationError: vi.fn() });

    renderHook(
      () =>
        useQuery({
          queryKey: ["test-api-401"],
          queryFn: () => {
            throw new ApiError(401, "unauthorized");
          },
        }),
      { wrapper: qcWrapper(qc) },
    );

    await waitFor(() => expect(onUnauthorized).toHaveBeenCalledTimes(1));
  });

  it("calls onMutationError for non-auth mutation failures", async () => {
    const onUnauthorized = vi.fn();
    const onMutationError = vi.fn();
    const qc = createQueryClient({ onUnauthorized, onMutationError });

    const { result } = renderHook(
      () =>
        useMutation({
          mutationFn: () => {
            throw new Error("boom");
          },
        }),
      { wrapper: qcWrapper(qc) },
    );

    result.current.mutate();
    await waitFor(() => expect(onMutationError).toHaveBeenCalledTimes(1));
    expect(onUnauthorized).not.toHaveBeenCalled();
  });

  it("does NOT retry on unauthorized errors", async () => {
    const onUnauthorized = vi.fn();
    const queryFn = vi.fn(() => {
      throw new IpcError("UNAUTHORIZED", "no");
    });
    const qc = createQueryClient({ onUnauthorized, onMutationError: vi.fn() });

    renderHook(() => useQuery({ queryKey: ["test-no-retry"], queryFn }), {
      wrapper: qcWrapper(qc),
    });

    await waitFor(() => expect(onUnauthorized).toHaveBeenCalled());
    // retry is disabled for unauthorized; queryFn should fire exactly once
    expect(queryFn).toHaveBeenCalledTimes(1);
  });

  // #1829: a DB/network blip comes back as 503 SERVER_ERROR (or NETWORK_ERROR from main), never UNAUTHORIZED.
  // It must never sign the user out, and it gets a few retries before an error screen.
  it.each([
    [
      "IpcError SERVER_ERROR (the API's 503 for an unreachable auth store)",
      () => new IpcError("SERVER_ERROR", "Sign-in service temporarily unavailable."),
    ],
    ["IpcError NETWORK_ERROR", () => new IpcError("NETWORK_ERROR", "fetch failed")],
    ["ApiError 503", () => new ApiError(503, "Service Unavailable")],
  ])("does not call onUnauthorized for %s, and retries it 3 times", async (_label, makeError) => {
    const onUnauthorized = vi.fn();
    const onQueryError = vi.fn();
    const qc = createQueryClient({ onUnauthorized, onMutationError: vi.fn(), onQueryError });
    let calls = 0;

    renderHook(
      () =>
        useQuery({
          queryKey: ["test-transient", _label],
          retryDelay: 0,
          queryFn: () => {
            calls += 1;
            throw makeError();
          },
        }),
      { wrapper: qcWrapper(qc) },
    );

    await waitFor(() => expect(onQueryError).toHaveBeenCalledTimes(1));
    expect(calls).toBe(4);
    expect(onUnauthorized).not.toHaveBeenCalled();
  });

  it("does not call onUnauthorized when a mutation fails with SERVER_ERROR", async () => {
    const onUnauthorized = vi.fn();
    const onMutationError = vi.fn();
    const qc = createQueryClient({ onUnauthorized, onMutationError });
    const { result } = renderHook(
      () =>
        useMutation({
          mutationFn: () => {
            throw new IpcError("SERVER_ERROR", "Sign-in service temporarily unavailable.");
          },
        }),
      { wrapper: qcWrapper(qc) },
    );
    result.current.mutate();
    await waitFor(() => expect(onMutationError).toHaveBeenCalledTimes(1));
    expect(onUnauthorized).not.toHaveBeenCalled();
  });

  it("still retries a non-transient error only once", async () => {
    const qc = createQueryClient({ onUnauthorized: vi.fn(), onMutationError: vi.fn(), onQueryError: vi.fn() });
    let calls = 0;
    renderHook(
      () =>
        useQuery({
          queryKey: ["test-bug"],
          retryDelay: 0,
          queryFn: () => {
            calls += 1;
            throw new IpcError("NOT_FOUND", "nope");
          },
        }),
      { wrapper: qcWrapper(qc) },
    );
    await waitFor(() => expect(calls).toBe(2));
  });
});
