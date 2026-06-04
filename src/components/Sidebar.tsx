// ─────────────────────────────────────────────────────────────────────────────
// Zeal Neural — Left Sidebar (Full Implementation)
// ─────────────────────────────────────────────────────────────────────────────

import React, { useState } from 'react';
import {
  Layers, Download, Trash2, ChevronRight, ChevronDown,
  GripVertical, Eye, EyeOff, Settings, Zap, BarChart3, Copy
} from 'lucide-react';
import { useCanvasStore } from '@/store/canvasStore';
import { NeuralLayer, PIPELINE_COLORS } from '@/types/neural';
import { generatePyTorchCode } from '@/utils/codeGenerator';

// ── Layer row in pipeline list ────────────────────────────────────────────────

function LayerRow({
  layer,
  index,
  accentColor,
  onOpenModal,
}: {
  layer: NeuralLayer;
  index: number;
  accentColor: string;
  onOpenModal: () => void;
}) {
  const updateLayer  = useCanvasStore((s) => s.updateLayer);
  const deleteLayer  = useCanvasStore((s) => s.deleteLayer);
  const duplicateLayer = useCanvasStore((s) => s.duplicateLayer);
  const openModal    = useCanvasStore((s) => s.openModal);
  const [hovered, setHovered] = useState(false);

  return (
    <div
      className="flex items-center gap-1.5 px-2 py-1.5 mx-2 mb-1 rounded-md cursor-pointer transition-all group"
      style={{
        background: hovered ? '#1a1a28' : 'transparent',
        border:     `1px solid ${hovered ? accentColor + '55' : '#1a1a28'}`,
      }}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onClick={onOpenModal}
    >
      {/* Drag handle */}
      <GripVertical size={10} color="#4a4a6a" className="shrink-0 cursor-grab" />

      {/* Index */}
      <span className="text-[9px] font-mono w-4 text-center shrink-0" style={{ color: '#4a4a6a' }}>
        {index + 1}
      </span>

      {/* Info */}
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-1">
          <span
            className="text-[9px] font-mono px-1 rounded"
            style={{ background: `${accentColor}22`, color: accentColor, border: `1px solid ${accentColor}33` }}
          >
            {layer.layerType.toUpperCase()}
          </span>
          <span className="text-[10px] font-mono truncate" style={{ color: '#e2e2f0' }}>
            {layer.label || `Layer ${index + 1}`}
          </span>
        </div>
        <div className="text-[9px] font-mono mt-0.5" style={{ color: '#8888aa' }}>
          {layer.neurons}n · {layer.activationFunction}{layer.dropout > 0 ? ` · d=${layer.dropout}` : ''}
        </div>
      </div>

      {/* Actions on hover */}
      {hovered && (
        <div className="flex items-center gap-0.5 shrink-0">
          <button
            onClick={(e) => { e.stopPropagation(); updateLayer(layer.id, { isActive: !layer.isActive }); }}
            className="p-0.5 rounded hover:bg-white/10 transition-colors"
            title={layer.isActive ? 'Deactivate' : 'Activate'}
          >
            {layer.isActive
              ? <Eye    size={10} color="#43e97b" />
              : <EyeOff size={10} color="#4a4a6a" />}
          </button>
          <button
            onClick={(e) => { e.stopPropagation(); duplicateLayer(layer.id); }}
            className="p-0.5 rounded hover:bg-white/10 transition-colors"
            title="Duplicate"
          >
            <Copy size={10} color="#8888aa" />
          </button>
          <button
            onClick={(e) => { e.stopPropagation(); deleteLayer(layer.id); }}
            className="p-0.5 rounded hover:bg-white/10 transition-colors"
            title="Delete"
          >
            <Trash2 size={10} color="#ff6584" />
          </button>
        </div>
      )}
    </div>
  );
}

// ── Pipeline section ─────────────────────────────────────────────────────────

