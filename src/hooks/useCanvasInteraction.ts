// ─────────────────────────────────────────────────────────────────────────────
// Zeal Neural — Canvas Pan / Zoom / Click Interaction Hook
// ─────────────────────────────────────────────────────────────────────────────

import { useRef, useCallback, useEffect } from 'react';
import { useCanvasStore } from '@/store/canvasStore';
import { CELL_WIDTH, CELL_BASE_HEIGHT, CELL_GAP } from '@/types/neural';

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

  // ── Wheel → zoom ─────────────────────────────────────────────────────────

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const handleWheel = (e: WheelEvent) => {
      e.preventDefault();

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
    };

    container.addEventListener('wheel', handleWheel, { passive: false });
    return () => container.removeEventListener('wheel', handleWheel);
  }, [zoom, panX, panY, setZoom, setPan, containerRef]);

  // ── Pinch → zoom (trackpad / mobile) ─────────────────────────────────────

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let lastDist = 0;

    const handleTouchStart = (e: TouchEvent) => {
      if (e.touches.length === 2) {
        const dx = e.touches[0].clientX - e.touches[1].clientX;
        const dy = e.touches[0].clientY - e.touches[1].clientY;
        lastDist = Math.hypot(dx, dy);
      }
    };

    const handleTouchMove = (e: TouchEvent) => {
      if (e.touches.length === 2) {
        e.preventDefault();
        const dx = e.touches[0].clientX - e.touches[1].clientX;
        const dy = e.touches[0].clientY - e.touches[1].clientY;
        const dist = Math.hypot(dx, dy);
        if (lastDist > 0) {
          const scale = dist / lastDist;
          setZoom(zoom * scale);
        }
        lastDist = dist;
      }
    };

    container.addEventListener('touchstart', handleTouchStart, { passive: false });
    container.addEventListener('touchmove',  handleTouchMove,  { passive: false });
    return () => {
      container.removeEventListener('touchstart', handleTouchStart);
      container.removeEventListener('touchmove',  handleTouchMove);
    };
  }, [zoom, setZoom, containerRef]);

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
      const wasPanning = isPanning.current && hasMoved.current;
      isPanning.current = false;
      e.currentTarget.style.cursor = '';

      if (wasPanning) return; // Don't trigger click if we panned

      // Left-click → find/create layer and open modal
      if (e.button === 0) {
        const { wx, wy } = screenToWorld(e.clientX, e.clientY);
        const { col, row } = worldToGrid(wx, wy);
        if (col < 0 || row < 0) return;

        const existing = getLayerAt(col, row);
        const layerId  = existing?.id ?? activateLayer(col, row);

        // Compute anchor position in screen space (center of cell)
        const container  = containerRef.current;
        const rect       = container?.getBoundingClientRect();
        if (!rect) return;
        const cellStep   = CELL_WIDTH + CELL_GAP;
        const rowStep    = CELL_BASE_HEIGHT + CELL_GAP;
        const cellLeft   = col * cellStep * zoom + panX + rect.left;
        const cellTop    = row * rowStep  * zoom + panY + rect.top;
        const anchorX    = cellLeft + (CELL_WIDTH  * zoom) / 2;
        const anchorY    = cellTop  + (CELL_BASE_HEIGHT * zoom) / 2;

        openModal(layerId, anchorX, anchorY);
        deselectAll();
      }
    },
    [screenToWorld, worldToGrid, getLayerAt, activateLayer, openModal, deselectAll, containerRef, zoom, panX, panY],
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
