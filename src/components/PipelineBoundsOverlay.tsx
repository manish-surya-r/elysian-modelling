// ─────────────────────────────────────────────────────────────────────────────
// Elysian [modelling] — SVG Pipeline Bounding Box Overlays
// Draws a labelled rounded rect around each pipeline's active layers
// ─────────────────────────────────────────────────────────────────────────────

import React, { useMemo } from 'react';
import { useCanvasStore } from '@/store/canvasStore';
import {
  CELL_WIDTH,
  CELL_BASE_HEIGHT,
  CELL_GAP,
  neuronCountToHeight,
  NeuralLayer,
  ArchitecturePipeline,
} from '@/types/modelling';

const PAD = 16; // padding around the tightest bounding box

function computeBounds(layers: NeuralLayer[], rowOffsets: number[], rowHeights: number[]) {
  if (layers.length === 0) return null;
  const cellStep = CELL_WIDTH + CELL_GAP;

  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;

  for (const l of layers) {
    const layerH = l.isActive ? neuronCountToHeight(l.neurons) : CELL_BASE_HEIGHT;
    const rowOff = rowOffsets[l.gridY] ?? l.gridY * (CELL_BASE_HEIGHT + CELL_GAP);
    const rowH   = rowHeights[l.gridY] ?? CELL_BASE_HEIGHT;
    const lx     = l.gridX * cellStep;
    // Y is centered within the row
    const ly     = rowOff + Math.max(0, (rowH - layerH) / 2);
    minX = Math.min(minX, lx);
    minY = Math.min(minY, ly);
    maxX = Math.max(maxX, lx + CELL_WIDTH);
    maxY = Math.max(maxY, ly + layerH);
  }
  return { x: minX - PAD, y: minY - PAD, w: maxX - minX + PAD * 2, h: maxY - minY + PAD * 2 };
}

interface PipelineBoundsOverlayProps {
  worldW: number;
  worldH: number;
  rowOffsets: number[];
  rowHeights: number[];
}

export function PipelineBoundsOverlay({ worldW, worldH, rowOffsets, rowHeights }: PipelineBoundsOverlayProps) {
  const pipelines   = useCanvasStore((s) => s.pipelines);
  const allLayers   = useCanvasStore((s) => s.layers);
  const activePipelineId = useCanvasStore((s) => s.activePipelineId);
  const toggleGlobalPanel = useCanvasStore((s) => s.toggleGlobalPanel);

  const entries = useMemo(() => {
    return Object.values(pipelines).map((p) => {
      const active = p.layerIds
        .map((id) => allLayers[id])
        .filter((l): l is NeuralLayer => !!l && l.isActive);
      const bounds = computeBounds(active, rowOffsets, rowHeights);
      return { pipeline: p, bounds, active };
    }).filter((e) => e.bounds !== null && e.active.length >= 2);
  }, [pipelines, allLayers, rowOffsets, rowHeights]);

  if (entries.length === 0) return null;

  return (
    <svg
      className="absolute inset-0 pointer-events-none"
      width={worldW}
      height={worldH}
      overflow="visible"
      style={{ zIndex: 0 }}
    >
      {entries.map(({ pipeline, bounds }) => {
        if (!bounds) return null;
        const { x, y, w, h } = bounds;
        const color = pipeline.boundingBoxColor;
        const isActive = pipeline.id === activePipelineId;

        return (
          <g key={pipeline.id}>
            {/* Filled background glow */}
            <rect
              x={x}
              y={y}
              width={w}
              height={h}
              rx={12}
              fill={color}
              fillOpacity={0.04}
            />
            {/* Border */}
            <rect
              x={x}
              y={y}
              width={w}
              height={h}
              rx={12}
              fill="none"
              stroke={color}
              strokeWidth={isActive ? 1.5 : 1}
              strokeOpacity={isActive ? 0.6 : 0.3}
              strokeDasharray={isActive ? undefined : '6 4'}
            />
            {/* Pipeline name label — top-left corner */}
            <rect
              x={x + 10}
              y={y - 10}
              width={pipeline.name.length * 7 + 16}
              height={20}
              rx={5}
              fill={color}
              fillOpacity={0.15}
              stroke={color}
              strokeOpacity={0.4}
              strokeWidth={1}
              // pointer events enabled via foreignObject below
            />
            <text
              x={x + 18}
              y={y + 5}
              fontSize={10}
              fontFamily="'JetBrains Mono', monospace"
              fill={color}
              fillOpacity={0.9}
              style={{ userSelect: 'none' }}
            >
              {pipeline.name}
            </text>

            {/* Layer count badge — top-right */}
            <rect
              x={x + w - 36}
              y={y - 10}
              width={32}
              height={20}
              rx={5}
              fill={color}
              fillOpacity={0.15}
              stroke={color}
              strokeOpacity={0.4}
              strokeWidth={1}
            />
            <text
              x={x + w - 20}
              y={y + 5}
              fontSize={9}
              fontFamily="'JetBrains Mono', monospace"
              fill={color}
              fillOpacity={0.9}
              textAnchor="middle"
              style={{ userSelect: 'none' }}
            >
              {pipeline.layerIds.filter((id) => allLayers[id]?.isActive).length}L
            </text>
          </g>
        );
      })}
    </svg>
  );
}
