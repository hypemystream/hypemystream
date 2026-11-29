import "../../../assets/QuietSupportPage-DpyJ78wj.css";
import { useRef, useEffect, useState, useCallback, useMemo, Suspense } from "react";
import { capabilitiesForEngine } from "../../../../../shared/game-connection-types";
import { useMe } from "../../../data/auth";
import { useGames } from "../../../data/games";
import {
  ticketOpts,
  useTickets,
  useTicketUnread,
  useMarkTicketRead,
  ticketKeys,
  useTicket,
  useAddTicketMessage,
  usePickAndUploadTicketAttachment,
  useCreateTicket,
} from "../../../data/tickets";
import { notify } from "../../../lib/toast";
import { useStatusStripController } from "../../setup/StatusStrip";
import { useLiveGame } from "../LiveGameContext";
import { DISCORD_URL, GITHUB_ISSUES_URL, GITHUB_RELEASES_URL } from "../system/icons";
import {
  SupportHead,
  Doors,
  SupportFrame,
  ColumnError,
  ColumnWait,
  ClearCacheDialog,
  Welcome,
  TicketList,
  AttachmentCard,
  Composer,
  Conversation,
  NewTicketForm,
  SelfHostedHelp,
} from "./SupportParts";
import { useBugReportBridge, bugReportBridge } from "./bugReportBridge";
import { drafts, EMPTY_NEW_TICKET } from "./drafts";
import {
  retryMinutes,
  isClosed,
  sortTickets,
  defaultTicketId,
  unreadFor,
  firstNewMessageId,
  sortMessages,
  IMAGES_PER_TICKET,
  imageCount,
} from "./thread";
import { pickTicketImages, forgetTicketImages, uploadPickedTicketImage } from "./ticketImages";
import { useT, useLocale } from "@hms/i18n/react";
import { IpcError } from "@hms/query-client";
import { useQuery, QueryErrorResetBoundary, useQueryClient } from "@tanstack/react-query";
import { ErrorBoundary } from "react-error-boundary";

export const COPIED_MS = 2000;

export function SetupRunner({ game, nonce }) {
  const strip = useStatusStripController(game);
  const openRef = useRef(strip.openWizard);
  openRef.current = strip.openWizard;
  useEffect(() => {
    if (nonce > 0) openRef.current(1);
  }, [nonce]);
  return <>{strip.modals}</>;
}

export function createErrorText(err, t) {
  const code = err instanceof IpcError ? err.code : null;
  const message = err instanceof Error ? err.message : "";
  if (code === "RATE_LIMITED") {
    const minutes = retryMinutes(message);
    return minutes
      ? t("You've opened 10 tickets in the last hour. Try again in {minutes} minutes.", { minutes })
      : t("You've opened 10 tickets in the last hour. Try again a little later.");
  }
  if (code === "VALIDATION_ERROR") return t("The title can be up to 200 characters and the message up to 5000.");
  if (code === "NETWORK_ERROR" || !message) return t("Check your connection and try again.");
  return message;
}

