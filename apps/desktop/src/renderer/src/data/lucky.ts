import { useEffect, useState, useRef, useCallback, useMemo } from "react";
import { DEFAULT_LUCKY_STYLE, DEFAULT_LUCKY_PLAY_CONFIG } from "@hms/lucky";
import { unwrapIpc } from "@hms/query-client";
import { queryOptions, useQueryClient, useSuspenseQuery, useQuery, useMutation } from "@tanstack/react-query";

const luckyKeys = {
  all: ["lucky"],
  widgets: () => [...luckyKeys.all, "widgets"],
  profiles: (kind) => [...luckyKeys.all, "profiles", kind],
  profile: (kind, gameId) => [...luckyKeys.all, "profile", kind, gameId],
  triggers: (kind) => [...luckyKeys.all, "triggers", kind],
  queueState: (kind) => [...luckyKeys.all, "queue", kind],
};
const STABLE_STALE_TIME = 5 * 60000;
const LUCKY_AUTOSAVE_MS = 450;
const luckyOpts = {
  widgets: () =>
    queryOptions({
      queryKey: luckyKeys.widgets(),
      queryFn: () => window.api.getLuckyWidgets().then(unwrapIpc),
      staleTime: STABLE_STALE_TIME,
    }),
  profiles: (kind) =>
    queryOptions({
      queryKey: luckyKeys.profiles(kind),
      queryFn: () => window.api.getLuckyProfiles({ kind }).then(unwrapIpc),
      staleTime: STABLE_STALE_TIME,
    }),
  profile: (kind, gameId) =>
    queryOptions({
      queryKey: luckyKeys.profile(kind, gameId),
      queryFn: () => window.api.getLuckyProfile({ kind, gameId }).then(unwrapIpc),
      staleTime: STABLE_STALE_TIME,
    }),
  triggers: (kind) =>
    queryOptions({
      queryKey: luckyKeys.triggers(kind),
      queryFn: () => window.api.getLuckyTriggers({ kind }).then(unwrapIpc),
      staleTime: STABLE_STALE_TIME,
    }),
  queueState: (kind) =>
    queryOptions({
      queryKey: luckyKeys.queueState(kind),
      queryFn: async () => {
        const pushesBefore = queuePushes[kind];
        const snapshot = await window.api.getLuckyQueueState({ kind }).then(unwrapIpc);
        return queuePushes[kind] !== pushesBefore ? (latestQueuePush[kind] ?? snapshot) : snapshot;
      },
      // Pushes keep the cache current (LuckyQueueSync listens app-wide while the flag is on). Main only pushes on
      // change and never replays, so every mount also re-reads the snapshot: a transition sent while nothing was
      // listening can never leave the queue panel, the Test play button or the dashboard badge stale.
      staleTime: Number.POSITIVE_INFINITY,
      refetchOnMount: "always",
    }),
};
const queuePushes = { wheel: 0, cards: 0 };
const latestQueuePush = {};
function applyQueuePush(qc, state) {
  if (state.kind === "wheel" || state.kind === "cards") {
    queuePushes[state.kind] += 1;
    latestQueuePush[state.kind] = state;
  }
  qc.setQueryData(luckyKeys.queueState(state.kind), state);
}
const queueSubscriptions = new WeakMap();
function holdQueueSubscription(qc) {
  let subscription2 = queueSubscriptions.get(qc);
  if (!subscription2) {
    const unsubscribe = window.api.onLuckyQueueState((state) => applyQueuePush(qc, state));
    subscription2 = { holders: 0, unsubscribe: typeof unsubscribe === "function" ? unsubscribe : () => {} };
    queueSubscriptions.set(qc, subscription2);
  }
  subscription2.holders += 1;
  const held = subscription2;
  let released = false;
  return () => {
    if (released) return;
    released = true;
    held.holders -= 1;
    if (held.holders > 0 || queueSubscriptions.get(qc) !== held) return;
    queueSubscriptions.delete(qc);
    held.unsubscribe();
  };
}

export function useLuckyQueueSync(enabled = true) {
  const qc = useQueryClient();
  useEffect(() => (enabled ? holdQueueSubscription(qc) : undefined), [qc, enabled]);
}

const LUCKY_SOURCE_POLL_MS = 20000;
export const useLuckyWidgets = () =>
  useSuspenseQuery({ ...luckyOpts.widgets(), refetchInterval: LUCKY_SOURCE_POLL_MS });
export const useLuckyProfiles = (kind) => useSuspenseQuery(luckyOpts.profiles(kind));
export const useLuckyTriggers = (kind) => useSuspenseQuery(luckyOpts.triggers(kind));
export const useLuckyWidgetsQuery = (enabled) => useQuery({ ...luckyOpts.widgets(), enabled });
export const useLuckyTriggersQuery = (kind, enabled) => useQuery({ ...luckyOpts.triggers(kind), enabled });

