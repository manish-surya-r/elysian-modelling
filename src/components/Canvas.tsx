// ─────────────────────────────────────────────────────────────────────────────
// Zeal Neural — Main Canvas Component
// ─────────────────────────────────────────────────────────────────────────────

import React, { useRef, useMemo, useCallback, useState } from 'react';
import { useCanvasStore, selectThemeColors } from '@/store/canvasStore';
import { useCanvasInteraction } from '@/hooks/useCanvasInteraction';
import { useSelectionBox } from '@/hooks/useSelectionBox';
import {
  GRID_COLS,
  GRID_ROWS,
  CELL_WIDTH,
  CELL_BASE_HEIGHT,
  CELL_GAP,
  CELL_MAX_HEIGHT,
  NeuralLayer,
  Connection,
} from '@/types/neural';
import { LayerCell }             from './LayerCell';
import { LayerModal }            from './LayerModal';
import { ConnectionLayer }       from './ConnectionLayer';
import { PipelineBoundsOverlay } from './PipelineBoundsOverlay';
import { GlobalParamsPanel }     from './GlobalParamsPanel';

// ── Grid background SVG pattern ───────────────────────────────────────────────

function GridPattern({ gridColor }: { gridColor: string }) {
  const cellStep = CELL_WIDTH  + CELL_GAP;
  const rowStep  = CELL_BASE_HEIGHT + CELL_GAP;
  const totalW   = GRID_COLS * cellStep;
  const totalH   = GRID_ROWS * rowStep + CELL_MAX_HEIGHT;

  return (
    <svg
      className="absolute inset-0 pointer-events-none"
      width={totalW}
      height={totalH}
      style={{ opacity: 0.35 }}
    >
      <defs>
        <pattern id="cell-grid" x="0" y="0" width={cellStep} height={rowStep} patternUnits="userSpaceOnUse">
          <rect x="0" y="0" width={CELL_WIDTH} height={CELL_BASE_HEIGHT}
            fill="none" stroke={gridColor} strokeWidth="0.5" rx="6" />
        </pattern>
        <pattern id="dot-grid" x="0" y="0" width={cellStep} height={rowStep} patternUnits="userSpaceOnUse">
          <circle cx="1" cy="1" r="1" fill={gridColor} />
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill="url(#cell-grid)" />
      <rect width="100%" height="100%" fill="url(#dot-grid)" />
    </svg>
  );
}

// ── Inactive slot placeholder ─────────────────────────────────────────────────

function InactiveSlot({
  col, row, cellColor, borderColor, onActivate,
}: {
  col: number; row: number; cellColor: string; borderColor: string;
  onActivate: (col: number, row: number) => void;
}) {
  const cellStep = CELL_WIDTH  + CELL_GAP;
  const rowStep  = CELL_BASE_HEIGHT + CELL_GAP;
  return (
    <div
      data-inactive-slot
      className="absolute rounded-lg transition-all duration-150 group cursor-pointer"
      style={{
        left:      col * cellStep,
        top:       row * rowStep,
        width:     CELL_WIDTH,
        height:    CELL_BASE_HEIGHT,
        background: cellColor,
        border:    `1px solid ${borderColor}`,
        opacity:   0.4,
      }}
      onClick={(e) => { e.stopPropagation(); onActivate(col, row); }}
    >
      <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity duration-150">
        <span className="text-xs font-mono select-none" style={{ color: '#6c63ff88', letterSpacing: '0.1em' }}>
          + layer
        </span>
      </div>
    </div>
  );
}

// ── Rubber-band selection SVG overlay ────────────────────────────────────────

function SelectionRectOverlay({
  x, y, width, height,
}: { x: number; y: number; width: number; height: number }) {
  if (width < 4 && height < 4) return null;
  return (
    <svg className="absolute inset-0 pointer-events-none" style={{ overflow: 'visible', zIndex: 20 }}>
      <rect
        x={x} y={y} width={width} height={height}
        fill="#6c63ff11"
        stroke="#6c63ff"
        strokeWidth={1.5}
        strokeDasharray="6 3"
        rx={4}
      />
    </svg>
  );
}

