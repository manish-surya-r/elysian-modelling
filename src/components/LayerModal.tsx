// ─────────────────────────────────────────────────────────────────────────────
// Elysian [modelling] — Layer Configuration Modal (Popover)
// ─────────────────────────────────────────────────────────────────────────────

import React, { useRef, useEffect, useState, useCallback } from 'react';
import { createPortal } from 'react-dom';
import {
  X, Zap, Sliders, Trash2, Copy, ChevronDown,
  ToggleLeft, ToggleRight, Brain, AlertCircle
} from 'lucide-react';
import { useCanvasStore } from '@/store/canvasStore';
import {
  ACTIVATION_OPTIONS,
  WEIGHT_INIT_OPTIONS,
  WEIGHT_BALANCING_OPTIONS,
  LAYER_TYPE_OPTIONS,
  LAYER_ROLE_OPTIONS,
  NEURON_PRESETS,
  DROPOUT_PRESETS,
  ActivationFunction,
  WeightInitialization,
  WeightBalancing,
  LayerType,
  LayerRole,
  neuronCountToHeight,
  CELL_BASE_HEIGHT,
} from '@/types/modelling';

// ── Shared styled primitives ──────────────────────────────────────────────────

function Label({ children }: { children: React.ReactNode }) {
  return (
    <span className="block text-[10px] font-mono uppercase tracking-widest mb-1" style={{ color: '#8888aa' }}>
      {children}
    </span>
  );
}

function Select<T extends string>({
  value,
  options,
  onChange,
  accentColor,
}: {
  value: T;
  options: { value: T; label: string }[];
  onChange: (v: T) => void;
  accentColor: string;
}) {
  return (
    <div className="relative">
      <select
        value={value}
        onChange={(e) => onChange(e.target.value as T)}
        className="w-full appearance-none px-3 py-1.5 rounded-md text-xs font-mono cursor-pointer pr-8 outline-none transition-all"
        style={{
          background:  '#0a0a1a',
          border:      `1px solid #2a2a3d`,
          color:       '#e2e2f0',
        }}
        onFocus={(e) => { e.target.style.borderColor = accentColor; }}
        onBlur={(e)  => { e.target.style.borderColor = '#2a2a3d'; }}
      >
        {options.map((o) => (
          <option key={o.value} value={o.value} style={{ background: '#12121a' }}>
            {o.label}
          </option>
        ))}
      </select>
      <ChevronDown
        className="absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none"
        size={12}
        color="#8888aa"
      />
    </div>
  );
}

function NeuronSlider({
  value,
  onChange,
  accentColor,
}: {
  value: number;
  onChange: (v: number) => void;
  accentColor: string;
}) {
  const [inputVal, setInputVal] = useState(String(value));

  useEffect(() => { setInputVal(String(value)); }, [value]);

  const commit = () => {
    const n = parseInt(inputVal, 10);
    if (!isNaN(n) && n > 0 && n <= 8192) onChange(n);
    else setInputVal(String(value));
  };

  return (
    <div className="space-y-2">
      {/* Preset chips */}
      <div className="flex flex-wrap gap-1">
        {NEURON_PRESETS.map((n) => (
          <button
            key={n}
            onClick={() => onChange(n)}
            className="px-2 py-0.5 rounded text-[10px] font-mono transition-all"
            style={{
              background: value === n ? `${accentColor}33` : '#1a1a28',
              border:     `1px solid ${value === n ? accentColor : '#2a2a3d'}`,
              color:      value === n ? accentColor : '#8888aa',
            }}
          >
            {n}
          </button>
        ))}
      </div>
      {/* Custom input */}
      <div className="flex items-center gap-2">
        <input
          type="number"
          min={1}
          max={8192}
          value={inputVal}
          onChange={(e) => setInputVal(e.target.value)}
          onBlur={commit}
          onKeyDown={(e) => e.key === 'Enter' && commit()}
          className="w-24 px-2 py-1 rounded text-xs font-mono outline-none text-right"
          style={{
            background: '#0a0a1a',
            border:     `1px solid #2a2a3d`,
            color:      '#e2e2f0',
          }}
        />
        <span className="text-[10px] font-mono" style={{ color: '#8888aa' }}>neurons</span>
        {/* Visual height preview */}
        <div
          className="ml-auto text-[10px] font-mono"
          style={{ color: accentColor }}
        >
          {neuronCountToHeight(value)}px tall
        </div>
      </div>
    </div>
  );
}

