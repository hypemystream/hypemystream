import { useState, useRef, useMemo, useEffect, startTransition, useCallback } from "react";
import { useT } from "@hms/i18n/react";

const PROGRESSIVE_HEAD = 40;
const NO_DEFERRED_TAILS = new Set();

export function useCommandTester({ game: game2, liveGame, commands, sendGameCommand }) {
  const t2 = useT();
  const [toggledCategories, setToggledCategories] = useState(new Set());
  const [expandedCommands, setExpandedCommands] = useState(new Set());
  const [testStates, setTestStates] = useState(new Map());
  const commandFieldValuesRef = useRef({});
  const timeoutRefs = useRef(new Map());
  const [deferredTails, setDeferredTails] = useState("all");
  const hasBigCategory = useMemo(() => {
    const counts = new Map();
    for (const c of commands) {
      if (!c.enabled) continue;
      const key = c.category ?? "";
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
    return [...counts.values()].some((n) => n > PROGRESSIVE_HEAD);
  }, [commands]);
  useEffect(() => {
    if (!hasBigCategory) return;
    if (deferredTails !== "all" && deferredTails.size === 0) return;
    startTransition(() => setDeferredTails(NO_DEFERRED_TAILS));
  }, [deferredTails, hasBigCategory]);
  const toggleCategory = (key, expanding) => {
    if (expanding) setDeferredTails((prev) => (prev === "all" ? prev : new Set(prev).add(key)));
    setToggledCategories((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };
  const [toggledForGameId, setToggledForGameId] = useState(game2.id);
  if (toggledForGameId !== game2.id) {
    setToggledForGameId(game2.id);
    setToggledCategories(new Set());
    setDeferredTails("all");
  }
  useEffect(() => {
    return () => {
      for (const t22 of timeoutRefs.current.values()) clearTimeout(t22);
    };
  }, []);
  const handleTest = useCallback(
    async (cmd) => {
      setTestStates((prev) => {
        const next = new Map(prev);
        next.set(cmd.id, { loading: true, result: null });
        return next;
      });
      const existing = timeoutRefs.current.get(cmd.id);
      if (existing) clearTimeout(existing);
      let params = null;
      if (cmd.fields) {
        try {
          const raw = JSON.parse(cmd.fields);
          const fields = Array.isArray(raw) ? raw : [];
          if (fields.length > 0) {
            params = {};
            const overrides = commandFieldValuesRef.current[cmd.id];
            for (const f of fields) {
              const val = overrides?.[f.name] ?? f.defaultValue;
              if (val !== undefined && val !== "") params[f.name] = val;
            }
          }
        } catch {}
      }
      let result;
      try {
        const data = await sendGameCommand({
          engine: liveGame.engine,
          gameId: liveGame.id,
          command: cmd.code,
          params,
          webhookUrl: cmd.webhookUrl,
        });
        result =
          data.success !== false
            ? { ok: true, message: t2("Sent") }
            : { ok: false, message: data.message || t2("Command failed") };
      } catch (err) {
        result = { ok: false, message: err instanceof Error ? err.message : t2("Command failed") };
      }
      setTestStates((prev) => {
        const next = new Map(prev);
        next.set(cmd.id, { loading: false, result });
        return next;
      });
      const timer = setTimeout(() => {
        setTestStates((prev) => {
          const next = new Map(prev);
          next.delete(cmd.id);
          return next;
        });
      }, 3000);
      timeoutRefs.current.set(cmd.id, timer);
    },
    [sendGameCommand, liveGame, t2],
  );
  const handleCommandFieldChange = useCallback((cmdId, fieldName, value) => {
    const prev = commandFieldValuesRef.current[cmdId] ?? {};
    commandFieldValuesRef.current[cmdId] = { ...prev, [fieldName]: value };
  }, []);
  const handleToggleExpandedCommand = useCallback((cmdId) => {
    setExpandedCommands((prev) => {
      const next = new Set(prev);
      if (next.has(cmdId)) next.delete(cmdId);
      else next.add(cmdId);
      return next;
    });
  }, []);
  const { enabledCommands, entries, categoryCount } = useMemo(() => {
    const enabled = commands.filter((c) => c.enabled);
    const grouped = new Map();
    for (const cmd of enabled) {
      const key = cmd.category ?? "";
      if (!grouped.has(key)) grouped.set(key, []);
      grouped.get(key).push(cmd);
    }
    const all = [...grouped.entries()];
    const sortedEntries = [...all.filter(([k]) => k !== ""), ...all.filter(([k]) => k === "")];
    return {
      enabledCommands: enabled,
      entries: sortedEntries,
      categoryCount: sortedEntries.filter(([k]) => k !== "").length,
    };
  }, [commands]);
  return {
    commands,
    enabledCommands,
    entries,
    categoryCount,
    toggledCategories,
    deferredTails,
    toggleCategory,
    expandedCommands,
    testStates,
    commandFieldValuesRef,
    handleTest,
    handleCommandFieldChange,
    handleToggleExpandedCommand,
  };
}
