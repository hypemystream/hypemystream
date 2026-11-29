import { LuckyQueue, luckyOverflowAction } from "./lucky-queue";
import {
  isLuckySensitiveCategory,
  luckyTotalWeight,
  LUCKY_KINDS,
  LUCKY_MOD_FAILURES_TO_PAUSE,
  LUCKY_QUEUE_STATE_LIMIT,
  luckyWatchdogMs,
  sanitizeLuckyStyle,
  DEFAULT_LUCKY_STYLE,
  luckyUpNextNames,
  composeLuckyPlay,
  luckyPace,
  LUCKY_SENSITIVE_COOLDOWN_MS,
  luckyAnchorMs,
  LUCKY_UNSUPPORTED_ENGINES,
  eligibleEntries,
  resolveLuckyCommand,
  luckyInstantStaggerMs,
  pickWeighted,
  LUCKY_QUEUE_ITEM_TTL_MS,
  LUCKY_DROP_LOG_WINDOW_MS,
  sanitizeLuckyPlayConfig,
  LUCKY_UP_NEXT_MAX_NAMES,
} from "@hms/lucky";

function luckyCatalog(gameId, engine, commands) {
  const byId = new Map();
  const byCode = new Map();
  for (const command of commands) {
    byId.set(command.id, command);
    if (!byCode.has(command.code)) byCode.set(command.code, command);
  }
  return { gameId, engine, byId, byCode };
}
function isLuckyCommandSensitive(command) {
  return command.streamerSensitive === true || isLuckySensitiveCategory(command.category);
}
const LUCKY_HARD_MOD_FAILURES = new Set([
  "MOD_UNREACHABLE",
  // Something answered on the port but not the mod (epic #1572): used to surface as MOD_UNREACHABLE.
  "MOD_NON_JSON",
  "MOD_MODE_RESTRICTED",
  "MOD_DISPATCH_NOT_EXECUTED",
  "MOD_DISPATCHER_STALE",
  "MOD_HMAC_UNINITIALIZED",
  "MOD_HMAC_INVALID_SIG",
  "MOD_HMAC_ENVELOPE_REQUIRED",
  // The Roblox dispatch route's per-user limit (429), shared with direct mappings.
  "RATE_LIMITED",
]);

