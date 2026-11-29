import { useState, useEffect } from "react";
import { useCreateMappingShare } from "../data/mappings";
import { QuietShareSheet } from "./launcher/popups/QuietShare";
import { useQuietPopups } from "./launcher/popups/useQuietPopups";
import { useT } from "@hms/i18n/react";

export function MappingShareModal({ gameId, gameName, mappingCount, onClose }) {
  const t2 = useT();
  const createShare = useCreateMappingShare();
  const [code, setCode] = useState(null);
  const [error2, setError] = useState(null);
  const [copied, setCopied] = useState(false);
  const quietLauncher = useQuietPopups();
  useEffect(() => {
    let cancelled = false;
    window.api
      .getMappingShare(gameId)
      .then((res) => {
        if (cancelled) return undefined;
        if (res.ok && res.data) {
          setCode(res.data.code);
          return undefined;
        }
        return createShare.mutateAsync({ gameId }).then((share2) => {
          if (!cancelled) setCode(share2.code);
        });
      })
      .catch((err) => {
        if (!cancelled) setError(err instanceof Error ? err.message : t2("Failed to create share code"));
      });
    return () => {
      cancelled = true;
    };
  }, [gameId]);
  const handleCopy = async () => {
    if (!code) return;
    const res = await window.api.copyText(code);
    if (res.ok) {
      setError(null);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } else {
      setError(res.message || t2("Failed to copy code"));
    }
  };
  const handleRegenerate = async () => {
    setError(null);
    try {
      const share2 = await createShare.mutateAsync({ gameId, regenerate: true });
      setCode(share2.code);
    } catch (err) {
      setError(err instanceof Error ? err.message : t2("Failed to regenerate code"));
    }
  };
  if (quietLauncher) {
    return (
      <QuietShareSheet
        gameName={gameName}
        mappingCount={mappingCount}
        code={code}
        copied={copied}
        error={error2}
        regenerating={createShare.isPending && code !== null}
        onCopy={() => void handleCopy()}
        onRegenerate={() => void handleRegenerate()}
        onClose={onClose}
      />
    );
  }
  return (
    <div className="modal-overlay" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal-container mapping-share-modal">
        <div className="modal-header">
          <div className="modal-title">{t2("Share your setup")}</div>
          <button type="button" className="modal-close" onClick={onClose}>
            ✕
          </button>
        </div>
        <div className="modal-body">
          <div className="mapping-share-code">{code ?? "…"}</div>
          <div className="mapping-share-meta">
            {t2("Sharing {count} mappings · Updates live as you edit", { count: mappingCount })}
          </div>
          <div className="mapping-share-actions">
            <button type="button" className="btn btn--primary" onClick={handleCopy} disabled={!code}>
              {copied ? t2("Copied") : t2("Copy code")}
            </button>
            <button type="button" className="btn btn--secondary" onClick={handleRegenerate} disabled={!code}>
              {t2("Regenerate")}
            </button>
          </div>
          {error2 && <div className="mapping-share-error">{error2}</div>}
          <p className="mapping-share-note">
            {t2(
              "Anyone with this code can import your current {game} mappings at any time. Sounds aren't included. Regenerate to cut off old codes.",
              { game: gameName },
            )}
          </p>
        </div>
      </div>
    </div>
  );
}
