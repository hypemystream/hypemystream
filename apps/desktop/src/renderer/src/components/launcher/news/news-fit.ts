export function observeResize(el, cb) {
  if (typeof ResizeObserver === "undefined") return () => {};
  let first = true;
  const ro = new ResizeObserver(() => {
    if (first) {
      first = false;
      return;
    }
    cb();
  });
  ro.observe(el);
  return () => ro.disconnect();
}

const visible = (el) => Boolean(el) && getComputedStyle(el).display !== "none";
function hasLayout(el) {
  return el.getBoundingClientRect().height > 0;
}
function fitList(list) {
  const kids = Array.from(list.children);
  for (const k of kids) k.hidden = false;
  if (!hasLayout(list)) return 0;
  const lim = list.clientHeight;
  let hidden = 0;
  for (const k of kids) {
    if (k.offsetTop + k.offsetHeight > lim + 0.5) {
      k.hidden = true;
      hidden++;
    }
  }
  return hidden;
}

export function fitMonths(nav) {
  const mos = Array.from(nav.querySelectorAll(".qn-mo[data-month]"));
  const more = nav.querySelector(".qn-mo.is-more");
  for (const m of mos) m.hidden = false;
  if (!more || !mos.length || !hasLayout(nav)) {
    if (more) more.hidden = true;
    return [];
  }
  more.hidden = true;
  const right = () => nav.getBoundingClientRect().right;
  if (mos[mos.length - 1].getBoundingClientRect().right <= right() + 0.5) return [];
  more.hidden = false;
  for (let i = mos.length - 1; i > 0; i--) {
    if (mos[i].classList.contains("is-on")) continue;
    mos[i].hidden = true;
    if (more.getBoundingClientRect().right <= right() + 0.5) break;
  }
  return mos.filter((m) => m.hidden).map((m) => m.dataset.month ?? "");
}

const shownLines = (card) => Array.from(card.querySelectorAll(".qn-ents li")).filter((li) => !li.hidden);

export function fitCards(grid, moreLabel) {
  const cards = Array.from(grid.querySelectorAll(".qn-rc")).filter(visible);
  for (const c of cards) {
    for (const li of Array.from(c.querySelectorAll(".qn-ents li"))) li.hidden = false;
    const mr = c.querySelector(".qn-mr");
    if (mr) mr.textContent = "";
    const t = c.querySelector(".qn-ents li > span:last-child");
    if (t) t.style.webkitLineClamp = "";
  }
  if (!cards.length || !hasLayout(grid)) return;
  const narrow = cards.some((c) => c.classList.contains("is-lead") && getComputedStyle(c).gridTemplateAreas !== "none");
  const tall = window.innerHeight < 900;
  const minArt = (c) => (c.classList.contains("is-r1") ? (tall ? 130 : 200) : tall ? 92 : 104);
  const body = (c) => c.querySelector(".qn-ents,.qn-nts");
  const natural = (c) => {
    const nts = c.querySelector(".qn-nts");
    if (nts) return nts.getBoundingClientRect().height;
    const s = shownLines(c);
    const b = body(c);
    return s.length && b ? s[s.length - 1].getBoundingClientRect().bottom - b.getBoundingClientRect().top : 0;
  };
  const more = (c) => {
    const n = c.querySelectorAll(".qn-ents li[hidden]").length;
    const mr = c.querySelector(".qn-mr");
    if (mr) mr.textContent = n ? moreLabel(n) : "";
  };
  const stuck = new Set();
  for (let guard = 0; guard < 40; guard++) {
    let changed = false;
    for (const row of ["is-r1", "is-r2"]) {
      if (stuck.has(row)) continue;
      const rc = cards.filter((c) => c.classList.contains(row) && !(narrow && c.classList.contains("is-lead")));
      if (!rc.length) continue;
      const art = rc[0].querySelector(".qn-art");
      if (!art || art.getBoundingClientRect().height >= minArt(rc[0])) continue;
      const rowMax = () => Math.max(...rc.map(natural));
      const before = rowMax();
      const tallest = rc.filter((c) => natural(c) >= before - 1);
      if (tallest.some((c) => shownLines(c).length < 2)) {
        stuck.add(row);
        continue;
      }
      const cut = tallest.map((c) => {
        const s = shownLines(c);
        const last = s[s.length - 1];
        last.hidden = true;
        return last;
      });
      if (rowMax() > before - 16) {
        for (const li of cut) li.hidden = false;
        stuck.add(row);
        continue;
      }
      for (const c of tallest) more(c);
      changed = true;
    }
    if (!changed) break;
  }
  const lead = cards.find((c) => c.classList.contains("is-lead"));
  const ul = lead?.querySelector(".qn-ents");
  if (narrow && lead && ul) {
    let s = shownLines(lead);
    while (s.length > 1 && ul.scrollHeight > ul.clientHeight + 1) {
      s[s.length - 1].hidden = true;
      s = shownLines(lead);
    }
    const text = s[0]?.lastElementChild;
    if (text && ul.scrollHeight > ul.clientHeight + 1) {
      text.style.webkitLineClamp = String(Math.max(1, Math.floor((ul.clientHeight - 10) / 19.6)));
    }
    more(lead);
  }
}

