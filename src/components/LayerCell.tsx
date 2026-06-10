// ─────────────────────────────────────────────────────────────────────────────
// Elysian [modelling] — Individual Layer Cell (active node on the canvas)
// White/light block on dark canvas, colorful accent strip at top
// ─────────────────────────────────────────────────────────────────────────────

import React, { useRef, useCallback, useState } from 'react';
import { useCanvasStore } from '@/store/canvasStore';
import {
  NeuralLayer,
  CELL_WIDTH,
  CELL_BASE_HEIGHT,
  CELL_GAP,
  neuronCountToHeight,
  LAYER_ROLE_OPTIONS,
  VISUAL_LAYER_WIDTH,
  VISUAL_LAYER_BASE_HEIGHT,
} from '@/types/modelling';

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
  pool2d:      'POOL',
  batchnorm2d: 'BN2D',
  dropout2d:   'DO2D',
  flatten:     'FLAT',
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
  rowOffset: number;         // Y start of this row in world coordinates
  rowHeight: number;         // total height allocated for this row
  isModalOpen: boolean;
  onOpenModal: (anchorX: number, anchorY: number) => void;
  onConnectStart?: (layerId: string) => void;
  onConnectEnd?: (layerId: string) => void;
}

export function LayerCell({ layer, themeColors, blockColor, zoom, rowOffset, rowHeight, isModalOpen, onOpenModal, onConnectStart, onConnectEnd }: LayerCellProps) {
  const ref         = useRef<HTMLDivElement>(null);
  const selectLayer = useCanvasStore((s) => s.selectLayer);
  const selectedIds = useCanvasStore((s) => s.selectedLayerIds);
  const updateLayer = useCanvasStore((s) => s.updateLayer);
  const isSelected  = selectedIds.has(layer.id);
  const [hovered, setHovered] = useState(false);

  const cellStep   = CELL_WIDTH + CELL_GAP;
  // Center horizontally within CELL_WIDTH
  const x          = layer.gridX * cellStep + (CELL_WIDTH - VISUAL_LAYER_WIDTH) / 2;
  const layerH     = layer.isActive ? neuronCountToHeight(layer.neurons) : VISUAL_LAYER_BASE_HEIGHT;
  // Center the layer block vertically within its row
  const y          = rowOffset + Math.max(0, (rowHeight - layerH) / 2);
  const height     = layerH;

  const pipelineColor = useCanvasStore((s) => {
    for (const p of Object.values(s.pipelines)) {
      if (p.layerIds.includes(layer.id)) return p.boundingBoxColor;
    }
    return '#6c63ff';
  });
  const accentColor   = layer.colorOverride ?? pipelineColor;
  const activationHue = ACTIVATION_COLORS[layer.activationFunction] ?? '#6c63ff';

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
        className="absolute rounded-lg cursor-pointer group transition-all duration-200 flex items-center justify-center"
        style={{
          left:       x,
          top:        y,
          width:      VISUAL_LAYER_WIDTH,
          height:     VISUAL_LAYER_BASE_HEIGHT,
          background: blockColor + '33',
          border:     `1px dashed ${themeColors.gridBorder}`,
          opacity:    0.55,
        }}
        onClick={handleClick}
      >
        <button
          onClick={(e) => { e.stopPropagation(); updateLayer(layer.id, { isActive: true }); }}
          className="text-[9px] font-mono px-1 rounded transition-all hover:brightness-110"
          style={{ background: accentColor + '22', color: accentColor, border: `1px solid ${accentColor}44` }}
        >
          ↺ Activate
        </button>
      </div>
    );
  }

  return (
    <div
      ref={ref}
      className="absolute rounded-lg cursor-pointer transition-all duration-300 overflow-hidden flex flex-col"
      style={{
        left:       x,
        top:        y,
        width:      VISUAL_LAYER_WIDTH,
        height:     height,
        background: blockColor,
        border:     `2px solid ${isModalOpen || isSelected ? accentColor : hovered ? accentColor : themeColors.gridBorder}`,
        boxShadow:  isModalOpen || isSelected
          ? `0 0 0 2px ${accentColor}55, 0 6px 24px ${accentColor}55`
          : hovered
            ? `0 8px 24px rgba(0,0,0,0.4), 0 0 12px ${accentColor}44`
            : `0 2px 12px rgba(0,0,0,0.35)`,
        transform: hovered ? 'translateY(-2px)' : 'none',
        zIndex: isModalOpen || isSelected ? 10 : hovered ? 5 : 1,
      }}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onClick={handleClick}
    >
      {/* Colorful top accent strip */}
      <div
        className="absolute top-0 left-0 right-0"
        style={{ height: 3, background: `linear-gradient(90deg, ${accentColor}, ${activationHue})` }}
      />

      {/* Header */}
      <div className="flex items-center justify-between px-2 pt-[6px] pb-0.5">
        <span
          className="text-[9px] font-mono font-bold px-1 py-0.2 rounded"
          style={{
            background: accentColor + '18',
            color:      accentColor,
            border:     `1px solid ${accentColor}33`,
          }}
        >
          {LAYER_TYPE_ICONS[layer.layerType] ?? 'FC'}
        </span>
        {/* Role badge */}
        {(() => {
          const roleOpt = LAYER_ROLE_OPTIONS.find((r) => r.value === layer.layerRole);
          return roleOpt ? (
            <span
              className="text-[8px] font-mono font-bold px-1 rounded uppercase tracking-wide"
              style={{
                background: roleOpt.color + '22',
                color:      roleOpt.color,
                border:     `1px solid ${roleOpt.color}44`,
              }}
            >
              {roleOpt.value === 'input' ? 'IN' : roleOpt.value === 'output' ? 'OUT' : null}
            </span>
          ) : null;
        })()}
        <span className="text-[10px] font-mono font-bold" style={{ color: themeColors.cellText }}>
          {layer.neurons}
        </span>
      </div>

      {/* Label */}
      {layer.label && (
        <div className="px-2 text-[8px] font-sans truncate mb-0.5" style={{ color: themeColors.cellSubtext }}>
          {layer.label}
        </div>
      )}

      {/* Informative Parameter Grid */}
      <div className="flex flex-col gap-0.5 px-2 py-1 flex-1 justify-center text-[8px] font-mono leading-normal" style={{ color: themeColors.cellSubtext }}>
        {layer.layerRole === 'input' && layer.inputs && layer.inputs.length > 0 ? (
          <div className="space-y-0.5">
            <div className="flex justify-between border-b border-dashed border-white/5 pb-0.5">
              <span>inputs</span>
              <span className="font-bold" style={{ color: themeColors.cellText }}>{layer.inputs.length}</span>
            </div>
            <div className="flex justify-between">
              <span>shape</span>
              <span className="truncate max-w-[45px] font-semibold" style={{ color: themeColors.cellText }}>[{layer.inputs[0].shape}]</span>
            </div>
            <div className="flex justify-between">
              <span>type</span>
              <span className="font-semibold" style={{ color: themeColors.cellText }}>{layer.inputs[0].dataType}</span>
            </div>
          </div>
        ) : (
          <div className="space-y-0.5">
            {/* Input & Output */}
            <div className="flex justify-between border-b border-dashed border-white/5 pb-0.5">
              <span>in_feat</span>
              <span style={{ color: themeColors.cellText }}>
                {layer.inputFeatures ?? 'auto'}
              </span>
            </div>
            {/* Custom info depending on type */}
            {layer.layerType === 'linear' && (
              <>
                <div className="flex justify-between">
                  <span>weight</span>
                  <span className="truncate max-w-[42px]" title={layer.weightInitialization}>{layer.weightInitialization.split('_')[0]}</span>
                </div>
                <div className="flex justify-between">
                  <span>norm</span>
                  <span>{layer.weightBalancing === 'none' ? 'none' : layer.weightBalancing.split('_')[0]}</span>
                </div>
              </>
            )}
            {(layer.layerType === 'conv1d' || layer.layerType === 'conv2d') && (
              <>
                <div className="flex justify-between">
                  <span>kernel</span>
                  <span style={{ color: themeColors.cellText }}>{layer.kernelSize ?? 3}</span>
                </div>
                <div className="flex justify-between">
                  <span>stride</span>
                  <span style={{ color: themeColors.cellText }}>{layer.stride ?? 1}</span>
                </div>
              </>
            )}
            {layer.layerType === 'pool2d' && (
              <>
                <div className="flex justify-between">
                  <span>type</span>
                  <span style={{ color: themeColors.cellText }}>{layer.poolType ?? 'max'}</span>
                </div>
                <div className="flex justify-between">
                  <span>kernel</span>
                  <span style={{ color: themeColors.cellText }}>{layer.kernelSize ?? 2}</span>
                </div>
              </>
            )}
            {layer.layerType === 'batchnorm2d' && (
              <>
                <div className="flex justify-between">
                  <span>features</span>
                  <span style={{ color: themeColors.cellText }}>{layer.neurons}</span>
                </div>
              </>
            )}
            {layer.layerType === 'dropout2d' && (
              <>
                <div className="flex justify-between">
                  <span>rate</span>
                  <span style={{ color: themeColors.cellText }}>{layer.dropout}</span>
                </div>
              </>
            )}
            {layer.layerType === 'flatten' && (
              <>
                <div className="flex justify-between">
                  <span>start_dim</span>
                  <span style={{ color: themeColors.cellText }}>{layer.startDim ?? 1}</span>
                </div>
                <div className="flex justify-between">
                  <span>end_dim</span>
                  <span style={{ color: themeColors.cellText }}>{layer.endDim ?? -1}</span>
                </div>
              </>
            )}
            {(layer.layerType === 'lstm' || layer.layerType === 'gru') && (
              <>
                <div className="flex justify-between">
                  <span>layers</span>
                  <span style={{ color: themeColors.cellText }}>{layer.numLayers ?? 1}</span>
                </div>
                <div className="flex justify-between">
                  <span>bidir</span>
                  <span style={{ color: themeColors.cellText }}>{layer.bidirectional ? 'yes' : 'no'}</span>
                </div>
              </>
            )}
            {layer.layerType === 'attention' && (
              <>
                <div className="flex justify-between">
                  <span>heads</span>
                  <span style={{ color: themeColors.cellText }}>{layer.numHeads ?? 8}</span>
                </div>
              </>
            )}
            {layer.layerType === 'transformer' && (
              <>
                <div className="flex justify-between">
                  <span>heads</span>
                  <span style={{ color: themeColors.cellText }}>{layer.numHeads ?? 8}</span>
                </div>
              </>
            )}
          </div>
        )}
      </div>

      {/* Footer: activation + dropout */}
      <div
        className="flex items-center justify-between px-2 py-0.5 mt-auto border-t"
        style={{ borderTopColor: `${themeColors.gridBorder}22`, background: blockColor + 'ee' }}
      >
        <span className="text-[8px] font-mono font-semibold uppercase tracking-wide" style={{ color: activationHue }}>
          {layer.activationFunction === 'none' ? 'linear' : layer.activationFunction.replace('_', ' ')}
        </span>
        {layer.dropout > 0 && (
          <span className="text-[8px] font-mono" style={{ color: themeColors.cellSubtext }}>
            d={layer.dropout}
          </span>
        )}
      </div>

      {/* Input / Output Handle Ports */}
      <div
        className="absolute w-3 h-3 rounded-full border cursor-crosshair z-30 hover:scale-125 transition-all shadow-md"
        style={{
          left: '-6px',
          top: '50%',
          transform: 'translateY(-50%)',
          backgroundColor: blockColor,
          borderColor: accentColor,
        }}
        onMouseUp={(e) => {
          e.stopPropagation();
          onConnectEnd?.(layer.id);
        }}
        title="Input Connection Handle"
      />
      <div
        className="absolute w-3 h-3 rounded-full border cursor-crosshair z-30 hover:scale-125 transition-all shadow-md"
        style={{
          right: '-6px',
          top: '50%',
          transform: 'translateY(-50%)',
          backgroundColor: blockColor,
          borderColor: accentColor,
        }}
        onMouseDown={(e) => {
          e.stopPropagation();
          onConnectStart?.(layer.id);
        }}
        title="Output Connection Handle"
      />
    </div>
  );
}
