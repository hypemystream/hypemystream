import "@testing-library/jest-dom/vitest";
import { render, screen, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { describe, expect, it } from "vitest";
import { ViewShell } from "./suspense";

// A component that suspends on first render, then resolves.
function Suspender({ promise, children }: { promise: Promise<void>; children: ReactNode }) {
  let resolved = false;
  promise.then(() => {
    resolved = true;
  });
  if (!resolved) throw promise;
  return <>{children}</>;
}

function Thrower({ message }: { message: string }): ReactNode {
  throw new Error(message);
}

describe("ViewShell", () => {
  it("renders children when no suspension or error", () => {
    render(
      <ViewShell>
        <div>hello</div>
      </ViewShell>,
    );
    expect(screen.getByText("hello")).toBeInTheDocument();
  });

  it("shows skeleton while children suspend", () => {
    const neverResolves = new Promise<void>(() => {});
    render(
      <ViewShell skeleton={<div>loading-skeleton</div>}>
        <Suspender promise={neverResolves}>
          <div>content</div>
        </Suspender>
      </ViewShell>,
    );
    expect(screen.getByText("loading-skeleton")).toBeInTheDocument();
    expect(screen.queryByText("content")).not.toBeInTheDocument();
  });

  it("shows default skeleton when none is provided", () => {
    const neverResolves = new Promise<void>(() => {});
    render(
      <ViewShell>
        <Suspender promise={neverResolves}>
          <div>content</div>
        </Suspender>
      </ViewShell>,
    );
    // Default skeleton has a test id so consumers can target it.
    expect(screen.getByTestId("view-shell-skeleton")).toBeInTheDocument();
  });

  it("renders error fallback when children throw", () => {
    const errorFallback = ({ error }: { error: Error }) => <div>err: {error.message}</div>;
    render(
      <ViewShell errorFallback={errorFallback}>
        <Thrower message="boom" />
      </ViewShell>,
    );
    expect(screen.getByText("err: boom")).toBeInTheDocument();
  });

  it("renders default error fallback when none is provided", () => {
    render(
      <ViewShell>
        <Thrower message="boom" />
      </ViewShell>,
    );
    expect(screen.getByTestId("view-shell-error")).toBeInTheDocument();
  });

  it("resets error boundary when resetKeys change", async () => {
    const { rerender } = render(
      <ViewShell resetKeys={[1]}>
        <Thrower message="first" />
      </ViewShell>,
    );
    expect(screen.getByTestId("view-shell-error")).toBeInTheDocument();

    rerender(
      <ViewShell resetKeys={[2]}>
        <div>recovered</div>
      </ViewShell>,
    );
    await waitFor(() => expect(screen.getByText("recovered")).toBeInTheDocument());
  });
});
