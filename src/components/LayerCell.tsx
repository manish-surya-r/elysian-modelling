// ─────────────────────────────────────────────────────────────────────────────
// Zeal Neural — Individual Layer Cell (active node on the canvas)
// White/light block on dark canvas, colorful accent strip at top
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
  gelu:       '#3d8bff',
  selu:       '#00b4d8',
  sigmoid:    '#e63946',
  tanh:       '#f4845f',
  softmax:    '#2dc653',
  softplus:   '#06d6a0',
  mish:       '#f7971e',
  none:       '#94949f',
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
  themeColors: {
    cell: string;
    gridBorder: string;
    cellActive: string;
    cellText: string;
    cellSubtext: string;
  };
  blockColor: string;        // the actual white/light fill for the block
  zoom: number;
  isModalOpen: boolean;
  onOpenModal: (anchorX: number, anchorY: number) => void;
}

export function LayerCell({ layer, themeColors, blockColor, zoom, isModalOpen, onOpenModal }: LayerCellProps) {
  const ref         = useRef<HTMLDivElement>(null);
  const selectLayer = useCanvasStore((s) => s.selectLayer);
  const selectedIds = useCanvasStore((s) => s.selectedLayerIds);
  const updateLayer = useCanvasStore((s) => s.updateLayer);
  const isSelected  = selectedIds.has(layer.id);

  const cellStep = CELL_WIDTH  + CELL_GAP;
  const rowStep  = CELL_BASE_HEIGHT + CELL_GAP;
  const x        = layer.gridX * cellStep;
  const y        = layer.gridY * rowStep;
  const height   = layer.isActive ? neuronCountToHeight(layer.neurons) : CELL_BASE_HEIGHT;

  const pipelineColor = useCanvasStore((s) => {
    for (const p of Object.values(s.pipelines)) {
      if (p.layerIds.includes(layer.id)) return p.boundingBoxColor;
    }
    return '#6c63ff';
  });
  const accentColor   = layer.colorOverride ?? pipelineColor;
  const activationHue = ACTIVATION_COLORS[layer.activationFunction] ?? '#6c63ff';

  // Neuron bars: 1 bar per 32 neurons, max 16
  const barCount = layer.isActive ? Math.min(Math.ceil(layer.neurons / 32), 16) : 0;

  const handleClick = useCallback(
    (e: React.MouseEvent<HTMLDivElement>) => {
      e.stopPropagation();
      if (e.shiftKey) { selectLayer(layer.id, true); return; }
      const rect = ref.current?.getBoundingClientRect();
      if (!rect) return;
      onOpenModal(rect.left + rect.width / 2, rect.top + rect.height / 2);
    },
    [layer.id, onOpenModal, selectLayer],
  );

  // Inactive: show faded slot with reactivate hint
  if (!layer.isActive) {
    return (
      <div
        ref={ref}
        className="absolute rounded-lg cursor-pointer group transition-all duration-200"
        style={{
          left:       x,
          top:        y,
          width:      CELL_WIDTH,
          height:     CELL_BASE_HEIGHT,
          background: blockColor + '33',
          border:     `1px dashed ${themeColors.gridBorder}`,
          opacity:    0.55,
        }}
        onClick={handleClick}
      >
        <div className="absolute inset-0 flex items-center justify-center gap-1">
          <button
            onClick={(e) => { e.stopPropagation(); updateLayer(layer.id, { isActive: true }); }}
            className="text-[9px] font-mono px-1.5 py-0.5 rounded"
            style={{ background: accentColor + '33', color: accentColor, border: `1px solid ${accentColor}66` }}
          >
            ↺ Reactivate
          </button>
        </div>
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
        background: blockColor,
        border:     `2px solid ${isModalOpen || isSelected ? accentColor : themeColors.gridBorder}`,
        boxShadow:  isModalOpen || isSelected
          ? `0 0 0 2px ${accentColor}55, 0 4px 20px ${accentColor}33`
          : `0 2px 12px rgba(0,0,0,0.35)`,
        zIndex: isModalOpen || isSelected ? 10 : 1,
      }}
      onClick={handleClick}
    >
      {/* Colorful top accent strip */}
      <div
        className="absolute top-0 left-0 right-0"
        style={{ height: 4, background: `linear-gradient(90deg, ${accentColor}, ${activationHue})` }}
      />

      {/* Header */}
      <div className="flex items-center justify-between px-2.5 pt-[7px] pb-1">
        <span
          className="text-[10px] font-mono font-bold px-1.5 py-0.5 rounded"
          style={{
            background: accentColor + '18',
            color:      accentColor,
            border:     `1px solid ${accentColor}33`,
          }}
        >
          {LAYER_TYPE_ICONS[layer.layerType] ?? 'FC'}
        </span>
        <span className="text-[12px] font-mono font-bold" style={{ color: themeColors.cellText }}>
          {layer.neurons}
        </span>
      </div>

      {/* Label */}
      {layer.label && (
        <div className="px-2.5 text-[10px] font-sans truncate" style={{ color: themeColors.cellSubtext }}>
          {layer.label}
        </div>
      )}

      {/* Neuron bars — colored for visual depth */}
      <div className="flex flex-col gap-[2px] px-2.5 py-1 flex-1">
        {Array.from({ length: barCount }, (_, i) => {
          const t = barCount > 1 ? i / (barCount - 1) : 0.5;
          const w = 55 + t * 40;
          return (
            <div
              key={i}
              className="rounded-full"
              style={{
                height:     3,
                width:      `${w}%`,
                background: `linear-gradient(90deg, ${accentColor}cc, ${activationHue}88)`,
                opacity:    0.5 + t * 0.45,
              }}
            />
          );
        })}
      </div>

      {/* Footer: activation + dropout */}
      <div
        className="absolute bottom-0 left-0 right-0 flex items-center justify-between px-2.5 py-1"
        style={{ borderTop: `1px solid ${themeColors.gridBorder}44`, background: blockColor + 'ee' }}
      >
        <span className="text-[9px] font-mono font-semibold uppercase tracking-wide" style={{ color: activationHue }}>
          {layer.activationFunction === 'none' ? 'linear' : layer.activationFunction.replace('_', ' ')}
        </span>
        {layer.dropout > 0 && (
          <span className="text-[9px] font-mono" style={{ color: themeColors.cellSubtext }}>
            d={layer.dropout}
          </span>
        )}
      </div>
    </div>
  );
}
