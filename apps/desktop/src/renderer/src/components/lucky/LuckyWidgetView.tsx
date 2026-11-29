import "../../assets/LuckyWidgetView-Dtdf4rNL.css";
import { useState, useTransition, useMemo, useCallback, useEffect, Suspense } from "react";
import { useGames, useUserGames } from "../../data/games";
import { useLiveStatus, useActivePlatform } from "../../data/live";
import {
  useLuckyWidgets,
  useLuckyProfiles,
  useLuckyTriggers,
  useLuckyQueueState,
  useUpdateLuckyWidget,
  useRegenerateLuckyUrl,
  useLuckyWidgetSettings,
  useLuckyProfileDraft,
} from "../../data/lucky";
import { gameCommandOpts, useGameCommands } from "../../data/mappings";
import { usePaymentsEnabled } from "../../data/payments";
import { RegenerateObsUrlModal } from "../RegenerateObsUrlModal";
import { UpgradeLockHint } from "../UpgradeLockHint";
import { QsPanelLoading } from "../launcher/system/InlineStates";
import { CheckIcon, ChevronLeftIcon, RefreshIcon } from "./LkqIcons";
import { LuckyAddEventsModal } from "./LuckyAddEventsModal";
import { LuckyBehaviourPanel } from "./LuckyBehaviourPanel";
import { LuckyCopyUrlButton, LuckyHowToLink, LuckyCopyGuide } from "./LuckyCopyGuide";
import { LuckyEntryList } from "./LuckyEntryList";
import { LuckyEntryModal } from "./LuckyEntryModal";
import { LuckyGamePicker } from "./LuckyGamePicker";
import { LuckyKindIcon } from "./LuckyKindIcon";
import { useLuckyQuiet } from "./LuckyModalFrame";
import { LuckyPreview } from "./LuckyPreview";
import { LuckyQueuePanel } from "./LuckyQueuePanel";
import { LuckyReadiness } from "./LuckyReadiness";
import { LuckyStylePanel, LuckySwitch } from "./LuckyStylePanel";
import { LuckyTriggersPanel } from "./LuckyTriggersPanel";
import {
  luckyLibraryGames,
  buildCommandIndex,
  luckyReadyCount,
  entryDisplayLabel,
  entryOdds,
  profileWarnings,
  quickStartEntries,
  resolveEntryCommand,
  isEntryEligible,
  entriesForCommands,
} from "./lucky-helpers";
import { luckyReadiness } from "./readiness";
import { useT, useLocale, useTCatalog } from "@hms/i18n/react";
import { luckySourceSize, LUCKY_MAX_ENTRIES } from "@hms/lucky";
import { useQuery } from "@tanstack/react-query";

export const KIND_TITLES = { wheel: "Lucky Wheel", cards: "Lucky Cards" };
export const isLive = (status) =>
  status?.state === "connected" || status?.state === "connecting" || status?.state === "reconnecting";

export function SaveIndicator({ status, error, quiet = false }) {
  const t = useT();
  if (status === "idle" && quiet) {
    return (
      <span className="lucky-save lucky-save--saved lkq-save-rest">
        <CheckIcon />
        {t("Saved automatically")}
      </span>
    );
  }
  if (status === "idle") return null;
  return (
    <span className={`lucky-save lucky-save--${status}`} title={status === "error" ? (error ?? undefined) : undefined}>
      {status === "saving" ? t("Saving…") : status === "saved" ? t("Saved") : t("Couldn't save")}
    </span>
  );
}

