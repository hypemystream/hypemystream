import { useState, useRef, useEffect, useCallback } from "react";
import { useMcRemoteLink, useResetMcRemoteLink } from "../../../data/setup";
import { QlIcon } from "../../launcher/icons";
import { QgIcon } from "../../launcher/quiet-game/QgIcons";
import { QgConfirm } from "../../launcher/quiet-game/QgPopover";
import { ReadinessView } from "../../launcher/quiet-game/readiness-view";
import { copyText } from "../../launcher/system/runtime";
import { useT } from "@hms/i18n/react";

function McRemoteReadinessView({
  link,
  loading,
  failed,
  isLive,
  copied,
  copyFailed = false,
  resetPending,
  onCopy,
  onReset,
  liveSteps,
  initialConfirm = false,
}) {
  const t2 = useT();
  const [confirmReset, setConfirmReset] = useState(initialConfirm);
  const address = link
    ? {
        key: "address",
        state: "done",
        title: t2("Your address"),
        detail: copyFailed
          ? t2("Could not copy to clipboard.")
          : isLive
            ? t2("Address hidden while you're LIVE")
            : t2("In Minecraft: Multiplayer, Add Server, then paste this address"),
        sub: (
          <span className="qg-code qg-code--address">
            {!isLive && <span className="qg-code-v">{link.address}</span>}
            <button
              type="button"
              onClick={onCopy}
              aria-label={copied ? t2("Copied!") : t2("Copy address")}
              title={copied ? t2("Copied!") : t2("Copy address")}
            >
              {copied ? <QlIcon name="check" size={15} /> : <QgIcon name="copy" size={15} />}
            </button>
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              disabled={resetPending}
              aria-label={t2("Reset address")}
              title={t2("Reset address")}
            >
              <QgIcon name="restart" size={15} />
            </button>
          </span>
        ),
      }
    : {
        key: "address",
        state: failed ? "bad" : "busy",
        title: t2("Your address"),
        detail: failed ? t2("Could not get your address. Check your connection.") : t2("Getting your address..."),
      };
  const join = link?.inGame
    ? {
        key: "join",
        state: "done",
        title: t2("In the game"),
        detail: link.minecraftName ? t2("Playing as {name}", { name: link.minecraftName }) : undefined,
      }
    : {
        key: "join",
        state: link ? "next" : "todo",
        title: t2("Join from Minecraft"),
        detail: link?.minecraftName
          ? t2("Linked to {name}. Join to play.", { name: link.minecraftName })
          : t2("The first Minecraft account to join is linked to this address"),
      };
  return (
    <>
      <ReadinessView steps={loading && !link ? [address] : [address, join, ...liveSteps]} />
      {confirmReset && (
        <QgConfirm
          title={t2("Reset your address?")}
          body={t2(
            "Your current address stops working straight away and your Minecraft account is unlinked. You'll get a new address to join with.",
          )}
          confirmLabel={t2("Reset address")}
          onConfirm={() => {
            setConfirmReset(false);
            onReset();
          }}
          onCancel={() => setConfirmReset(false)}
        />
      )}
    </>
  );
}
function useMcRemoteAddress(gameId) {
  const query = useMcRemoteLink(gameId);
  const reset = useResetMcRemoteLink();
  const [copied, setCopied] = useState(false);
  const [copyFailed, setCopyFailed] = useState(false);
  const timer = useRef(null);
  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );
  const address = query.data?.address;
  const copy = useCallback(() => {
    if (!address) return;
    void copyText(address).then((ok) => {
      setCopied(ok);
      setCopyFailed(!ok);
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => {
        setCopied(false);
        setCopyFailed(false);
      }, 1500);
    });
  }, [address]);
  return { query, reset, copied, copyFailed, copy };
}

export function McRemoteReadiness({ gameId, isLive, liveSteps }) {
  const { query, reset, copied, copyFailed, copy } = useMcRemoteAddress(gameId);
  return (
    <McRemoteReadinessView
      link={query.data ?? null}
      loading={query.isPending}
      failed={query.isError}
      isLive={isLive}
      copied={copied}
      copyFailed={copyFailed}
      resetPending={reset.isPending}
      onCopy={copy}
      onReset={() => reset.mutate(gameId)}
      liveSteps={liveSteps}
    />
  );
}
