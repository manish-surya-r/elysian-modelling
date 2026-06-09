// ─────────────────────────────────────────────────────────────────────────────
// Elysian [modelling] — Canvas Pan / Zoom / Click Interaction Hook
// ─────────────────────────────────────────────────────────────────────────────

import { useRef, useCallback, useEffect } from 'react';
import { useCanvasStore } from '@/store/canvasStore';
import { CELL_WIDTH, CELL_BASE_HEIGHT, CELL_GAP } from '@/types/modelling';

export interface UseCanvasInteractionOptions {
  containerRef: React.RefObject<HTMLDivElement>;
}

export function useCanvasInteraction({ containerRef }: UseCanvasInteractionOptions) {
  const setZoom    = useCanvasStore((s) => s.setZoom);
  const setPan     = useCanvasStore((s) => s.setPan);
  const zoom       = useCanvasStore((s) => s.canvasSettings.zoom);
  const panX       = useCanvasStore((s) => s.canvasSettings.panX);
  const panY       = useCanvasStore((s) => s.canvasSettings.panY);
  const openModal  = useCanvasStore((s) => s.openModal);
  const getLayerAt = useCanvasStore((s) => s.getLayerAt);
  const activateLayer = useCanvasStore((s) => s.activateLayer);
  const deselectAll   = useCanvasStore((s) => s.deselectAll);

  // Refs for pan drag tracking
  const isPanning     = useRef(false);
  const lastPointer   = useRef({ x: 0, y: 0 });
  const panStart      = useRef({ x: 0, y: 0 });
  const hasMoved      = useRef(false);

  // ── Coordinate helpers ────────────────────────────────────────────────────

  /** Convert screen (viewport) coords → world coords */
  const screenToWorld = useCallback(
    (sx: number, sy: number): { wx: number; wy: number } => {
      const container = containerRef.current;
      if (!container) return { wx: 0, wy: 0 };
      const rect = container.getBoundingClientRect();
      const wx = (sx - rect.left - panX) / zoom;
      const wy = (sy - rect.top  - panY) / zoom;
      return { wx, wy };
    },
    [panX, panY, zoom, containerRef],
  );

  /** Convert world coords → grid cell (column, row) */
  const worldToGrid = useCallback(
    (wx: number, wy: number): { col: number; row: number } => {
      const cellStep = CELL_WIDTH + CELL_GAP;
      const rowStep  = CELL_BASE_HEIGHT + CELL_GAP;
      const col = Math.floor(wx / cellStep);
      const row = Math.floor(wy / rowStep);
      return { col, row };
    },
    [],
  );

  // ── Wheel / Trackpad → pan or zoom ──────────────────────────────────────

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const handleWheel = (e: WheelEvent) => {
      e.preventDefault();

      // Ctrl key (or pinch gesture which sets ctrlKey=true) → zoom
      if (e.ctrlKey || e.metaKey) {
        const zoomDelta = e.deltaY < 0 ? 1.08 : 0.93;
        const nextZoom  = Math.min(Math.max(zoom * zoomDelta, 0.15), 3);

        // Zoom toward the cursor position
        const rect = container.getBoundingClientRect();
        const cx   = e.clientX - rect.left;
        const cy   = e.clientY - rect.top;

        const newPanX = cx - (cx - panX) * (nextZoom / zoom);
        const newPanY = cy - (cy - panY) * (nextZoom / zoom);

        setZoom(nextZoom);
        setPan(newPanX, newPanY);
      } else {
        // Two-finger swipe (or regular scroll) → pan
        // deltaMode 0 = pixels, 1 = lines (~20px), 2 = pages (~300px)
        const factor = e.deltaMode === 0 ? 1 : e.deltaMode === 1 ? 20 : 300;
        setPan(panX - e.deltaX * factor, panY - e.deltaY * factor);
      }
    };

    container.addEventListener('wheel', handleWheel, { passive: false });
    return () => container.removeEventListener('wheel', handleWheel);
  }, [zoom, panX, panY, setZoom, setPan, containerRef]);

  // ── Touch → pinch-zoom + two-finger pan ──────────────────────────────────

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let lastDist    = 0;
    let lastMidX    = 0;
    let lastMidY    = 0;
    let touchCount  = 0;

    const handleTouchStart = (e: TouchEvent) => {
      touchCount = e.touches.length;
      if (e.touches.length === 2) {
        const t0 = e.touches[0];
        const t1 = e.touches[1];
        const dx = t0.clientX - t1.clientX;
        const dy = t0.clientY - t1.clientY;
        lastDist = Math.hypot(dx, dy);
        lastMidX = (t0.clientX + t1.clientX) / 2;
        lastMidY = (t0.clientY + t1.clientY) / 2;
      }
    };

    const handleTouchMove = (e: TouchEvent) => {
      if (e.touches.length !== 2) return;
      e.preventDefault();

      const t0 = e.touches[0];
      const t1 = e.touches[1];
      const dx   = t0.clientX - t1.clientX;
      const dy   = t0.clientY - t1.clientY;
      const dist = Math.hypot(dx, dy);
      const midX = (t0.clientX + t1.clientX) / 2;
      const midY = (t0.clientY + t1.clientY) / 2;

      if (lastDist > 0) {
        const scale    = dist / lastDist;
        const nextZoom = Math.min(Math.max(zoom * scale, 0.15), 3);

        // Zoom toward the pinch midpoint
        const rect = container.getBoundingClientRect();
        const cx   = midX - rect.left;
        const cy   = midY - rect.top;
        const newPanX = cx - (cx - panX) * (nextZoom / zoom);
        const newPanY = cy - (cy - panY) * (nextZoom / zoom);
        setZoom(nextZoom);
        setPan(newPanX + (midX - lastMidX), newPanY + (midY - lastMidY));
      }

      lastDist = dist;
      lastMidX = midX;
      lastMidY = midY;
    };

    container.addEventListener('touchstart', handleTouchStart, { passive: false });
    container.addEventListener('touchmove',  handleTouchMove,  { passive: false });
    return () => {
      container.removeEventListener('touchstart', handleTouchStart);
      container.removeEventListener('touchmove',  handleTouchMove);
    };
  }, [zoom, panX, panY, setZoom, setPan, containerRef]);

  // ── Mouse drag → pan ──────────────────────────────────────────────────────

  const handleMouseDown = useCallback(
    (e: React.MouseEvent<HTMLDivElement>) => {
      // Middle-mouse or space+left = pan; right-click = pan too
      const isPanTrigger = e.button === 1 || e.button === 2 || e.altKey;
      if (!isPanTrigger && e.button !== 0) return;

      isPanning.current    = true;
      hasMoved.current     = false;
      lastPointer.current  = { x: e.clientX, y: e.clientY };
      panStart.current     = { x: panX,      y: panY      };
      e.currentTarget.style.cursor = 'grabbing';
    },
    [panX, panY],
  );

  const handleMouseMove = useCallback(
    (e: React.MouseEvent<HTMLDivElement>) => {
      if (!isPanning.current) return;
      const dx = e.clientX - lastPointer.current.x;
      const dy = e.clientY - lastPointer.current.y;
      if (Math.abs(dx) + Math.abs(dy) > 2) hasMoved.current = true;
      setPan(panX + dx, panY + dy);
      lastPointer.current = { x: e.clientX, y: e.clientY };
    },
    [panX, panY, setPan],
  );

  const handleMouseUp = useCallback(
    (e: React.MouseEvent<HTMLDivElement>) => {
      isPanning.current = false;
      e.currentTarget.style.cursor = '';
    },
    [],
  );

  const handleMouseLeave = useCallback(() => {
    isPanning.current = false;
  }, []);

  // ── Context menu suppression (we use right-click for pan) ────────────────

  const handleContextMenu = useCallback((e: React.MouseEvent) => {
    e.preventDefault();
  }, []);

  return {
    handleMouseDown,
    handleMouseMove,
    handleMouseUp,
    handleMouseLeave,
    handleContextMenu,
    screenToWorld,
    worldToGrid,
  };
}