export function LuckyWidgetView({ widgetKind: kind, initialGameId, onBack, onOpenKind }) {
  const t = useT();
  const quiet = useLuckyQuiet();
  const [pane, setPane] = useState("events");
  const locale = useLocale();
  const { data: widgetsResponse } = useLuckyWidgets();
  const widget = widgetsResponse.widgets[kind] ?? null;
  const { data: games } = useGames();
  const { data: userGames } = useUserGames();
  const liveStatusQuery = useLiveStatus();
  const liveStatus = liveStatusQuery.data;
  const platform = useActivePlatform();
  const { data: profilesResponse } = useLuckyProfiles(kind);
  const { data: triggers } = useLuckyTriggers(kind);
  const { data: queue } = useLuckyQueueState(kind);
  const updateWidget = useUpdateLuckyWidget();
  const regenerate = useRegenerateLuckyUrl();
  const settings = useLuckyWidgetSettings(kind, widget);
  const [regenerateOpen, setRegenerateOpen] = useState(false);
  const [tab, setTab] = useState("style");
  const [, startGameSwitch] = useTransition();
  const libraryGames = useMemo(() => luckyLibraryGames(games, userGames), [games, userGames]);
  const gameById = useMemo(() => new Map(games.map((game2) => [game2.id, game2])), [games]);
  const gameName = useCallback((id) => gameById.get(id)?.name ?? null, [gameById]);
  const liveGameId = isLive(liveStatus) ? (liveStatus?.gameId ?? null) : null;
  const [chosenGameId, setChosenGameId] = useState(initialGameId ?? null);
  const chosenInLibrary = chosenGameId !== null && libraryGames.some((g) => g.id === chosenGameId);
  const liveInLibrary = liveGameId !== null && libraryGames.some((g) => g.id === liveGameId);
  const defaultGameId = (liveInLibrary ? liveGameId : null) ?? libraryGames[0]?.id ?? null;
  const liveKnown = !liveStatusQuery.isPending;
  useEffect(() => {
    if (chosenInLibrary || !liveKnown || defaultGameId === null) return;
    setChosenGameId((current) => (current !== chosenGameId ? current : defaultGameId));
  }, [chosenInLibrary, chosenGameId, liveKnown, defaultGameId]);
  const gameId = chosenInLibrary ? chosenGameId : defaultGameId;
  const game = gameId ? (gameById.get(gameId) ?? null) : null;
  const profileGameIds = useMemo(
    () => new Set(profilesResponse.profiles.filter((p) => p.entries.length > 0).map((p) => p.gameId)),
    [profilesResponse.profiles],
  );
  const enabled = widget?.enabled ?? false;
  const locked = widget?.locked ?? false;
  const title = t(KIND_TITLES[kind]);
  const readinessGameId = liveGameId ?? gameId;
  const readinessProfile = readinessGameId
    ? (profilesResponse.profiles.find((p) => p.gameId === readinessGameId) ?? null)
    : null;
  const { data: readinessCommands } = useQuery({
    ...gameCommandOpts.list(readinessGameId ?? ""),
    enabled: readinessGameId !== null,
  });
  const readinessIndex = useMemo(
    () => (readinessCommands ? buildCommandIndex(readinessCommands) : null),
    [readinessCommands],
  );
  const planNamed = usePaymentsEnabled();
  const readiness = luckyReadiness({
    t,
    locale,
    liveStatus,
    gameName,
    profileGameId: readinessGameId,
    profile: readinessProfile ? { ready: luckyReadyCount(readinessProfile, readinessIndex) } : null,
    triggers,
    platform,
    widget,
    queue,
    planNamed,
  });
  const ensureObsUrl = async () => {
    if (widget?.obsUrl) return widget.obsUrl;
    const created = await updateWidget.mutateAsync({ kind });
    return created.obsUrl;
  };
  const [guide, setGuide] = useState(null);
  const sizeHint = t(
    "Recommended browser source size: {width} × {height}",
    luckySourceSize(settings.draft.style.design),
  );
  const workspace = (
    <Suspense fallback={<WorkspaceSkeleton quiet={quiet} />}>
      {gameId && game ? (
        <ProfileWorkspace
          key={`${kind}:${gameId}`}
          kind={kind}
          game={game}
          libraryGames={libraryGames}
          onGameChange={(id) => startGameSwitch(() => setChosenGameId(id))}
          liveGameId={liveGameId}
          liveGameName={liveGameId ? gameName(liveGameId) : null}
          profileGameIds={profileGameIds}
          liveStatus={liveStatus}
          platform={platform}
          style={settings.draft.style}
          playConfig={settings.draft.playConfig}
          onStyle={(patch) => settings.setDraft((d) => ({ ...d, style: { ...d.style, ...patch } }))}
          onPlayConfig={(patch) => settings.setDraft((d) => ({ ...d, playConfig: { ...d.playConfig, ...patch } }))}
          flushSettings={settings.flush}
          locked={locked}
          tab={tab}
          onTab={setTab}
          quiet={quiet}
          pane={pane}
          onPane={setPane}
        />
      ) : (
        <NoGameWorkspace
          kind={kind}
          liveStatus={liveStatus}
          platform={platform}
          style={settings.draft.style}
          playConfig={settings.draft.playConfig}
          onStyle={(patch) => settings.setDraft((d) => ({ ...d, style: { ...d.style, ...patch } }))}
          onPlayConfig={(patch) => settings.setDraft((d) => ({ ...d, playConfig: { ...d.playConfig, ...patch } }))}
          locked={locked}
          tab={tab}
          onTab={setTab}
          quiet={quiet}
          pane={pane}
          onPane={setPane}
        />
      )}
    </Suspense>
  );
  const regenerateModal = regenerateOpen && widget && (
    <RegenerateObsUrlModal
      message={t(
        "This creates a new OBS URL for {name}. The old URL stops working right away, so replace it in every OBS browser source.",
        { name: title },
      )}
      onConfirm={() => regenerate.mutateAsync(kind)}
      onClose={() => setRegenerateOpen(false)}
    />
  );
  {
    const backdrop = game?.bannerUrl ?? game?.posterUrl ?? null;
    return (
      <div className="lucky-page lkq" data-kind={kind} data-pane={pane}>
        {backdrop && (
          <div className="lkq-ambient" aria-hidden="true">
            <img src={backdrop} alt="" draggable={false} />
          </div>
        )}
        <div className="lkq-studio">
          <header className="lkq-head">
            {onBack && (
              <button type="button" className="lkq-back" onClick={onBack}>
                <ChevronLeftIcon />
                {t("Play")}
              </button>
            )}
            <span className={`lkq-emblem lkq-emblem--${kind}`} aria-hidden="true">
              <LuckyKindIcon kind={kind} />
            </span>
            <h1 className="lkq-title">{title}</h1>
            {onOpenKind && (
              <div className="lkq-kinds" role="tablist" aria-label={`${t("Lucky Wheel")} / ${t("Lucky Cards")}`}>
                {["wheel", "cards"].map((item) => (
                  <button
                    key={item}
                    type="button"
                    role="tab"
                    aria-selected={item === kind}
                    className="lkq-kind"
                    onClick={() => {
                      if (item !== kind) onOpenKind(item);
                    }}
                  >
                    <LuckyKindIcon kind={item} />
                    {t(KIND_TITLES[item])}
                  </button>
                ))}
              </div>
            )}
            <span className="lkq-sub">
              {kind === "wheel"
                ? t("Viewers spin a wheel of your game's events. The event fires when it lands.")
                : t("Viewers draw a card from your game's events. The event fires when it is revealed.")}
            </span>
            <span className="lkq-sp" />
            <SaveIndicator status={settings.status} error={settings.error} quiet />
            <div className={`lkq-onoff${enabled ? "" : " is-off"}`}>
              <span className={`lkq-dot${enabled ? " is-on" : ""}`} aria-hidden="true" />
              <span className="lkq-onoff-l">{enabled ? t("Enabled") : t("Disabled")}</span>
              <button
                type="button"
                role="switch"
                className="lkq-tg"
                aria-checked={enabled}
                aria-label={
                  enabled
                    ? kind === "wheel"
                      ? t("Disable Lucky Wheel")
                      : t("Disable Lucky Cards")
                    : kind === "wheel"
                      ? t("Enable Lucky Wheel")
                      : t("Enable Lucky Cards")
                }
                disabled={updateWidget.isPending}
                onClick={() => updateWidget.mutate({ kind, enabled: !enabled })}
              />
            </div>
            <LuckyCopyUrlButton
              url={ensureObsUrl}
              className="lkq-btn lkq-btn--sec"
              title={sizeHint}
              onOpenGuide={(copied) => setGuide({ copied })}
            />
            <button
              type="button"
              className="lkq-iconbtn"
              onClick={() => setRegenerateOpen(true)}
              disabled={!widget || regenerate.isPending}
              title={t("Create a new OBS URL.")}
              aria-label={t("Regenerate URL")}
            >
              <RefreshIcon />
            </button>
          </header>
          <div className="lkq-band">
            <LuckyReadiness items={readiness} />
            <span className="lkq-band-sp" />
            <span className="lkq-band-hint">
              {sizeHint}
              <span className="lkq-band-hint2">
                {" · "}
                {t("Keep it clear of your banner strip and alerts.")}
              </span>
            </span>
            <LuckyHowToLink className="lkq-band-how" onOpen={() => setGuide({ copied: false })} />
            {locked && <UpgradeLockHint />}
          </div>
          {workspace}
        </div>
        {regenerateModal}
        {guide && (
          <LuckyCopyGuide
            kind={kind}
            design={settings.draft.style.design}
            url={ensureObsUrl}
            copied={guide.copied}
            onClose={() => setGuide(null)}
          />
        )}
      </div>
    );
  }
}

