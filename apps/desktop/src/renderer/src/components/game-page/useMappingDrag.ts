import { useCallback, useState, useRef } from "react";
import { useReorderTriggerMappings } from "../../data/mappings";

export function useMappingDrag({ visibleMappings, gameId, platform }) {
  const { mutate: reorderMappingsMutate } = useReorderTriggerMappings();
  const commitOrder = useCallback(
    (orderedIds) => {
      reorderMappingsMutate({ gameId, platform, orderedIds });
    },
    [reorderMappingsMutate, gameId, platform],
  );
  const [mappingDragIndex, setMappingDragIndex] = useState(null);
  const [mappingDropIndex, setMappingDropIndex] = useState(null);
  const mappingDragRef = useRef({
    from: null,
    to: null,
    id: null,
    startY: 0,
  });
  const mappingDragActiveRef = useRef(false);
  const mappingDragNodeRef = useRef(null);
  const resetMappingDragVisuals = useCallback(() => {
    const row = mappingDragNodeRef.current;
    if (row) {
      row.style.opacity = "";
      row.style.transform = "";
      row.style.pointerEvents = "";
      row.style.zIndex = "";
      row.style.position = "";
    }
  }, []);
  const handleGripPointerDown = useCallback(
    (e, index) => {
      if (e.button !== 0) return;
      const row = e.currentTarget.closest("[data-mapping-drag-index]");
      if (!row) return;
      e.currentTarget.setPointerCapture(e.pointerId);
      e.preventDefault();
      mappingDragRef.current = {
        from: index,
        to: index,
        id: visibleMappings[index]?.id ?? null,
        startY: e.clientY,
      };
      mappingDragActiveRef.current = false;
      mappingDragNodeRef.current = row;
    },
    [visibleMappings],
  );
  const handleGripPointerMove = useCallback((e) => {
    const st = mappingDragRef.current;
    if (st.from === null) return;
    const dy = e.clientY - st.startY;
    const row = mappingDragNodeRef.current;
    if (!mappingDragActiveRef.current) {
      if (Math.abs(dy) < 4) return;
      mappingDragActiveRef.current = true;
      setMappingDragIndex(st.from);
      if (row) {
        row.style.pointerEvents = "none";
        row.style.opacity = "0.55";
        row.style.position = "relative";
        row.style.zIndex = "10";
      }
    }
    if (row) row.style.transform = `translateY(${dy}px)`;
    const under = document.elementFromPoint(e.clientX, e.clientY)?.closest("[data-mapping-drag-index]");
    const to2 = under ? Number(under.dataset.mappingDragIndex) : null;
    mappingDragRef.current.to = to2;
    setMappingDropIndex(to2);
  }, []);
  const handleGripPointerEnd = useCallback(
    (e, commit) => {
      const grip = e.currentTarget;
      if (grip.hasPointerCapture?.(e.pointerId)) grip.releasePointerCapture(e.pointerId);
      const { from, to: to2, id: id2 } = mappingDragRef.current;
      const wasDragging = mappingDragActiveRef.current;
      resetMappingDragVisuals();
      mappingDragActiveRef.current = false;
      mappingDragNodeRef.current = null;
      mappingDragRef.current = { from: null, to: null, id: null, startY: 0 };
      setMappingDragIndex(null);
      setMappingDropIndex(null);
      if (!commit || !wasDragging || from === null || to2 === null || from === to2) return;
      const reordered = [...visibleMappings];
      const [moved] = reordered.splice(from, 1);
      if (moved && moved.id === id2) {
        reordered.splice(to2, 0, moved);
        commitOrder(reordered.map((m2) => m2.id));
      }
    },
    [visibleMappings, commitOrder, resetMappingDragVisuals],
  );
  const moveMapping = useCallback(
    (from, to2) => {
      if (from === to2 || from < 0 || to2 < 0 || from >= visibleMappings.length || to2 >= visibleMappings.length) {
        return false;
      }
      const reordered = [...visibleMappings];
      const [moved] = reordered.splice(from, 1);
      reordered.splice(to2, 0, moved);
      commitOrder(reordered.map((m2) => m2.id));
      return true;
    },
    [visibleMappings, commitOrder],
  );
  return {
    mappingDragIndex,
    mappingDropIndex,
    handleGripPointerDown,
    handleGripPointerMove,
    handleGripPointerEnd,
    moveMapping,
  };
}
