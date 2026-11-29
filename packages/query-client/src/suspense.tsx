import { QueryErrorResetBoundary } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { Suspense } from "react";
import { ErrorBoundary, type FallbackProps } from "react-error-boundary";

export interface ViewShellProps {
  children: ReactNode;
  /** Rendered while descendants suspend. Defaults to a simple placeholder. */
  skeleton?: ReactNode;
  /** Rendered when descendants throw. Defaults to a simple placeholder. */
  errorFallback?: (props: FallbackProps) => ReactNode;
  /** When any value in this array changes, the error boundary resets. */
  resetKeys?: unknown[];
}

function DefaultSkeleton(): ReactNode {
  return <div data-testid="view-shell-skeleton">Loading…</div>;
}

function DefaultError({ error }: FallbackProps): ReactNode {
  const message = error instanceof Error ? error.message : String(error);
  return (
    <div data-testid="view-shell-error" role="alert">
      Something went wrong: {message}
    </div>
  );
}

export function ViewShell({ children, skeleton, errorFallback, resetKeys }: ViewShellProps): ReactNode {
  // QueryErrorResetBoundary wires the error boundary's reset (via resetErrorBoundary()
  // in the fallback, or a resetKeys change) back into React Query, clearing the cached
  // error so the suspended query refetches instead of immediately re-throwing. Without
  // this, a "Try again" button resets the boundary but the query rethrows the same error.
  return (
    <QueryErrorResetBoundary>
      {({ reset }) => (
        <ErrorBoundary fallbackRender={errorFallback ?? DefaultError} onReset={reset} resetKeys={resetKeys}>
          <Suspense fallback={skeleton ?? <DefaultSkeleton />}>{children}</Suspense>
        </ErrorBoundary>
      )}
    </QueryErrorResetBoundary>
  );
}