export class LuckyOrchestrator {
  constructor(deps) {
    this.deps = deps;
    const kindState = (kind) => ({
      queue: new LuckyQueue(),
      backlog: [],
      backlogTimer: null,
      noProfile: false,
      heldSince: null,
      recheckTimer: null,
      dropped: 0,
      pendingDrops: new Map(),
      dropLogTimer: null,
      pushTimer: null,
      lastPushed: JSON.stringify(this.idleState(kind)),
    });
    this.kinds = { wheel: kindState("wheel"), cards: kindState("cards") };
  }
  kinds;
  stage = null;
  plays = new Map();
  startTimer = null;
  expiryTimer = null;
  /** Consecutive hard mod failures on the live game, and whether both kinds are paused for them. */
  modFailures = 0;
  modFailing = false;
  /**
   * What the current `mod_failing` pause is about, and whether the streamer was told (once per pause, and only
   * while Lucky is in use: ordinary mappings report here too).
   */
  modFailingNotice = null;
  /** `${kind}:${gameId}:${entryId}` → ms when a run-wiping entry becomes pickable again. */
  sensitiveCooldowns = new Map();
  /** Once-per-session notices (`${kind}:${gameId}`). */
  noticesSent = new Set();
  /** Arrival order, so two items enqueued in the same millisecond still play first-come first-served. */
  arrival = new WeakMap();
  arrivals = 0;
  // ─── Intake ────────────────────────────────────────────────────────────────
  /** Queue a play. A full queue overflows by source (luckyOverflowAction): instant, drop or busy. */
  enqueue(item) {
    if (!this.deps.isFlagOn()) return { status: "dropped" };
    const state = this.kinds[item.kind];
    const config = this.playConfig(item.kind, item.manual?.widget ?? null);
    this.arrival.set(item, ++this.arrivals);
    if (state.queue.push(item, config.maxQueue)) {
      if (!item.manual && this.pausedReason(item.kind) !== null) {
        this.markHeld(item.kind);
        if (this.modFailing) this.announceModFailing();
      }
      this.armExpiry();
      this.schedulePush(item.kind);
      this.kick();
      return { status: "queued", ahead: this.aheadOf(item) };
    }
    const action = luckyOverflowAction(item, config.overflow);
    if (action === "busy") return { status: "busy" };
    if (
      action === "instant" &&
      this.pausedReason(item.kind) === null &&
      state.backlog.length < config.maxInstantBacklog
    ) {
      state.backlog.push(item);
      if (!state.backlogTimer) state.backlogTimer = this.deps.setTimer(() => this.drainBacklog(item.kind), 0);
      this.schedulePush(item.kind);
      return { status: "instant" };
    }
    this.noteDrop(item.kind, "queue full");
    return { status: "dropped" };
  }
  /**
   * Streamer Play now / Test play. Checked up front (locked, nothing eligible, a test play already running,
   * queue full) so the editor can say why; otherwise queued like any play and never overlapping one.
   */
  playNow(kind, manual, sender) {
    if (!this.deps.isFlagOn()) return { status: "skipped", reason: "refused" };
    const widget = this.deps.getWidget(kind) ?? manual.widget;
    if (widget?.locked) return { status: "skipped", reason: "locked" };
    const { catalog, entries } = this.manualSources(kind, manual);
    if (!entries || luckyTotalWeight(this.eligibleFor(kind, catalog, entries, false)) === 0) {
      return { status: "skipped", reason: "no_eligible" };
    }
    if (manual.mode === "test" && this.hasTestPlay()) return { status: "skipped", reason: "queue_busy" };
    const item = {
      kind,
      source: manual.mode === "live" ? "streamer" : "test",
      triggerId: null,
      trigger: "gift",
      sender,
      gift: null,
      manual,
      enqueuedAt: this.deps.now(),
      replacesPlayId: null,
    };
    const result = this.enqueue(item);
    if (result.status !== "queued") return { status: "skipped", reason: "queue_busy" };
    const animationOnly = manual.mode === "animation" || !manual.fireEvent;
    return {
      status: result.ahead === 0 ? "playing" : "queued",
      ...(result.ahead > 0 ? { ahead: result.ahead } : {}),
      ...(animationOnly ? { animationOnly: true } : {}),
    };
  }
  // ─── Controls ──────────────────────────────────────────────────────────────
  /** The queue panel's Skip: cancel the play on stage for this kind (no fire if nothing fired yet). */
  skipCurrent(kind) {
    const play = this.stage?.kind === kind ? this.stage.play : null;
    if (!play) return false;
    this.cancelPlay(play, true);
    this.deps.log("info", "Lucky: play skipped by the streamer", { kind, playId: play.playId });
    this.deps.eventLog(play.item.trigger, `${this.deps.text.kindName(kind)} → ${play.label} skipped`);
    return true;
  }
  /** The queue panel's Clear: drop the kind's queue and instant backlog and cancel every play of the kind. */
  clear(kind, reason = "cleared") {
    return this.discard(kind, reason, () => true);
  }
  /**
   * The streamer turned the kind off: drop the viewers' plays (queue, instant backlog, the play on stage).
   * Their own Play now / test plays are allowed while the toggle is off, so those carry on.
   */
  disable(kind) {
    return this.discard(kind, "turned off", (item) => item.manual === null);
  }
  /** The queue panel's Resume: re-evaluate a paused queue now (it pauses again if nothing changed). */
  resume(kind) {
    this.liftNoProfile(kind);
    if (this.modFailing) this.clearModFailing("resumed by the streamer");
    this.schedulePush(kind);
    this.kick();
  }
  /** Disconnect, quit, flag off: drop everything, cancel every play and forget the session. */
  reset(reason = "disconnect") {
    let discarded = 0;
    for (const kind of LUCKY_KINDS) {
      const state = this.kinds[kind];
      discarded += state.queue.clear().length + this.dropBacklog(kind);
      state.noProfile = false;
      state.heldSince = null;
      if (state.recheckTimer) this.deps.clearTimer(state.recheckTimer);
      state.recheckTimer = null;
      this.flushDropLog(kind);
      state.dropped = 0;
    }
    const stagePlay = this.stage?.play ?? null;
    if (stagePlay && stagePlay.fired === 0) discarded++;
    for (const play of [...this.plays.values()]) this.cancelPlay(play, this.stage?.playId === play.playId, false);
    if (this.stage) this.release(this.stage.playId, false);
    if (this.startTimer) this.deps.clearTimer(this.startTimer);
    this.startTimer = null;
    if (this.expiryTimer) this.deps.clearTimer(this.expiryTimer);
    this.expiryTimer = null;
    this.modFailures = 0;
    this.modFailing = false;
    this.modFailingNotice = null;
    const now = this.deps.now();
    for (const [key, until] of this.sensitiveCooldowns) if (until <= now) this.sensitiveCooldowns.delete(key);
    this.noticesSent.clear();
    if (discarded > 0) {
      this.deps.log("info", "Lucky: queued plays discarded", { reason, discarded });
      this.deps.eventLog("gift", `${discarded} queued Lucky ${discarded === 1 ? "play" : "plays"} discarded`);
    }
    for (const kind of LUCKY_KINDS) this.schedulePush(kind);
  }
  /**
   * The Lucky config or the live game's commands were refreshed: re-evaluate paused queues. A kind that is
   * still unplayable pauses again at once and keeps its hold clock (`heldSince`), so editor autosaves never
   * extend how long paid plays wait.
   */
  onConfigChanged() {
    for (const kind of LUCKY_KINDS) if (this.kinds[kind].noProfile) this.reevaluate(kind);
    this.kick();
  }
  /**
   * The live game changed (LiveManager.updateConfig, after every index rebuild). The play on stage that has
   * not fired or landed yet is cancelled and its item goes back to the head, so the re-pick resolves against
   * the new game; a streamer Play now pinned to the old game is dropped instead. Repetitions still pending for
   * the old game are dropped with one log line. Never re-enters updateConfig: the next start runs on a 0 ms
   * timer.
   */
  onGameSwitch(prevGameId, nextGameId) {
    if (prevGameId === nextGameId) return;
    this.modFailures = 0;
    this.modFailing = false;
    this.modFailingNotice = null;
    for (const kind of LUCKY_KINDS) {
      const dropped = this.dropBacklog(kind);
      if (dropped > 0) this.noteDrop(kind, "game changed", dropped);
      this.liftNoProfile(kind);
    }
    for (const kind of LUCKY_KINDS) {
      const stale = this.kinds[kind].queue.removeWhere(
        (item) => item.manual?.mode === "live" && item.manual.gameId !== nextGameId,
      );
      for (const _ of stale) this.deps.notify({ type: "manual_dropped", kind, reason: "game_changed" });
    }
    for (const play of [...this.plays.values()]) {
      const followsLiveGame = !play.item.manual || play.item.manual.mode === "live";
      if (!followsLiveGame || play.gameId === nextGameId) continue;
      const onStage = this.stage?.playId === play.playId;
      if (onStage && play.fired === 0 && !play.logged) {
        this.cancelPlay(play, true);
        if (play.item.manual) {
          this.deps.notify({ type: "manual_dropped", kind: play.kind, reason: "game_changed" });
        } else {
          this.kinds[play.kind].queue.unshift({ ...play.item, replacesPlayId: play.playId });
        }
      } else {
        this.dropRemaining(play, "game changed");
      }
    }
    this.armExpiry();
    for (const kind of LUCKY_KINDS) this.schedulePush(kind);
    this.kick();
  }
  /**
   * Every game-command dispatch result for the live game, from any lane (LiveManager reports them all). Two
   * consecutive hard failures pause both kinds (`mod_failing`); any success resumes. Failures found by ordinary
   * mappings pause too, so no Lucky play shows a result the game never got, but the streamer is only told
   * (toast + warning) while Lucky is in use, or once a Lucky play is actually held.
   */
  noteModResult(gameId, result) {
    if (!this.deps.isFlagOn() || gameId !== this.deps.getActiveGameId()) return;
    if (result.ok) {
      this.modFailures = 0;
      if (this.modFailing) this.clearModFailing("a dispatch succeeded");
      return;
    }
    if (!LUCKY_HARD_MOD_FAILURES.has(result.code ?? "")) return;
    this.modFailures++;
    if (this.modFailures < LUCKY_MOD_FAILURES_TO_PAUSE || this.modFailing) return;
    this.modFailing = true;
    this.modFailingNotice = { gameId, code: result.code, sent: false };
    for (const kind of LUCKY_KINDS) {
      const dropped = this.dropBacklog(kind);
      if (dropped > 0) this.noteDrop(kind, "game not responding", dropped);
      this.markHeld(kind);
      this.schedulePush(kind);
    }
    this.armExpiry();
    if (this.luckyInUse()) this.announceModFailing();
  }
  /** The mod handshake succeeded again (`modAuthState` back to "ok"). */
  noteModHealthy() {
    this.modFailures = 0;
    if (this.modFailing) this.clearModFailing("the mod is reachable again");
  }
  getQueueState(kind) {
    const state = this.kinds[kind];
    const paused = this.pausedReason(kind);
    const stage = this.stage?.kind === kind ? this.stage : null;
    const label = stage?.play?.label;
    const waitingOn = !stage && !paused && this.stage && this.startable(kind).length > 0 ? this.stage.kind : null;
    return {
      kind,
      state: stage ? "playing" : paused ? "paused" : "idle",
      ...(paused ? { pausedReason: paused } : {}),
      ...(waitingOn ? { waitingOn } : {}),
      ...(this.deps.isConfigUnavailable?.() ? { configUnavailable: true } : {}),
      inFlight: stage ? { ...person(stage.item), playId: stage.playId, ...(label ? { label } : {}) } : null,
      queued: state.queue.items().slice(0, LUCKY_QUEUE_STATE_LIMIT).map(person),
      queuedTotal: state.queue.size,
      dropped: state.dropped,
      instantBacklog: state.backlog.length,
    };
  }
  /** Something outside the queue that the state reports changed (the live config loaded or failed): re-push. */
  refreshQueueState() {
    for (const kind of LUCKY_KINDS) this.schedulePush(kind);
  }
  // ─── The stage ─────────────────────────────────────────────────────────────
  kick() {
    if (this.stage || this.startTimer) return;
    this.startTimer = this.deps.setTimer(() => this.startNext(), 0);
  }
  startNext() {
    this.startTimer = null;
    try {
      this.startNextPlay();
    } finally {
      for (const kind of LUCKY_KINDS) this.schedulePush(kind);
    }
  }
  startNextPlay() {
    if (this.stage) return;
    if (!this.deps.isFlagOn()) {
      if (this.hasWork()) this.reset("flag_off");
      return;
    }
    this.expireAll();
    const next = this.chooseNext();
    if (!next) return;
    this.kinds[next.kind].queue.remove(next);
    const widget = this.deps.getWidget(next.kind) ?? next.manual?.widget ?? null;
    const config = this.playConfig(next.kind, widget);
    const stage = {
      playId: this.deps.newPlayId(),
      kind: next.kind,
      item: next,
      startedAt: this.deps.now(),
      play: null,
      watchdog: null,
      timers: new Set(),
    };
    this.stage = stage;
    this.armWatchdog(stage, luckyWatchdogMs(0, config.gapMs));
    let started = false;
    try {
      started = this.beginPlay(stage, widget, config);
    } catch (err) {
      this.deps.log("error", "Lucky: play failed to start", {
        kind: stage.kind,
        error: err instanceof Error ? err.message : String(err),
      });
    } finally {
      if (!started) {
        if (stage.play) {
          this.plays.delete(stage.play.playId);
          this.releaseUnfiredCooldown(stage.play);
        }
        this.release(stage.playId);
      }
    }
    this.armExpiry();
  }
  /** The oldest startable head across both kinds. A paused kind still lets streamer/test plays through. */
  chooseNext() {
    let best = null;
    for (const kind of LUCKY_KINDS) {
      const candidate = this.startable(kind)[0];
      if (candidate && (!best || this.isOlder(candidate, best))) best = candidate;
    }
    return best;
  }
  /** A requeued play keeps its original time (and has no arrival number), so it goes first. */
  isOlder(a, b) {
    if (a.enqueuedAt !== b.enqueuedAt) return a.enqueuedAt < b.enqueuedAt;
    return (this.arrival.get(a) ?? 0) < (this.arrival.get(b) ?? 0);
  }
  /** Steps 2-8 of startNext. Returns false when no play started (the caller releases the stage). */
  beginPlay(stage, widget, config) {
    const { kind, item } = stage;
    const manual = item.manual;
    if (manual) {
      if (widget?.locked) {
        this.deps.notify({ type: "manual_dropped", kind, reason: "locked" });
        return false;
      }
    } else {
      if (!widget || !widget.enabled || widget.locked) {
        this.noteDrop(kind, "turned off");
        return false;
      }
      if (item.triggerId && !this.deps.isTriggerActive(kind, item.triggerId)) {
        this.noteDrop(kind, "trigger removed");
        return false;
      }
    }
    const context = this.playContext(kind, item);
    if (!context) return false;
    const { gameId, catalog, eligible } = context;
    const text2 = this.deps.text;
    const style = sanitizeLuckyStyle(kind, widget?.style ?? DEFAULT_LUCKY_STYLE[kind]);
    const entries = eligible.map((candidate) => ({
      id: candidate.id,
      label: this.entryLabel(candidate.entry, candidate.command),
      weight: candidate.weight,
      imageUrl: candidate.command?.bannerImageUrl ?? null,
    }));
    const attribution =
      style.showAttribution && item.source !== "test"
        ? {
            nickname: item.sender.nickname,
            avatarUrl: item.sender.userPicture,
            source: item.source,
            ...(item.gift ? { giftName: text2.giftName(item.gift.name), giftImageUrl: item.gift.imageUrl } : {}),
          }
        : null;
    const localize = {
      ...(style.showAttribution ? this.upNextQueue(kind) : { upNextNames: [], upNextMore: 0 }),
      catalogItemIds: eligible
        .filter((candidate) => candidate.command !== null && !candidate.entry.label)
        .map((candidate) => candidate.id),
    };
    const upNext = luckyUpNextNames(localize);
    const composed = composeLuckyPlay({
      playId: stage.playId,
      replacesPlayId: item.replacesPlayId,
      kind,
      profileGameId: gameId,
      style,
      entries,
      randomInt: (max) => this.deps.randomInt(max),
      seed: this.deps.randomInt(4294967295),
      pace: luckyPace(this.waitingCount(), config.fastMode),
      fireOn: config.fireOn,
      strings: {
        attribution: attribution ? text2.attribution(kind, item.sender.nickname) : null,
        plateTitle: style.title.trim() || text2.plateTitle(kind),
        upNext: upNext ? text2.upNext(upNext) : null,
      },
      attribution,
      manual: manual !== null,
      localize,
    });
    const winner = composed ? eligible.find((candidate) => candidate.id === composed.winner.id) : undefined;
    if (!composed || !winner) {
      this.holdForProfile(kind, item, gameId);
      return false;
    }
    const fireMode = this.fireModeFor(item, winner.entry);
    let cooldown = null;
    if (fireMode === "live" && winner.command && isLuckyCommandSensitive(winner.command)) {
      cooldown = {
        key: this.cooldownKey(kind, gameId, winner.id),
        until: this.deps.now() + LUCKY_SENSITIVE_COOLDOWN_MS,
      };
      this.sensitiveCooldowns.set(cooldown.key, cooldown.until);
    }
    if (!manual) this.kinds[kind].heldSince = null;
    const play = {
      playId: stage.playId,
      kind,
      item,
      gameId,
      engine: catalog.engine,
      fireMode,
      entry: winner.entry,
      command: winner.command,
      label: composed.winner.label,
      repetitions: this.repetitionsFor(winner.entry, fireMode, catalog.engine),
      fired: 0,
      cooldown,
      logged: false,
      instant: false,
      cancelled: false,
      timers: new Set(),
    };
    stage.play = play;
    this.plays.set(play.playId, play);
    const message = composed.message;
    const sentAt = this.deps.now();
    this.deps
      .postPlay(kind, message)
      .catch((err) => ({ ok: false, code: "NETWORK_ERROR", message: String(err) }))
      .then((result) => this.onPosted(stage, play, message, config, sentAt, result));
    return true;
  }
  /** The POST settled: arm the fires and the release, or honour a policy refusal. */
  onPosted(stage, play, message, config, sentAt, result) {
    if (play.cancelled) return;
    try {
      if (
        result.ok &&
        !result.data.dispatched &&
        (result.data.reason === "LOCKED" || result.data.reason === "DISABLED")
      ) {
        this.refuse(play, result.data.reason);
        return;
      }
      if (!result.ok) {
        this.deps.log("warn", "Lucky: play not shown on the OBS source, the event still fires", {
          kind: play.kind,
          playId: play.playId,
          code: result.code,
        });
        if (result.code === "NETWORK_ERROR") this.deps.postCancel(play.kind, play.playId);
      }
      const now = this.deps.now();
      const anchor = luckyAnchorMs(sentAt, result.ok ? now - sentAt : null);
      const after = (ms) => Math.max(0, anchor + ms - now);
      const { durationMs, fireMs } = message.timeline;
      if (play.repetitions > 0) {
        const entry2 = play.entry;
        const stagger = this.deps.repetitionStaggerMs(play.engine);
        for (let i = 0; i < play.repetitions; i++) {
          this.addPlayTimer(play, after(fireMs + entry2.delayMs + i * stagger), () => this.fireRepetition(play, i));
        }
      } else {
        this.addPlayTimer(play, after(fireMs), () => {
          this.logOutcome(play);
          this.plays.delete(play.playId);
        });
      }
      if (this.stage === stage) {
        this.addStageTimer(stage, after(durationMs + config.gapMs), () => this.release(stage.playId));
        this.armWatchdog(stage, Math.max(0, stage.startedAt + luckyWatchdogMs(durationMs, config.gapMs) - now));
      }
    } catch (err) {
      this.deps.log("error", "Lucky: failed to schedule a play", {
        playId: play.playId,
        error: err instanceof Error ? err.message : String(err),
      });
      this.release(stage.playId);
    }
  }
  /**
   * `{dispatched: false, reason}` is authoritative: cancel, clear the kind, mark the widget and refresh. Locked
   * stops every play of the kind; turned off only the viewers' (a queued Play now still plays while off).
   */
  refuse(play, reason) {
    this.cancelPlay(play, false);
    const removed = this.kinds[play.kind].queue.removeWhere((item) => reason === "LOCKED" || item.manual === null);
    for (const item of removed) {
      if (item.manual) this.deps.notify({ type: "manual_dropped", kind: play.kind, reason: "locked" });
    }
    const discarded = removed.length + this.dropBacklog(play.kind);
    if (play.item.manual) this.deps.notify({ type: "refused", kind: play.kind, reason });
    this.deps.log("warn", "Lucky: play refused by the API", { kind: play.kind, reason, discarded });
    this.deps.eventLog(
      play.item.trigger,
      `${this.deps.text.kindName(play.kind)}: play refused (${reason === "LOCKED" ? "locked" : "turned off"})`,
    );
    this.schedulePush(play.kind);
    this.deps.onPolicyRefusal(play.kind, reason);
  }
  /** Idempotent: a no-op unless `playId` holds the stage. Frees the stage and starts the next play. */
  release(playId, kickNext = true) {
    const stage = this.stage;
    if (!stage || stage.playId !== playId) return;
    for (const timer of stage.timers) this.deps.clearTimer(timer);
    stage.timers.clear();
    this.stage = null;
    for (const kind of LUCKY_KINDS) this.schedulePush(kind);
    if (kickNext) this.kick();
  }
  armWatchdog(stage, delayMs) {
    if (stage.watchdog) {
      this.deps.clearTimer(stage.watchdog);
      stage.timers.delete(stage.watchdog);
    }
    stage.watchdog = this.addStageTimer(stage, delayMs, () => {
      this.deps.log("warn", "Lucky: stage watchdog released a play", { kind: stage.kind, playId: stage.playId });
      this.release(stage.playId);
    });
  }
  addStageTimer(stage, delayMs, fn) {
    const timer = this.deps.setTimer(() => {
      stage.timers.delete(timer);
      fn();
    }, delayMs);
    stage.timers.add(timer);
    return timer;
  }
  // ─── Resolving a play ──────────────────────────────────────────────────────
  /**
   * The game, commands and eligible entries for an item. A live item resolves against the live game at
   * dequeue; a manual item against its own snapshot (or the live config when it is the live game). Returns
   * null when the item cannot play now (it was dropped, or put back while its kind pauses).
   */
  playContext(kind, item) {
    const manual = item.manual;
    const activeGameId = this.deps.getActiveGameId();
    if (manual) {
      if (manual.mode === "live" && activeGameId !== manual.gameId) {
        this.deps.notify({ type: "manual_dropped", kind, reason: "game_changed" });
        return null;
      }
      const { catalog: catalog2, entries } = this.manualSources(kind, manual);
      const eligible2 = entries ? this.eligibleFor(kind, catalog2, entries, false) : [];
      if (luckyTotalWeight(eligible2) === 0) {
        this.deps.notify({ type: "manual_dropped", kind, reason: "no_eligible" });
        return null;
      }
      return { gameId: manual.gameId, catalog: catalog2, eligible: eligible2 };
    }
    const catalog = this.deps.getLiveCatalog();
    if (!activeGameId || !catalog || catalog.gameId !== activeGameId) {
      this.noteDrop(kind, "not live on a game");
      return null;
    }
    const profile = this.deps.getProfile(kind, activeGameId);
    const eligible = profile?.enabled ? this.eligibleFor(kind, catalog, profile.entries, false) : [];
    if (luckyTotalWeight(eligible) === 0) {
      this.holdForProfile(kind, item, activeGameId);
      return null;
    }
    return { gameId: activeGameId, catalog, eligible };
  }
  /** A manual play resolves against the live session when it is on the live game, else its own snapshot. */
  manualSources(kind, manual) {
    const liveCatalog = manual.mode === "live" ? this.deps.getLiveCatalog() : null;
    const catalog =
      liveCatalog?.gameId === manual.gameId ? liveCatalog : luckyCatalog(manual.gameId, manual.engine, manual.commands);
    const profile = manual.mode === "live" ? this.deps.getProfile(kind, manual.gameId) : null;
    if (profile) return { catalog, entries: profile.enabled ? profile.entries : null };
    return { catalog, entries: manual.profileEnabled ? manual.entries : null };
  }
  /** Pause instead of drain: the live game has nothing to pick, so the kind waits (300 s TTL per item). */
  holdForProfile(kind, item, gameId) {
    if (item.manual) {
      this.deps.notify({ type: "manual_dropped", kind, reason: "no_eligible" });
      return;
    }
    this.kinds[kind].queue.unshift(item);
    this.kinds[kind].noProfile = true;
    this.markHeld(kind);
    this.armCooldownRecheck(kind, gameId);
    const key = `${kind}:${gameId}`;
    if (!this.noticesSent.has(key)) {
      this.noticesSent.add(key);
      this.deps.log("info", "Lucky: plays held, the live game has no usable profile", { kind, gameId });
      this.deps.notify({ type: "no_profile", kind, gameId });
    }
  }
  /**
   * A kind may be paused only because its run-wiping entries are cooling down: re-check when the first one is
   * pickable again, so the held plays resume on their own instead of waiting for a config change or Resume.
   */
  armCooldownRecheck(kind, gameId) {
    const state = this.kinds[kind];
    if (state.recheckTimer) this.deps.clearTimer(state.recheckTimer);
    state.recheckTimer = null;
    const now = this.deps.now();
    const prefix = this.cooldownKey(kind, gameId, "");
    let next = null;
    for (const [key, until] of this.sensitiveCooldowns) {
      if (key.startsWith(prefix) && until > now && (next === null || until < next)) next = until;
    }
    if (next === null) return;
    state.recheckTimer = this.deps.setTimer(() => {
      state.recheckTimer = null;
      if (!state.noProfile) return;
      this.reevaluate(kind);
      this.kick();
    }, next - now);
  }
  eligibleFor(kind, catalog, entries, instant) {
    const supported = !LUCKY_UNSUPPORTED_ENGINES.includes(catalog.engine ?? "");
    const now = this.deps.now();
    return eligibleEntries(entries, {
      resolveCommand: (entry) => resolveLuckyCommand(entry, catalog.byId, catalog.byCode),
      isCoolingDown: (entry) =>
        (this.sensitiveCooldowns.get(this.cooldownKey(kind, catalog.gameId, entry.id)) ?? 0) > now,
      // Instant overflow fires with nothing on screen: never a run-wiping command, never a challenge.
      allowCommand: (command) => supported && !(instant && isLuckyCommandSensitive(command)),
      includeChallenges: !instant,
    });
  }
  entryLabel(entry, command) {
    if (entry.label) return entry.label;
    return command ? this.deps.text.commandName(command) : "";
  }
  fireModeFor(item, entry) {
    if (entry.type !== "command") return "none";
    const manual = item.manual;
    if (!manual) return "live";
    if (manual.mode === "animation" || !manual.fireEvent) return "none";
    return manual.mode;
  }
  /** Recurrence 1..10, forced to 1 on Roblox (60 dispatches/min shared with mappings). */
  repetitionsFor(entry, fireMode, engine) {
    if (fireMode === "none" || entry.type !== "command") return 0;
    if (engine === "roblox") return 1;
    return Math.max(1, Math.floor(entry.recurrence));
  }
  // ─── Firing ────────────────────────────────────────────────────────────────
  fireRepetition(play, index) {
    if (play.cancelled) return;
    const blocked = this.fireBlockedReason(play);
    if (blocked) {
      this.dropRemaining(play, blocked);
      return;
    }
    if (!play.logged) this.logOutcome(play);
    play.fired++;
    const command = play.command;
    const request = {
      mode: play.fireMode === "test" ? "test" : "live",
      kind: play.kind,
      playId: play.playId,
      gameId: play.gameId,
      engine: play.engine,
      entry: play.entry,
      command,
      repetition: index,
      trigger: play.item.trigger,
      telemetryTriggerType: play.item.manual ? "manual" : null,
      giftId: play.item.gift?.id ?? null,
      sender: play.item.sender,
      label: `${this.deps.text.kindName(play.kind)}: ${play.label}`,
    };
    this.deps.fire(request, (result) => {
      if (!result.ok) {
        this.deps.log("warn", "Lucky: fire failed", {
          kind: play.kind,
          playId: play.playId,
          command: command.code,
          mode: request.mode,
          code: result.code,
        });
      }
    });
    if (play.fired >= play.repetitions) this.plays.delete(play.playId);
  }
  /** The fire-time guard, checked before every repetition. */
  fireBlockedReason(play) {
    if (!this.deps.isFlagOn()) return "turned off";
    if (play.fireMode !== "live") return null;
    if (this.deps.getActiveGameId() !== play.gameId) return "game changed";
    if (!play.item.manual) {
      const widget = this.deps.getWidget(play.kind);
      if (!widget || !widget.enabled || widget.locked) return "turned off";
    }
    return null;
  }
  /** Drop a play's remaining repetitions with one log line. */
  dropRemaining(play, reason) {
    if (play.cancelled) return;
    play.cancelled = true;
    for (const timer of play.timers) this.deps.clearTimer(timer);
    play.timers.clear();
    this.plays.delete(play.playId);
    this.releaseUnfiredCooldown(play);
    if (play.fired >= play.repetitions && play.logged) return;
    const label = `${this.deps.text.kindName(play.kind)} → ${play.label} skipped (${reason})`;
    this.deps.log("info", "Lucky: remaining repetitions dropped", { kind: play.kind, playId: play.playId, reason });
    this.deps.eventLog(play.item.trigger, label);
  }
  cancelPlay(play, sendCancel, kickNext = true) {
    play.cancelled = true;
    for (const timer of play.timers) this.deps.clearTimer(timer);
    play.timers.clear();
    this.plays.delete(play.playId);
    this.releaseUnfiredCooldown(play);
    if (sendCancel && !play.instant) this.deps.postCancel(play.kind, play.playId);
    if (this.stage?.playId === play.playId) this.release(play.playId, kickNext);
  }
  addPlayTimer(play, delayMs, fn) {
    const timer = this.deps.setTimer(() => {
      play.timers.delete(timer);
      fn();
    }, delayMs);
    play.timers.add(timer);
  }
  /**
   * A play that ends before its first repetition fired (skip, a policy refusal, a game switch, turned off,
   * disconnect) never ran its wipe: the entry's cooldown is taken back. Once a repetition fired it stays (and
   * outlives a reconnect). Only one play is on stage, so the key cannot belong to a newer play.
   */
  releaseUnfiredCooldown(play) {
    const cooldown = play.cooldown;
    play.cooldown = null;
    if (!cooldown || play.fired > 0) return;
    if (this.sensitiveCooldowns.get(cooldown.key) === cooldown.until) this.sensitiveCooldowns.delete(cooldown.key);
    if (this.kinds[play.kind].noProfile) {
      this.reevaluate(play.kind);
      this.kick();
    }
  }
  /** "Lucky Wheel → Tornado (Nick, Rose)": once per play, at its first fire (or when it lands). */
  logOutcome(play) {
    play.logged = true;
    const name = this.deps.text.kindName(play.kind);
    const { item } = play;
    const parts =
      item.source === "test" ? ["test"] : item.gift ? [item.sender.nickname, item.gift.name] : [item.sender.nickname];
    if (play.fireMode === "none" && play.entry.type === "command") parts.push("animation only");
    const prefix = play.instant ? `${name} (queue full)` : name;
    this.deps.eventLog(item.trigger, `${prefix} → ${play.label} (${parts.join(", ")})`);
  }
  // ─── Instant overflow ──────────────────────────────────────────────────────
  drainBacklog(kind) {
    const state = this.kinds[kind];
    state.backlogTimer = null;
    const item = state.backlog.shift();
    if (!item) return;
    try {
      this.fireInstant(kind, item);
    } catch (err) {
      this.deps.log("error", "Lucky: instant fire failed", {
        kind,
        error: err instanceof Error ? err.message : String(err),
      });
    }
    if (state.backlog.length > 0) {
      const engine = this.deps.getLiveCatalog()?.engine ?? null;
      state.backlogTimer = this.deps.setTimer(() => this.drainBacklog(kind), luckyInstantStaggerMs(engine));
    }
    this.schedulePush(kind);
  }
  /** A queue-full gift play: resolved now and fired with no animation (no POST), never a run-wiping entry. */
  fireInstant(kind, item) {
    const gameId = this.deps.getActiveGameId();
    const catalog = this.deps.getLiveCatalog();
    const widget = this.deps.getWidget(kind);
    if (!this.deps.isFlagOn()) {
      this.noteDrop(kind, "turned off");
      return;
    }
    if (!gameId || !catalog || catalog.gameId !== gameId) {
      this.noteDrop(kind, "not live on a game");
      return;
    }
    if (!widget?.enabled || widget.locked || this.pausedReason(kind) !== null) {
      this.noteDrop(kind, "queue full");
      return;
    }
    if (item.triggerId && !this.deps.isTriggerActive(kind, item.triggerId)) {
      this.noteDrop(kind, "trigger removed");
      return;
    }
    const profile = this.deps.getProfile(kind, gameId);
    const eligible = profile?.enabled ? this.eligibleFor(kind, catalog, profile.entries, true) : [];
    const winner = pickWeighted(eligible, (max) => this.deps.randomInt(max));
    if (!winner || !winner.command) {
      this.noteDrop(kind, "queue full");
      return;
    }
    const play = {
      playId: this.deps.newPlayId(),
      kind,
      item,
      gameId,
      engine: catalog.engine,
      fireMode: "live",
      entry: winner.entry,
      command: winner.command,
      label: this.entryLabel(winner.entry, winner.command),
      repetitions: this.repetitionsFor(winner.entry, "live", catalog.engine),
      fired: 0,
      cooldown: null,
      logged: false,
      instant: true,
      cancelled: false,
      timers: new Set(),
    };
    this.plays.set(play.playId, play);
    const stagger = this.deps.repetitionStaggerMs(catalog.engine);
    this.fireRepetition(play, 0);
    for (let i = 1; i < play.repetitions; i++) {
      this.addPlayTimer(play, i * stagger, () => this.fireRepetition(play, i));
    }
  }
  dropBacklog(kind) {
    const state = this.kinds[kind];
    const dropped = state.backlog.length;
    state.backlog = [];
    if (state.backlogTimer) this.deps.clearTimer(state.backlogTimer);
    state.backlogTimer = null;
    return dropped;
  }
  /**
   * Drop the kind's matching queued items, its instant backlog (gift plays only) and its matching plays (the
   * one on stage gets a LUCKY_CANCEL and fires nothing if it has not fired yet), with one log line.
   */
  discard(kind, reason, matches) {
    const state = this.kinds[kind];
    let discarded = state.queue.removeWhere(matches).length + this.dropBacklog(kind);
    for (const play of [...this.plays.values()]) {
      if (play.kind !== kind || !matches(play.item)) continue;
      const onStage = this.stage?.playId === play.playId;
      if (onStage && play.fired === 0) discarded++;
      this.cancelPlay(play, onStage);
    }
    state.noProfile = false;
    state.heldSince = null;
    this.logDiscarded(kind, discarded, reason);
    this.armExpiry();
    this.schedulePush(kind);
    this.kick();
    return discarded;
  }
  // ─── Pause, expiry, drop log, queue state ─────────────────────────────────
  pausedReason(kind) {
    if (this.modFailing) return "mod_failing";
    return this.kinds[kind].noProfile ? "no_profile" : null;
  }
  clearModFailing(why) {
    const announced = this.modFailingNotice?.sent === true;
    this.modFailing = false;
    this.modFailures = 0;
    this.modFailingNotice = null;
    for (const kind of LUCKY_KINDS) if (!this.kinds[kind].noProfile) this.kinds[kind].heldSince = null;
    if (announced) this.deps.log("info", "Lucky: resumed", { why });
    for (const kind of LUCKY_KINDS) this.schedulePush(kind);
    this.kick();
  }
  /** Tell the streamer about the `mod_failing` pause: once per pause (warning log + toast). */
  announceModFailing() {
    const notice = this.modFailingNotice;
    if (!this.modFailing || !notice || notice.sent) return;
    notice.sent = true;
    this.deps.log("warn", "Lucky: paused, the game's mod is not responding", {
      gameId: notice.gameId,
      code: notice.code,
    });
    this.deps.notify({ type: "mod_failing", kind: null, gameId: notice.gameId });
  }
  /** The streamer uses Lucky right now: a kind is on (and not locked), or a Lucky play is waiting or playing. */
  luckyInUse() {
    if (this.hasWork()) return true;
    return LUCKY_KINDS.some((kind) => {
      const widget = this.deps.getWidget(kind);
      return widget?.enabled === true && !widget.locked;
    });
  }
  /**
   * Un-pause a no_profile kind so its head re-resolves on the next start (a Lucky write, a cooldown ending).
   * Not a lifted pause: if it pauses again at once its hold clock keeps running.
   */
  reevaluate(kind) {
    this.kinds[kind].noProfile = false;
    this.dropIdleHoldClock(kind);
    this.schedulePush(kind);
  }
  /** An unpaused kind with no live item waiting holds nothing: a later pause starts a fresh clock. */
  dropIdleHoldClock(kind) {
    const state = this.kinds[kind];
    if (this.pausedReason(kind) === null && !state.queue.hasLiveItems()) state.heldSince = null;
  }
  /** The kind's no-profile pause really lifted (game switch, Resume): held items start a fresh clock. */
  liftNoProfile(kind) {
    const state = this.kinds[kind];
    state.noProfile = false;
    if (!this.modFailing) state.heldSince = null;
  }
  /** A pause started holding the kind's live items: start the 300 s clock unless one is already running. */
  markHeld(kind) {
    const state = this.kinds[kind];
    state.heldSince ??= this.deps.now();
  }
  /**
   * Drop live items a pause has held for 300 s (only while paused: a draining queue never expires). The clock
   * stays while the pause lasts, emptied or not, so a play admitted later still expires 300 s after it arrived.
   */
  expireAll() {
    const now = this.deps.now();
    for (const kind of LUCKY_KINDS) {
      const state = this.kinds[kind];
      if (this.pausedReason(kind) === null) {
        this.dropIdleHoldClock(kind);
        continue;
      }
      if (state.heldSince === null) continue;
      const expired = state.queue.expireHeld(now, state.heldSince, LUCKY_QUEUE_ITEM_TTL_MS);
      if (expired.length > 0) {
        this.noteDrop(kind, "waited too long", expired.length);
        this.schedulePush(kind);
      }
    }
  }
  /** One timer for the next held item to expire, so a paused queue still drops its items after 300 s. */
  armExpiry() {
    if (this.expiryTimer) this.deps.clearTimer(this.expiryTimer);
    this.expiryTimer = null;
    let next = null;
    for (const kind of LUCKY_KINDS) {
      const state = this.kinds[kind];
      if (state.heldSince === null || this.pausedReason(kind) === null) continue;
      const at = state.queue.nextHeldExpiry(state.heldSince, LUCKY_QUEUE_ITEM_TTL_MS);
      if (at !== null && (next === null || at < next)) next = at;
    }
    if (next === null) return;
    const delayMs = Math.max(0, next - this.deps.now());
    this.expiryTimer = this.deps.setTimer(() => {
      this.expiryTimer = null;
      this.expireAll();
      this.armExpiry();
    }, delayMs);
  }
  /** Count a dropped play; the event log gets one aggregated line per kind per 10 s window. */
  noteDrop(kind, reason, count = 1) {
    const state = this.kinds[kind];
    state.dropped += count;
    state.pendingDrops.set(reason, (state.pendingDrops.get(reason) ?? 0) + count);
    if (!state.dropLogTimer) {
      state.dropLogTimer = this.deps.setTimer(() => this.flushDropLog(kind), LUCKY_DROP_LOG_WINDOW_MS);
    }
    this.schedulePush(kind);
  }
  flushDropLog(kind) {
    const state = this.kinds[kind];
    if (state.dropLogTimer) this.deps.clearTimer(state.dropLogTimer);
    state.dropLogTimer = null;
    for (const [reason, count] of state.pendingDrops) {
      const label = `${this.deps.text.kindName(kind)}: ${count} ${count === 1 ? "play" : "plays"} dropped, ${reason}`;
      this.deps.log("warn", "Lucky: plays dropped", { kind, reason, count });
      this.deps.eventLog("gift", label);
    }
    state.pendingDrops.clear();
  }
  logDiscarded(kind, discarded, reason) {
    if (discarded === 0) return;
    this.deps.log("info", "Lucky: queued plays discarded", { kind, reason, discarded });
    this.deps.eventLog(
      "gift",
      `${this.deps.text.kindName(kind)}: ${discarded} queued ${discarded === 1 ? "play" : "plays"} discarded`,
    );
  }
  /** Coalesced per kind (a 100-unit combo enqueues 100 items in one tick) and sent only when it changed. */
  schedulePush(kind) {
    const state = this.kinds[kind];
    if (state.pushTimer) return;
    state.pushTimer = this.deps.setTimer(() => {
      state.pushTimer = null;
      if (this.stage === null && this.startTimer !== null) return;
      const snapshot = this.getQueueState(kind);
      const serialized = JSON.stringify(snapshot);
      if (serialized === state.lastPushed) return;
      state.lastPushed = serialized;
      this.deps.pushQueueState(snapshot);
    }, 0);
  }
  idleState(kind) {
    return { kind, state: "idle", inFlight: null, queued: [], queuedTotal: 0, dropped: 0, instantBacklog: 0 };
  }
  // ─── Helpers ───────────────────────────────────────────────────────────────
  playConfig(kind, fallback) {
    return sanitizeLuckyPlayConfig((this.deps.getWidget(kind) ?? fallback)?.playConfig ?? {});
  }
  /** Plays that start before `item`: the stage, then older startable items across both kinds. */
  aheadOf(item) {
    let ahead = this.stage ? 1 : 0;
    for (const kind of LUCKY_KINDS) {
      const paused = this.pausedReason(kind) !== null;
      for (const other of this.kinds[kind].queue.items()) {
        if (other === item) break;
        if (paused && !other.manual) continue;
        if (kind === item.kind || this.isOlder(other, item)) ahead++;
      }
    }
    return ahead;
  }
  /** Items that can start next in a kind: all of them, or only manual ones while the kind is paused. */
  startable(kind) {
    const paused = this.pausedReason(kind) !== null;
    return this.kinds[kind].queue.items().filter((item) => !paused || item.manual !== null);
  }
  /** Fast mode's queue depth: plays waiting to start across both kinds (held live items do not count). */
  waitingCount() {
    return this.startable("wheel").length + this.startable("cards").length;
  }
  /**
   * The kind's waiting viewers for "Next up: Ann, Bob +4": the first distinct viewers in queue order, then how
   * many other viewers wait. A combo queues one play per unit from one viewer, who is named once.
   */
  upNextQueue(kind) {
    const seen = new Set();
    const names = [];
    let more = 0;
    for (const item of this.startable(kind)) {
      const key = item.sender.username || item.sender.nickname;
      if (seen.has(key)) continue;
      seen.add(key);
      if (names.length < LUCKY_UP_NEXT_MAX_NAMES) names.push(item.sender.nickname);
      else more++;
    }
    return { upNextNames: names, upNextMore: more };
  }
  hasTestPlay() {
    if (this.stage?.item.manual?.mode === "test") return true;
    for (const kind of LUCKY_KINDS) {
      if (this.kinds[kind].queue.items().some((item) => item.manual?.mode === "test")) return true;
    }
    return false;
  }
  hasWork() {
    return (
      this.stage !== null ||
      this.plays.size > 0 ||
      LUCKY_KINDS.some((kind) => this.kinds[kind].queue.size > 0 || this.kinds[kind].backlog.length > 0)
    );
  }
  cooldownKey(kind, gameId, entryId) {
    return `${kind}:${gameId}:${entryId}`;
  }
}

function person(item) {
  return { nickname: item.sender.nickname, source: item.source };
}
