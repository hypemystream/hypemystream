# Desktop App — Deep Performance Analysis

**Date:** 2026-06-19
**Scope:** `apps/desktop` (Electron main + preload + React 19 renderer)
**Method:** 7-dimension multi-agent code analysis with adversarial verification of every finding, plus a completeness-critic second pass and direct bundle measurement.

---

## How to read this report

This was produced by fanning out 7 parallel analyzers (one per performance dimension), each reading the actual source and citing `file:line`. **Every finding was then handed to an independent skeptic** whose job was to refute it — read the real code, confirm the mechanism, judge whether the path is actually hot, and re-rate severity. A completeness critic then looked for whole hot paths the finders missed, and a focused second pass investigated those gaps.

The adversarial pass mattered: it **demoted most originally-"high"/"critical" findings to low/medium**, and corrected several factual mis-claims. The headline reason is honest and worth stating up front:

> **This is an Electron desktop app, not a web app.** The renderer bundle and all assets load from the local filesystem (asar), never over a network; auto-updates ship as NSIS block-map byte-diffs. So the classic web justifications — gzip-over-the-wire bundle size, per-login image transfer, chunk cache-busting on deploy — **do not apply**. The real residual costs are JS *parse/eval* time and *resident decoded memory*, which are much smaller than the byte figures suggest. Several finders reasoned with a web cost model and were corrected.

So: the codebase is **architecturally healthy** — no busy-spin loops, no hot-path memory leaks, listeners are cleaned up, the highest-frequency events (likes) are aggregated rather than crossed individually, telemetry is batched. The genuine wins are a small number of concrete patterns, not a rewrite.

---

## Overall verdict

> **Architecturally healthy with no hot-path leaks or busy loops.** The real wins are (1) caching firehose audio per URL, (2) isolating live-event state out of two monolithic page components, and (3) ending the all-windows IPC fan-out. Most other findings are genuine but low-severity cleanups.

### Severity distribution (after adversarial verification)

| Severity | Count | Notes |
|---|---|---|
| **Critical** | 0 | (1 finding originally rated critical → demoted to medium) |
| **High** | 0 | (10 findings originally rated high → demoted to low/medium) — but see **Gap findings**, which surfaced the genuinely higher-impact items |
| **Medium** | 5 | Worth scheduling |
| **Low** | 34 | Correctness-neutral cleanups |

> ⚠️ The most impactful issues are actually in the **Gap Findings** section, not the 39 formally-verified findings. The original 7 finders concentrated on the files they were pointed at and *missed the single highest-volume renderer hot path* — per-event `new Audio(remoteUrl)`. The completeness critic caught it. Treat the "Top Priorities" list below as the real roadmap.

---

## Top priorities (the roadmap)

Ranked by **severity × hot-path frequency**. The first three are the ones that actually move the needle.

| # | Fix | Why it matters | Effort |
|---|---|---|---|
| **1** | **Cache audio per URL on the renderer firehose** — stop re-downloading/re-decoding the same sound every gift | Highest-volume hot path. `App.tsx` `onTikTokPlayAudio` and `GameInfoPage.executeMapping` both do `new Audio(remoteUrl)` + `.play()` per event with **no buffer/blob cache**. A gift storm of the same mapping issues one HTTPS fetch + one media-element allocation *per fire*, churning GC and the decode pipeline. Unlike most findings (sub-ms), this is real per-event network + CPU work on the app's primary use case. | Medium |
| **2** | **Isolate the TikTok event-log state out of the 2285-LOC `GameInfoPage`** into a memoized child | Every gift/follow/share during a live stream calls `setEventLog` at the top of `GameInfoPage`, re-rendering the *entire* component plus its unmemoized `filter`/`map`/`sort`/`JSON.parse` derivations and the full mappings list — once per event. (Emission is one entry per real social event, not per mapping — verified — so the rate is bounded, but it's still a full re-render of the largest component on the firehose.) Lift `eventLog` into a `LiveActivityPanel` that owns the subscription. | Medium |
| **3** | **Debounce keyboard-dispatcher queue-status broadcasts**; stop fanning out to all windows per keypress | `emitStatus()` iterates **all** `BrowserWindow`s on every enqueue *and after every single press in the drain loop*. A 10-rose streak → 20+ all-windows IPC fan-outs. The FIFO queue is also **uncapped**, so a sustained flood grows broadcast count without bound. | Small |
| **4** | **Fix `sendToRenderer` to target the main window** instead of broadcasting every per-event IPC to all windows | `TIKTOK_EVENT_LOG`, `TIKTOK_PLAY_AUDIO`, `TTS_PLAY` are sent to every window including the jumpscare overlay that never listens. Verified impact is modest (only 2 windows exist; payloads are tiny), but the fix is a one-line `mainWindow` ref and it kills the pattern several findings reference. | Small |
| **5** | **Kill orphaned Minecraft JVMs (and stop webhook/TikTok timers) on app quit** | `before-quit` flushes logs/telemetry but never iterates the server-manager `processes` map, so quitting with a server running orphans a multi-GB JVM holding port 25565. `stopAllWebhookWatches` has **zero callers**; live-manager `setTimeout`s are untracked so commands can fire after disconnect. Cold path, but a genuine leak with a user-visible next-launch failure. | Medium |
| **6** | **Pre-bucket gift/like/follow/share mappings by trigger** like chat commands already are | Every event re-scans the full mappings/soundboard/jumpscare/webhook arrays with 4–7 `Array.filter` passes (fresh array each). The chat path *already* uses prebuilt Maps rebuilt only on config change — the other trigger paths just never adopted it. N is small (sub-µs today), but it makes the firehose uniformly Map-driven. Pairs with replacing the `executeMapping` linear `.find()` over commands/audioUploads with id-keyed Maps. | Medium |
| **7** | **Lazy-load `react-markdown` + the 1.4 MB banner PNG out of the default `DashboardView`** | The large unified/micromark graph and a 1.4 MB PNG (~2.6 MB decoded RGBA) are statically imported into the default post-login view to render a small news blob. No network penalty (local disk), but real one-time parse/eval + a resident bitmap. Recompress the banner to WebP, `React.lazy` the markdown wrapper (shared with `ChangelogModal`). | Small |

---

## Quick wins (low-effort, do-anytime)

- **Drop the `await`** before `session.defaultSession.clearCache()` on unclean shutdown so post-crash/post-update window creation isn't serialized behind a disk-cache walk (fire-and-forget; the cache rebuilds on demand — the author's own comment says so). `index.ts:167-180`
- **Recompress `hypemystreambanner.png`** (1389×475) to WebP/resized PNG — 1.4 MB → ~50–150 KB, and a ~2.6 MB resident bitmap to a fraction. `DashboardView.tsx:11,126`
- **Gate the two unconditional `log("info", …)` calls per gift** behind a debug flag ("Gift raw" / "handleGift"), and make `flushToDisk` use `fs.promises.writeFile` instead of `writeFileSync`. `live-manager.ts:866-874,1589-1597`, `log-collector.ts:202-210`
- **Normalize the chat comment once** in the `WebcastEvent.CHAT` listener and pass `text` into the command/jumpscare/webhook handlers instead of recomputing `trim().toLowerCase()` up to 4×. `live-manager.ts:773-778`
- **Drop `refetchOnMount:"always"`** on `useTikTokStatus` and replace `SettingsView`'s 3 s `getTikTokStatus` poll with the existing `onTikTokStatus` push channel. `tiktok.ts:20-29`, `SettingsView.tsx:98-111`
- **Defer `createOverlayWindow()`** until after the main window's `ready-to-show` (or rely on `showJumpscare`'s existing lazy creation) so the second renderer doesn't compete with first paint. `index.ts:179-180`
- **Make `DashboardView` read status via the cached `useTikTokStatus()` binding** instead of its own duplicate `onTikTokStatus` subscription + local state. `DashboardView.tsx:84-94`