export function WorkspaceSkeleton({ quiet = false }) {
  if (quiet) {
    return (
      <div className="lucky-grid lkq-grid lkq-grid--loading">
        <div className="lucky-panel lucky-panel--profile">
          <QsPanelLoading rows={5} />
        </div>
        <div className="lucky-panel lucky-panel--preview" aria-hidden="true" />
        <div className="lucky-panel lucky-panel--settings" aria-hidden="true" />
      </div>
    );
  }
  return (
    <div className="lucky-grid lucky-grid--loading" aria-hidden="true">
      <div className="lucky-panel" />
      <div className="lucky-panel" />
      <div className="lucky-panel" />
    </div>
  );
}

export const SETTINGS_TABS = [
  { id: "style", label: "Style" },
  { id: "triggers", label: "Triggers" },
  { id: "behaviour", label: "Behaviour" },
];

export function QuietSideTabs({ tab, onTab, pane, onPane, count }) {
  const t = useT();
  return (
    <div className="lkq-sidetabs" role="tablist" aria-label={`${t("Events")} / ${t("Settings")}`}>
      <button type="button" role="tab" aria-selected={pane === "events"} onClick={() => onPane("events")}>
        {t("Events")}
        {count && <span className="lkq-count ql-num">{count}</span>}
      </button>
      {SETTINGS_TABS.map((item) => (
        <button
          key={item.id}
          type="button"
          role="tab"
          aria-selected={pane === "settings" && tab === item.id}
          onClick={() => {
            onPane("settings");
            onTab(item.id);
          }}
        >
          {t(item.label)}
        </button>
      ))}
    </div>
  );
}