export function useLuckyQueueState(kind, enabled = true) {
  const qc = useQueryClient();
  const query = useQuery({ ...luckyOpts.queueState(kind), enabled });
  useEffect(() => (enabled ? holdQueueSubscription(qc) : undefined), [qc, enabled]);
  return query;
}

function patchWidgetCache(previous, kind, update) {
  if (!previous) return previous;
  return { widgets: { ...previous.widgets, [kind]: update(previous.widgets[kind] ?? null) } };
}

export const useUpdateLuckyWidget = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input) => window.api.updateLuckyWidget(input).then(unwrapIpc),
    onMutate: async (input) => {
      await qc.cancelQueries({ queryKey: luckyKeys.widgets() });
      const previous = qc.getQueryData(luckyKeys.widgets());
      if (typeof input.enabled === "boolean") {
        const enabled = input.enabled;
        qc.setQueryData(luckyKeys.widgets(), (prev) =>
          patchWidgetCache(prev, input.kind, (current2) => (current2 ? { ...current2, enabled } : current2)),
        );
      }
      return { previous };
    },
    onSuccess: async (dto, input) => {
      await qc.cancelQueries({ queryKey: luckyKeys.widgets() });
      qc.setQueryData(luckyKeys.widgets(), (prev) =>
        patchWidgetCache(prev ?? { widgets: { wheel: null, cards: null } }, input.kind, (current2) =>
          current2
            ? { ...current2, enabled: dto.enabled, locked: dto.locked, obsUrl: dto.obsUrl, source: dto.source }
            : dto,
        ),
      );
    },
    onError: (_err, _input, ctx) => {
      if (ctx?.previous) qc.setQueryData(luckyKeys.widgets(), ctx.previous);
    },
  });
};

export const useRegenerateLuckyUrl = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (kind) => window.api.regenerateLuckyUrl({ kind }).then(unwrapIpc),
    onSuccess: (data, kind) => {
      qc.setQueryData(luckyKeys.widgets(), (prev) =>
        patchWidgetCache(prev, kind, (current2) =>
          current2 ? { ...current2, obsUrl: data.obsUrl, source: { connected: false, lastSeenAt: null } } : current2,
        ),
      );
      qc.invalidateQueries({ queryKey: luckyKeys.widgets() });
    },
  });
};

function writeProfileCache(qc, kind, profile, gameId) {
  qc.setQueryData(luckyKeys.profile(kind, gameId), profile);
  qc.setQueryData(luckyKeys.profiles(kind), (prev) => {
    if (!prev) return prev;
    const others = prev.profiles.filter((p) => p.gameId !== gameId);
    return { profiles: profile ? [...others, profile] : others };
  });
}

export const useCreateLuckyTrigger = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input) => window.api.createLuckyTrigger(input).then(unwrapIpc),
    onSuccess: (trigger2, input) => {
      qc.setQueryData(luckyKeys.triggers(input.kind), (prev) => (prev ? [...prev, trigger2] : prev));
      qc.invalidateQueries({ queryKey: luckyKeys.triggers(input.kind) });
      qc.invalidateQueries({ queryKey: luckyKeys.widgets() });
    },
  });
};

export const useUpdateLuckyTrigger = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input) => window.api.updateLuckyTrigger(input).then(unwrapIpc),
    onMutate: async (input) => {
      const key = luckyKeys.triggers(input.kind);
      await qc.cancelQueries({ queryKey: key });
      const previous = qc.getQueryData(key);
      if (previous && typeof input.patch.enabled === "boolean" && Object.keys(input.patch).length === 1) {
        const enabled = input.patch.enabled;
        qc.setQueryData(
          key,
          previous.map((t2) => (t2.id === input.triggerId ? { ...t2, enabled } : t2)),
        );
      }
      return { previous };
    },
    onSuccess: (trigger2, input) => {
      qc.setQueryData(luckyKeys.triggers(input.kind), (prev) =>
        prev?.map((t2) => (t2.id === trigger2.id ? trigger2 : t2)),
      );
    },
    onError: (_err, input, ctx) => {
      if (ctx?.previous) qc.setQueryData(luckyKeys.triggers(input.kind), ctx.previous);
    },
  });
};

export const useDeleteLuckyTrigger = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input) => window.api.deleteLuckyTrigger(input).then(unwrapIpc),
    onSuccess: (_data, input) => {
      qc.setQueryData(luckyKeys.triggers(input.kind), (prev) => prev?.filter((t2) => t2.id !== input.triggerId));
    },
  });
};

export const useLuckyPlayNow = () =>
  useMutation({
    mutationFn: (input) => window.api.luckyPlayNow(input).then(unwrapIpc),
  });

function useLuckyQueueControl(control) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: control,
    onSettled: (_data, _error, kind) => qc.invalidateQueries({ queryKey: luckyKeys.queueState(kind) }),
  });
}
export const useLuckySkipCurrent = () =>
  useLuckyQueueControl((kind) => window.api.luckySkipCurrent({ kind }).then(unwrapIpc));