export function fitLaneA(lane, labels) {
  const tl = lane.querySelector(".qn-tl");
  const nt = lane.querySelector(".qn-ntext");
  const foot = lane.querySelector("[data-fit='tlmore']");
  const items = () => (tl ? Array.from(tl.children).filter((li) => !li.hidden) : []);
  if (tl) {
    for (const li of Array.from(tl.children)) {
      li.hidden = false;
      li.classList.remove("is-last");
    }
    for (const li of Array.from(tl.querySelectorAll(".qn-ents li"))) li.hidden = false;
    for (const m of Array.from(tl.querySelectorAll(".qn-vr .qn-mr"))) m.textContent = "";
  }
  const ps = nt ? Array.from(nt.children) : [];
  const fitNews = () => {
    if (!nt) return;
    for (const p of ps) {
      p.hidden = false;
      p.classList.remove("is-clamp");
      p.style.webkitLineClamp = "";
    }
    const room = nt.clientHeight;
    const lh = Number.parseFloat(getComputedStyle(nt).lineHeight) || 21.7;
    for (const [i, p] of ps.entries()) {
      const top = p.offsetTop - nt.offsetTop;
      if (top + p.offsetHeight <= room + 0.5) continue;
      const lines = Math.floor((room - top) / lh);
      if (lines >= 2) {
        p.classList.add("is-clamp");
        p.style.webkitLineClamp = String(lines);
      } else p.hidden = true;
      for (const q of ps.slice(i + 1)) q.hidden = true;
      break;
    }
  };
  if (!visible(lane) || !hasLayout(lane)) return;
  fitNews();
  if (tl && nt) {
    for (let guard = 0; guard < 24 && nt.clientHeight < 68; guard++) {
      const shown2 = items();
      if (shown2.length > 1) shown2[shown2.length - 1].hidden = true;
      else {
        const e = shown2[0] ? Array.from(shown2[0].querySelectorAll(".qn-ents li")).filter((li) => !li.hidden) : [];
        if (e.length <= 2) break;
        e[e.length - 1].hidden = true;
      }
      fitNews();
    }
  } else if (tl) {
    fitList(tl);
  }
  if (!tl) return;
  for (const li of items().slice(1)) if (li.offsetTop + li.offsetHeight > tl.clientHeight + 0.5) li.hidden = true;
  const shown = items();
  if (shown.length) shown[shown.length - 1].classList.add("is-last");
  for (const li of shown) {
    const n = li.querySelectorAll(".qn-ents li[hidden]").length;
    const mr = li.querySelector(".qn-vr .qn-mr");
    if (mr && n) mr.textContent = labels.moreChanges(n);
  }
  const hidden = tl.children.length - shown.length;
  if (foot) foot.textContent = hidden ? labels.older(hidden) : labels.allShown(tl.children.length);
}

export function fitNewGames(lane) {
  const nl = lane.querySelector(".qn-nl");
  const onb = lane.querySelector(".qn-onb");
  const gap = lane.querySelector(".qn-gap");
  if (onb) onb.classList.remove("is-big");
  if (!nl || !visible(lane) || !hasLayout(lane)) return;
  const h1 = fitList(nl);
  if (onb && !onb.hidden) {
    onb.classList.add("is-big");
    if (fitList(nl) > h1 || (gap && gap.getBoundingClientRect().height < 1)) {
      onb.classList.remove("is-big");
      fitList(nl);
    }
  }
}

export function fitIndex(list) {
  fitList(list);
  const shown = Array.from(list.children).filter((c) => !c.hidden);
  const last = shown[shown.length - 1];
  if (last?.classList.contains("qn-gh")) last.hidden = true;
  return Array.from(list.querySelectorAll(".qn-it")).filter((c) => !c.closest("li")?.hidden).length;
}

export function fitHistory(list, probe) {
  const items = Array.from(list.children);
  list.classList.remove("is-tight");
  for (const li of items) li.classList.remove("is-last");
  for (const li of items) li.hidden = false;
  if (!hasLayout(probe)) return 0;
  const cur = Math.max(
    0,
    items.findIndex((li) => li.classList.contains("is-cur")),
  );
  const show = (from2) => {
    let cut = false;
    for (const [i, li] of items.entries()) {
      li.hidden = i < from2;
      if (li.hidden) continue;
      if (cut || li.offsetTop + li.offsetHeight > list.clientHeight + 0.5) {
        li.hidden = true;
        cut = true;
      }
    }
  };
  let from = 0;
  show(0);
  while (items[cur]?.hidden && from < cur) show(++from);
  if (items[cur]?.hidden) {
    list.classList.add("is-tight");
    show(cur);
    items[cur].hidden = false;
  }
  const shown = items.filter((li) => !li.hidden);
  if (shown.length) shown[shown.length - 1].classList.add("is-last");
  return items.length - shown.length;
}

export function fitPosters(row, moreTile, extra) {
  row.style.display = "";
  const pts = Array.from(row.querySelectorAll(".qn-pt:not(.is-more)"));
  for (const p of pts) {
    p.hidden = false;
    p.style.width = "";
  }
  if (moreTile) moreTile.hidden = true;
  if (!visible(row) || !hasLayout(row)) return;
  const gap = 14;
  const W = row.clientWidth;
  const w0 = ((row.clientHeight - 26) * 2) / 3;
  const n = Math.max(1, Math.floor((W + gap) / (w0 + gap)));
  const w = Math.floor((W - gap * (n - 1)) / n);
  row.classList.toggle("is-tight", w < 110);
  const right = row.getBoundingClientRect().right;
  for (const p of pts) p.style.width = `${w}px`;
  for (const p of pts) if (p.getBoundingClientRect().right > right + 1) p.hidden = true;
  let hid = pts.filter((p) => p.hidden).length + extra;
  if (hid && moreTile) {
    moreTile.hidden = false;
    moreTile.style.width = `${w}px`;
    const shown = pts.filter((p) => !p.hidden);
    while (moreTile.getBoundingClientRect().right > right + 1 && shown.length) {
      const last = shown.pop();
      if (last) last.hidden = true;
      hid++;
    }
    const num = moreTile.querySelector("[data-fit='n']");
    if (num) num.textContent = `+${hid}`;
  }
  if (row.clientHeight < 110) row.style.display = "none";
}
