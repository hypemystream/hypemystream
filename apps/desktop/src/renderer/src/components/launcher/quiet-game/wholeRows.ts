import { useLayoutEffect } from "react";

export function useWholeRows(wrapRef, listRef) {
  useLayoutEffect(() => {
    const wrap = wrapRef.current;
    const list = listRef.current;
    if (!wrap || !list) return;
    let frame = 0;
    const flagMore = () => {
      const more = list.scrollTop + list.clientHeight < list.scrollHeight - 1;
      if (more) wrap.dataset.more = "";
      else delete wrap.dataset.more;
    };
    const fit = () => {
      list.style.height = "";
      list.style.flex = "";
      const avail = wrap.clientHeight;
      if (list.scrollHeight > avail + 1) {
        const top = list.getBoundingClientRect().top - list.scrollTop;
        let whole = 0;
        for (const child of Array.from(list.children)) {
          const bottom = child.getBoundingClientRect().bottom - top;
          if (bottom > avail + 0.5) break;
          whole = bottom;
        }
        if (whole > 0) {
          list.style.height = `${Math.floor(whole)}px`;
          list.style.flex = "none";
        }
      }
      flagMore();
    };
    const schedule = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(fit);
    };
    fit();
    const ro = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(schedule);
    ro?.observe(wrap);
    const mo = new window.MutationObserver(schedule);
    mo.observe(list, { childList: true });
    list.addEventListener("scroll", flagMore, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      ro?.disconnect();
      mo.disconnect();
      list.removeEventListener("scroll", flagMore);
    };
  }, [wrapRef, listRef]);
}