function DropoutSelector({
  value,
  onChange,
  accentColor,
}: {
  value: number;
  onChange: (v: number) => void;
  accentColor: string;
}) {
  return (
    <div className="flex flex-wrap gap-1">
      {DROPOUT_PRESETS.map((d) => (
        <button
          key={d}
          onClick={() => onChange(d)}
          className="px-2 py-0.5 rounded text-[10px] font-mono transition-all"
          style={{
            background: value === d ? `${accentColor}33` : '#1a1a28',
            border:     `1px solid ${value === d ? accentColor : '#2a2a3d'}`,
            color:      value === d ? accentColor : '#8888aa',
          }}
        >
          {d === 0 ? 'off' : d}
        </button>
      ))}
    </div>
  );
}

// ── Modal proper ──────────────────────────────────────────────────────────────

interface LayerModalProps {
  layerId: string;
  anchorX: number;
  anchorY: number;
  onClose: () => void;
}

const MODAL_WIDTH  = 320;
const MODAL_HEIGHT = 520; // approx

export function LayerModal({ layerId, anchorX, anchorY, onClose }: LayerModalProps) {
  const layer        = useCanvasStore((s) => s.layers[layerId]);
  const updateLayer  = useCanvasStore((s) => s.updateLayer);
  const deleteLayer  = useCanvasStore((s) => s.deleteLayer);
  const duplicateLayer = useCanvasStore((s) => s.duplicateLayer);
  const deactivateLayer = useCanvasStore((s) => s.deactivateLayer);
  const getPipelineForLayer = useCanvasStore((s) => s.getPipelineForLayer);

  const pipeline    = getPipelineForLayer(layerId);
  const accentColor = layer?.colorOverride ?? pipeline?.boundingBoxColor ?? '#6c63ff';

  const activeLayers = useCanvasStore((s) => {
    if (!pipeline) return [];
    return pipeline.layerIds
      .map((id) => s.layers[id])
      .filter((l) => l && l.isActive && l.id !== layerId);
  });

  const [activeTab, setActiveTab] = useState<'config' | 'advanced'>('config');

  // Position the modal so it stays within viewport
  const modalRef = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState({ left: anchorX + 20, top: anchorY - MODAL_HEIGHT / 2 });

  useEffect(() => {
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    let left = anchorX + 20;
    let top  = anchorY - MODAL_HEIGHT / 2;
    if (left + MODAL_WIDTH > vw - 12) left = anchorX - MODAL_WIDTH - 20;
    if (top < 12) top = 12;
    if (top + MODAL_HEIGHT > vh - 12) top = vh - MODAL_HEIGHT - 12;
    setPos({ left, top });
  }, [anchorX, anchorY]);

  // Click-outside close
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (modalRef.current && !modalRef.current.contains(e.target as Node)) {
        onClose();
      }
    };
    // Delay so the click that opened the modal doesn't immediately close it
    const id = setTimeout(() => document.addEventListener('mousedown', handler), 50);
    return () => {
      clearTimeout(id);
      document.removeEventListener('mousedown', handler);
    };
  }, [onClose]);

  // Keyboard close
  useEffect(() => {
    const handler = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [onClose]);

  if (!layer) return null;

  const update = (patch: Parameters<typeof updateLayer>[1]) =>
    updateLayer(layerId, patch);

  const modal = (
    <div
      ref={modalRef}
      className="fixed z-[9999] rounded-xl overflow-hidden flex flex-col animate-slide-up"
      style={{
        left:        pos.left,
        top:         pos.top,
        width:       MODAL_WIDTH,
        maxHeight:   '85vh',
        background:  '#12121a',
        border:      `1.5px solid ${accentColor}66`,
        boxShadow:   `0 8px 40px #00000088, 0 0 0 1px ${accentColor}22`,
        fontFamily:  'Inter, system-ui, sans-serif',
      }}
    >
      {/* ── Top accent bar ─────────────────────────────────────────────── */}
      <div className="h-[3px]" style={{ background: accentColor }} />

      {/* ── Header ─────────────────────────────────────────────────────── */}
      <div className="flex items-center justify-between px-4 py-3" style={{ borderBottom: '1px solid #1a1a28' }}>
        <div className="flex items-center gap-2">
          <Brain size={14} color={accentColor} />
          <span className="text-sm font-semibold" style={{ color: '#e2e2f0' }}>
            {layer.label || `Layer (${layer.gridX}, ${layer.gridY})`}
          </span>
        </div>
        <div className="flex items-center gap-1">
          {/* Active toggle */}
          <button
            onClick={() => update({ isActive: !layer.isActive })}
            className="flex items-center gap-1 px-2 py-1 rounded text-[10px] font-mono transition-all"
            style={{
              background: layer.isActive ? `${accentColor}22` : '#1a1a28',
              border:     `1px solid ${layer.isActive ? accentColor : '#2a2a3d'}`,
              color:      layer.isActive ? accentColor : '#8888aa',
            }}
            title={layer.isActive ? 'Deactivate layer' : 'Activate layer'}
          >
            {layer.isActive
              ? <><ToggleRight size={12} /> Active</>
              : <><ToggleLeft  size={12} /> Inactive</>}
          </button>
          <button onClick={onClose} className="p-1 rounded hover:bg-white/5 transition-colors ml-1">
            <X size={14} color="#8888aa" />
          </button>
        </div>
      </div>

      {/* ── Tabs ───────────────────────────────────────────────────────── */}
      <div className="flex px-4 pt-2 gap-3" style={{ borderBottom: '1px solid #1a1a28' }}>
        {(['config', 'advanced'] as const).map((tab) => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
            className="pb-2 text-xs font-mono capitalize transition-all"
            style={{
              color:       activeTab === tab ? accentColor : '#8888aa',
              borderBottom: activeTab === tab ? `2px solid ${accentColor}` : '2px solid transparent',
            }}
          >
            {tab}
          </button>
        ))}
      </div>

      {/* ── Content (scrollable) ───────────────────────────────────────── */}
      <div className="overflow-y-auto flex-1 px-4 py-3 space-y-4" style={{ scrollbarWidth: 'thin' }}>

        {activeTab === 'config' && (
          <>
            {/* Layer label */}
            <div>
              <Label>Label</Label>
              <input
                type="text"
                placeholder="e.g. Encoder Layer 1"
                value={layer.label}
                maxLength={40}
                onChange={(e) => update({ label: e.target.value })}
                className="w-full px-3 py-1.5 rounded-md text-xs font-mono outline-none"
                style={{
                  background: '#0a0a1a',
                  border:     '1px solid #2a2a3d',
                  color:      '#e2e2f0',
                }}
              />
            </div>

            {/* Layer Role (Input / Hidden / Output) */}
            <div>
              <Label>Layer Role</Label>
              <div className="flex gap-1.5">
                {LAYER_ROLE_OPTIONS.map((opt) => (
                  <button
                    key={opt.value}
                    onClick={() => update({ layerRole: opt.value as LayerRole })}
                    className="flex-1 py-1.5 rounded text-[10px] font-mono font-semibold transition-all"
                    style={{
                      background: layer.layerRole === opt.value ? `${opt.color}28` : '#1a1a28',
                      border:     `1px solid ${layer.layerRole === opt.value ? opt.color : '#2a2a3d'}`,
                      color:      layer.layerRole === opt.value ? opt.color : '#8888aa',
                    }}
                  >
                    {opt.label.split(' ')[0]}
                  </button>
                ))}
              </div>
            </div>

            {/* Input Specs Configuration (Only visible for Input role) */}
            {layer.layerRole === 'input' && (
              <div className="space-y-3 p-3 rounded-lg border border-[#2a2a3d] bg-[#0a0a1a]">
                <div className="flex items-center justify-between">
                  <span className="text-[9px] font-mono uppercase tracking-widest text-[#8888aa] font-bold">Inputs List</span>
                  <button
                    onClick={() => {
                      const list = layer.inputs ? [...layer.inputs] : [];
                      list.push({ name: `input_${list.length}`, shape: '128', dataType: 'float32' });
                      update({ inputs: list });
                    }}
                    className="text-[9px] font-mono px-2 py-0.5 rounded bg-[#6c63ff] text-white hover:bg-[#8b83ff] font-semibold"
                  >
                    + Add Input
                  </button>
                </div>
                <div className="space-y-2 max-h-[150px] overflow-y-auto pr-1">
                  {(layer.inputs || [{ name: 'input_0', shape: '128', dataType: 'float32' }]).map((inp, idx) => (
                    <div key={idx} className="flex flex-col gap-1 p-2 rounded bg-[#12121a] border border-[#1a1a28]">
                      <div className="flex items-center justify-between">
                        <span className="text-[9px] font-mono text-[#6c63ff] font-bold">#{idx + 1} Input</span>
                        {idx > 0 && (
                          <button
                            onClick={() => {
                              const list = [...(layer.inputs || [])];
                              list.splice(idx, 1);
                              update({ inputs: list });
                            }}
                            className="text-[8px] font-mono text-[#ff6584] hover:underline"
                          >
                            Remove
                          </button>
                        )}
                      </div>
                      <div className="grid grid-cols-3 gap-1">
                        <div>
                          <label className="text-[8px] font-mono text-gray-500 block">Name</label>
                          <input
                            type="text"
                            value={inp.name}
                            onChange={(e) => {
                              const list = [...(layer.inputs || [])];
                              list[idx] = { ...inp, name: e.target.value };
                              update({ inputs: list });
                            }}
                            className="w-full px-1.5 py-0.5 rounded text-[9px] font-mono bg-[#0a0a1a] border border-[#2a2a3d] text-white outline-none"
                          />
                        </div>
                        <div>
                          <label className="text-[8px] font-mono text-gray-500 block">Shape</label>
                          <input
                            type="text"
                            value={inp.shape}
                            onChange={(e) => {
                              const list = [...(layer.inputs || [])];
                              list[idx] = { ...inp, shape: e.target.value };
                              update({ inputs: list });
                            }}
                            className="w-full px-1.5 py-0.5 rounded text-[9px] font-mono bg-[#0a0a1a] border border-[#2a2a3d] text-white outline-none"
                          />
                        </div>
                        <div>
                          <label className="text-[8px] font-mono text-gray-500 block">Type</label>
                          <select
                            value={inp.dataType}
                            onChange={(e) => {
                              const list = [...(layer.inputs || [])];
                              list[idx] = { ...inp, dataType: e.target.value };
                              update({ inputs: list });
                            }}
                            className="w-full px-1 py-0.5 rounded text-[9px] font-mono bg-[#0a0a1a] border border-[#2a2a3d] text-white outline-none"
                          >
                            {['float32', 'float64', 'int32', 'int64', 'uint8', 'bool', 'string'].map((dt) => (
                              <option key={dt} value={dt}>{dt}</option>
                            ))}
                          </select>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Layer type */}
            <div>
              <Label>Layer Type</Label>
              <Select
                value={layer.layerType}
                options={LAYER_TYPE_OPTIONS}
                onChange={(v) => update({ layerType: v as LayerType })}
                accentColor={accentColor}
              />
            </div>

            {/* Neurons */}
            <div>
              <Label>Neurons / Output Features</Label>
              <NeuronSlider
                value={layer.neurons}
                onChange={(v) => update({ neurons: v })}
                accentColor={accentColor}
              />
            </div>

            {/* Input features override */}
            <div>
              <Label>Input Features (override)</Label>
              <div className="flex items-center gap-2">
                <input
                  type="number"
                  min={1}
                  max={8192}
                  placeholder="auto"
                  value={layer.inputFeatures ?? ''}
                  onChange={(e) => {
                    const v = e.target.value === '' ? null : parseInt(e.target.value, 10);
                    update({ inputFeatures: v && !isNaN(v) ? v : null });
                  }}
                  className="w-24 px-2 py-1 rounded text-xs font-mono outline-none text-right"
                  style={{
                    background: '#0a0a1a',
                    border:     '1px solid #2a2a3d',
                    color:      '#e2e2f0',
                  }}
                />
                <span className="text-[10px] font-mono" style={{ color: '#4a4a6a' }}>
                  leave blank = auto from prev layer
                </span>
              </div>
            </div>

            {/* Activation function */}
            <div>
              <Label>Activation Function</Label>
              <Select
                value={layer.activationFunction}
                options={ACTIVATION_OPTIONS}
                onChange={(v) => update({ activationFunction: v as ActivationFunction })}
                accentColor={accentColor}
              />
            </div>

            {/* Dropout */}
            <div>
              <Label>Dropout Rate</Label>
              <DropoutSelector
                value={layer.dropout}
                onChange={(v) => update({ dropout: v })}
                accentColor={accentColor}
              />
            </div>
          </>
        )}

        {activeTab === 'advanced' && (
          <>
            {/* Custom DAG Connections */}
            <div className="space-y-3 p-3 rounded-lg border border-[#2a2a3d] bg-[#0a0a1a] mb-4">
              <span className="block text-[9px] font-mono uppercase tracking-widest text-[#8888aa] font-bold">Custom DAG Connections</span>
              
              <div>
                <Label>Custom Input Layer</Label>
                <select
                  value={layer.inputLayerId ?? ''}
                  onChange={(e) => update({ inputLayerId: e.target.value === '' ? null : e.target.value })}
                  className="w-full px-2 py-1.5 rounded text-xs font-mono bg-[#12121a] border border-[#2a2a3d] text-white outline-none"
                >
                  <option value="">-- Sequential Fallback --</option>
                  {(activeLayers || []).map(l => (
                    <option key={l.id} value={l.id}>
                      {l.label || `${l.layerType.toUpperCase()} (${l.gridX}, ${l.gridY})`}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <Label>Custom Output Layer</Label>
                <select
                  value={layer.outputLayerId ?? ''}
                  onChange={(e) => update({ outputLayerId: e.target.value === '' ? null : e.target.value })}
                  className="w-full px-2 py-1.5 rounded text-xs font-mono bg-[#12121a] border border-[#2a2a3d] text-white outline-none"
                >
                  <option value="">-- Sequential Fallback --</option>
                  {(activeLayers || []).map(l => (
                    <option key={l.id} value={l.id}>
                      {l.label || `${l.layerType.toUpperCase()} (${l.gridX}, ${l.gridY})`}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Weight initialization */}
            <div>
              <Label>Weight Initialization</Label>
              <Select
                value={layer.weightInitialization}
                options={WEIGHT_INIT_OPTIONS}
                onChange={(v) => update({ weightInitialization: v as WeightInitialization })}
                accentColor={accentColor}
              />
            </div>

            {/* Weight balancing / regularization */}
            <div>
              <Label>Regularization / Normalization</Label>
              <Select
                value={layer.weightBalancing}
                options={WEIGHT_BALANCING_OPTIONS}
                onChange={(v) => update({ weightBalancing: v as WeightBalancing })}
                accentColor={accentColor}
              />
            </div>

            {/* Color override */}
            <div>
              <Label>Cell Color Override</Label>
              <div className="flex items-center gap-3">
                <input
                  type="color"
                  value={layer.colorOverride ?? accentColor}
                  onChange={(e) => update({ colorOverride: e.target.value })}
                  className="w-8 h-8 rounded cursor-pointer border-0 bg-transparent"
                />
                {layer.colorOverride && (
                  <button
                    onClick={() => update({ colorOverride: null })}
                    className="text-[10px] font-mono underline"
                    style={{ color: '#8888aa' }}
                  >
                    reset to pipeline
                  </button>
                )}
              </div>
            </div>

            {/* Conv/Pool-specific */}
            {(layer.layerType === 'conv1d' || layer.layerType === 'conv2d' || layer.layerType === 'pool2d') && (
              <div className="space-y-3">
                <Label>{layer.layerType === 'pool2d' ? 'Pooling Params' : 'Convolution Params'}</Label>
                
                {layer.layerType === 'pool2d' && (
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-mono" style={{ color: '#8888aa' }}>Pool Type</span>
                    <select
                      value={layer.poolType ?? 'max'}
                      onChange={(e) => update({ poolType: e.target.value as 'max' | 'avg' })}
                      className="px-2.5 py-1 rounded text-xs font-mono bg-[#0a0a1a] border border-[#2a2a3d] text-[#e2e2f0] outline-none"
                    >
                      <option value="max">Max Pooling</option>
                      <option value="avg">Average Pooling</option>
                    </select>
                  </div>
                )}

                {[
                  { label: 'Kernel Size', key: 'kernelSize' as const, def: layer.layerType === 'pool2d' ? 2 : 3 },
                  { label: 'Stride',      key: 'stride'     as const, def: layer.layerType === 'pool2d' ? 2 : 1 },
                  { label: 'Padding',     key: 'padding'    as const, def: 0 },
                ].map(({ label, key, def }) => (
                  <div key={key} className="flex items-center justify-between">
                    <span className="text-[10px] font-mono" style={{ color: '#8888aa' }}>{label}</span>
                    <input
                      type="number"
                      min={0}
                      value={layer[key] ?? def}
                      onChange={(e) => update({ [key]: parseInt(e.target.value, 10) })}
                      className="w-16 px-2 py-1 rounded text-xs font-mono outline-none text-right"
                      style={{ background: '#0a0a1a', border: '1px solid #2a2a3d', color: '#e2e2f0' }}
                    />
                  </div>
                ))}
              </div>
            )}

            {/* Flatten-specific */}
            {layer.layerType === 'flatten' && (
              <div className="space-y-3">
                <Label>Flatten Params</Label>
                {[
                  { label: 'Start Dim', key: 'startDim' as const, def: 1 },
                  { label: 'End Dim',   key: 'endDim'   as const, def: -1 },
                ].map(({ label, key, def }) => (
                  <div key={key} className="flex items-center justify-between">
                    <span className="text-[10px] font-mono" style={{ color: '#8888aa' }}>{label}</span>
                    <input
                      type="number"
                      value={layer[key] ?? def}
                      onChange={(e) => update({ [key]: parseInt(e.target.value, 10) })}
                      className="w-16 px-2 py-1 rounded text-xs font-mono outline-none text-right"
                      style={{ background: '#0a0a1a', border: '1px solid #2a2a3d', color: '#e2e2f0' }}
                    />
                  </div>
                ))}
              </div>
            )}

            {/* LSTM / GRU specific */}
            {(layer.layerType === 'lstm' || layer.layerType === 'gru') && (
              <div className="space-y-3">
                <Label>Recurrent Params</Label>
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-mono" style={{ color: '#8888aa' }}>Num Layers</span>
                  <input
                    type="number"
                    min={1}
                    max={16}
                    value={layer.numLayers ?? 1}
                    onChange={(e) => update({ numLayers: parseInt(e.target.value, 10) })}
                    className="w-16 px-2 py-1 rounded text-xs font-mono outline-none text-right"
                    style={{ background: '#0a0a1a', border: '1px solid #2a2a3d', color: '#e2e2f0' }}
                  />
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-mono" style={{ color: '#8888aa' }}>Bidirectional</span>
                  <button
                    onClick={() => update({ bidirectional: !layer.bidirectional })}
                    className="px-2 py-0.5 rounded text-[10px] font-mono transition-all"
                    style={{
                      background: layer.bidirectional ? `${accentColor}33` : '#1a1a28',
                      border:     `1px solid ${layer.bidirectional ? accentColor : '#2a2a3d'}`,
                      color:      layer.bidirectional ? accentColor : '#8888aa',
                    }}
                  >
                    {layer.bidirectional ? 'On' : 'Off'}
                  </button>
                </div>
              </div>
            )}

            {/* Attention heads */}
            {layer.layerType === 'attention' && (
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-mono" style={{ color: '#8888aa' }}>Num Heads</span>
                <input
                  type="number"
                  min={1}
                  max={64}
                  value={layer.numHeads ?? 8}
                  onChange={(e) => update({ numHeads: parseInt(e.target.value, 10) })}
                  className="w-16 px-2 py-1 rounded text-xs font-mono outline-none text-right"
                  style={{ background: '#0a0a1a', border: '1px solid #2a2a3d', color: '#e2e2f0' }}
                />
              </div>
            )}
          </>
        )}
      </div>

      {/* ── Footer actions ──────────────────────────────────────────────── */}
      <div
        className="flex items-center gap-2 px-4 py-3"
        style={{ borderTop: '1px solid #1a1a28' }}
      >
        <button
          onClick={() => { duplicateLayer(layerId); onClose(); }}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-mono transition-all"
          style={{ background: '#1a1a28', border: '1px solid #2a2a3d', color: '#8888aa' }}
          onMouseEnter={(e) => { e.currentTarget.style.borderColor = accentColor; e.currentTarget.style.color = accentColor; }}
          onMouseLeave={(e) => { e.currentTarget.style.borderColor = '#2a2a3d'; e.currentTarget.style.color = '#8888aa'; }}
        >
          <Copy size={11} /> Duplicate
        </button>

        <button
          onClick={() => { deactivateLayer(layerId); onClose(); }}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-mono transition-all"
          style={{ background: '#1a1a28', border: '1px solid #2a2a3d', color: '#8888aa' }}
          onMouseEnter={(e) => { e.currentTarget.style.borderColor = '#f7971e'; e.currentTarget.style.color = '#f7971e'; }}
          onMouseLeave={(e) => { e.currentTarget.style.borderColor = '#2a2a3d'; e.currentTarget.style.color = '#8888aa'; }}
        >
          <ToggleLeft size={11} /> Deactivate
        </button>

        <button
          onClick={() => { deleteLayer(layerId); onClose(); }}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-mono transition-all ml-auto"
          style={{ background: '#1a1a28', border: '1px solid #2a2a3d', color: '#8888aa' }}
          onMouseEnter={(e) => { e.currentTarget.style.borderColor = '#ff6584'; e.currentTarget.style.color = '#ff6584'; }}
          onMouseLeave={(e) => { e.currentTarget.style.borderColor = '#2a2a3d'; e.currentTarget.style.color = '#8888aa'; }}
        >
          <Trash2 size={11} /> Delete
        </button>
      </div>
    </div>
  );

  return createPortal(modal, document.body);
}
