// ─────────────────────────────────────────────────────────────────────────────
// Elysian [modelling] — Rubber-Band Multi-Select Hook
// ─────────────────────────────────────────────────────────────────────────────

import { useRef, useState, useCallback } from 'react';
import { useCanvasStore } from '@/store/canvasStore';
import {
  CELL_WIDTH,
  CELL_BASE_HEIGHT,
  CELL_GAP,
  neuronCountToHeight,
  NeuralLayer,
} from '@/types/modelling';

export interface SelectionRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export function useSelectionBox(
  containerRef: React.RefObject<HTMLDivElement>,
  zoom: number,
  panX: number,
  panY: number,
) {
  const [selectionRect, setSelectionRect] = useState<SelectionRect | null>(null);
  const isDrawing  = useRef(false);
  const startWorld = useRef({ x: 0, y: 0 });

  const selectLayer  = useCanvasStore((s) => s.selectLayer);
  const deselectAll  = useCanvasStore((s) => s.deselectAll);
  const layers       = useCanvasStore((s) => s.layers);

  const screenToWorld = useCallback(
    (sx: number, sy: number) => {
      const rect = containerRef.current?.getBoundingClientRect();
      if (!rect) return { wx: 0, wy: 0 };
      return {
        wx: (sx - rect.left - panX) / zoom,
        wy: (sy - rect.top  - panY) / zoom,
      };
    },
    [containerRef, panX, panY, zoom],
  );

  const layerWorldRect = (l: NeuralLayer) => {
    const cellStep = CELL_WIDTH  + CELL_GAP;
    const rowStep  = CELL_BASE_HEIGHT + CELL_GAP;
    const h = l.isActive ? neuronCountToHeight(l.neurons) : CELL_BASE_HEIGHT;
    return {
      x: l.gridX * cellStep,
      y: l.gridY * rowStep,
      width:  CELL_WIDTH,
      height: h,
    };
  };

  const rectsOverlap = (
    ax: number, ay: number, aw: number, ah: number,
    bx: number, by: number, bw: number, bh: number,
  ) =>
    ax < bx + bw && ax + aw > bx && ay < by + bh && ay + ah > by;

  const onSelectionStart = useCallback(
    (e: React.MouseEvent) => {
      // Only start a selection box on plain left-click on the canvas bg (no shift/alt)
      if (e.button !== 0 || e.altKey || e.shiftKey) return false;
      // Check target is the canvas bg (not a layer cell)
      const target = e.target as HTMLElement;
      if (target.closest('[data-layer-cell]')) return false;

      isDrawing.current = true;
      const { wx, wy } = screenToWorld(e.clientX, e.clientY);
      startWorld.current = { x: wx, y: wy };
      setSelectionRect({ x: wx, y: wy, width: 0, height: 0 });
      deselectAll();
      return true;
    },
    [screenToWorld, deselectAll],
  );

  const onSelectionMove = useCallback(
    (e: React.MouseEvent) => {
      if (!isDrawing.current) return;
      const { wx, wy } = screenToWorld(e.clientX, e.clientY);
      const x = Math.min(wx, startWorld.current.x);
      const y = Math.min(wy, startWorld.current.y);
      const w = Math.abs(wx - startWorld.current.x);
      const h = Math.abs(wy - startWorld.current.y);
      setSelectionRect({ x, y, width: w, height: h });
    },
    [screenToWorld],
  );

  const onSelectionEnd = useCallback(() => {
    if (!isDrawing.current) return;
    isDrawing.current = false;

    if (selectionRect && (selectionRect.width > 8 || selectionRect.height > 8)) {
      // Find all layers whose rects overlap the selection
      const { x: sx, y: sy, width: sw, height: sh } = selectionRect;
      for (const layer of Object.values(layers)) {
        const lr = layerWorldRect(layer);
        if (rectsOverlap(sx, sy, sw, sh, lr.x, lr.y, lr.width, lr.height)) {
          selectLayer(layer.id, true);
        }
      }
    }

    setSelectionRect(null);
  }, [selectionRect, layers, selectLayer]);

  return {
    selectionRect,
    onSelectionStart,
    onSelectionMove,
    onSelectionEnd,
  };
}
