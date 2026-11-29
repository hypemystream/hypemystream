import { useEffect } from "react";

export function useQlChromeRoot() {
  useEffect(() => {
    const root = document.documentElement;
    const had = root.classList.contains("ql-chrome");
    root.classList.add("ql-chrome");
    return () => {
      if (!had) root.classList.remove("ql-chrome");
    };
  }, []);
}
