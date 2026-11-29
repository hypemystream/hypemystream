import { useState, useRef, useEffect, useCallback } from "react";
import { withFirstWriteDefaults } from "./mute-model";
import { mergeMuteWheelConfig } from "@hms/api-contract";
import { unwrapIpc } from "@hms/query-client";
import { queryOptions, useQuery, useQueryClient, useMutation } from "@tanstack/react-query";

const muteWheelKeys = {
  all: ["mute-wheel"],
  config: () => [...muteWheelKeys.all, "config"],
};
const MUTE_AUTOSAVE_MS = 450;
const muteWheelOpts = {
  config: () =>
    queryOptions({
      queryKey: muteWheelKeys.config(),
      queryFn: () => window.api.getMuteWheel().then(unwrapIpc),
      staleTime: 5 * 60000,
      retry: 1,
    }),
};

export function useMuteWheelQuery(enabled = true) {
  return useQuery({ ...muteWheelOpts.config(), enabled });
}

export function useUpdateMuteWheel() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input) => window.api.updateMuteWheel(input).then(unwrapIpc),
    onSuccess: (dto) => qc.setQueryData(muteWheelKeys.config(), dto),
  });
}

export function useRegenerateMuteWheelUrl() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => window.api.regenerateMuteWheelUrl().then(unwrapIpc),
    onSuccess: (dto) => qc.setQueryData(muteWheelKeys.config(), dto),
  });
}

export function useMuteWheelDraft(dto, words, save) {
  const [draft, setDraft] = useState(dto?.config ?? null);
  const [status, setStatus] = useState("idle");
  const pending = useRef({});
  const timer = useRef(null);
  const dtoRef = useRef(dto);
  dtoRef.current = dto;
  const draftRef = useRef(draft);
  draftRef.current = draft;
  const wordsRef = useRef(words);
  wordsRef.current = words;
  const saveRef = useRef(save);
  saveRef.current = save;
  useEffect(() => {
    if (!dto) return;
    if (Object.keys(pending.current).length === 0 && timer.current === null) setDraft(dto.config);
  }, [dto]);
  const flush = useCallback(async () => {
    if (timer.current !== null) {
      clearTimeout(timer.current);
      timer.current = null;
    }
    const patch = pending.current;
    const current2 = dtoRef.current;
    const local = draftRef.current;
    if (!current2 || !local) return null;
    if (Object.keys(patch).length === 0 && current2.exists) return current2;
    pending.current = {};
    setStatus("saving");
    try {
      const input = withFirstWriteDefaults({ config: patch }, current2.exists, local, wordsRef.current);
      const next = await saveRef.current(input);
      setStatus("saved");
      return next;
    } catch {
      pending.current = { ...patch, ...pending.current };
      setStatus("error");
      return null;
    }
  }, []);
  const edit = useCallback(
    (patch) => {
      setDraft((prev) => (prev ? mergeMuteWheelConfig(prev, patch) : prev));
      const before = pending.current;
      pending.current = {
        ...before,
        ...patch,
        ...(patch.style
          ? {
              style: {
                ...before.style,
                ...patch.style,
                ...(patch.style.colors ? { colors: { ...before.style?.colors, ...patch.style.colors } } : {}),
                ...(patch.style.text ? { text: { ...before.style?.text, ...patch.style.text } } : {}),
              },
            }
          : {}),
        ...(patch.play
          ? {
              play: {
                ...before.play,
                ...patch.play,
                ...(patch.play.sound ? { sound: { ...before.play?.sound, ...patch.play.sound } } : {}),
              },
            }
          : {}),
      };
      if (timer.current !== null) clearTimeout(timer.current);
      timer.current = setTimeout(() => {
        timer.current = null;
        void flush();
      }, MUTE_AUTOSAVE_MS);
    },
    [flush],
  );
  useEffect(
    () => () => {
      if (timer.current !== null) void flush();
    },
    [flush],
  );
  return { config: draft ?? dto?.config ?? null, edit, flush, status };
}

export function useMuteWheelLiveState() {
  const [state, setState] = useState(null);
  useEffect(() => {
    let alive = true;
    window.api
      .getMuteWheelState()
      .then((result) => {
        if (alive && result.ok) setState(result.data);
      })
      .catch(() => {});
    const off = window.api.onMuteWheelState((next) => {
      if (alive) setState(next);
    });
    return () => {
      alive = false;
      off();
    };
  }, []);
  return state;
}

export async function controlMuteWheel(input) {
  try {
    const result = await window.api.muteWheelControl(input);
    return result.ok;
  } catch {
    return false;
  }
}

export function useMuteWheelLiveFrame(enabled) {
  const [held, setHeld] = useState(null);
  useEffect(() => {
    if (!enabled) {
      setHeld(null);
      return;
    }
    return window.api.onMuteWheelFrame((frame) => setHeld({ frame, receivedAt: performance.now() }));
  }, [enabled]);
  return held;
}

export async function sendMuteWheelTestFrame(frame) {
  try {
    const result = await window.api.muteWheelTestFrame(frame);
    return result.ok ? result.data.status : null;
  } catch {
    return null;
  }
}
