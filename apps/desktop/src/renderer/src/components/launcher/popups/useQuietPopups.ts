import { useSyncExternalStore } from "react";

function subscribeRootClass(onChange) {
  const observer = new window.MutationObserver(onChange);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
  return () => observer.disconnect();
}

export function useRootClass(className) {
  return useSyncExternalStore(subscribeRootClass, () => document.documentElement.classList.contains(className));
}

export function useQuietPopups() {
  const signedIn = useRootClass("quiet-launcher");
  const anyScreen = useRootClass("ql-chrome");
  return signedIn || anyScreen;
}
