import { useState, useRef, useEffect } from "react";

export function useMappingShare(mappings) {
  const [shareMenuOpen, setShareMenuOpen] = useState(false);
  const [shareModalOpen, setShareModalOpen] = useState(false);
  const [importModalOpen, setImportModalOpen] = useState(false);
  const isDevManifestGame = mappings.some((m2) => m2.id.startsWith("local-map-"));
  const [importedIds, setImportedIds] = useState(new Set());
  const importedFlashTimeoutRef = useRef(null);
  const handleImported = (_gameId, ids) => {
    setImportedIds(new Set(ids));
    if (importedFlashTimeoutRef.current) clearTimeout(importedFlashTimeoutRef.current);
    importedFlashTimeoutRef.current = setTimeout(() => setImportedIds(new Set()), 4000);
  };
  useEffect(() => {
    if (!shareMenuOpen) return;
    const close = (e) => {
      if (!e.target.closest(".mapping-share-dropdown")) setShareMenuOpen(false);
    };
    document.addEventListener("click", close);
    return () => document.removeEventListener("click", close);
  }, [shareMenuOpen]);
  useEffect(() => {
    return () => {
      if (importedFlashTimeoutRef.current) clearTimeout(importedFlashTimeoutRef.current);
    };
  }, []);
  return {
    isDevManifestGame,
    shareMenuOpen,
    toggleShareMenu: () => setShareMenuOpen((o) => !o),
    openShareModal: () => {
      setShareMenuOpen(false);
      setShareModalOpen(true);
    },
    openImportModal: () => {
      setShareMenuOpen(false);
      setImportModalOpen(true);
    },
    shareModalOpen,
    importModalOpen,
    closeShareModal: () => setShareModalOpen(false),
    closeImportModal: () => setImportModalOpen(false),
    importedIds,
    handleImported,
  };
}