export function SettingsPanel({
  kind,
  platform,
  style,
  playConfig,
  onStyle,
  onPlayConfig,
  gameId,
  gameName,
  tab,
  onTab,
}) {
  const t = useT();
  return (
    <section className="lucky-panel lucky-panel--settings" aria-label={t("Settings")}>
      <div className="lucky-panel__head">
        <div className="lucky-tabs lucky-tabs--panel" role="tablist" aria-label={t("Settings")}>
          {SETTINGS_TABS.map((item) => (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={tab === item.id}
              className={`lucky-tab${tab === item.id ? " lucky-tab--active" : ""}`}
              onClick={() => onTab(item.id)}
            >
              {t(item.label)}
            </button>
          ))}
        </div>
      </div>
      <div className="lucky-panel__body">
        {tab === "style" && <LuckyStylePanel kind={kind} style={style} onChange={onStyle} />}
        {tab === "behaviour" && <LuckyBehaviourPanel config={playConfig} onChange={onPlayConfig} />}
        {tab === "triggers" && (
          <Suspense fallback={<div className="lucky-empty-note">{t("Loading…")}</div>}>
            <LuckyTriggersPanel kind={kind} platform={platform} gameId={gameId} gameName={gameName} />
            {platform === "tiktok" && (
              <p className="lucky-field__hint lucky-shop-note">
                {t("TikTok Shop sellers: don't run Lucky during shoppable LIVEs.")}
              </p>
            )}
          </Suspense>
        )}
      </div>
    </section>
  );
}

