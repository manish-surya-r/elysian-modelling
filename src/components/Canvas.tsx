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

// ── Grid background — highly visible lines + cell outlines ────────────────────

function GridPattern({
  gridColor,
  gridBorder,
  opacity,
}: {
  gridColor: string;
  gridBorder: string;
  opacity: number;
}) {
  const cellStep = CELL_WIDTH  + CELL_GAP;
  const rowStep  = CELL_BASE_HEIGHT + CELL_GAP;
  const totalW   = GRID_COLS * cellStep + CELL_WIDTH;
  const totalH   = GRID_ROWS * rowStep  + CELL_MAX_HEIGHT;

  return (
    <svg
      className="absolute inset-0 pointer-events-none"
      width={totalW}
      height={totalH}
      style={{ opacity }}
    >
      <defs>
        {/* Cell boundary outlines */}
        <pattern
          id="cell-grid"
          x="0" y="0"
          width={cellStep}
          height={rowStep}
          patternUnits="userSpaceOnUse"
        >
          <rect
            x="1" y="1"
            width={CELL_WIDTH - 2}
            height={CELL_BASE_HEIGHT - 2}
            fill="none"
            stroke={gridBorder}
            strokeWidth="1"
            rx="6"
          />
        </pattern>
        {/* Column & row divider lines */}
        <pattern
          id="line-grid"
          x="0" y="0"
          width={cellStep}
          height={rowStep}
          patternUnits="userSpaceOnUse"
        >
          {/* Vertical divider between cells */}
          <line
            x1={CELL_WIDTH + CELL_GAP / 2} y1="0"
            x2={CELL_WIDTH + CELL_GAP / 2} y2={rowStep}
            stroke={gridColor}
            strokeWidth="0.5"
            strokeDasharray="2 4"
          />
          {/* Horizontal divider between rows */}
          <line
            x1="0" y1={CELL_BASE_HEIGHT + CELL_GAP / 2}
            x2={cellStep} y2={CELL_BASE_HEIGHT + CELL_GAP / 2}
            stroke={gridColor}
            strokeWidth="0.5"
            strokeDasharray="2 4"
          />
          {/* Corner dot */}
          <circle cx={CELL_WIDTH + CELL_GAP / 2} cy={CELL_BASE_HEIGHT + CELL_GAP / 2} r="1.5" fill={gridBorder} />
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill="url(#line-grid)" />
      <rect width="100%" height="100%" fill="url(#cell-grid)" />
    </svg>
  );
}

// ── Inactive slot ─────────────────────────────────────────────────────────────

function InactiveSlot({
  col,
  row,
  cellColor,
  borderColor,
  textColor,
  onActivate,
  onOpenModal,
}: {
  col: number;
  row: number;
  cellColor: string;
  borderColor: string;
  textColor: string;
  onActivate: (col: number, row: number) => void;
  onOpenModal: (col: number, row: number) => void;
}) {
  const [hovered, setHovered] = useState(false);
  const cellStep = CELL_WIDTH  + CELL_GAP;
  const rowStep  = CELL_BASE_HEIGHT + CELL_GAP;

  return (
    <div
      data-inactive-slot
      className="absolute rounded-lg transition-all duration-150 group"
      style={{
        left:       col * cellStep,
        top:        row * rowStep,
        width:      CELL_WIDTH,
        height:     CELL_BASE_HEIGHT,
        background: cellColor,
        border:     `1px solid ${hovered ? borderColor : borderColor + '60'}`,
        opacity:    hovered ? 0.85 : 0.5,
        cursor:     'default',
      }}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
    >
      {hovered && (
        <div className="absolute inset-0 flex items-center justify-center gap-2">
          {/* One-click activate */}
          <button
            onClick={(e) => { e.stopPropagation(); onActivate(col, row); }}
            className="flex items-center gap-1 px-2 py-1 rounded text-[10px] font-mono font-semibold transition-all"
            style={{
              background: '#6c63ff',
              color:      '#fff',
              border:     '1px solid #8b83ff',
            }}
            title="Activate layer"
          >
            ＋ Add
          </button>
          {/* Config modal */}
          <button
            onClick={(e) => { e.stopPropagation(); onOpenModal(col, row); }}
            className="flex items-center px-2 py-1 rounded text-[10px] font-mono transition-all"
            style={{
              background: 'transparent',
              color:      textColor,
              border:     `1px solid ${borderColor}`,
            }}
            title="Configure and activate"
          >
            ⚙
          </button>
        </div>
      )}
      {/* Coord label when not hovered */}
      {!hovered && (
        <span
          className="absolute bottom-1 right-1.5 text-[8px] font-mono opacity-30"
          style={{ color: textColor }}
        >
          {col},{row}
        </span>
      )}
    </div>
  );
}

// ── Rubber-band selection overlay ─────────────────────────────────────────────