function PipelineSection({ pipelineId }: { pipelineId: string }) {
  const pipeline   = useCanvasStore((s) => s.pipelines[pipelineId]);
  const allLayers  = useCanvasStore((s) => s.layers);
  const activePipelineId = useCanvasStore((s) => s.activePipelineId);
  const setActivePipeline = useCanvasStore((s) => s.setActivePipeline);
  const openModal  = useCanvasStore((s) => s.openModal);
  const [collapsed, setCollapsed] = useState(false);

  if (!pipeline) return null;

  const activeLayers = pipeline.layerIds
    .map((id) => allLayers[id])
    .filter((l): l is NeuralLayer => !!l && l.isActive);

  const isActive = activePipelineId === pipelineId;
  const color    = pipeline.boundingBoxColor;

  return (
    <div className="mb-2">
      {/* Section header */}
      <button
        className="flex items-center gap-2 w-full px-3 py-1.5 text-left transition-all"
        style={{
          background:   isActive ? `${color}11` : 'transparent',
          borderLeft:   `2px solid ${isActive ? color : 'transparent'}`,
        }}
        onClick={() => { setActivePipeline(pipelineId); setCollapsed(!collapsed); }}
      >
        {collapsed
          ? <ChevronRight size={10} color={color} />
          : <ChevronDown  size={10} color={color} />}
        <span className="w-2 h-2 rounded-full" style={{ background: color }} />
        <span className="text-[10px] font-mono font-semibold flex-1 truncate" style={{ color: isActive ? color : '#e2e2f0' }}>
          {pipeline.name}
        </span>
        <span
          className="text-[9px] font-mono px-1.5 rounded"
          style={{ background: `${color}22`, color, border: `1px solid ${color}44` }}
        >
          {activeLayers.length}
        </span>
      </button>

      {/* Layer list */}
      {!collapsed && (
        <div className="py-1">
          {activeLayers.length === 0 ? (
            <div className="px-4 py-2 text-[10px] font-mono" style={{ color: '#4a4a6a' }}>
              No active layers yet
            </div>
          ) : (
            activeLayers.map((layer, i) => (
              <LayerRow
                key={layer.id}
                layer={layer}
                index={i}
                accentColor={color}
                onOpenModal={() => {}}
              />
            ))
          )}
        </div>
      )}
    </div>
  );
}

// ── Stats section ─────────────────────────────────────────────────────────────

function ArchStats() {
  const pipelines  = useCanvasStore((s) => s.pipelines);
  const allLayers  = useCanvasStore((s) => s.layers);
  const activePipelineId = useCanvasStore((s) => s.activePipelineId);

  const pipeline   = activePipelineId ? pipelines[activePipelineId] : null;
  if (!pipeline) return null;

  const layers     = pipeline.layerIds.map((id) => allLayers[id]).filter((l): l is NeuralLayer => !!l && l.isActive);
  const totalParams = layers.reduce((acc, l, i) => {
    const inF  = i === 0 ? (l.inputFeatures ?? l.neurons) : layers[i - 1]?.neurons ?? l.neurons;
    const outF = l.neurons;
    return acc + inF * outF + outF; // weights + biases
  }, 0);

  const formatNum = (n: number) =>
    n >= 1_000_000 ? `${(n / 1_000_000).toFixed(1)}M`
    : n >= 1_000   ? `${(n / 1_000).toFixed(1)}K`
    : String(n);

  return (
    <div className="mx-3 mb-3 p-2.5 rounded-lg" style={{ background: '#1a1a28', border: '1px solid #2a2a3d' }}>
      <div className="flex items-center gap-1.5 mb-2">
        <BarChart3 size={11} color={pipeline.boundingBoxColor} />
        <span className="text-[9px] font-mono uppercase tracking-widest" style={{ color: '#8888aa' }}>
          Architecture Stats
        </span>
      </div>
      <div className="grid grid-cols-2 gap-1.5">
        {[
          { label: 'Layers',  value: layers.length },
          { label: '~Params', value: formatNum(totalParams) },
          { label: 'Batch',   value: pipeline.globalParams.batchSize },
          { label: 'Epochs',  value: pipeline.globalParams.epochs },
        ].map(({ label, value }) => (
          <div key={label} className="p-1.5 rounded" style={{ background: '#12121a' }}>
            <div className="text-[9px] font-mono" style={{ color: '#4a4a6a' }}>{label}</div>
            <div className="text-xs font-mono font-bold" style={{ color: '#e2e2f0' }}>{value}</div>
          </div>
        ))}
      </div>
    </div>
  );
}

// ── Main Sidebar ──────────────────────────────────────────────────────────────