export function NoGameWorkspace(props) {
  const t = useT();
  const { quiet = false } = props;
  return (
    <div className={quiet ? "lucky-grid lkq-grid" : "lucky-grid"}>
      {quiet && props.pane && props.onPane && (
        <QuietSideTabs tab={props.tab} onTab={props.onTab} pane={props.pane} onPane={props.onPane} count={null} />
      )}
      <section className="lucky-panel lucky-panel--profile" aria-label={t("Events")}>
        <div className="lucky-panel__head">
          <h2 className="lucky-section-title">{t("Events")}</h2>
        </div>
        <div className="lucky-panel__body">
          <p className="lucky-empty-note">{t("Add a supported game to your library to build a profile.")}</p>
        </div>
      </section>
      <section className="lucky-panel lucky-panel--preview" aria-label={t("Preview")}>
        <LuckyPreview
          kind={props.kind}
          gameId={null}
          gameName=""
          items={[]}
          style={props.style}
          playConfig={props.playConfig}
          liveStatus={props.liveStatus}
          liveGameName={null}
          locked={props.locked}
          beforePlayNow={async () => {}}
          quiet={quiet}
        />
        <LuckyQueuePanel kind={props.kind} />
      </section>
      <SettingsPanel {...props} gameId={null} gameName="" />
    </div>
  );
}

