import { useState, useCallback, useRef, useEffect } from "react";

export function useInfiniteCount(total, { pageSize, resetKey, mustIncludeIndex = -1 }) {
  const [count, setCount] = useState(pageSize);
  const [countKey, setCountKey] = useState(resetKey);
  const required = mustIncludeIndex >= 0 ? Math.ceil((mustIncludeIndex + 1) / pageSize) * pageSize : 0;
  let pages = count;
  if (countKey !== resetKey) {
    setCountKey(resetKey);
    setCount(Math.max(pageSize, required));
    pages = Math.max(pageSize, required);
  } else if (required > count) {
    setCount(required);
    pages = required;
  }
  const shown = Math.min(total, pages);
  const loadMore = useCallback(() => setCount((c) => c + pageSize), [pageSize]);
  return { shown, hasMore: shown < total, loadMore };
}

export function useInfiniteList(items2, options) {
  const { shown, hasMore, loadMore } = useInfiniteCount(items2.length, options);
  return { visible: shown >= items2.length ? items2 : items2.slice(0, shown), hasMore, loadMore };
}

export function useLoadMoreOnScroll({ rootRef, itemSelector, hasMore, renderedCount, onLoadMore, marginPx = 240 }) {
  const onLoadMoreRef = useRef(onLoadMore);
  useEffect(() => {
    onLoadMoreRef.current = onLoadMore;
  }, [onLoadMore]);
  const [root, setRoot] = useState(null);
  const attachRoot = useCallback(
    (el) => {
      rootRef.current = el;
      setRoot(el);
    },
    [rootRef],
  );
  useEffect(() => {
    if (!hasMore || !root || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) onLoadMoreRef.current();
      },
      { root, rootMargin: `0px 0px ${marginPx}px 0px` },
    );
    let target = null;
    const track = () => {
      const items2 = root.querySelectorAll(itemSelector);
      const last = items2[items2.length - 1] ?? null;
      if (last === target) return;
      if (target) observer.unobserve(target);
      target = last;
      if (last) observer.observe(last);
    };
    track();
    const mutations = typeof MutationObserver === "undefined" ? null : new window.MutationObserver(track);
    mutations?.observe(root, { childList: true, subtree: true });
    return () => {
      mutations?.disconnect();
      observer.disconnect();
    };
  }, [root, itemSelector, hasMore, renderedCount, marginPx]);
  return attachRoot;
}
