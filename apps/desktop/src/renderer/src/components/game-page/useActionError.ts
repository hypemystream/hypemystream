import { useState, useRef, useCallback } from "react";

export function useActionError() {
  const [actionError, setActionError] = useState(null);
  const actionErrorTimeout = useRef(null);
  const showActionError = useCallback((msg) => {
    setActionError(msg);
    if (actionErrorTimeout.current) clearTimeout(actionErrorTimeout.current);
    actionErrorTimeout.current = setTimeout(() => setActionError(null), 3000);
  }, []);
  const dismissActionError = useCallback(() => setActionError(null), []);
  return { actionError, showActionError, dismissActionError };
}