export function ProfileWorkspace(props) {
  const { kind, game, style, quiet = false } = props;
  const t = useT();
  const tCatalog = useTCatalog();
  const { data: commands } = useGameCommands(game.id);
  const profile = useLuckyProfileDraft(kind, game.id);
  const setProfileDraft = profile.setDraft;
  const { entries, enabled: profileEnabled } = profile.draft;
  const index = useMemo(() => buildCommandIndex(commands), [commands]);
  const [modal, setModal] = useState(null);
  const [addOpen, setAddOpen] = useState(false);
  const label = useCallback((entry) => entryDisplayLabel(entry, index, tCatalog), [index, tCatalog]);
  const setEntries = useCallback(
    (next) => setProfileDraft((draft) => ({ ...draft, entries: next })),
    [setProfileDraft],
  );
  const odds = useMemo(() => entryOdds(entries, index), [entries, index]);
  const warnings = profileWarnings({ kind, entries, index, showOdds: style.showOdds, label });
  const quickStart = useMemo(() => quickStartEntries(kind, commands), [kind, commands]);
  const toPreviewItem = useCallback(
    (entry) => {
      const command = entry.type === "command" ? resolveEntryCommand(entry, index) : null;
      return { id: entry.id, label: label(entry), weight: entry.weight, imageUrl: command?.bannerImageUrl ?? null };
    },
    [index, label],
  );
  const previewItems = useMemo(
    () => entries.filter((entry) => isEntryEligible(entry, index)).map(toPreviewItem),
    [entries, index, toPreviewItem],
  );
  const sampleItems = useMemo(() => quickStart.map(toPreviewItem), [quickStart, toPreviewItem]);
  const saveEntry = (entry) => {
    setEntries(
      entries.some((e) => e.id === entry.id)
        ? entries.map((e) => (e.id === entry.id ? entry : e))
        : [...entries, entry].slice(0, LUCKY_MAX_ENTRIES[kind]),
    );
    setModal(null);
  };
  const flushAll = async () => {
    await Promise.all([profile.flush(), props.flushSettings()]);
  };
  return (
    <div className={quiet ? "lucky-grid lkq-grid" : "lucky-grid"}>
      {quiet && props.pane && props.onPane && (
        <QuietSideTabs
          tab={props.tab}
          onTab={props.onTab}
          pane={props.pane}
          onPane={props.onPane}
          count={`${entries.length}/${LUCKY_MAX_ENTRIES[kind]}`}
        />
      )}
      <section className="lucky-panel lucky-panel--profile" aria-label={t("Events")}>
        <div className="lucky-panel__head">
          <h2 className="lucky-section-title">
            {t("Events")}{" "}
            <span className="lucky-count" title={t("Events in this profile")}>
              {entries.length}/{LUCKY_MAX_ENTRIES[kind]}
            </span>
          </h2>
          <SaveIndicator status={profile.status} error={profile.error} />
          <span className="quiet-status-text">{profileEnabled ? t("Enabled") : t("Disabled")}</span>
          <LuckySwitch
            checked={profileEnabled}
            onChange={(next) => setProfileDraft((draft) => ({ ...draft, enabled: next }))}
            label={t("Use these events for {game}", { game: game.name })}
          />
        </div>
        <div className="lucky-panel__body lucky-panel__body--profile">
          <LuckyGamePicker
            games={props.libraryGames}
            value={game.id}
            onChange={props.onGameChange}
            liveGameId={props.liveGameId}
            profileGameIds={props.profileGameIds}
          />
          {!profileEnabled && (
            <p className="lucky-callout lucky-callout--warn">
              {t("These events are switched off: plays wait while you're live on {game}.", { game: game.name })}
            </p>
          )}
          <LuckyEntryList
            kind={kind}
            entries={entries}
            onChange={setEntries}
            index={index}
            label={label}
            warnings={warnings}
            onEdit={(id) => {
              const entry = entries.find((e) => e.id === id);
              if (entry) setModal({ type: "edit", entry });
            }}
            onAddEvents={() => setAddOpen(true)}
            onAddChallenge={() => setModal({ type: "new-challenge" })}
            onQuickStart={() => setEntries(quickStart)}
            canQuickStart={quickStart.length > 0}
          />
        </div>
      </section>
      <section className="lucky-panel lucky-panel--preview" aria-label={t("Preview")}>
        <LuckyPreview
          kind={kind}
          gameId={game.id}
          gameName={game.name}
          items={previewItems}
          sampleItems={sampleItems}
          style={style}
          playConfig={props.playConfig}
          liveStatus={props.liveStatus}
          liveGameName={props.liveGameName}
          locked={props.locked}
          beforePlayNow={flushAll}
          quiet={quiet}
        />
        <LuckyQueuePanel kind={kind} />
      </section>
      <SettingsPanel {...props} gameId={game.id} gameName={game.name} />
      {modal && (
        <LuckyEntryModal
          mode={modal}
          gameId={game.id}
          commands={commands}
          index={index}
          design={style.design}
          fraction={modal.type === "edit" ? odds.get(modal.entry.id) : undefined}
          isRoblox={game.engine === "roblox"}
          onSave={saveEntry}
          onClose={() => setModal(null)}
        />
      )}
      {addOpen && (
        <LuckyAddEventsModal
          gameName={game.name}
          commands={commands}
          existingCodes={new Set(entries.flatMap((entry) => (entry.type === "command" ? [entry.commandCode] : [])))}
          room={Math.max(0, LUCKY_MAX_ENTRIES[kind] - entries.length)}
          onAdd={(picked) => {
            setEntries([...entries, ...entriesForCommands(kind, entries, picked)]);
            setAddOpen(false);
          }}
          onClose={() => setAddOpen(false)}
        />
      )}
    </div>
  );
}
