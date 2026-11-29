import { useState, useRef, useCallback, useEffect, useMemo } from "react";
import { AuthenticatedApp } from "./AuthenticatedApp";
import { UpdateTitleBar } from "./components/UpdateTitleBar";
import { useAppStatusGate } from "./components/app-status/AppStatusGate";
import { ExpiredScreen } from "./components/launcher/entry/ExpiredScreen";
import { QuietAuthScreen } from "./components/launcher/entry/QuietAuthScreen";
import { writeShowcase, writeExample } from "./components/launcher/system/showcase";
import { authEvents } from "./data/auth-events";
import { useMe, authKeys } from "./data/auth";
import { useEntitlementHeartbeat } from "./data/entitlement-heartbeat";
import { gameKeys } from "./data/games";
import { refreshEntitlementViews } from "./data/list-cap";
import { primaryLiveIdentity } from "./data/live";
import { gameCommandKeys } from "./data/mappings";
import { paymentsKeys } from "./data/payments";
import { useSoundOverlapSettings } from "./data/sound-overlap";
import { systemOpts, systemKeys } from "./data/system";
import { playCachedAudio, getCachedAudioUrl } from "./lib/audio-cache";
import { playOnConfiguredAudioOutput } from "./lib/audio-output";
import { expireSession } from "./lib/query-client";
import { useT } from "@hms/i18n/react";
import { useQueryClient, useQuery } from "@tanstack/react-query";

const AUTH_VIEWS = new Set(["login", "signup", "forgot-password", "reset-password"]);
function isAuthView(view) {
  return AUTH_VIEWS.has(view.kind);
}
const DASHBOARD_VIEW = { kind: "dashboard" };
const selectAutoUpdateState = (s2) => s2.state;
function rememberShowcase(query) {
  const [root, part] = query.queryKey;
  const data = query.state.data;
  if (!Array.isArray(data)) return;
  if (root === gameKeys.all[0] && part === "list") writeShowcase(data);
  else if (root === gameCommandKeys.all[0] && typeof part === "string") writeExample(part, data);
}