---

## Architectural themes (cross-cutting patterns)

These are the patterns that, fixed once, fix many findings:

1. **All-windows IPC fan-out.** `sendToRenderer` (live-manager) and `emitStatus` (keyboard dispatcher) both loop `BrowserWindow.getAllWindows()` and send to *every* window per event/keypress — including the overlay window that doesn't subscribe. A shared "send to known target windows" helper fixes it everywhere at once.

2. **Two monolithic page components do everything in one render body.** `GameInfoPage` (2285 LOC) and `OverlaysView` (2696 LOC) hold high-frequency state (event log, drag placement, command-field values) at the top with **zero child memoization**, so firehose events, drags, and keystrokes each re-render the entire tree and re-run all inline `filter`/`map`/`sort`/`JSON.parse` derivations. Extracting memoized leaf components (event-log panel, mapping rows, command rows, overlay canvas/rows) is the single highest-leverage renderer refactor.

3. **Poll-where-push-exists.** The renderer already keeps a push-populated TanStack cache for TikTok status, yet `SettingsView` polls every 3 s, `DashboardView` rolls its own subscription, `useTikTokStatus` forces `refetchOnMount`, and Minecraft state polls a whole 500-line log snapshot at 1 Hz. Consolidating on the push channel + cache removes steady idle bridge chatter.

4. **Synchronous fs on the main thread, uncached.** adm-zip extraction, `hashFile` (`readFileSync` + sha256 per file), Steam detection (`execFileSync reg` + `readdirSync`/`statSync`), and the JSON ledger (re-parsed per getter) are all sync and recompute on every call. Cold-path so low-severity individually, but the consistent shape is "block the event loop + no memoization." An mtime/size cache + `fs.promises` addresses most of it.

5. **Repeated per-event work an existing index/cache would eliminate.** Chat normalization done 3–4×, mappings filtered 4–7×, commands/audioUploads resolved via linear `.find()`, nickname re-normalized per param per recurrence, audio re-decoded per URL. **The chat-command path already demonstrates the correct Map-based pattern** — the gift/like/follow/share and audio paths simply never adopted it.

6. **Impact mis-modeling (Electron ≠ web).** Many original "high"/"critical" ratings assumed web-app network costs (gzip bundles over the wire, per-login image transfer, cache-busting on update deltas) that don't exist when loading from local disk and updating via NSIS block-map byte-diffs. Verification correctly demoted these; the residual wins are parse/decode time and package size, not transfer.

---

## Detailed findings by dimension

Each finding shows the **verified** severity (after the skeptic re-rated it), the original severity where it changed, `file:line`, impact, and fix. A **Verification note** is included where the skeptic materially corrected the finding — these calibrations are the most trustworthy part of the report.

### 1. Main-process hot paths & event loop

**1.1 — `low` (was high) · Every TikTok event re-scans the full mappings arrays with `Array.filter`**
`live-manager.ts` (handleGift 862, handleFollow 993, handleShare 1042, handleLike 1081; + soundboard/jumpscare/webhook helpers at 1653, 1747, 1791, 1895, 1913, 1961, 2013)
A single gift event runs 4+ full-array `.filter()`s (mappings + soundboard + jumpscare + webhook); a like runs 3; each allocates a fresh array even on zero matches. The chat path already uses prebuilt Maps (`chatCommandMap` etc.) rebuilt only on config change — gift/like/follow/share don't.
**Fix:** pre-bucket by trigger in the `connect()`/`updateConfig()` rebuild (`giftMappingsById: Map<giftId, Mapping[]>` + wildcard list, plus `likeMappings[]`, etc.).
**Verification note:** mechanics fully confirmed, but N is a *single streamer's* mapping config (tens, set only on config change), per-filter cost is sub-µs, and it's dwarfed by the `setTimeout`/IPC/audio/webhook-HTTP work the same handlers do per event. Real but **low**. (The "like path = 3 filters" is correct — there is no like-trigger webhook.)

**1.2 — `low` (was high) · Unconditional `log("info")` on every gift + raw-gift event**
`live-manager.ts:866-874, 1589-1597` → `log-collector.ts`
Two info logs per gift, each allocating a meta object + ISO timestamp string, on a per-event path.
**Fix:** gate the "Gift raw"/"handleGift" diagnostics behind a debug flag; make `flushToDisk` async.
**Verification note:** the buffer is **hard-capped at 200 entries** and flushed on a *fixed 5 s `setInterval`* — so the disk cost is bounded and independent of event volume (not "re-encodes the whole buffer as volume grows"). `handleLike` (the higher-frequency event) has *no* per-event log. The `executeMapping` logs are conditional warn/error, not per-success. Genuine but minor → **low**. *(See Gap §G-corr for the explicit correction of the original "synchronously-flushed disk buffer" framing.)*

**1.3 — `low` (was medium) · `normalizeNickname` runs full code-point iteration + NFKD + ~7 regex passes per command param per fired mapping**
`normalize-nickname.ts:719-770`, called from `live-manager.ts:1424-1434`
Called per param key per `executeMapping`, which fires per gift-unit × recurrence.
**Fix:** the static tables/regexes are already hoisted to module scope (good — no per-call recompile). The win is normalizing the sender nickname/username **once per event** and reusing it, plus an ASCII fast-path skip.
**Verification note:** strings are short (<~30 chars), recurrence repeats are staggered via `setTimeout` (not a tight loop), per-call cost is µs-scale → **low**.