export const useLuckyClearQueue = () =>
  useLuckyQueueControl((kind) => window.api.luckyClearQueue({ kind }).then(unwrapIpc));
export const useLuckyResume = () => useLuckyQueueControl((kind) => window.api.luckyResume({ kind }).then(unwrapIpc));
function stableJson(value) {
  return JSON.stringify(value);
}

export function useLuckyAutosave(server, save) {
  const serverKey = stableJson(server);
  const [draft, setDraftState] = useState(server);
  const draftKey = stableJson(draft);
  const [status, setStatus] = useState("idle");
  const [error2, setError] = useState(null);
  const serverRef = useRef(server);
  serverRef.current = server;
  const draftRef = useRef(draft);
  draftRef.current = draft;
  const draftKeyRef = useRef(draftKey);
  draftKeyRef.current = draftKey;
  const saveRef = useRef(save);
  saveRef.current = save;
  const hydratedKeyRef = useRef(serverKey);
  const sentKeyRef = useRef(serverKey);
  const chainRef = useRef(Promise.resolve());
  const inFlightRef = useRef(0);
  useEffect(() => {
    if (hydratedKeyRef.current === serverKey) return;
    hydratedKeyRef.current = serverKey;
    if (draftKeyRef.current !== sentKeyRef.current) return;
    sentKeyRef.current = serverKey;
    draftKeyRef.current = serverKey;
    setDraftState(serverRef.current);
  }, [serverKey]);
  const settleSaved = useCallback(() => setStatus((current2) => (current2 === "saving" ? "saved" : current2)), []);
  const runSave = useCallback(() => {
    const next = chainRef.current.then(async () => {
      const key = draftKeyRef.current;
      if (key === sentKeyRef.current) {
        settleSaved();
        return;
      }
      const value = draftRef.current;
      sentKeyRef.current = key;
      setStatus("saving");
      inFlightRef.current += 1;
      try {
        await saveRef.current(value);
        setError(null);
        setStatus(draftKeyRef.current === key ? "saved" : "saving");
      } catch (err) {
        if (sentKeyRef.current === key) sentKeyRef.current = "";
        setError(err instanceof Error && err.message ? err.message : null);
        setStatus("error");
      } finally {
        inFlightRef.current -= 1;
      }
    });
    chainRef.current = next;
    return next;
  }, [settleSaved]);
  useEffect(() => {
    if (draftKey === sentKeyRef.current) {
      if (inFlightRef.current === 0) settleSaved();
      return;
    }
    const timer = window.setTimeout(() => void runSave(), LUCKY_AUTOSAVE_MS);
    return () => window.clearTimeout(timer);
  }, [draftKey, runSave, settleSaved]);
  useEffect(
    () => () => {
      if (draftKeyRef.current !== sentKeyRef.current) void runSave();
    },
    [runSave],
  );
  const setDraft = useCallback((update) => {
    setDraftState((current2) => (typeof update === "function" ? update(current2) : update));
  }, []);
  return { draft, setDraft, status, error: error2, flush: runSave };
}

export function useLuckyWidgetSettings(kind, widget) {
  const qc = useQueryClient();
  const server = useMemo(
    () => ({
      style: widget?.style ?? DEFAULT_LUCKY_STYLE[kind],
      playConfig: widget?.playConfig ?? DEFAULT_LUCKY_PLAY_CONFIG,
    }),
    [kind, widget?.style, widget?.playConfig],
  );
  const save = useCallback(
    async (value) => {
      await qc.cancelQueries({ queryKey: luckyKeys.widgets() });
      const dto = await window.api
        .updateLuckyWidget({ kind, style: value.style, playConfig: value.playConfig })
        .then(unwrapIpc);
      await qc.cancelQueries({ queryKey: luckyKeys.widgets() });
      qc.setQueryData(luckyKeys.widgets(), (prev) =>
        patchWidgetCache(prev ?? { widgets: { wheel: null, cards: null } }, kind, (current2) =>
          current2 ? { ...current2, style: dto.style, playConfig: dto.playConfig, obsUrl: dto.obsUrl } : dto,
        ),
      );
    },
    [kind, qc],
  );
  return useLuckyAutosave(server, save);
}

export function useLuckyProfileDraft(kind, gameId) {
  const qc = useQueryClient();
  const { data: profile } = useSuspenseQuery(luckyOpts.profile(kind, gameId));
  const server = useMemo(() => ({ enabled: profile?.enabled ?? true, entries: profile?.entries ?? [] }), [profile]);
  const save = useCallback(
    async (value) => {
      const saved = await window.api
        .saveLuckyProfile({ kind, gameId, enabled: value.enabled, entries: value.entries })
        .then(unwrapIpc);
      writeProfileCache(qc, kind, saved, gameId);
    },
    [gameId, kind, qc],
  );
  return useLuckyAutosave(server, save);
}