// ── Main Canvas ───────────────────────────────────────────────────────────────

export function Canvas() {
  const containerRef = useRef<HTMLDivElement>(null);

  const layers          = useCanvasStore((s) => s.layers);
  const connections     = useCanvasStore((s) => s.getConnections());
  const canvasSettings  = useCanvasStore((s) => s.canvasSettings);
  const modal           = useCanvasStore((s) => s.modal);
  const activePipelineId = useCanvasStore((s) => s.activePipelineId);
  const pipelines       = useCanvasStore((s) => s.pipelines);
  const activateLayer   = useCanvasStore((s) => s.activateLayer);
  const openModal       = useCanvasStore((s) => s.openModal);
  const closeModal      = useCanvasStore((s) => s.closeModal);
  const deselectAll     = useCanvasStore((s) => s.deselectAll);

  const { zoom, panX, panY, theme, backgroundColorOverride, showGrid } = canvasSettings;

  const themeColors = useMemo(() => selectThemeColors(theme), [theme]);
  const bgColor     = backgroundColorOverride ?? themeColors.bg;

  // ── Global params panel state ─────────────────────────────────────────────
  const [globalPanelId, setGlobalPanelId] = useState<string | null>(null);

  // ── Canvas interaction (pan / zoom / click) ───────────────────────────────
  const {
    handleMouseDown,
    handleMouseMove,
    handleMouseUp,
    handleMouseLeave,
    handleContextMenu,
  } = useCanvasInteraction({ containerRef });

  // ── Rubber-band selection ─────────────────────────────────────────────────
  const {
    selectionRect,
    onSelectionStart,
    onSelectionMove,
    onSelectionEnd,
  } = useSelectionBox(containerRef, zoom, panX, panY);

  // ── Composed mouse handlers ───────────────────────────────────────────────

  const onMouseDown = useCallback(
    (e: React.MouseEvent<HTMLDivElement>) => {
      // Try selection box first; if not triggered, hand to pan/zoom
      const didStart = onSelectionStart(e);
      if (!didStart) handleMouseDown(e);
    },
    [onSelectionStart, handleMouseDown],
  );

  const onMouseMove = useCallback(
    (e: React.MouseEvent<HTMLDivElement>) => {
      onSelectionMove(e);
      handleMouseMove(e);
    },
    [onSelectionMove, handleMouseMove],
  );

  const onMouseUp = useCallback(
    (e: React.MouseEvent<HTMLDivElement>) => {
      onSelectionEnd();
      handleMouseUp(e);
    },
    [onSelectionEnd, handleMouseUp],
  );

  // ── Layer activation from inactive slot ──────────────────────────────────
  const handleActivateSlot = useCallback(
    (col: number, row: number) => {
      const layerId = activateLayer(col, row);
      const container = containerRef.current;
      const rect      = container?.getBoundingClientRect();
      if (!rect) return;
      const cellStep = CELL_WIDTH  + CELL_GAP;
      const rowStep  = CELL_BASE_HEIGHT + CELL_GAP;
      openModal(
        layerId,
        col * cellStep * zoom + panX + rect.left + (CELL_WIDTH * zoom) / 2,
        row * rowStep  * zoom + panY + rect.top  + (CELL_BASE_HEIGHT * zoom) / 2,
      );
    },
    [activateLayer, openModal, zoom, panX, panY],
  );

  // ── Occupied cell lookup ──────────────────────────────────────────────────
  const occupiedCells = useMemo(() => {
    const map = new Map<string, NeuralLayer>();
    for (const layer of Object.values(layers)) {
      map.set(`${layer.gridX},${layer.gridY}`, layer);
    }
    return map;
  }, [layers]);

  const cellStep = CELL_WIDTH  + CELL_GAP;
  const rowStep  = CELL_BASE_HEIGHT + CELL_GAP;
  const worldW   = GRID_COLS * cellStep;
  const worldH   = GRID_ROWS * rowStep + CELL_MAX_HEIGHT;

  return (
    <>
      {/* ── Viewport ─────────────────────────────────────────────────────── */}
      <div
        ref={containerRef}
        className="relative w-full h-full overflow-hidden select-none"
        style={{ background: bgColor, cursor: selectionRect ? 'crosshair' : 'default' }}
        onMouseDown={onMouseDown}
        onMouseMove={onMouseMove}
        onMouseUp={onMouseUp}
        onMouseLeave={handleMouseLeave}
        onContextMenu={handleContextMenu}
        onClick={() => { deselectAll(); }}
      >
        {/* ── Transformable world ────────────────────────────────────────── */}
        <div
          className="absolute"
          style={{
            transform:       `translate(${panX}px, ${panY}px) scale(${zoom})`,
            transformOrigin: '0 0',
            width:           worldW,
            height:          worldH,
            willChange:      'transform',
          }}
        >
          {/* Grid background */}
          {showGrid && <GridPattern gridColor={themeColors.grid} />}

          {/* Pipeline bounding boxes (below cells) */}
          <PipelineBoundsOverlay worldW={worldW} worldH={worldH} />

          {/* Connection lines */}
          <ConnectionLayer
            connections={connections}
            layers={layers}
            worldW={worldW}
            worldH={worldH}
          />

          {/* Inactive placeholder cells */}
          {Array.from({ length: GRID_ROWS }, (_, row) =>
            Array.from({ length: GRID_COLS }, (_, col) => {
              if (occupiedCells.has(`${col},${row}`)) return null;
              return (
                <InactiveSlot
                  key={`${col},${row}`}
                  col={col} row={row}
                  cellColor={themeColors.cell}
                  borderColor={themeColors.grid}
                  onActivate={handleActivateSlot}
                />
              );
            }),
          )}

          {/* Active layers */}
          {Object.values(layers).map((layer) => (
            <LayerCell
              key={layer.id}
              layer={layer}
              themeColors={themeColors}
              zoom={zoom}
              isModalOpen={modal.isOpen && modal.layerId === layer.id}
              onOpenModal={(ax, ay) => openModal(layer.id, ax, ay)}
            />
          ))}

          {/* Rubber-band selection overlay (in world space) */}
          {selectionRect && (
            <SelectionRectOverlay
              x={selectionRect.x}
              y={selectionRect.y}
              width={selectionRect.width}
              height={selectionRect.height}
            />
          )}
        </div>

        {/* ── Zoom badge ────────────────────────────────────────────────── */}
        <div
          className="absolute bottom-4 right-4 font-mono text-xs px-2 py-1 rounded pointer-events-none"
          style={{ background: themeColors.cell, border: `1px solid ${themeColors.grid}`, color: '#8888aa' }}
        >
          {Math.round(zoom * 100)}%
        </div>

        {/* ── Pipeline quick switcher (bottom-left) ─────────────────────── */}
        <div className="absolute bottom-4 left-4 flex items-center gap-1.5 pointer-events-auto">
          {Object.values(pipelines).map((p) => (
            <button
              key={p.id}
              onClick={(e) => { e.stopPropagation(); setGlobalPanelId(globalPanelId === p.id ? null : p.id); }}
              className="flex items-center gap-1 px-2 py-1 rounded text-[10px] font-mono transition-all"
              style={{
                background: p.id === activePipelineId ? `${p.boundingBoxColor}22` : `${themeColors.cell}cc`,
                border:     `1px solid ${p.id === activePipelineId ? p.boundingBoxColor : themeColors.grid}`,
                color:      p.id === activePipelineId ? p.boundingBoxColor : '#8888aa',
              }}
              title="Configure global training params"
            >
              <span className="w-2 h-2 rounded-full inline-block" style={{ background: p.boundingBoxColor }} />
              {p.name}
            </button>
          ))}
        </div>
      </div>

      {/* ── Layer modal ────────────────────────────────────────────────────── */}
      {modal.isOpen && modal.layerId && (
        <LayerModal
          layerId={modal.layerId}
          anchorX={modal.anchorX}
          anchorY={modal.anchorY}
          onClose={closeModal}
        />
      )}

      {/* ── Global params panel ────────────────────────────────────────────── */}
      {globalPanelId && (
        <GlobalParamsPanel
          pipelineId={globalPanelId}
          onClose={() => setGlobalPanelId(null)}
        />
      )}
    </>
  );
}