export function QuietSupportPage({ ticketId, onOpenTicket, onBack }) {
  const t = useT();
  const locale = useLocale();
  const { liveGame } = useLiveGame();
  const { data: games } = useGames();
  const bridge = useBugReportBridge();
  const { data: me } = useMe();
  // Self-hosted: no tickets or bug reports (they need the HypeMyStream service); GitHub takes their place.
  const selfHosted = me?.user.localDevelopment === true;
  const listQuery = useQuery({ ...ticketOpts.list(), enabled: !selfHosted });
  const [composing, setComposing] = useState(() => drafts.takeCompose());
  const [draft, setDraftState] = useState(drafts.newTicket);
  const [filter, setFilter] = useState("all");
  const [fixChoice, setFixChoice] = useState(null);
  const [size, setSize] = useState({ w: "", h: "" });
  const [unsent, setUnsent] = useState(null);
  const [setupNonce, setSetupNonce] = useState(0);
  const [version, setVersion] = useState(null);
  const [copied, setCopied] = useState(null);
  const setDraft = useCallback((next) => {
    drafts.setNewTicket(next);
    setDraftState(next);
  }, []);
  const openCompose = useCallback(() => setComposing(true), []);
  useEffect(() => bugReportBridge.hideFab(), []);
  useEffect(() => bugReportBridge.setMessageTeam(openCompose), [openCompose]);
  useEffect(() => {
    let alive = true;
    window.api
      .getAppVersion()
      .then((info) => {
        if (!alive) return;
        setVersion({
          label: `v${info.version}`,
          copy: `HypeMyStream v${info.version}${info.dev ? " (dev)" : ""}`,
        });
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);
  useEffect(() => {
    if (!copied) return;
    const timer = window.setTimeout(() => setCopied(null), COPIED_MS);
    return () => window.clearTimeout(timer);
  }, [copied]);
  const copy = async (text, what) => {
    try {
      const result = await window.api.copyText(text);
      if (!result.ok) throw new Error(result.message);
      setCopied(what);
    } catch {
      notify.error(t("Couldn't copy"), { description: text });
    }
  };
  const joinDiscord = useCallback(() => {
    window.api
      .openUrl(DISCORD_URL)
      .then((result) => {
        if (!result.ok) throw new Error(result.message);
      })
      .catch(() => notify.error(t("Couldn't open Discord"), { description: DISCORD_URL }));
  }, [t]);
  const openGitHub = useCallback((url) => {
    window.api
      .openUrl(url)
      .then((result) => {
        if (!result.ok) throw new Error(result.message);
      })
      .catch(() => notify.error("Couldn't open GitHub", { description: url }));
  }, []);
  const clearCache = () => {
    const text = drafts.anyUnsent();
    if (text) {
      setUnsent(text);
      return;
    }
    void runClearCache();
  };
  const folded = size.h.includes("le836") || size.w.includes("le1280");
  const fixOpen = fixChoice ?? !folded;
  const onSize = useCallback((next) => {
    setSize((prev) => (prev.w === next.w && prev.h === next.h ? prev : next));
  }, []);
  const lastFolded = useRef(null);
  useEffect(() => {
    if (lastFolded.current !== null && lastFolded.current !== folded) setFixChoice(null);
    lastFolded.current = folded;
  }, [folded]);
  const setupGame = liveGame && capabilitiesForEngine(liveGame.engine)?.installMod ? liveGame : null;
  const posters = useMemo(() => games.map((game) => game.posterUrl).filter((src) => Boolean(src)), [games]);
  const tickets = listQuery.data;
  const shownTicket = tickets?.find((ticket) => ticket.id === ticketId) ?? null;
  const view = selfHosted
    ? "empty"
    : composing
      ? "new"
      : tickets && tickets.length === 0
        ? "empty"
        : shownTicket && isClosed(shownTicket)
          ? "closed"
          : "thread";
  const head = (
    <SupportHead
      onBack={onBack}
      version={version?.label ?? null}
      versionCopied={copied === "version"}
      onCopyVersion={() => version && void copy(version.copy, "version")}
      selfHosted={selfHosted}
    />
  );
  const guide = (
    <Doors
      posters={posters}
      composing={composing}
      bugSheetOpen={bridge.sheetOpen}
      fixOpen={fixOpen}
      onToggleFix={setFixChoice}
      setupGameName={setupGame?.name ?? null}
      discordCopied={copied === "discord"}
      onJoinDiscord={joinDiscord}
      onCopyDiscord={() => void copy(DISCORD_URL, "discord")}
      onMessageTeam={selfHosted ? () => openGitHub(GITHUB_ISSUES_URL) : openCompose}
      onReportBug={bugReportBridge.open}
      onClearCache={clearCache}
      onOpenSetup={() => {
        setFixChoice(null);
        setSetupNonce((n) => n + 1);
      }}
      selfHosted={selfHosted}
      onOpenReleases={() => openGitHub(GITHUB_RELEASES_URL)}
    />
  );
  return (
    <>
      <SupportFrame
        view={view}
        ambientArt={liveGame?.bannerUrl ?? liveGame?.posterUrl ?? null}
        head={head}
        guide={guide}
        onSize={onSize}
      >
        {selfHosted ? (
          <SelfHostedHelp onOpenIssues={() => openGitHub(GITHUB_ISSUES_URL)} onJoinDiscord={joinDiscord} />
        ) : (
          <QueryErrorResetBoundary>
            {({ reset }) => (
              <ErrorBoundary
                onReset={reset}
                fallbackRender={({ resetErrorBoundary }) => (
                  <ColumnError
                    className="qsp-tix"
                    title={t("Couldn't load your tickets")}
                    onRetry={resetErrorBoundary}
                  />
                )}
              >
                <Suspense
                  fallback={
                    <>
                      <ColumnWait className="qsp-tix" label={t("Your tickets")} />
                      <ColumnWait className="qsp-pane" label={t("Loading…")} />
                    </>
                  }
                >
                  <TicketsArea
                    ticketId={ticketId}
                    composing={composing}
                    draft={draft}
                    setDraft={setDraft}
                    filter={filter}
                    onFilter={setFilter}
                    onOpenTicket={(id) => {
                      setComposing(false);
                      onOpenTicket(id);
                    }}
                    onCompose={(prefill) => {
                      if (prefill && !drafts.hasNewTicketText()) setDraft({ ...draft, ...prefill });
                      setComposing(true);
                    }}
                    onStopComposing={() => setComposing(false)}
                    onJoinDiscord={joinDiscord}
                    liveGame={liveGame}
                    locale={locale}
                  />
                </Suspense>
              </ErrorBoundary>
            )}
          </QueryErrorResetBoundary>
        )}
      </SupportFrame>
      {unsent !== null && (
        <ClearCacheDialog unsent={unsent} onKeep={() => setUnsent(null)} onConfirm={() => void runClearCache()} />
      )}
      {setupGame && setupNonce > 0 && <SetupRunner key={setupGame.id} game={setupGame} nonce={setupNonce} />}
    </>
  );
}

export async function runClearCache() {
  try {
    await window.api.clearCache();
  } finally {
    window.location.reload();
  }
}

export function TicketsArea({
  ticketId,
  composing,
  draft,
  setDraft,
  filter,
  onFilter,
  onOpenTicket,
  onCompose,
  onStopComposing,
  onJoinDiscord,
  liveGame,
  locale,
}) {
  const t = useT();
  const qc = useQueryClient();
  const { data: tickets } = useTickets();
  const unreadQuery = useTicketUnread();
  const unread = unreadQuery.data?.unread;
  const sorted = useMemo(() => sortTickets(tickets), [tickets]);
  const shownId = ticketId ?? defaultTicketId(sorted, unread);
  const now = new Date();
  const [marker, setMarker] = useState({ id: null, count: 0 });
  if (marker.id !== shownId) {
    const ticket = sorted.find((item) => item.id === shownId);
    setMarker({ id: shownId, count: ticket ? unreadFor(ticket, unread) : 0 });
  }
  const markRead = useMarkTicketRead();
  const markRef = useRef(markRead.mutate);
  markRef.current = markRead.mutate;
  const lastMarked = useRef(new Map());
  const markNow = useCallback(
    (id) => {
      const last = lastMarked.current.get(id) ?? 0;
      if (Date.now() - last < 1500) return;
      lastMarked.current.set(id, Date.now());
      markRef.current(id, { onSuccess: () => void qc.invalidateQueries({ queryKey: ticketKeys.list() }) });
    },
    [qc],
  );
  useEffect(() => {
    if (shownId && !composing) markNow(shownId);
  }, [shownId, composing, markNow]);
  useEffect(() => {
    if (!shownId || composing) return;
    const count = unreadQuery.data?.unread?.[shownId] ?? 0;
    if (count > 0 && unreadQuery.dataUpdatedAt > (lastMarked.current.get(shownId) ?? 0)) {
      setMarker({ id: shownId, count });
      markNow(shownId);
    }
  }, [unreadQuery.data, unreadQuery.dataUpdatedAt, shownId, composing, markNow]);
  const total = unreadQuery.data?.total ?? 0;
  const lastTotal = useRef(total);
  useEffect(() => {
    if (total > lastTotal.current) void qc.invalidateQueries({ queryKey: ticketKeys.list() });
    lastTotal.current = total;
  }, [total, qc]);
  useEffect(() => {
    let last = Date.now();
    const onFocus = () => {
      if (Date.now() - last < 30000) return;
      last = Date.now();
      void qc.invalidateQueries({ queryKey: ticketKeys.unread() });
      void qc.invalidateQueries({ queryKey: ticketKeys.list() });
    };
    window.addEventListener("focus", onFocus);
    return () => window.removeEventListener("focus", onFocus);
  }, [qc]);
  const hasDraft = Boolean(draft.title.trim() || draft.body.trim());
  const draftTitle = composing || hasDraft ? draft.title.trim() || t("New message") : null;
  if (sorted.length === 0 && !composing) {
    return <Welcome onMessageTeam={() => onCompose()} demoArt={liveGame?.bannerUrl ?? null} />;
  }
  return (
    <>
      <TicketList
        tickets={sorted}
        unread={unread}
        shownId={shownId}
        filter={filter}
        onFilter={onFilter}
        onOpen={onOpenTicket}
        draftTitle={draftTitle}
        composing={composing}
        onOpenDraft={() => onCompose()}
        now={now}
        locale={locale}
      />
      {composing ? (
        <NewTicketPane
          draft={draft}
          setDraft={setDraft}
          liveGameName={liveGame?.name ?? null}
          onCancel={onStopComposing}
          onCreated={(ticket, failedImages) => {
            drafts.clearNewTicket();
            setDraft(EMPTY_NEW_TICKET);
            drafts.noteFailedUploads(ticket.id, failedImages);
            qc.setQueryData(ticketKeys.list(), (old) =>
              old ? [ticket, ...old.filter((item) => item.id !== ticket.id)] : [ticket],
            );
            onOpenTicket(ticket.id);
          }}
        />
      ) : shownId ? (
        <QueryErrorResetBoundary>
          {({ reset }) => (
            <ErrorBoundary
              onReset={reset}
              resetKeys={[shownId]}
              fallbackRender={({ resetErrorBoundary }) => (
                <ColumnError className="qsp-pane" title={t("Couldn't load this ticket")} onRetry={resetErrorBoundary} />
              )}
            >
              <Suspense fallback={<ColumnWait className="qsp-pane" label={t("Loading…")} />}>
                <TicketPane
                  key={shownId}
                  ticketId={shownId}
                  newCount={marker.id === shownId ? marker.count : 0}
                  now={now}
                  locale={locale}
                  onJoinDiscord={onJoinDiscord}
                  onCompose={onCompose}
                />
              </Suspense>
            </ErrorBoundary>
          )}
        </QueryErrorResetBoundary>
      ) : null}
    </>
  );
}

export function TicketPane({ ticketId, newCount, now, locale, onJoinDiscord, onCompose }) {
  const qc = useQueryClient();
  const { data: ticket } = useTicket(ticketId);
  const addMessage = useAddTicketMessage();
  const upload = usePickAndUploadTicketAttachment();
  const [reply, setReplyState] = useState(() => drafts.reply(ticketId));
  const [note, setNote] = useState(null);
  const [closedWhileTyping, setClosedWhileTyping] = useState(false);
  const setReply = (value) => {
    setReplyState(value);
    drafts.setReply(ticketId, value);
  };
  const firstNewId = useMemo(
    () => firstNewMessageId(sortMessages(ticket.messages), ticket.userId, newCount),
    [ticket.messages, ticket.userId, newCount],
  );
  const imagesLeft = Math.max(0, IMAGES_PER_TICKET - imageCount(ticket));
  const refresh = () => {
    void qc.invalidateQueries({ queryKey: ticketKeys.detail(ticketId) });
    void qc.invalidateQueries({ queryKey: ticketKeys.list() });
  };
  const send = async () => {
    const body = reply.trim();
    if (!body || addMessage.isPending) return;
    setNote(null);
    try {
      const updated = await addMessage.mutateAsync({ ticketId, body });
      qc.setQueryData(ticketKeys.detail(ticketId), updated);
      setReply("");
      void qc.invalidateQueries({ queryKey: ticketKeys.list() });
    } catch (err) {
      const code = err instanceof IpcError ? err.code : null;
      if (code === "TICKET_CLOSED") {
        setClosedWhileTyping(true);
        setNote({ kind: "closed" });
        refresh();
      } else if (!code || code === "NETWORK_ERROR") {
        setNote({ kind: "send-failed", detail: null });
      } else {
        setNote({ kind: "send-failed", detail: err instanceof Error ? err.message : null });
      }
    }
  };
  const attach = async () => {
    if (upload.isPending) return;
    setNote(null);
    try {
      await upload.mutateAsync(ticketId);
      void qc.invalidateQueries({ queryKey: ticketKeys.list() });
    } catch (err) {
      const code = err instanceof IpcError ? err.code : null;
      switch (code) {
        case "CANCELLED":
          return;
        case "FILE_TOO_LARGE":
          setNote({ kind: "too-large" });
          return;
        case "INVALID_TYPE":
          setNote({ kind: "bad-type" });
          return;
        case "LIMIT_REACHED":
          setNote({ kind: "images-used" });
          refresh();
          return;
        case "TICKET_CLOSED":
          setClosedWhileTyping(true);
          setNote({ kind: "closed" });
          refresh();
          return;
        case "RATE_LIMITED":
          setNote({ kind: "rate-limited" });
          return;
        default:
          setNote({
            kind: "upload-failed",
            detail: code && code !== "NETWORK_ERROR" && err instanceof Error ? err.message : null,
          });
      }
    }
  };
  const t = useT();
  const tRef = useRef(t);
  tRef.current = t;
  useEffect(() => {
    const failed = drafts.takeFailedUploads(ticketId);
    if (failed > 0) {
      setNote({
        kind: "upload-failed",
        detail: tRef.current("{count} of your screenshots didn't attach. Add them again here.", { count: failed }),
      });
    }
  }, [ticketId]);
  const closed = isClosed(ticket);
  const renderAttachment = (attachment) => (
    <AttachmentCard
      attachment={attachment}
      onOpen={(url) => {
        window.api
          .openUrl(url)
          .then((result) => {
            if (!result.ok) window.open(url, "_blank");
          })
          .catch(() => window.open(url, "_blank"));
      }}
      refreshUrl={() =>
        qc
          .fetchQuery({ ...ticketOpts.attachmentUrl(ticketId, attachment.id), staleTime: 60000 })
          .then((result) => result.fileUrl)
          .catch(() => null)
      }
    />
  );
  const composer =
    closed && !closedWhileTyping ? null : (
      <Composer
        value={reply}
        onChange={setReply}
        onSend={() => void send()}
        sending={addMessage.isPending}
        uploading={upload.isPending}
        imagesLeft={imagesLeft}
        note={note ?? (imagesLeft === 0 && !closed ? { kind: "images-used" } : null)}
        onAttach={() => void attach()}
        onRetrySend={() => void send()}
        onSendAsNew={() => {
          const body = reply;
          setReply("");
          onCompose({ title: ticket.subject, body });
        }}
        locked={closedWhileTyping}
      />
    );
  return (
    <Conversation
      ticket={ticket}
      firstNewId={firstNewId}
      newCount={newCount}
      now={now}
      locale={locale}
      composer={composer}
      onMessageAgain={() => onCompose({ title: ticket.subject })}
      onJoinDiscord={onJoinDiscord}
      renderAttachment={renderAttachment}
    />
  );
}

export function NewTicketPane({ draft, setDraft, liveGameName, onCancel, onCreated }) {
  const t = useT();
  const create = useCreateTicket();
  const [error, setError] = useState(null);
  const [imageNote, setImageNote] = useState(null);
  const [picking, setPicking] = useState(false);
  const [uploading, setUploading] = useState(null);
  const draftRef = useRef(draft);
  draftRef.current = draft;
  const addImages = async () => {
    if (picking) return;
    setPicking(true);
    setImageNote(null);
    const outcome = await pickTicketImages(draftRef.current.images.length, t);
    setPicking(false);
    if (outcome.images.length) {
      const current = draftRef.current;
      setDraft({ ...current, images: [...current.images, ...outcome.images].slice(0, IMAGES_PER_TICKET) });
    }
    setImageNote(outcome.note);
  };
  const removeImage = (token) => {
    setDraft({ ...draftRef.current, images: draftRef.current.images.filter((image) => image.token !== token) });
    setImageNote(null);
    forgetTicketImages([token]);
  };
  const send = async () => {
    const subject = draft.title.trim();
    const body = draft.body.trim();
    if (!subject || !body || create.isPending || uploading) return;
    setError(null);
    let ticket;
    try {
      ticket = await create.mutateAsync({ subject, body });
    } catch (err) {
      setError(createErrorText(err, t));
      return;
    }
    const images = draft.images;
    let failed = 0;
    if (images.length) {
      setUploading({ done: 0, total: images.length });
      for (const [i, image] of images.entries()) {
        setUploading({ done: i, total: images.length });
        if (!(await uploadPickedTicketImage(ticket.id, image.token))) failed += 1;
      }
      setUploading(null);
    }
    onCreated(ticket, failed);
  };
  return (
    <NewTicketForm
      draft={draft}
      onChange={(next) => {
        setDraft(next);
        if (error) setError(null);
      }}
      onCancel={onCancel}
      onDiscard={() => {
        forgetTicketImages(draft.images.map((image) => image.token));
        setDraft(EMPTY_NEW_TICKET);
        drafts.clearNewTicket();
        setError(null);
        setImageNote(null);
      }}
      onSend={() => void send()}
      sending={create.isPending || uploading !== null}
      uploading={uploading}
      onAddImages={() => void addImages()}
      onRemoveImage={removeImage}
      picking={picking}
      imageNote={imageNote}
      error={error}
      liveGameName={liveGameName}
      onReportBug={bugReportBridge.open}
    />
  );
}