**1.4 — `low` (was medium) · Chat events lowercase+trim the same comment up to 4×**
`live-manager.ts:773-778` (+ 1932, 2060, 2179)
`handleChatForCommands`/`Jumpscare`/`Webhooks` each independently compute `(comment ?? "").trim().toLowerCase()`.
**Fix:** compute `text` once in the `CHAT` listener; pass it down. Early-out when all feature maps are empty and TTS is off.
**Verification note:** the title's "re-scan arrays" claim is **wrong** — all keyword lookups use prebuilt `Map.get` (O(1)); the only real waste is the duplicated string normalization, and jumpscare/webhook handlers short-circuit before normalizing when disabled, so it's typically 1–2× not 3–4×. → **low**.

**1.5 — `low` · Synchronous `statSync`/`readFileSync` in upload IPC handlers**
`ipc-handlers.ts:1004-1010, 1481-1483, 1749-1755, 2555-2561`
Multi-MB file reads block the event loop — but only behind a native file-picker (cold, user-initiated).
**Fix:** `fs.promises.stat`/`readFile` (the dynamic import is already async).
**Verification note:** confirmed cold path. Minor extra: the **audio handler (1481-1483) has no `statSync` size guard** before reading — an arbitrarily large audio file is read fully into memory unbounded.

**1.6 — `low` · Startup blocks on a synchronous session-dir scan + conditional cache clear** — see §4.2 (startup) for the `clearCache` half.
`index.ts:150-174` — `hadUncleanShutdown()` `readdirSync` is negligible; `drainCrashedSessions()` is fire-and-forget; the only blocking is the post-crash `await clearCache()`.

**1.7 — `low` · `sendToRenderer` iterates ALL BrowserWindows per per-event send**
`live-manager.ts:2392-2398` — see Top Priority #4. Fires for most events; only ~2 windows exist so cost is small, but it's pure overhead vs. a cached main-window ref.

**1.8 — `low` · `executeMapping` does linear `.find()` over `commands` and `audioUploads` per fired mapping**
`live-manager.ts:1390, 1539, 1668, 1692, 1806, 1854, 1945`
O(commands)+O(audioUploads) per fired unit.
**Fix:** build `commandsById`/`audioUploadsById` Maps in `connect()`/`updateConfig()` alongside the other rebuilt lookups. Arrays are small so cost is low today; pairs with #1.1/Top-Priority #6.

> **Dimension summary:** The firehose is structurally sound (Map-based cooldown/accumulator state, fire-and-forget overlay/API pushes, batched telemetry, interval-swept cleanup). The avoidable cost is the per-event full-array `.filter()` passes and unconditional verbose logging. No busy-spin timers; intervals are reasonable (4 s like sampler, 5 s log flush, 5 min cleanup, 30 s telemetry).

---

### 2. Renderer React render performance

**2.1 — `medium` (was critical) · The live-event firehose re-renders the entire 2285-LOC `GameInfoPage` per event**
`GameInfoPage.tsx:315, 480-487, 1115-1131` — see Top Priority #2.
`eventLog` lives in top-level `useState`; `setEventLog` fires on every `onTikTokEventLog`, re-rendering the whole component and re-running unmemoized `commands.filter`, two Map-grouping loops, and a `sort`.
**Verification note:** the original "emitted once per matched mapping for every gift" is **wrong** — `live-manager.ts:885` explicitly emits **one** `TIKTOK_EVENT_LOG` per gift ("not per mapping/soundboard/jumpscare"). So the rate is bounded by actual social-event throughput, and the input arrays are dozens of entries. The re-render-on-every-event mechanism is real → **medium**, not critical.

**2.2 — `low` (was high) · `GameConnectionProvider` context value is a fresh object every render**
`useGameConnection.tsx:56-105`
Every 5 s probe tick creates a new context value; `entries`/`probeTargetFor` recompute each render.
**Fix:** `useMemo` the value/entries, `useCallback` `refreshAll`.
**Verification note:** "re-renders the whole app subtree" is **false** — React does *not* re-render a provider's `children` on provider re-render; only the ~4 actual consumers (`Sidebar`, `GameInfoPage`, `GameDetail`, `SimulatorView`) re-render. Also, memoizing the value alone won't stop the 5 s re-render (driven by `useQueries` returning fresh objects). Warm 5 s cadence, tiny consumer set → **low**.

**2.3 — `medium` (was high) · Mappings list re-parses JSON + does O(n·m) lookups per render, inline callbacks per row**
`GameInfoPage.tsx:1775-1948`
Per row: `JSON.parse(m.keyboardKeys)` in an IIFE + `gifts.find` + `commands.find` + `audioUploads.find` + many inline closures. Re-runs in full on every live event (while connected).
**Fix:** `useMemo` `giftsById`/`commandsById`/`audioById`; extract a `React.memo`'d `MappingRow`.
**Verification note:** per-event re-render only occurs while `tiktokState === "connected"`; catalogs are small/bounded so the "potentially large catalogs" framing overstates it → **medium**.

**2.4 — `low` (was high) · Commands grouping (filter + 2 Maps + sort) recomputed every render including every keystroke**
`GameInfoPage.tsx:974-996, 2010-2046`
Typing in any command-param field calls `setCommandFieldValues` → whole-page re-render + re-grouping; `renderFieldInput` redefined per command per render.
**Fix:** `useMemo` the grouping; **lift `commandFieldValues` into a per-row child** so a keystroke re-renders one row.
**Verification note:** the named work (filter+2 Maps+sort over ~10–60 commands, sort is over <15 category keys) is **µs-scale and cannot cause the claimed "visible typing-lag."** If lag exists, the cause is the full unmemoized JSX subtree re-render + a per-command `JSON.parse(cmd.fields)` at line 2002 — *not* fixed by memoizing the grouping. → **low**, real fix is the per-row state lift.

**2.5 — `medium` (was high) · `OverlayCanvas` re-renders the whole `OverlaysView` on every drag pointermove**
`OverlaysView.tsx:610-619, 756-777, 867-875`
Dragging fires `pointermove` at ~60 Hz; each move `setElementDrafts` re-renders the entire view (sidebar list + settings panel + canvas) — nothing memoized, callback identities change each render.
**Fix:** `useCallback` the placement callbacks, `React.memo` the children, hold transient drag placement in a ref/local state and lift to `elementDrafts` only on commit.
**Verification note:** `persistDrafts` is **not** called on move (only on commit — no per-frame I/O); `setIsInteracting(true)` is idempotent after the first move; per-move cost is bounded reconciliation proportional to element count (small for realistic overlays) → **medium**.

