// ─────────────────────────────────────────────────────────────────────────────
// Elysian [modelling] — SVG Connection Lines Between Layers
// ─────────────────────────────────────────────────────────────────────────────

import React from 'react';
import {
  NeuralLayer,
  Connection,
  CELL_WIDTH,
  CELL_BASE_HEIGHT,
  CELL_GAP,
  VISUAL_LAYER_WIDTH,
  neuronCountToHeight,
} from '@/types/modelling';

interface ConnectionLayerProps {
  connections: Connection[];
  layers:      Record<string, NeuralLayer>;
  worldW:      number;
  worldH:      number;
  rowOffsets:  number[];
  rowHeights:  number[];
  selectedConnectionId: string | null;
  onSelectConnection: (id: string | null) => void;
  onDeleteConnection: (from: string, to: string) => void;
}

function layerCenter(
  layer: NeuralLayer,
  rowOffsets: number[],
  rowHeights: number[],
): { x: number; y: number } {
  const cellStep = CELL_WIDTH + CELL_GAP;
  const layerH   = layer.isActive ? neuronCountToHeight(layer.neurons) : CELL_BASE_HEIGHT;
  const rowOff   = rowOffsets[layer.gridY] ?? layer.gridY * (CELL_BASE_HEIGHT + CELL_GAP);
  const rowH     = rowHeights[layer.gridY] ?? CELL_BASE_HEIGHT;
  // Centered within the row
  const topY = rowOff + Math.max(0, (rowH - layerH) / 2);
  return {
    x: layer.gridX * cellStep + CELL_WIDTH / 2,
    y: topY + layerH / 2,
  };
}

function cubicBezierPath(x1: number, y1: number, x2: number, y2: number): string {
  const dx = Math.abs(x2 - x1) * 0.5;
  return `M ${x1} ${y1} C ${x1 + dx} ${y1}, ${x2 - dx} ${y2}, ${x2} ${y2}`;
}

interface ConnectionPathProps {
  connection: Connection;
  from: NeuralLayer;
  to:   NeuralLayer;
  rowOffsets: number[];
  rowHeights: number[];
  isSelected: boolean;
  onSelect: (e: React.MouseEvent) => void;
  onDelete: () => void;
}

function ConnectionPath({ connection, from, to, rowOffsets, rowHeights, isSelected, onSelect, onDelete }: ConnectionPathProps) {
  const fromPt = layerCenter(from, rowOffsets, rowHeights);
  const toPt   = layerCenter(to,   rowOffsets, rowHeights);

  // Exit from right edge of from, enter left edge of to (centered visual block)
  const leftPadding = (CELL_WIDTH - VISUAL_LAYER_WIDTH) / 2;
  const startX = from.gridX * (CELL_WIDTH + CELL_GAP) + leftPadding + VISUAL_LAYER_WIDTH;
  const startY = fromPt.y;
  const endX   = to.gridX   * (CELL_WIDTH + CELL_GAP) + leftPadding;
  const endY   = toPt.y;

  const dx = Math.abs(endX - startX) * 0.5;
  const cx1 = startX + dx;
  const cy1 = startY;
  const cx2 = endX - dx;
  const cy2 = endY;

  const d = cubicBezierPath(startX, startY, endX, endY);
  
  // Midpoint computation for [x] delete button
  const midX = 0.125 * startX + 0.375 * cx1 + 0.375 * cx2 + 0.125 * endX;
  const midY = 0.125 * startY + 0.375 * cy1 + 0.375 * cy2 + 0.125 * endY;

  const color = isSelected ? '#fbbf24' : connection.color; // Yellow if selected
  const isDashed = connection.style === 'dashed';
  const isDotted = connection.style === 'dotted';
  const isAnimated = connection.style === 'animated';

  const strokeDasharray = isDashed ? '8 4' : isDotted ? '2 4' : undefined;

  return (
    <g className="group cursor-pointer pointer-events-auto" onClick={onSelect}>
      {/* Interactive wide touch target path */}
      <path
        d={d}
        fill="none"
        stroke="transparent"
        strokeWidth={14}
        strokeLinecap="round"
      />

      {/* Glow layer */}
      <path
        d={d}
        fill="none"
        stroke={color}
        strokeWidth={isSelected ? 7 : 5}
        strokeOpacity={isSelected ? 0.45 : 0.25}
        strokeLinecap="round"
        filter="url(#neon-glow)"
        className={isSelected ? 'animate-pulse' : ''}
      />

      {/* Main line */}
      <path
        d={d}
        fill="none"
        stroke={color}
        strokeWidth={isSelected ? 3 : 2}
        strokeOpacity={0.9}
        strokeLinecap="round"
        strokeDasharray={strokeDasharray}
        className={isSelected ? 'animate-pulse' : ''}
        style={
          isAnimated && !isSelected
            ? { animation: 'dashMove 1.5s linear infinite', strokeDasharray: '12 6' }
            : undefined
        }
      />

      {/* Arrowhead */}
      <polygon
        points={`${endX},${endY} ${endX - 8},${endY - 4} ${endX - 8},${endY + 4}`}
        fill={color}
        fillOpacity={0.9}
      />

      {/* Midpoint Deletion Overlay */}
      {isSelected && (
        <foreignObject
          x={midX - 8}
          y={midY - 8}
          width={16}
          height={16}
          className="z-50 pointer-events-auto"
        >
          <button
            onClick={(e) => {
              e.stopPropagation();
              onDelete();
            }}
            className="w-4 h-4 rounded-full bg-red-500 hover:bg-red-600 text-white flex items-center justify-center text-[10px] font-bold shadow-lg border border-white/20 select-none leading-none cursor-pointer"
            title="Delete Connection"
          >
            ×
          </button>
        </foreignObject>
      )}
    </g>
  );
}

export function ConnectionLayer({
  connections,
  layers,
  worldW,
  worldH,
  rowOffsets,
  rowHeights,
  selectedConnectionId,
  onSelectConnection,
  onDeleteConnection
}: ConnectionLayerProps) {
  if (connections.length === 0) return null;

  return (
    <svg
      className="absolute inset-0 pointer-events-none"
      width={worldW}
      height={worldH}
      overflow="visible"
      onClick={() => onSelectConnection(null)} // Clear selection when clicking canvas background
    >
      <defs>
        <filter id="neon-glow" x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="3" result="blur" />
          <feMerge>
            <feMergeNode in="blur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
        <style>{`
          @keyframes dashMove {
            from { stroke-dashoffset: 0; }
            to   { stroke-dashoffset: -36; }
          }
        `}</style>
      </defs>
      {connections.map((conn) => {
        const from = layers[conn.fromLayerId];
        const to   = layers[conn.toLayerId];
        if (!from || !to) return null;
        return (
          <ConnectionPath
            key={conn.id}
            connection={conn}
            from={from}
            to={to}
            rowOffsets={rowOffsets}
            rowHeights={rowHeights}
            isSelected={selectedConnectionId === conn.id}
            onSelect={(e) => {
              e.stopPropagation();
              onSelectConnection(conn.id);
            }}
            onDelete={() => onDeleteConnection(conn.fromLayerId, conn.toLayerId)}
          />
        );
      })}
    </svg>
  );
}