export function Sidebar() {
  const pipelines     = useCanvasStore((s) => s.pipelines);
  const allLayers     = useCanvasStore((s) => s.layers);
  const resetCanvas   = useCanvasStore((s) => s.resetCanvas);
  const activePipelineId = useCanvasStore((s) => s.activePipelineId);
  const [exporting, setExporting] = useState(false);

  const handleExport = () => {
    setExporting(true);
    try {
      // Build ordered list of active pipelines + layers
      const activePipelines = Object.values(pipelines).filter(
        (p) => p.layerIds.some((id) => allLayers[id]?.isActive),
      );
      if (activePipelines.length === 0) {
        alert('Add at least one active layer before exporting.');
        return;
      }
      const code = generatePyTorchCode(activePipelines, allLayers);
      const blob = new Blob([code], { type: 'text/x-python' });
      const url  = URL.createObjectURL(blob);
      const a    = document.createElement('a');
      a.href     = url;
      a.download = 'architecture.py';
      a.click();
      URL.revokeObjectURL(url);
    } finally {
      setTimeout(() => setExporting(false), 800);
    }
  };

  return (
    <div
      className="flex flex-col w-52 shrink-0 h-full overflow-hidden z-40"
      style={{ background: '#12121a', borderRight: '1px solid #1a1a28' }}
    >
      {/* ── Header ─────────────────────────────────────────────────────────── */}
      <div
        className="px-3 py-3 flex items-center gap-2"
        style={{ borderBottom: '1px solid #1a1a28' }}
      >
        <Layers size={13} color="#6c63ff" />
        <span className="text-xs font-mono font-semibold" style={{ color: '#e2e2f0' }}>
          Layers
        </span>
        <span
          className="ml-auto text-[9px] font-mono px-1.5 rounded"
          style={{ background: '#6c63ff22', color: '#6c63ff', border: '1px solid #6c63ff44' }}
        >
          {Object.values(allLayers).filter((l) => l.isActive).length} active
        </span>
      </div>

      {/* ── Pipeline sections ───────────────────────────────────────────────── */}
      <div className="flex-1 overflow-y-auto py-2">
        {Object.keys(pipelines).length === 0 ? (
          <div className="px-4 py-6 text-center text-[10px] font-mono" style={{ color: '#4a4a6a' }}>
            Click any canvas cell<br />to add your first layer
          </div>
        ) : (
          Object.keys(pipelines).map((id) => (
            <PipelineSection key={id} pipelineId={id} />
          ))
        )}
      </div>

      {/* ── Stats ───────────────────────────────────────────────────────────── */}
      <ArchStats />

      {/* ── Footer ─────────────────────────────────────────────────────────── */}
      <div className="px-3 pb-3 space-y-2" style={{ borderTop: '1px solid #1a1a28', paddingTop: 12 }}>
        {/* Export PyTorch */}
        <button
          onClick={handleExport}
          disabled={exporting}
          className="w-full py-2 rounded-lg text-xs font-mono font-semibold flex items-center justify-center gap-2 transition-all"
          style={{
            background: exporting ? '#6c63ff44' : 'linear-gradient(135deg, #6c63ff, #8b63ff)',
            color:      '#ffffff',
            boxShadow:  '0 4px 12px #6c63ff44',
            opacity:    exporting ? 0.8 : 1,
          }}
        >
          {exporting ? (
            <><Zap size={12} className="animate-pulse" /> Generating…</>
          ) : (
            <><Download size={12} /> Export PyTorch</>
          )}
        </button>

        {/* Reset */}
        <button
          onClick={() => {
            if (window.confirm('Reset the entire canvas? This cannot be undone.')) {
              resetCanvas();
            }
          }}
          className="w-full py-1.5 rounded text-xs font-mono flex items-center justify-center gap-1.5 transition-all"
          style={{ background: '#1a1a28', border: '1px solid #2a2a3d', color: '#8888aa' }}
          onMouseEnter={(e) => { e.currentTarget.style.borderColor = '#ff6584'; e.currentTarget.style.color = '#ff6584'; }}
          onMouseLeave={(e) => { e.currentTarget.style.borderColor = '#2a2a3d'; e.currentTarget.style.color = '#8888aa'; }}
        >
          <Trash2 size={10} /> Reset Canvas
        </button>
      </div>
    </div>
  );
}