**2.6 — `low` (was medium) · `ElementsSidebar` drag re-renders all rows every pointermove**
`OverlaysView.tsx:979-986, 1054-1075, 1196-1233`
`setDragOffsetY` every move; `ElementRow` not memoized, inline closures per row.
**Fix:** apply live-drag translate via CSS transform/ref on the dragged row only; `React.memo` `ElementRow`.
**Verification note:** each row's `useEffect` depends on `[testStatus]`, which doesn't change on re-render, so the test round-trip does **not** re-fire per frame — only cheap VDOM diffing of a handful of leaf rows. → **low**.

**2.7 — `low` · `DashboardView` subscribes to `onTikTokStatus` into local state**
`DashboardView.tsx:84-94, 110-120`
Duplicates what `ipc-bindings.ts` already writes into the `tiktokKeys.status()` query cache; re-renders the whole card-heavy + ReactMarkdown view on each status push.
**Verification note:** status changes are connect/disconnect/reconnect only (seconds–minutes apart, capped at 3 reconnects) → **cold**, immaterial; more a dedup cleanup than a perf fix.

> **Dimension summary:** The two largest page components do all their work in one monolithic function body with no child memoization, so high-frequency state updates re-render the entire tree. The firehose → `GameInfoPage` re-render and the missing leaf-component extraction are the real renderer story; the rest is small bounded inputs.

---

### 3. IPC bridge efficiency

**3.1 — `low` (was high) · Per-event IPC broadcasts fan out to ALL BrowserWindows**
`live-manager.ts:2392-2398` — see Top Priority #4.
**Verification note:** in practice exactly **2** windows exist (main + jumpscare overlay), so it's at most 2×, not "Nx". The high-frequency channels carry tiny payloads (`PLAY_AUDIO` is a URL + 2 numbers, *not* audio bytes); the one big payload (`TTS_PLAY` base64) is the *least* frequent (rate-limited by TTS generation). → **low**, but cheap to fix.

**3.2 — `low` (was high) · Minecraft state polled at 1 Hz ships a 500-line log array as a whole snapshot every tick**
`setup.ts:84-89` → `server-manager.ts:341`
`useMcServerState` polls `mcGetServerState` every 1000 ms; returns the entire (≤500-line) log buffer with no delta/cursor.
**Fix:** push new log lines as append-only deltas, or send a since-cursor; poll only status on the 1 s cadence.
**Verification note:** it's a *local* structured-clone (sub-ms), only while a running server's Minecraft panel is mounted, and the data is actually consumed (status transitions + live log auto-scroll) → **low**.

**3.3 — `low` · `SettingsView` polls TikTok status every 3 s via `invoke` when a push channel already exists**
`SettingsView.tsx:98-111` — subscribe to `onTikTokStatus` (seed once on mount) and drop the interval. Cold (Settings rarely open), torn down on unmount.

**3.4 — `low` (was medium) · TTS audio shipped over IPC as a base64 string**
`live-manager.ts:2159-2169`
**Verification note:** the renderer **consumes** the audio as a base64 *data URI* (`new Audio('data:audio/mp3;base64,…')` at `AuthenticatedApp.tsx:248`, `TtsView.tsx:337`), and main receives base64 directly from the TTS service without ever decoding it — so base64 is the format both ends already use. Switching to binary IPC would *add* a decode in main + a re-encode/Blob step in the renderer. Combined with the 500 ms global cooldown (~2/s) on KB-scale payloads → near-net-zero, **low**.

