// ─────────────────────────────────────────────────────────────────────────────
// Elysian [modelling] — SVG Connection Lines Between Layers
// ─────────────────────────────────────────────────────────────────────────────

import React, { useMemo } from 'react';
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
}

function ConnectionPath({ connection, from, to, rowOffsets, rowHeights }: ConnectionPathProps) {
  const fromPt = layerCenter(from, rowOffsets, rowHeights);
  const toPt   = layerCenter(to,   rowOffsets, rowHeights);

  // Exit from right edge of from, enter left edge of to (centered visual block)
  const leftPadding = (CELL_WIDTH - VISUAL_LAYER_WIDTH) / 2;
  const startX = from.gridX * (CELL_WIDTH + CELL_GAP) + leftPadding + VISUAL_LAYER_WIDTH;
  const startY = fromPt.y;
  const endX   = to.gridX   * (CELL_WIDTH + CELL_GAP) + leftPadding;
  const endY   = toPt.y;

  const d       = cubicBezierPath(startX, startY, endX, endY);
  const color   = connection.color;
  const isDashed = connection.style === 'dashed';
  const isDotted = connection.style === 'dotted';
  const isAnimated = connection.style === 'animated';

  const strokeDasharray = isDashed ? '8 4' : isDotted ? '2 4' : undefined;

  return (
    <g>
      {/* Glow layer */}
      <path
        d={d}
        fill="none"
        stroke={color}
        strokeWidth={4}
        strokeOpacity={0.12}
        strokeLinecap="round"
      />
      {/* Main line */}
      <path
        d={d}
        fill="none"
        stroke={color}
        strokeWidth={1.8}
        strokeOpacity={0.8}
        strokeLinecap="round"
        strokeDasharray={strokeDasharray}
        style={
          isAnimated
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
    </g>
  );
}

export function ConnectionLayer({ connections, layers, worldW, worldH, rowOffsets, rowHeights }: ConnectionLayerProps) {
  if (connections.length === 0) return null;

  return (
    <svg
      className="absolute inset-0 pointer-events-none"
      width={worldW}
      height={worldH}
      overflow="visible"
    >
      <defs>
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
          />
        );
      })}
    </svg>
  );
}
