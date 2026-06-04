// ─────────────────────────────────────────────────────────────────────────────
// Zeal Neural — Individual Layer Cell (active node on the canvas)
// ─────────────────────────────────────────────────────────────────────────────

import React, { useRef, useCallback } from 'react';
import { useCanvasStore } from '@/store/canvasStore';
import {
  NeuralLayer,
  CELL_WIDTH,
  CELL_BASE_HEIGHT,
  CELL_GAP,
  neuronCountToHeight,
} from '@/types/neural';

const ACTIVATION_COLORS: Record<string, string> = {
  relu:       '#6c63ff',
  leaky_relu: '#8b63ff',
  elu:        '#a063ff',
  gelu:       '#5b9fff',
  selu:       '#63d4ff',
  sigmoid:    '#ff6584',
  tanh:       '#ff8765',
  softmax:    '#43e97b',
  softplus:   '#38d9a9',
  mish:       '#f7971e',
  none:       '#4a4a6a',
};

const LAYER_TYPE_ICONS: Record<string, string> = {
  linear:      'FC',
  conv1d:      'C1',
  conv2d:      'C2',
  lstm:        'LSTM',
  gru:         'GRU',
  transformer: 'TRF',
  embedding:   'EMB',
  attention:   'ATT',
};

interface LayerCellProps {
  layer: NeuralLayer;
  themeColors: { cell: string; grid: string; cellActive: string };
  zoom: number;
  isModalOpen: boolean;
  onOpenModal: (anchorX: number, anchorY: number) => void;
}

export function LayerCell({ layer, themeColors, zoom, isModalOpen, onOpenModal }: LayerCellProps) {
  const ref          = useRef<HTMLDivElement>(null);
  const selectLayer  = useCanvasStore((s) => s.selectLayer);
  const selectedIds  = useCanvasStore((s) => s.selectedLayerIds);
  const isSelected   = selectedIds.has(layer.id);

  const cellStep = CELL_WIDTH  + CELL_GAP;
  const rowStep  = CELL_BASE_HEIGHT + CELL_GAP;

  const x      = layer.gridX * cellStep;
  const y      = layer.gridY * rowStep;
  const height = layer.isActive ? neuronCountToHeight(layer.neurons) : CELL_BASE_HEIGHT;

  // Pipeline color or per-layer override
  const pipelineColor = useCanvasStore((s) => {
    for (const p of Object.values(s.pipelines)) {
      if (p.layerIds.includes(layer.id)) return p.boundingBoxColor;
    }
    return '#6c63ff';
  });
  const accentColor  = layer.colorOverride ?? pipelineColor;
  const activationHue = ACTIVATION_COLORS[layer.activationFunction] ?? '#6c63ff';

  // Neuron bar count: one bar per 32 neurons, capped at 16 visual bars
  const barCount = layer.isActive ? Math.min(Math.ceil(layer.neurons / 32), 16) : 0;

  const handleClick = useCallback(
    (e: React.MouseEvent<HTMLDivElement>) => {
      e.stopPropagation();
      if (e.shiftKey) {
        selectLayer(layer.id, true);
        return;
      }
      const rect = ref.current?.getBoundingClientRect();
      if (!rect) return;
      onOpenModal(rect.left + rect.width / 2, rect.top + rect.height / 2);
    },
    [layer.id, onOpenModal, selectLayer],
  );

  if (!layer.isActive) {
    // Inactive: show a faded placeholder — user can click to re-activate
    return (
      <div
        ref={ref}
        className="absolute rounded-lg cursor-pointer group transition-all duration-200"
        style={{
          left:       x,
          top:        y,
          width:      CELL_WIDTH,
          height:     CELL_BASE_HEIGHT,
          background: themeColors.cellActive,
          border:     `1px solid ${themeColors.grid}`,
          opacity:    0.5,
        }}
        onClick={handleClick}
      >
        <span
          className="absolute inset-0 flex items-center justify-center text-xs font-mono opacity-50"
          style={{ color: '#8888aa' }}
        >
          {layer.label || 'inactive'}
        </span>
      </div>
    );
  }

  return (
    <div
      ref={ref}
      className="absolute rounded-lg cursor-pointer transition-all duration-300 overflow-hidden"
      style={{
        left:       x,
        top:        y,
        width:      CELL_WIDTH,
        height:     height,
        background: themeColors.cellActive,
        border:     `1.5px solid ${isModalOpen || isSelected ? accentColor : themeColors.grid}`,
        boxShadow:  isModalOpen || isSelected
          ? `0 0 0 1px ${accentColor}44, 0 0 16px ${accentColor}33`
          : `0 2px 8px #00000033`,
        zIndex:     isModalOpen || isSelected ? 10 : 1,
      }}
      onClick={handleClick}
    >
      {/* Top accent strip */}
      <div
        className="absolute top-0 left-0 right-0 h-[3px] rounded-t-lg"
        style={{ background: accentColor }}
      />

      {/* Header row */}
      <div className="flex items-center justify-between px-2 pt-[6px] pb-1">
        {/* Layer type badge */}
        <span
          className="text-[10px] font-mono font-semibold px-1.5 py-0.5 rounded"
          style={{
            background: `${accentColor}22`,
            color:      accentColor,
            border:     `1px solid ${accentColor}44`,
          }}
        >
          {LAYER_TYPE_ICONS[layer.layerType] ?? 'FC'}
        </span>

        {/* Neuron count */}
        <span
          className="text-[11px] font-mono font-bold"
          style={{ color: '#e2e2f0' }}
        >
          {layer.neurons}
        </span>
      </div>

      {/* Label */}
      {layer.label && (
        <div
          className="px-2 text-[10px] font-sans truncate"
          style={{ color: '#8888aa' }}
        >
          {layer.label}
        </div>
      )}

      {/* Neuron bars visualization */}
      <div className="flex flex-col gap-[2px] px-2 py-1 flex-1">
        {Array.from({ length: barCount }, (_, i) => {
          const t = barCount > 1 ? i / (barCount - 1) : 0.5;
          // Each bar slightly varies width to give a gradient-of-neurons feel
          const widthPct = 60 + t * 35;
          return (
            <div
              key={i}
              className="rounded-full"
              style={{
                height:     3,
                width:      `${widthPct}%`,
                background: `linear-gradient(90deg, ${accentColor}cc, ${activationHue}66)`,
                opacity:    0.7 + t * 0.3,
              }}
            />
          );
        })}
      </div>

      {/* Footer: activation function */}
      <div
        className="absolute bottom-0 left-0 right-0 px-2 py-[4px] flex items-center justify-between"
        style={{ background: `${themeColors.cell}cc` }}
      >
        <span
          className="text-[9px] font-mono uppercase tracking-wider"
          style={{ color: activationHue }}
        >
          {layer.activationFunction === 'none' ? 'linear' : layer.activationFunction.replace('_', ' ')}
        </span>
        {layer.dropout > 0 && (
          <span
            className="text-[9px] font-mono"
            style={{ color: '#8888aa' }}
          >
            d={layer.dropout}
          </span>
        )}
      </div>
    </div>
  );
}