export function App() {
  const t2 = useT();
  const qc = useQueryClient();
  const { data: me } = useMe();
  useEntitlementHeartbeat(me);
  const { data: autoUpdateState } = useQuery({ ...systemOpts.autoUpdate(), select: selectAutoUpdateState });
  const { data: soundOverlap } = useSoundOverlapSettings();
  const [view, setView] = useState({ kind: "login" });
  const [appVersion, setAppVersion] = useState(null);
  const lastAccountRef = useRef(null);
  const [expired, setExpired] = useState(null);
  const [carryEmail, setCarryEmail] = useState("");
  const [autoUpdateDismissed, setAutoUpdateDismissed] = useState(false);
  const dismissAutoUpdate = useCallback(() => setAutoUpdateDismissed(true), []);
  const soundOverlapRef = useRef(soundOverlap);
  useEffect(() => {
    soundOverlapRef.current = soundOverlap;
  }, [soundOverlap]);
  useEffect(() => {
    window.api.getAppVersion().then((info) => setAppVersion(info.dev ? t2("DEV MODE") : `v${info.version}`));
  }, [t2]);
  useEffect(() => window.api.onSessionExpired(() => expireSession()), []);
  useEffect(() => {
    return authEvents.on((e) => {
      if (e === "logout") {
        setView({ kind: "login" });
        setExpired(lastAccountRef.current);
      }
    });
  }, []);
  useEffect(() => {
    if (!me?.user) return;
    lastAccountRef.current = {
      email: me.user.email,
      handle: primaryLiveIdentity(me.liveIdentities)?.handle ?? null,
    };
  }, [me]);
  useEffect(() => {
    const cache = qc.getQueryCache();
    for (const query of cache.getAll()) rememberShowcase(query);
    return cache.subscribe((event2) => {
      if (event2.type === "updated" && event2.action.type === "success") rememberShowcase(event2.query);
    });
  }, [qc]);
  useEffect(() => {
    const active = new Map();
    const cooldownAt = new Map();
    const removeActive = (audio) => {
      active.delete(audio);
    };
    const fadeOutAndStop = (audio) => {
      const startVol = audio.volume;
      const steps = 6;
      let step = 0;
      const interval = window.setInterval(() => {
        step += 1;
        try {
          audio.volume = Math.max(0, startVol * (1 - step / steps));
        } catch {}
        if (step >= steps) {
          window.clearInterval(interval);
          try {
            audio.pause();
          } catch {}
        }
      }, 5);
    };
    const playSimple = (url, volume2) => {
      playCachedAudio(url, volume2);
    };
    const cleanup = window.api.onLivePlayAudio((data) => {
      try {
        let url;
        let volume2 = 1;
        let source = null;
        let priority2 = 50;
        if (typeof data === "string") {
          url = data;
        } else if (data && typeof data === "object" && "url" in data) {
          const obj = data;
          url = obj.url;
          volume2 = obj.volume ?? 1;
          source = obj.source ?? null;
          priority2 = obj.priority ?? 50;
        } else {
          return;
        }
        if (!url.startsWith("https://") && !url.startsWith("data:audio/") && !url.startsWith("blob:")) return;
        if (source !== "game-mapping") {
          playSimple(url, volume2);
          return;
        }
        const settings = soundOverlapRef.current;
        const mode = settings?.mode ?? "off";
        if (mode === "off") {
          playSimple(url, volume2);
          return;
        }
        if (mode === "cooldown") {
          const cooldownMs = settings?.cooldown_ms ?? 500;
          const scope = settings?.cooldown_scope ?? "category";
          const key = scope === "same-sound" ? url : "category";
          const now = Date.now();
          const last = cooldownAt.get(key) ?? 0;
          if (now - last < cooldownMs) return;
          cooldownAt.set(key, now);
          playSimple(url, volume2);
          return;
        }
        if (mode === "bouncer") {
          const max = settings?.bouncer_max ?? 3;
          const overflow = settings?.bouncer_overflow ?? "stop-oldest";
          if (active.size >= max) {
            if (overflow === "drop-new") return;
            const firstKey = active.keys().next().value;
            if (firstKey) {
              const entry2 = active.get(firstKey);
              active.delete(firstKey);
              if (entry2) fadeOutAndStop(entry2.audio);
            }
          }
          const audio = new Audio();
          const clamped2 = Math.max(0, Math.min(1, volume2));
          audio.volume = clamped2;
          const entry = { audio, nominalVolume: clamped2, priority: priority2 };
          active.set(audio, entry);
          audio.onended = () => removeActive(audio);
          audio.onerror = () => removeActive(audio);
          getCachedAudioUrl(url).then((src) => {
            audio.src = src ?? url;
            playOnConfiguredAudioOutput(audio).catch(() => removeActive(audio));
          });
          return;
        }
        if (mode === "priority") {
          const overlap = settings?.priority_overlap ?? "duck";
          const nominal = Math.max(0, Math.min(1, volume2));
          const lowerEntries = [];
          let strictlyLessThanAll = active.size > 0;
          for (const entry2 of active.values()) {
            if (priority2 > entry2.priority) lowerEntries.push(entry2);
            if (entry2.priority <= priority2) strictlyLessThanAll = false;
          }
          const audio = new Audio();
          let playVol = nominal;
          const duckLowerOnStart = lowerEntries.length > 0;
          if (!duckLowerOnStart && strictlyLessThanAll) {
            if (overlap === "skip") return;
            playVol = nominal * 0.3;
          }
          audio.volume = playVol;
          const entry = { audio, nominalVolume: nominal, priority: priority2 };
          active.set(audio, entry);
          const restoreDucked = () => {
            for (const e of lowerEntries) {
              if (!active.has(e.audio)) continue;
              try {
                e.audio.volume = e.nominalVolume;
              } catch {}
            }
          };
          audio.onended = () => {
            removeActive(audio);
            restoreDucked();
          };
          audio.onerror = () => {
            removeActive(audio);
            restoreDucked();
          };
          getCachedAudioUrl(url).then((src) => {
            if (duckLowerOnStart) {
              for (const e of lowerEntries) {
                if (!active.has(e.audio)) continue;
                try {
                  e.audio.volume = e.nominalVolume * 0.3;
                } catch {}
              }
            }
            audio.src = src ?? url;
            playOnConfiguredAudioOutput(audio).catch(() => {
              removeActive(audio);
              restoreDucked();
            });
          });
          return;
        }
      } catch {}
    });
    return cleanup;
  }, []);
  useEffect(() => {
    const setState = (next) => {
      try {
        qc.setQueryData(systemKeys.autoUpdate(), next);
      } catch {}
    };
    const safe = (fn) => (data) => {
      try {
        fn(data);
      } catch {}
    };
    const cleanups = [];
    try {
      cleanups.push(window.api.onAutoUpdateChecking(safe(() => setState({ state: "checking" }))));
      cleanups.push(
        window.api.onAutoUpdateAvailable(
          safe((data) => setState({ state: "available", info: { version: data.version } })),
        ),
      );
      cleanups.push(
        window.api.onAutoUpdateProgress(
          safe((data) => {
            const current2 = qc.getQueryData(systemKeys.autoUpdate());
            if (current2?.state === "downloading" && Math.round(current2.info.percent) === Math.round(data.percent)) {
              return;
            }
            const version =
              current2 && current2.state === "available"
                ? current2.info.version
                : current2 && current2.state === "downloading"
                  ? current2.info.version
                  : null;
            setState({ state: "downloading", info: { version, percent: data.percent } });
          }),
        ),
      );
      cleanups.push(window.api.onAutoUpdateNotAvailable(safe(() => setState({ state: "idle" }))));
      cleanups.push(
        window.api.onAutoUpdateDownloaded(
          safe((data) => setState({ state: "downloaded", info: { version: data.version } })),
        ),
      );
      cleanups.push(window.api.onAutoUpdateError(safe((data) => setState({ state: "error", message: data.message }))));
    } catch {}
    return () => {
      for (const c of cleanups) {
        try {
          c();
        } catch {}
      }
    };
  }, [qc]);
  useEffect(() => {
    const cleanup = window.api.onResetPasswordDeepLink((data) => {
      setView({ kind: "reset-password", accessToken: data.accessToken, refreshToken: data.refreshToken });
    });
    return cleanup;
  }, []);
  useEffect(() => {
    const cleanup = window.api.onImpersonateDeepLink(() => {
      qc.invalidateQueries({ queryKey: authKeys.me() });
    });
    return cleanup;
  }, [qc]);
  useEffect(() => {
    const cleanupComplete = window.api.onPaymentCompleteDeepLink(() => {
      qc.invalidateQueries({ queryKey: paymentsKeys.all });
      refreshEntitlementViews(qc);
    });
    const cleanupCancelled = window.api.onPaymentCancelledDeepLink(() => {
      qc.invalidateQueries({ queryKey: paymentsKeys.subscription() });
    });
    return () => {
      cleanupComplete();
      cleanupCancelled();
    };
  }, [qc]);
  useEffect(() => {
    if (autoUpdateState === "downloaded" || autoUpdateState === "error") {
      setAutoUpdateDismissed(false);
    }
  }, [autoUpdateState]);
  const handleAuth = (_u) => {
    setExpired(null);
    setView({ kind: "dashboard" });
  };
  const handleLogout = useCallback(async () => {
    setExpired(null);
    if (me?.user.localDevelopment) {
      setView(DASHBOARD_VIEW);
      return;
    }
    await window.api.logout();
    qc.setQueryData(authKeys.me(), null);
    qc.clear();
    setView({ kind: "login" });
  }, [me, qc]);
  const titleBar = useMemo(
    () => <UpdateTitleBar dismissed={autoUpdateDismissed} onDismiss={dismissAutoUpdate} />,
    [autoUpdateDismissed, dismissAutoUpdate],
  );
  const statusGate = useAppStatusGate(true);
  if (statusGate) return statusGate;
  if (me === null) {
    const authView = isAuthView(view) ? view : { kind: "login" };
    if (expired && authView.kind === "login") {
      return (
        <ExpiredScreen
          account={expired}
          onAuth={handleAuth}
          onNotYou={() => {
            setCarryEmail("");
            setExpired(null);
          }}
          onForgot={(email) => {
            setCarryEmail(email);
            setExpired(null);
            setView({ kind: "forgot-password" });
          }}
        />
      );
    }
    return (
      <QuietAuthScreen
        view={authView.kind}
        onNavigate={(target) => setView({ kind: target })}
        onAuth={handleAuth}
        resetTokens={
          authView.kind === "reset-password"
            ? { accessToken: authView.accessToken, refreshToken: authView.refreshToken }
            : null
        }
        initialEmail={carryEmail}
        version={appVersion}
        updateDismissed={autoUpdateDismissed}
        onDismissUpdate={dismissAutoUpdate}
      />
    );
  }
  if (!me.user.emailVerifiedAt) {
    return (
      <QuietAuthScreen
        view="verify"
        onNavigate={(target) => setView({ kind: target })}
        onAuth={handleAuth}
        verifyUser={me.user}
        onLogout={() => void handleLogout()}
        version={appVersion}
        updateDismissed={autoUpdateDismissed}
        onDismissUpdate={dismissAutoUpdate}
      />
    );
  }
  const authedView = isAuthView(view) ? DASHBOARD_VIEW : view;
  return (
    <AuthenticatedApp
      me={me}
      view={authedView}
      setView={setView}
      titleBar={titleBar}
      appVersion={appVersion}
      onLogout={handleLogout}
    />
  );
}