**3.5 — `low` · Event-log entries broadcast even when no consumer (`GameInfoPage`) is mounted**
`GameInfoPage.tsx:480-487`; emitted at `live-manager.ts:892,1001,…`
**Fix:** gate emission on a renderer subscription flag, or at minimum send only to the main window (#4).
**Verification note:** in practice only the main window has the listener (the jumpscare overlay's restricted preload doesn't expose `onTikTokEventLog`), so it's one small send to one renderer → **low**.

> **Dimension summary:** The bridge is mostly well-architected — the firehose is **not** sent raw per-event (likes are aggregated into accumulators and never individually crossed; gifts emit one log entry per gift; overlay/like-goal updates go over HTTP to the API, not IPC). msgpack is used only for disk persistence; IPC uses native structured clone (no JSON double-encoding). Listeners are registered with cleanup — **no MaxListeners leak**. The costs are the all-windows fan-out, the 1 Hz whole-snapshot Minecraft poll, the redundant status poll, and base64 TTS.

---

### 4. Startup / cold-boot & window lifecycle

**4.1 — `low` (was high) · Second full-screen BrowserWindow (jumpscare overlay) created eagerly before the main window is shown**
`index.ts:179-180` → `jumpscare/overlay-window.ts`
**Fix:** defer `createOverlayWindow()` until first needed (`showJumpscare` already lazily creates it) or schedule it post-`ready-to-show`.
**Verification note:** the overlay is created with **`show:false`**, so Chromium does *not* allocate a visible full-screen GPU compositor surface at boot — the real cost is a second hidden renderer process + a small idle bundle parse, so the "steals GPU compositor time during first paint" framing is overstated. Also, in "external" display mode eager creation has a functional purpose (capturable by OBS sooner). → **low**.

**4.2 — `low` (was medium) · Awaited `session.clearCache()` blocks main-window creation on every unclean shutdown**
`index.ts:167-180` — see Quick Wins.
**Verification note:** the `.bin` session file is only deleted on a clean `flushAndUpload`; the auto-update install path skips that, so **the next post-update launch is flagged unclean** and pays this. But it's a single awaited call on a once-per-launch path, author-acknowledged best-effort, fix is "drop the `await`" → **low** (worst case is slow-disk magnitude only).

**4.3 — `low` · Renderer mounts React only after a serialized IPC language fetch**
`main.tsx:16-34` — `boot()` awaits `getAppLanguage()` (IPC → main `readFileSync` of `local-settings.json`) before `createRoot().render()`.
**Verification note:** cold path, deliberate (avoids a locale flash), covered by the inlined HTML splash, sub-ms — borderline by-design. → **low**.

**4.4 — `low` · `AuthenticatedApp` fires a fan-out of prefetch queries on first authenticated render**
`AuthenticatedApp.tsx:212-227` — N×2 + ~4 non-blocking `prefetchQuery` calls in the same tick as the dashboard's blocking suspense queries.
**Verification note:** these are **Electron IPC calls** (not renderer network requests competing for a fetch pool — the original contention model was wrong); all have 5-min `staleTime` and `prefetchQuery` no-ops on fresh cache, so the burst only happens on a genuinely cold first paint → **low**, and it's a deliberate prefetch trade-off for instant navigation.

> **Dimension summary:** Boot is mostly well-structured — `show:false` + `ready-to-show` (no white flash), an inlined pre-React splash, auto-updater deferred 5 s, lazy construction of live-manager/keyboard dispatcher inside IPC handlers, cheap install-state reconcile. The two real cold-boot costs are the eager overlay window and the post-unclean-shutdown `clearCache` await. Separately, **all first paint is gated behind a network `getMe` round-trip** (PostgREST/GoTrue) with no offline/optimistic path, so time-to-interactive is bounded by API latency.

---

### 5. Memory & resource leaks

**5.1 — `medium` (was high) · Minecraft Java server children orphaned on app quit; webhook/TikTok timers leak**
`ipc-handlers.ts:3377-3394` (+ `minecraft/server-manager.ts:573,125`, `webhook-watcher.ts:55,70`, `tiktok/live-manager.ts:911-919,2400`) — see Top Priority #5.
`before-quit` does `Promise.all([flushAndUpload, flushTelemetry, presence]).finally(quit)` with no `proc.kill` over the `processes` map; the JVM is spawned non-detached (`-Xmx==-Xms`, default 4 GB) and isn't reaped on Windows parent-exit. `stopAllWebhookWatches` has **zero callers**. Live-manager `setTimeout`s store no handle, so `cleanup()` can't cancel deferred dispatches (and `cleanup()` isn't called on quit anyway).
**Fix:** export `stopAllServers()` + SIGKILL each child in `before-quit` (and the updater `app.exit` path); call `stopAllWebhookWatches()` + `getTikTokLiveManager().disconnect()`; track execution timers in a Set cleared by `cleanup()`.
**Verification note:** the original "next launch fails `ANOTHER_SERVER_RUNNING`" is **wrong** — that error derives from the *in-memory* `processes` map, which is empty on a fresh launch; the orphan is invisible to the new process. The next launch instead **fails at the JVM's own bind to port 25565** (surfaced as a startup/crash error). It's a real cold-path cleanup bug, not a hot-path perf issue → **medium**.

> **Note:** No hot-path leaks were found — listeners use cleanup, the log buffer and event log are capped, accumulator state is swept on a 5-min interval. This dimension's only confirmed issue is the cold-path quit cleanup above.

---

### 6. Game engines, embedded server & file I/O

**6.1 — `low` (was high) · Synchronous adm-zip extraction blocks the event loop during plugin/runtime installs**
`minecraft/plugin-package.ts:46-76` (+ GTA `handler.ts:205-218`)
`new AdmZip(buffer)` → per-entry `getData()` (sync inflate) + `mkdirSync` + `writeFileSync`, all synchronous on the main thread.
**Fix:** move extraction to a worker/child process, or use the async `extract()` (extract-zip) the Unreal/Unity handlers already use.
**Verification note:** sole callers are explicit, infrequent **install/reinstall/update** actions (not live dispatch) → cold path; brief hitch during a setup operation the user is already waiting on → **low**.

**6.2 — `FIXED` (was low, mis-rated) · `verifyFootprint` re-hashed every owned mod file synchronously on every game-page open**
`install-state-core.ts` ← `MOD_CHECK_INSTALLED` (`ipc-handlers.ts`, fires on every `useModInstalled` mount) + dev `ModStatePanel` poll + bug-report diagnostics
**Correction:** the original "dev-only" verification note was stale — the Repair-detection feature later wired `verifyFootprint` into `MOD_CHECK_INSTALLED`, which every GameInfoPage open fires in **production**. Cold (first navigation after app start, Defender scanning each read), a BepInEx-sized footprint (~45 owned DLLs) blocked the main process ~2.6 s — window pump stalled, whole app froze, and the renderer's `hashSourceUrl` `sendSync` (called during render) re-froze the renderer for the same window. Measured via CDP long-task/IPC-probe profiling, 2026-07.
**Fix (shipped):** `verifyFootprint` is now async — per-file streamed hashing (`hashFileAsync`, shared mtime/size-keyed cache) yields the event loop between chunks; preload caches `hashSourceUrl` per URL so the sendSync hop happens at most once per mod URL.
**Update (2026-10):** `MOD_CHECK_INSTALLED`/`useModInstalled` no longer exist; `verifyFootprint` is now reached only from the dev-only `ModStatePanel` (`GAME_DEBUG_MOD_STATE`) and bug-report diagnostics — it is off the production nav path entirely.
**Fix v2 (2026-07):** the yield-between-chunks pass still left ~500ms of hash CPU on the main loop cold (the residual "half-second mouse lag" report). `hashFileAsync` now offloads read+digest to a dedicated `worker_threads` worker (inline eval source, ref'd only while requests are pending, in-process streamed fallback if worker creation fails — the Bun `mod-doctor` rig keeps working). The main loop's per-file cost is one `stat` + one message round-trip.

**6.3 — `low` (was medium) · `hashFile` reads entire files into memory synchronously, once per file in install footprint loops**
`install-state-core.ts:63-69` — `createHash('sha256').update(fs.readFileSync(absPath))`, no streaming.
**Verification note:** runs once per user-initiated install/uninstall (cold); re-reads cache-warm bytes the preceding sync unzip just wrote, and the unzip dominates → **low**. Stream via `createReadStream` or hash in a worker if ever needed.

**6.4 — `low` (was medium) · GTA/SHVDN/Minecraft buffer the whole downloaded archive into memory before extracting**
`gta/handler.ts:195-218` (+ SHVDN 248-261, UE4SS `unreal/handler.ts:458-462`, `minecraft/server-manager.ts:759`)
`Buffer.from(await res.arrayBuffer())` + `writeFileSync`, then re-read by AdmZip.
**Fix:** stream download → disk with `pipeline(Readable.fromWeb(res.body), createWriteStream(tmp))` (as `setupNewServer`/`installJava` already do).
**Verification note:** cold, one-time installs; archives are small (few MB); buffer freed promptly; AdmZip reads into memory anyway → **low**.

**6.5 — `FIXED` (was low, mis-rated) · Steam detection shelled out + walked every `steamapps/common` dir synchronously, uncached**
`steam/library-folders.ts`
`execFileSync('reg', …)` (5 s timeout) + `readdirSync`/`statSync` per folder, no caching.
**Verification note (original):** `resolveInstallPath` short-circuits on the recorded `installs.json` path *before* calling `detect`, so reg+walk only run on **first detection** (no recorded path), triggered by user navigation — cold; typical cost is tens of ms (the 5 s is a hung-subprocess ceiling) → **low**.
**Correction (2026-07):** "first detection" is exactly the first game-page navigation of every session (the same moment as 6.2), and for a game whose path never resolves the unmemoized `listSteamCommonGameDirs` walk re-ran on **every** navigation — measured 53ms for the registry spawn alone on a fast HKLM hit, unbounded worse on HKCU/fallback paths. While main sat in `execFileSync` the window pump was fully blocked and any first-time `hashSourceUrl` sendSync froze the renderer for the same window.
**Fix (shipped):** the whole module is async (`execFile` + `fs.promises`); the Steam-dir memo holds a shared promise so concurrent mount-burst callers dedupe to one `reg` spawn; `listSteamCommonGameDirs` has a 15 s TTL + in-flight dedupe (fresh enough that a just-installed game still appears within seconds). `launch-options.ts` and all engine `detect()`s are async through the same chain.

**6.6 — `low` (was medium) · JSON ledger re-reads/re-parses the whole file on every getter; uninstall re-reads the same files repeatedly**
`install-state-core.ts:45-56, 130-163, 210-239`
Every accessor does `readFileSync` + `JSON.parse` with no cache; one uninstall parses `footprints.json` 3× (getFootprint, gameIdsOnPath, clearFootprint).
**Fix:** load each ledger once per operation (or cache the parsed object invalidated on write).
**Verification note:** cold, human-paced; ledgers are structurally tiny (one small entry per installed game); per-call cost µs on a few-KB file → **low**.

**6.7 — `low` (was medium) · Minecraft config re-read/parsed on every `getServerConfig`, including per relevant stdout line**
`server-manager.ts:90-114, 597-613`
**Verification note:** the heavy read+write (`setServerConfig`) fires **exactly once** per server lifetime (guarded by `adminAssigned`); the join-branch read fires only on `"joined the game"` lines (rare), **not per stdout line** as framed; the only steady cost is the 1 s `getServerState` poll (trivial small-file read) → **low**. **Fix:** cache the parsed config map write-through on `setServerConfig`.

**6.8 — `low` · Minecraft stdout parsing splits + string-scans every line with per-line regex**
`server-manager.ts:588-628`
**Fix:** short-circuit the join regex once running+`adminAssigned`; use a `readline` interface (also fixes chunk-boundary line splitting — a latent correctness bug); fixed-size circular buffer instead of array `slice`.
**Verification note:** bounded by one local server's log volume; µs-scale → **low**. The chunk-boundary mis-parse is a correctness issue worth noting.

> **Dimension summary:** The engine/install layer is heavily synchronous and uncached — adm-zip (fully sync) extraction blocks the main event loop, every install path hashes files with sync whole-file `readFileSync` + sha256, Steam detection and the JSON ledger are uncached and recomputed per call. **None block live TikTok dispatch** (all are install/dev-loop paths), so each is low individually — but the consistent "block + don't memoize" shape is the takeaway (theme #4).

---

### 7. Bundle, build config & asset loading

**7.1 — `low` (was high) · All ~20 renderer views statically imported into one initial chunk (no route-level code-splitting)**
`AuthenticatedApp.tsx:6-26`; `electron.vite.config.ts` (no `manualChunks`)
The single `<Suspense>` defers *data*, not code; the only `React.lazy` in the renderer is dev-only.
**Fix:** `React.lazy` the heavy/rarely-first views (`OverlaysView`, `BannerOverlayEditorView`, `GameInfoPage`, `JumpscareView`, `WebhooksView`, `TtsView`, `SupportTicketView`, `LikesGoalEditorView`, `SettingsView`); keep `DashboardView`/`Sidebar`/`StatusBar` eager. The existing `<Suspense fallback={<MainContentSkeleton/>}>` already provides the boundary.
**Verification note:** Electron loads from local disk — no network transfer penalty; V8 defers full compilation of unrendered view bodies until first use, so the marginal cold-start cost is modest; and the eager-import + prefetch + `useTransition` pattern is a **deliberate design favoring instant view switching** (lazy-loading adds a chunk-load round-trip on first switch). → **low**. (LOC figures were slightly inflated: actual `OverlaysView` 2559, `GameInfoPage` 2163, `BannerOverlayEditorView` 1250.)

**7.2 — `medium` (was high) · `react-markdown` + `remark-gfm` pulled eagerly into `DashboardView` (the default landing view)**
`DashboardView.tsx:9-10, 612-614` (also duplicated in `ChangelogModal.tsx:6-7`) — see Top Priority #7.
The full unified/micromark/mdast/hast graph is in the initial post-login bundle to render a small news/changelog blob.
**Fix:** extract a lazy `<Markdown>` wrapper (shared with `ChangelogModal`), or replace with a minimal markdown-to-JSX for the tiny content.
**Verification note:** the "~100–150 KB gzipped on the critical path" framing is the wrong cost model (local disk, no gzip transfer); the real cost is JS parse/eval at startup, smaller. The markdown only *renders* when `release.body` exists, though the library JS evaluates every boot. → **medium** (largest single avoidable third-party weight, and the fix is cheap).

**7.3 — `low` (was medium) · No `manualChunks` / no vendor split — React, react-query, markdown graph all in one chunk**
`electron.vite.config.ts:36-52`
**Verification note:** the "busts chunk cache on auto-update deltas" and "no parse parallelization" impacts **don't apply** — Electron loads once from the local asar (no HTTP chunk cache), and electron-updater/NSIS ships **block-map byte-diffs** that aren't reduced by JS chunk splitting; Vite minifies by default. True observation, but a minor cold-path build tweak → **low**.

**7.4 — `low` (was medium) · 1.4 MB banner PNG statically imported into the default dashboard view**
`DashboardView.tsx:11, 126` — see Quick Wins.
**Verification note:** no network fetch (local bundle); the real cost is package-size bloat + a **~2.6 MB resident decoded bitmap** (image is 1389×475 RGBA, not "1.4 MB decoded") held while the dashboard is mounted, paid once per mount → **low**. Easy WebP/resize win.

**7.5 — `low` · Markdown graph duplicated in `ChangelogModal`** `ChangelogModal.tsx:6-7` — reinforces #7.2; standalone value is near-zero since `DashboardView` already pulls the same graph. Fix together.

**7.6 — `low` (informational) · `SimulatorView` is dead code — defined but never imported**
`SimulatorView.tsx:1-439` — repo-wide grep finds zero import sites; tree-shaken out entirely (the task brief's "it's bundled" hint was inaccurate). No bundle impact; delete or wire it in.

> **Dimension summary:** The renderer has zero code-splitting (single `index` input, no `manualChunks`, all ~20 views statically imported). Heaviest avoidable item is `react-markdown` in the default view. **Main-process-only deps (`@msgpack/msgpack`, `@hms/game-manifest`, `adm-zip`) correctly do NOT leak into the renderer**, and the preload bundle is type-only + electron — both non-issues.

---

## Gap findings (completeness second pass)

The 7 finders concentrated on the files they were pointed at and missed several whole hot paths. The completeness critic caught these; a focused pass then confirmed them by reading real code. **These were not run through the same adversarial verify pass** as the 39 above — but they include the genuinely highest-impact items, so weight them accordingly.

**G1 — `high` · Per-event `new Audio(remoteUrl)` on the firehose — no buffer cache, re-downloads the same sound every fire** ⭐ **Top Priority #1**
`App.tsx:99-230` — `onTikTokPlayAudio` runs for every gift/like/follow/chat sound event; every overlap mode (`off`/`cooldown` via `playAudioWithRetry`, `bouncer` at 167, `priority` at 189) constructs a brand-new `HTMLAudioElement` at an `https://` Supabase URL and calls `play()`. No `AudioBuffer`/blob cache, no `<audio preload>`, no decode reuse keyed by URL.
**Impact:** one network fetch + one media-element allocation per event; repeated gifts of the same mapping re-download identical assets; short-lived Audio elements churn GC and the decode pipeline. **The single highest-volume unexamined renderer hot path.**
**Fix:** cache decoded audio per URL (fetch once → `ArrayBuffer`/`Blob`, or Web Audio `AudioBuffer`), or at minimum one reused `HTMLAudioElement` per URL (reset `currentTime`). Prewarm mapped sounds when a game's mappings load.

**G2 — `medium` · `GameInfoPage.executeMapping` also fires per-event `new Audio` via `playAudioWithRetry` with no cache**
`GameInfoPage.tsx:927` — second renderer entry point for firehose audio, same `new Audio()` allocation + remote re-fetch as G1, on the recurrence loop.
**Fix:** route both this and `App.tsx` through one shared URL-keyed cached player.

**G3 — `medium` · TTS playback decodes a base64 data-URL into a fresh Audio element per utterance; full base64 retained in queue**
`AuthenticatedApp.tsx:236-274` — `new Audio('data:audio/mp3;base64,' + next.audioBase64)` per queued item; whole base64 string held in the queue array until played; no `URL.createObjectURL` reuse. This is the renderer-side cost of the (already-flagged) main-side base64-over-IPC item.
**Fix:** decode base64 → Blob once and use `URL.createObjectURL` (revoke after playback), or have main send an `ArrayBuffer`.

**G4 — `medium` · Keyboard dispatcher broadcasts queue status to ALL windows on every enqueue and every single press in the drain loop; uncapped FIFO** ⭐ **Top Priority #3**
`keyboard/dispatcher.ts:80-83, 135-160, 163-168` — `emitStatus()` loops `getAllWindows()` and sends IPC on every enqueue *and after every single key press* in the drain `while` loop. A 10-rose streak → 20+ all-windows fan-outs. Queue is unbounded ("FIFO queue — no cap", line 61).
**Fix:** debounce/coalesce `emitStatus` (≤ once per ~100 ms or only on depth/running transitions); target only subscribed windows; cap/collapse the queue under floods.

**G5 — `medium` · Background React Query polling fleet under-counted; the 5 s `ModStatePanel` poll re-hashes every owned mod file**
`setup.ts:88-89, 347-363`; `ModStatePanel.tsx:153`; `media.ts:56`; `tickets.ts:48`
Always-on timers while their consumers are mounted: Minecraft state 1 Hz, Roblox link-code 3 s (while unverified), **Roblox heartbeat 3 s unconditionally**, ModStatePanel 5 s (→ footprint re-hash; now async + mtime/size-cached — see 6.2 FIXED), banner 15 s, ticket-unread 5 s.
**Fix:** ~~make `verifyFootprint` cheaper~~ (done — async + cached, 6.2); gate the 1 Hz/3 s polls behind document-visibility/active-game so they pause when backgrounded; consider push instead of poll.

**G6 — `low` · `refetchOnMount:"always"` on the TikTok status query despite push-population**
`tiktok.ts:20-29` — forces a fresh `getTikTokStatus` IPC fetch on every mount of any status consumer, even though `ipc-bindings` push updates already keep the cache current. Combined with SettingsView's poll, the status path has multiple redundant fetch triggers. **Fix:** drop `refetchOnMount:"always"`; rely on push + sane `staleTime`.

**G7 — `low` · Jumpscare overlay re-fetches + decodes its image per trigger (no cache)**
`jumpscare-overlay.html:60-83` — `new Image(); img.src = data.mediaUrl` per trigger; repeated same-URL gifts re-decode identical media. Window lifecycle itself is well-behaved (hidden/reused). **Fix:** cache the decoded Image keyed by `mediaUrl`.

**G8 — `low` · `GameInfoPage` eventLog spread-copy + slice allocates a fresh 50-element array per event** — concrete driver behind §2.1. `GameInfoPage.tsx:480-482`. **Fix:** throttle/batch event-log updates (rAF/short interval), ring-buffer with stable ref, isolate into a memoized child.

**G9 — `low` · Per-fired-mapping HMAC recompute + `net.fetch` to localhost mod (unexamined per-event main cost)**
`embedded-server/mod-client.ts:106-122, 133-143` — each fired mapping computes a fresh `createHmac('sha256', modToken)` over `actionId.ts.JSON.stringify(params)` and issues a `net.fetch` to 127.0.0.1; under streak gifts, one HMAC + one localhost round-trip per press. Likely acceptable, but **verify `net.fetch` reuses a keep-alive connection** to localhost (reuse an Agent/socket if not).

**G-corr — Correction to finding 1.2:** `log-collector.log()` is an **in-memory ring buffer with a 5 s interval flush, not a synchronous per-call disk write.** `log()` only pushes onto a 200-cap array; `writeFileSync` happens only inside the 5 s `flushToDisk` timer. The real per-event cost is `new Date().toISOString()` + an object alloc + an occasional `slice` — negligible. The per-event "disk-blocking" framing should be read as downgraded.

---

## Verified clean (hypotheses that checked out fine)

Stating these so the analysis affirmatively closes them rather than leaving them untested:

- **Overlay preview animations** (`likes-goal-celebrate.tsx:83-109`, `follower-alert-styles.ts`, `likes-goal-styles.ts`) — pure **CSS keyframes** with a fixed 14-particle deterministic burst. **No `requestAnimationFrame` loop, no per-frame React state.** Clean.
- **Jumpscare overlay window lifecycle** (`jumpscare/overlay-window.ts`) — single reused window, hidden between triggers. Clean (the *in-page* image decode is G7).
- **IPC listener hygiene** — listeners are registered with cleanup; **no `MaxListenersExceeded`/leak** across the bridge.
- **Likes firehose** — the highest-frequency event is **aggregated into accumulators** and never crossed individually over IPC.
- **Renderer dependency hygiene** — main-only deps (`@msgpack/msgpack`, `@hms/game-manifest`, `adm-zip`) do **not** leak into the renderer bundle; preload is type-only + electron.
- **No busy-spin timers** anywhere; intervals are reasonable (4 s like sampler, 5 s log flush, 30 s telemetry, 5 min cleanup).

### Not yet inspected (candidates for a follow-up pass)
`apps/desktop/src/main/tts/tts-service.ts` (TTS synthesis — caching of repeated phrases?), `webhook-watcher.ts` (polling cadence), `BannerOverlayEditorView.tsx` and `WebhooksView.tsx` (likely the same per-event `new Audio` pattern as G1, around lines 137/264).

---

## Follow-up pass (2026-10): sync work on game-page navigation

The §6.2/§6.5 fixes held, but `resolveInstall` had since started running a full `detect()` on **every**
`GAME_CHECK_SETUP` even with a recorded path (Xbox source detection, `c5fe353e`; which-copy prompt,
`ecac2c68`), and the per-engine checks after the (async, cached) store scans were still synchronous:
Unreal's `existsSync` per `steamapps/common` dir, CoD's ~130 `lstat`/`readdir`/`realpath` calls across
detect+inspect, GTA's sync whole-file hash of the runtime DLLs, Rockstar `settings.json` walks, the Unity
`UnityPlayer.dll` version read, and a sync first touch of the game drive (spun-down HDD → app freeze).
Separately the CoD health poll (5 s, every view) sync-read up to 2 MB of the live log and spawned
PowerShell on every tick.

Shipped on `perf/desktop-nav-sync-io`:
- `detectCached` / `invalidateDetectCache` (`resolve-install.ts`) — 15 s per-game memo with in-flight
  dedupe, invalidated by every disk-mutating IPC and the wizard's Re-check (`GAME_RESCAN_INSTALLS`).
- Detect/inspect/health read paths are async across unreal, call-of-duty-zombies, gta (+ rockstar memo by
  mtime), unity (+ PE version cache); install/uninstall keep their sync helpers (cold, and mod-doctor).
- CoD READY detection: backward chunked search, verdict cached per (log, session, size/mtime/birthtime);
  only appended bytes are scanned. `listRunningProcesses` shares a 10 s cache (`{ fresh: true }` for
  mutation guards / diagnostics; invalidated after launch); `probeInjectionAsync` for the injection poll.
- Desktop: `hashSourceUrl` is now `invoke` (no `sendSync` left in preload); 30 s main-side catalog cache
  (`catalog-cache.ts`, per user); unscoped gift list prefetched at idle; lazy view chunks preloaded at
  idle; `local-settings` cached in memory; dead `GameDetail` view removed.

Not addressed: Minecraft (dormant, pending rewrite) and install-path AdmZip/sync hashing (§6.1/6.3, cold).
Re-measure with `verify-nav-perf.mjs` on a machine with an installed Unreal/GTA/BO3 title — the seeded
local catalog only carries Unity games, and a first-run TikTok-handle modal blocks the script's
Browse-Games step.

---

## Appendix A — Empirical measurements

Measured directly from the build output and working tree (`out/` was a dev build — renderer chunk not present, so renderer bundle size is structural, not measured):

| Artifact | Size | Note |
|---|---|---|
| `out/main/index.js` | 354 KB | main-process bundle |
| `out/main/local-manifest-*.js` | **635 KB** | **dev-only** manifest bridge — gated behind `import.meta.env.DEV`, tree-shaken from packaged builds (present here because `out/` is a dev build) |
| `out/preload/index.js` | 31 KB | fine |
| `src/renderer/src/assets/` | 1.5 MB | dominated by the 1.4 MB `hypemystreambanner.png` (§7.4) |
| `resources/` | 1.8 MB | `icon-staging.png` 1.3 MB + `icon.png` 452 KB — oversized app icons (packaging assets, low priority) |

To measure the production renderer bundle precisely, run `cd apps/desktop && bun run build` and inspect `out/renderer/assets/*.js` — the §7 code-splitting recommendations are structural and hold regardless of the exact byte count.

---

## Appendix B — Methodology & confidence

- **7 parallel finders** (main hot-path, renderer React, IPC bridge, startup/boot, memory/leaks, engines/IO, bundle/assets), each reading real source and citing `file:line`.
- **Adversarial verification:** every one of the 41 raw findings was handed to an independent skeptic instructed to refute it by reading the code, judge hot-vs-cold, and re-rate. 2 were dropped (invalid/dead-code), 39 confirmed. **The skeptics demoted the great majority of "high"/"critical" ratings** — the corrections embedded above (e.g. the per-gift emission rate, the `ANOTHER_SERVER_RUNNING` mis-claim, the Electron-vs-web cost model, the log-collector framing) are the highest-trust content here.
- **Completeness critic + gap pass** surfaced the 9 gap findings, including the highest-impact one (G1, per-event audio) that the dimension finders missed.
- **Totals:** 51 agents, ~2.0 M tokens, 563 tool calls.

**Bottom line:** ship the **Top Priorities** list. Items 1–3 (cache firehose audio, isolate the event log out of `GameInfoPage`, debounce the keyboard fan-out) are where the real runtime cost lives; everything else is genuine but low-severity hygiene best done opportunistically while you're already in those files.

---

## Re-verifying a fix (cold-nav IPC timing)

`apps/desktop/scripts/verify-nav-perf.mjs` automates the CDP harness used to verify §6.2/§6.5
(and to re-check for regressions): boots the dev app, logs in against a local `apps/api`
(`AUTH_PROVIDER=memory`), patches a game's `steamAppId` via the admin API (no source edits),
clicks it cold from the sidebar, and reports the `window.api.*` IPC durations for whichever
methods you name — plus the main-process diagnostics log (unaffected by the renderer-visibility
timer clamp CDP automation runs into) and a screenshot. Usage, flags, and the environment gotchas
discovered building it (Next dev route JIT-compile inflation, the renderer background-throttle
trap, an intermittent in-memory-auth-provider login flake) are documented in the script's own
header comment. Requires `apps/api` already running with `AUTH_PROVIDER=memory` on `:3000`.

```
bun apps/desktop/scripts/verify-nav-perf.mjs --game Valheim --steam-app-id 892970
```
