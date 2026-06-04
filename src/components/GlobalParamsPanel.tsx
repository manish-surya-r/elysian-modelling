// ─────────────────────────────────────────────────────────────────────────────
// Zeal Neural — Global Params Panel
// Floats over the canvas when a pipeline's bounding box label is clicked.
// Controls: batch size, epochs, learning rate, optimizer, loss, metrics.
// ─────────────────────────────────────────────────────────────────────────────

import React, { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { X, Settings2, ChevronDown } from 'lucide-react';
import { useCanvasStore } from '@/store/canvasStore';
import { GlobalParams } from '@/types/neural';

// ── Shared mini primitives ────────────────────────────────────────────────────

function FieldLabel({ children }: { children: React.ReactNode }) {
  return (
    <span className="block text-[10px] font-mono uppercase tracking-widest mb-1" style={{ color: '#8888aa' }}>
      {children}
    </span>
  );
}

function MiniSelect<T extends string>({
  value,
  options,
  onChange,
  accent,
}: {
  value: T;
  options: { value: T; label: string }[];
  onChange: (v: T) => void;
  accent: string;
}) {
  return (
    <div className="relative">
      <select
        value={value}
        onChange={(e) => onChange(e.target.value as T)}
        className="w-full appearance-none px-3 py-1.5 rounded text-xs font-mono outline-none cursor-pointer"
        style={{
          background: '#0a0a1a',
          border:     '1px solid #2a2a3d',
          color:      '#e2e2f0',
        }}
        onFocus={(e) => { e.target.style.borderColor = accent; }}
        onBlur={(e)  => { e.target.style.borderColor = '#2a2a3d'; }}
      >
        {options.map((o) => (
          <option key={o.value} value={o.value} style={{ background: '#12121a' }}>
            {o.label}
          </option>
        ))}
      </select>
      <ChevronDown className="absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none" size={11} color="#8888aa" />
    </div>
  );
}

function NumberInput({
  value,
  onChange,
  min,
  max,
  step,
  accent,
}: {
  value: number;
  onChange: (v: number) => void;
  min?: number;
  max?: number;
  step?: number;
  accent: string;
}) {
  return (
    <input
      type="number"
      value={value}
      min={min}
      max={max}
      step={step ?? 1}
      onChange={(e) => onChange(parseFloat(e.target.value))}
      className="w-full px-3 py-1.5 rounded text-xs font-mono outline-none text-right"
      style={{
        background: '#0a0a1a',
        border:     '1px solid #2a2a3d',
        color:      '#e2e2f0',
      }}
      onFocus={(e) => { e.target.style.borderColor = accent; }}
      onBlur={(e)  => { e.target.style.borderColor = '#2a2a3d'; }}
    />
  );
}

// ── Panel ─────────────────────────────────────────────────────────────────────

interface GlobalParamsPanelProps {
  pipelineId: string;
  onClose: () => void;
}

const OPTIMIZER_OPTIONS: { value: GlobalParams['optimizer']; label: string }[] = [
  { value: 'adam',    label: 'Adam' },
  { value: 'adamw',   label: 'AdamW' },
  { value: 'sgd',     label: 'SGD (with momentum)' },
  { value: 'rmsprop', label: 'RMSProp' },
  { value: 'adagrad', label: 'Adagrad' },
];

const LOSS_OPTIONS: { value: GlobalParams['lossFunction']; label: string }[] = [
  { value: 'cross_entropy', label: 'CrossEntropyLoss' },
  { value: 'mse',           label: 'MSELoss' },
  { value: 'bce',           label: 'BCEWithLogitsLoss' },
  { value: 'nll',           label: 'NLLLoss' },
  { value: 'huber',         label: 'HuberLoss (SmoothL1)' },
  { value: 'custom',        label: 'Custom (define in code)' },
];

export function GlobalParamsPanel({ pipelineId, onClose }: GlobalParamsPanelProps) {
  const pipeline     = useCanvasStore((s) => s.pipelines[pipelineId]);
  const updatePipeline = useCanvasStore((s) => s.updatePipeline);
  const panelRef     = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (panelRef.current && !panelRef.current.contains(e.target as Node)) onClose();
    };
    const id = setTimeout(() => document.addEventListener('mousedown', handler), 50);
    return () => { clearTimeout(id); document.removeEventListener('mousedown', handler); };
  }, [onClose]);

  useEffect(() => {
    const handler = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [onClose]);

  if (!pipeline) return null;

  const { globalParams } = pipeline;
  const accent = pipeline.boundingBoxColor;

  const update = (patch: Partial<GlobalParams>) =>
    updatePipeline(pipelineId, {
      globalParams: { ...globalParams, ...patch },
    });

  return createPortal(
    <div
      ref={panelRef}
      className="fixed z-[9998] rounded-xl overflow-hidden animate-slide-up"
      style={{
        right:      24,
        bottom:     24,
        width:      300,
        background: '#12121a',
        border:     `1.5px solid ${accent}55`,
        boxShadow:  `0 8px 40px #00000088, 0 0 0 1px ${accent}22`,
      }}
    >
      {/* Accent strip */}
      <div className="h-[3px]" style={{ background: accent }} />

      {/* Header */}
      <div className="flex items-center gap-2 px-4 py-3" style={{ borderBottom: '1px solid #1a1a28' }}>
        <Settings2 size={13} color={accent} />
        <span className="text-xs font-semibold font-mono" style={{ color: '#e2e2f0' }}>
          {pipeline.name} — Global Params
        </span>
        <button onClick={onClose} className="ml-auto p-1 rounded hover:bg-white/5">
          <X size={13} color="#8888aa" />
        </button>
      </div>

      {/* Fields */}
      <div className="px-4 py-3 space-y-3">
        {/* Batch size */}
        <div className="grid grid-cols-2 gap-3">
          <div>
            <FieldLabel>Batch Size</FieldLabel>
            <NumberInput value={globalParams.batchSize} onChange={(v) => update({ batchSize: v })} min={1} max={4096} accent={accent} />
          </div>
          <div>
            <FieldLabel>Epochs</FieldLabel>
            <NumberInput value={globalParams.epochs} onChange={(v) => update({ epochs: v })} min={1} max={10000} accent={accent} />
          </div>
        </div>

        {/* Learning rate */}
        <div>
          <FieldLabel>Learning Rate</FieldLabel>
          <NumberInput value={globalParams.learningRate} onChange={(v) => update({ learningRate: v })} min={1e-7} max={1} step={0.0001} accent={accent} />
        </div>

        {/* Optimizer */}
        <div>
          <FieldLabel>Optimizer</FieldLabel>
          <MiniSelect value={globalParams.optimizer} options={OPTIMIZER_OPTIONS} onChange={(v) => update({ optimizer: v })} accent={accent} />
        </div>

        {/* Loss function */}
        <div>
          <FieldLabel>Loss Function</FieldLabel>
          <MiniSelect value={globalParams.lossFunction} options={LOSS_OPTIONS} onChange={(v) => update({ lossFunction: v })} accent={accent} />
        </div>

        {/* Metrics */}
        <div>
          <FieldLabel>Tracked Metrics</FieldLabel>
          <div className="flex flex-wrap gap-1">
            {['accuracy', 'loss', 'val_accuracy', 'val_loss', 'f1', 'precision', 'recall', 'auc'].map((m) => {
              const active = globalParams.metrics.includes(m);
              return (
                <button
                  key={m}
                  onClick={() =>
                    update({
                      metrics: active
                        ? globalParams.metrics.filter((x) => x !== m)
                        : [...globalParams.metrics, m],
                    })
                  }
                  className="px-2 py-0.5 rounded text-[10px] font-mono transition-all"
                  style={{
                    background: active ? `${accent}22` : '#1a1a28',
                    border:     `1px solid ${active ? accent : '#2a2a3d'}`,
                    color:      active ? accent : '#8888aa',
                  }}
                >
                  {m}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Footer hint */}
      <div className="px-4 py-2" style={{ borderTop: '1px solid #1a1a28' }}>
        <span className="text-[9px] font-mono" style={{ color: '#4a4a6a' }}>
          These values appear in the exported architecture.py training loop
        </span>
      </div>
    </div>,
    document.body,
  );
}