function SelectionRectOverlay({ x, y, width, height }: {
  x: number; y: number; width: number; height: number;
}) {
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
  const pipelines       = useCanvasStore((s) => s.pipelines);
  const activePipelineId = useCanvasStore((s) => s.activePipelineId);
  const activateLayer   = useCanvasStore((s) => s.activateLayer);
  const openModal       = useCanvasStore((s) => s.openModal);
  const closeModal      = useCanvasStore((s) => s.closeModal);
  const deselectAll     = useCanvasStore((s) => s.deselectAll);
  const setActivePipeline = useCanvasStore((s) => s.setActivePipeline);

  const {
    zoom, panX, panY,
    theme, backgroundColorOverride, layerColorOverride,
    showGrid, gridOpacity,
  } = canvasSettings;

  const themeColors = useMemo(() => selectThemeColors(theme), [theme]);
  const bgColor     = backgroundColorOverride ?? themeColors.bg;
  // cellActive is the block fill; override if user set layerColorOverride
  const blockColor  = layerColorOverride ?? themeColors.cellActive;

  const [globalPanelId, setGlobalPanelId] = useState<string | null>(null);

  const {
    handleMouseDown,
    handleMouseMove,
    handleMouseUp,
    handleMouseLeave,
    handleContextMenu,
  } = useCanvasInteraction({ containerRef });

  const {
    selectionRect,
    onSelectionStart,
    onSelectionMove,
    onSelectionEnd,
  } = useSelectionBox(containerRef, zoom, panX, panY);

  const onMouseDown = useCallback(
    (e: React.MouseEvent<HTMLDivElement>) => {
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

  // One-click activate (no modal)
  const handleActivateSlot = useCallback(
    (col: number, row: number) => {
      activateLayer(col, row);
      // Don't open modal — layer is activated with defaults immediately
    },
    [activateLayer],
  );

  // Activate + open config modal
  const handleOpenModalForSlot = useCallback(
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

  const occupiedCells = useMemo(() => {
    const map = new Map<string, NeuralLayer>();
    for (const layer of Object.values(layers)) {
      map.set(`${layer.gridX},${layer.gridY}`, layer);
    }
    return map;
  }, [layers]);

  const cellStep = CELL_WIDTH  + CELL_GAP;
  const rowStep  = CELL_BASE_HEIGHT + CELL_GAP;
  const worldW   = GRID_COLS * cellStep + CELL_WIDTH;
  const worldH   = GRID_ROWS * rowStep  + CELL_MAX_HEIGHT;

  return (
    <>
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
        {/* Transformable world */}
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
          {/* Visible grid */}
          {showGrid && (
            <GridPattern
              gridColor={themeColors.grid}
              gridBorder={themeColors.gridBorder}
              opacity={gridOpacity}
            />
          )}

          {/* Pipeline bounding boxes */}
          <PipelineBoundsOverlay worldW={worldW} worldH={worldH} />

          {/* Connection lines */}
          <ConnectionLayer
            connections={connections}
            layers={layers}
            worldW={worldW}
            worldH={worldH}
          />

          {/* Inactive slots */}
          {Array.from({ length: GRID_ROWS }, (_, row) =>
            Array.from({ length: GRID_COLS }, (_, col) => {
              if (occupiedCells.has(`${col},${row}`)) return null;
              return (
                <InactiveSlot
                  key={`${col},${row}`}
                  col={col} row={row}
                  cellColor={themeColors.cell}
                  borderColor={themeColors.gridBorder}
                  textColor={themeColors.cellText}
                  onActivate={handleActivateSlot}
                  onOpenModal={handleOpenModalForSlot}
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
              blockColor={blockColor}
              zoom={zoom}
              isModalOpen={modal.isOpen && modal.layerId === layer.id}
              onOpenModal={(ax, ay) => openModal(layer.id, ax, ay)}
            />
          ))}

          {/* Rubber-band selection */}
          {selectionRect && (
            <SelectionRectOverlay
              x={selectionRect.x}
              y={selectionRect.y}
              width={selectionRect.width}
              height={selectionRect.height}
            />
          )}
        </div>

        {/* Zoom badge */}
        <div
          className="absolute bottom-4 right-4 font-mono text-xs px-2 py-1 rounded pointer-events-none"
          style={{
            background: themeColors.cell + 'cc',
            border:     `1px solid ${themeColors.gridBorder}`,
            color:      themeColors.cellText + '99',
          }}
        >
          {Math.round(zoom * 100)}%
        </div>

        {/* Pipeline tabs bottom-left */}
        <div className="absolute bottom-4 left-4 flex items-center gap-1.5 pointer-events-auto">
          {Object.values(pipelines).map((p) => (
            <button
              key={p.id}
              onClick={(e) => {
                e.stopPropagation();
                setActivePipeline(p.id);
                setGlobalPanelId(globalPanelId === p.id ? null : p.id);
              }}
              className="flex items-center gap-1 px-2 py-1 rounded text-[10px] font-mono transition-all"
              style={{
                background: p.id === activePipelineId ? `${p.boundingBoxColor}22` : `${themeColors.cell}cc`,
                border:     `1px solid ${p.id === activePipelineId ? p.boundingBoxColor : themeColors.gridBorder}`,
                color:      p.id === activePipelineId ? p.boundingBoxColor : themeColors.cellSubtext ?? '#888',
              }}
              title="Click to open training & analysis params"
            >
              <span className="w-2 h-2 rounded-full inline-block" style={{ background: p.boundingBoxColor }} />
              {p.name}
            </button>
          ))}
        </div>
      </div>

      {/* Layer modal */}
      {modal.isOpen && modal.layerId && (
        <LayerModal
          layerId={modal.layerId}
          anchorX={modal.anchorX}
          anchorY={modal.anchorY}
          onClose={closeModal}
        />
      )}

      {/* Architecture / global params panel */}
      {globalPanelId && (
        <GlobalParamsPanel
          pipelineId={globalPanelId}
          onClose={() => setGlobalPanelId(null)}
        />
      )}
    </>
  );
}
