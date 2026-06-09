// ─────────────────────────────────────────────────────────────────────────────
// Elysian [modelling] — Architecture Panel
// Full configuration: training params + metrics + result analysis + export opts
// Opens when user clicks a pipeline tab on the canvas or bottom bar
// ─────────────────────────────────────────────────────────────────────────────

import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  X, Settings2, ChevronDown, BarChart3, FlaskConical,
  FileText, Plus, Trash2, BookOpen, Target, Activity,
  CheckSquare, Download,
} from 'lucide-react';
import { useCanvasStore } from '@/store/canvasStore';
import { GlobalParams, AnalysisConfig } from '@/types/modelling';
import { ExportDialog } from './ExportDialog';

// ── Shared mini primitives ────────────────────────────────────────────────────

function SectionLabel({ children }: { children: React.ReactNode }) {
  return (
    <div
      className="flex items-center gap-1.5 mb-2 mt-1"
      style={{ borderBottom: '1px solid #2a2a3d', paddingBottom: 6 }}
    >
      <span className="text-[10px] font-mono uppercase tracking-widest font-semibold" style={{ color: '#8888aa' }}>
        {children}
      </span>
    </div>
  );
}

function FieldLabel({ children }: { children: React.ReactNode }) {
  return (
    <span className="block text-[9px] font-mono uppercase tracking-widest mb-1" style={{ color: '#6a6a8a' }}>
      {children}
    </span>
  );
}

function MiniSelect<T extends string>({
  value, options, onChange, accent,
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
        className="w-full appearance-none px-2.5 py-1.5 rounded text-xs font-mono outline-none cursor-pointer"
        style={{ background: '#0a0a1a', border: '1px solid #2a2a3d', color: '#e2e2f0' }}
        onFocus={(e) => { e.target.style.borderColor = accent; }}
        onBlur={(e)  => { e.target.style.borderColor = '#2a2a3d'; }}
      >
        {options.map((o) => (
          <option key={o.value} value={o.value} style={{ background: '#12121a' }}>{o.label}</option>
        ))}
      </select>
      <ChevronDown className="absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none" size={10} color="#8888aa" />
    </div>
  );
}

function NumberField({
  value, onChange, min, max, step = 1, accent,
}: {
  value: number; onChange: (v: number) => void;
  min?: number; max?: number; step?: number; accent: string;
}) {
  return (
    <input
      type="number"
      value={value}
      min={min} max={max} step={step}
      onChange={(e) => onChange(parseFloat(e.target.value) || 0)}
      className="w-full px-2.5 py-1.5 rounded text-xs font-mono outline-none text-right"
      style={{ background: '#0a0a1a', border: '1px solid #2a2a3d', color: '#e2e2f0' }}
      onFocus={(e) => { e.target.style.borderColor = accent; }}
      onBlur={(e)  => { e.target.style.borderColor = '#2a2a3d'; }}
    />
  );
}

function TextArea({
  value, onChange, placeholder, rows = 2, accent,
}: {
  value: string; onChange: (v: string) => void;
  placeholder?: string; rows?: number; accent: string;
}) {
  return (
    <textarea
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      rows={rows}
      className="w-full px-2.5 py-1.5 rounded text-xs font-mono outline-none resize-none"
      style={{
        background:  '#0a0a1a',
        border:      '1px solid #2a2a3d',
        color:       '#e2e2f0',
        lineHeight:  '1.5',
      }}
      onFocus={(e) => { e.target.style.borderColor = accent; }}
      onBlur={(e)  => { e.target.style.borderColor = '#2a2a3d'; }}
    />
  );
}

function Toggle({
  checked, onChange, label, accent,
}: {
  checked: boolean; onChange: (v: boolean) => void; label: string; accent: string;
}) {
  return (
    <label className="flex items-center gap-2 cursor-pointer">
      <div
        className="relative w-8 h-4 rounded-full transition-colors"
        style={{ background: checked ? accent : '#2a2a3d' }}
        onClick={() => onChange(!checked)}
      >
        <div
          className="absolute top-0.5 w-3 h-3 rounded-full transition-transform"
          style={{
            background: '#fff',
            transform:  checked ? 'translateX(18px)' : 'translateX(2px)',
          }}
        />
      </div>
      <span className="text-[10px] font-mono" style={{ color: checked ? '#e2e2f0' : '#8888aa' }}>{label}</span>
    </label>
  );
}

// ── Panel ─────────────────────────────────────────────────────────────────────

type TabId = 'training' | 'metrics' | 'analysis';

const OPTIMIZER_OPTIONS: { value: GlobalParams['optimizer']; label: string }[] = [
  { value: 'adam',    label: 'Adam' },
  { value: 'adamw',   label: 'AdamW' },
  { value: 'sgd',     label: 'SGD (+ momentum)' },
  { value: 'rmsprop', label: 'RMSProp' },
  { value: 'adagrad', label: 'Adagrad' },
];

const LOSS_OPTIONS: { value: GlobalParams['lossFunction']; label: string }[] = [
  { value: 'cross_entropy', label: 'CrossEntropyLoss' },
  { value: 'mse',           label: 'MSELoss' },
  { value: 'bce',           label: 'BCEWithLogitsLoss' },
  { value: 'nll',           label: 'NLLLoss' },
  { value: 'huber',         label: 'HuberLoss' },
  { value: 'custom',        label: 'Custom' },
];

const ALL_METRICS = [
  'accuracy', 'loss', 'val_accuracy', 'val_loss',
  'f1', 'precision', 'recall', 'auc',
  'mse', 'mae', 'rmse', 'r2',
];

interface GlobalParamsPanelProps {
  pipelineId: string;
  onClose: () => void;
}

export function GlobalParamsPanel({ pipelineId, onClose }: GlobalParamsPanelProps) {
  const pipeline        = useCanvasStore((s) => s.pipelines[pipelineId]);
  const updatePipeline  = useCanvasStore((s) => s.updatePipeline);
  const allLayers       = useCanvasStore((s) => s.layers);
  const selectLayer     = useCanvasStore((s) => s.selectLayer);
  const deselectAll     = useCanvasStore((s) => s.deselectAll);
  const panelRef        = useRef<HTMLDivElement>(null);
  const [activeTab, setActiveTab] = useState<TabId>('training');
  const [newSectionTitle, setNewSectionTitle] = useState('');
  const [showExport, setShowExport] = useState(false);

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

  const { globalParams, analysisConfig } = pipeline;
  const accent = pipeline.boundingBoxColor;

  // Count active layers in this pipeline
  const activeLayers = pipeline.layerIds
    .map((id) => allLayers[id])
    .filter((l) => l?.isActive);

  const updateParams = (patch: Partial<GlobalParams>) =>
    updatePipeline(pipelineId, { globalParams: { ...globalParams, ...patch } });

  const updateAnalysis = (patch: Partial<AnalysisConfig>) =>
    updatePipeline(pipelineId, {
      analysisConfig: { ...analysisConfig, ...patch },
    });

  const tabs: { id: TabId; label: string; icon: React.ReactNode }[] = [
    { id: 'training', label: 'Training',  icon: <Settings2 size={11} /> },
    { id: 'metrics',  label: 'Metrics',   icon: <BarChart3  size={11} /> },
    { id: 'analysis', label: 'Analysis',  icon: <FlaskConical size={11} /> },
  ];

  const panel = createPortal(
    <div
      ref={panelRef}
      className="fixed z-[9998] rounded-xl overflow-hidden flex flex-col animate-slide-up"
      style={{
        right:      24,
        bottom:     24,
        width:      340,
        maxHeight:  '80vh',
        background: '#12121a',
        border:     `1.5px solid ${accent}55`,
        boxShadow:  `0 8px 40px #00000088, 0 0 0 1px ${accent}22`,
      }}
    >
      {/* Accent strip */}
      <div className="h-[3px]" style={{ background: accent }} />

      {/* Header */}
      <div className="flex items-center gap-2 px-4 py-3" style={{ borderBottom: '1px solid #1a1a28' }}>
        <span className="w-2.5 h-2.5 rounded-full" style={{ background: accent }} />
        <div>
          <span className="text-xs font-semibold font-mono" style={{ color: '#e2e2f0' }}>
            {pipeline.name}
          </span>
          <span className="text-[9px] font-mono ml-2" style={{ color: '#8888aa' }}>
            {activeLayers.length} layers
          </span>
        </div>
        {/* Select all layers in this pipeline */}
        <button
          onClick={() => {
            deselectAll();
            pipeline.layerIds.forEach((id, i) => selectLayer(id, i > 0));
          }}
          className="ml-auto flex items-center gap-1 px-2 py-1 rounded text-[9px] font-mono transition-all"
          style={{ background: `${accent}18`, border: `1px solid ${accent}44`, color: accent }}
          title="Select all layers in this architecture"
        >
          <CheckSquare size={10} />
          Select all
        </button>
        <button onClick={onClose} className="p-1 rounded hover:bg-white/5">
          <X size={13} color="#8888aa" />
        </button>
      </div>

      {/* Tabs */}
      <div className="flex px-4 pt-2" style={{ borderBottom: '1px solid #1a1a28' }}>
        {tabs.map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className="flex items-center gap-1 px-3 pb-2 text-[10px] font-mono transition-all"
            style={{
              color:        activeTab === tab.id ? accent : '#8888aa',
              borderBottom: activeTab === tab.id ? `2px solid ${accent}` : '2px solid transparent',
            }}
          >
            {tab.icon} {tab.label}
          </button>
        ))}
      </div>

      {/* Content */}
      <div className="overflow-y-auto flex-1 px-4 py-3 space-y-3" style={{ scrollbarWidth: 'thin' }}>

        {/* ─── TRAINING TAB ─────────────────────────────────────────────── */}
        {activeTab === 'training' && (
          <>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <FieldLabel>Batch Size</FieldLabel>
                <NumberField value={globalParams.batchSize} onChange={(v) => updateParams({ batchSize: v })} min={1} max={4096} accent={accent} />
              </div>
              <div>
                <FieldLabel>Epochs</FieldLabel>
                <NumberField value={globalParams.epochs} onChange={(v) => updateParams({ epochs: v })} min={1} max={10000} accent={accent} />
              </div>
            </div>

            <div>
              <FieldLabel>Learning Rate</FieldLabel>
              <NumberField value={globalParams.learningRate} onChange={(v) => updateParams({ learningRate: v })} min={1e-7} max={1} step={0.0001} accent={accent} />
            </div>

            <div>
              <FieldLabel>Optimizer</FieldLabel>
              <MiniSelect value={globalParams.optimizer} options={OPTIMIZER_OPTIONS} onChange={(v) => updateParams({ optimizer: v })} accent={accent} />
            </div>

            <div>
              <FieldLabel>Loss Function</FieldLabel>
              <MiniSelect value={globalParams.lossFunction} options={LOSS_OPTIONS} onChange={(v) => updateParams({ lossFunction: v })} accent={accent} />
            </div>

            <div>
              <FieldLabel>Dataset Description</FieldLabel>
              <TextArea
                value={analysisConfig.datasetDescription}
                onChange={(v) => updateAnalysis({ datasetDescription: v })}
                placeholder="e.g. CIFAR-10, 60k images, 10 classes"
                accent={accent}
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <FieldLabel>Input Shape</FieldLabel>
                <input
                  type="text"
                  value={analysisConfig.inputShape}
                  onChange={(e) => updateAnalysis({ inputShape: e.target.value })}
                  placeholder="e.g. (batch, 128)"
                  className="w-full px-2.5 py-1.5 rounded text-xs font-mono outline-none"
                  style={{ background: '#0a0a1a', border: '1px solid #2a2a3d', color: '#e2e2f0' }}
                />
              </div>
              <div>
                <FieldLabel>Output / Task</FieldLabel>
                <input
                  type="text"
                  value={analysisConfig.outputDescription}
                  onChange={(e) => updateAnalysis({ outputDescription: e.target.value })}
                  placeholder="e.g. 10-class softmax"
                  className="w-full px-2.5 py-1.5 rounded text-xs font-mono outline-none"
                  style={{ background: '#0a0a1a', border: '1px solid #2a2a3d', color: '#e2e2f0' }}
                />
              </div>
            </div>
          </>
        )}

        {/* ─── METRICS TAB ──────────────────────────────────────────────── */}
        {activeTab === 'metrics' && (
          <>
            <div>
              <FieldLabel>Tracked Metrics (select all that apply)</FieldLabel>
              <div className="flex flex-wrap gap-1 mt-1">
                {ALL_METRICS.map((m) => {
                  const active = globalParams.metrics.includes(m);
                  return (
                    <button
                      key={m}
                      onClick={() => updateParams({
                        metrics: active
                          ? globalParams.metrics.filter((x) => x !== m)
                          : [...globalParams.metrics, m],
                      })}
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

            <div style={{ borderTop: '1px solid #1a1a28', paddingTop: 10 }}>
              <FieldLabel>Result Analysis Stubs to Generate</FieldLabel>
              <div className="space-y-1.5 mt-1">
                <Toggle
                  checked={analysisConfig.includeLossCurve}
                  onChange={(v) => updateAnalysis({ includeLossCurve: v })}
                  label="Loss / accuracy curve stub"
                  accent={accent}
                />
                <Toggle
                  checked={analysisConfig.includeConfusionMatrix}
                  onChange={(v) => updateAnalysis({ includeConfusionMatrix: v })}
                  label="Confusion matrix stub"
                  accent={accent}
                />
                <Toggle
                  checked={analysisConfig.includeClassificationReport}
                  onChange={(v) => updateAnalysis({ includeClassificationReport: v })}
                  label="Classification report stub"
                  accent={accent}
                />
                <Toggle
                  checked={analysisConfig.includeROC}
                  onChange={(v) => updateAnalysis({ includeROC: v })}
                  label="ROC / AUC curve stub"
                  accent={accent}
                />
              </div>
            </div>
          </>
        )}

        {/* ─── ANALYSIS TAB ─────────────────────────────────────────────── */}
        {activeTab === 'analysis' && (
          <>
            <div>
              <FieldLabel>Model Description</FieldLabel>
              <TextArea
                value={analysisConfig.modelDescription}
                onChange={(v) => updateAnalysis({ modelDescription: v })}
                placeholder="Describe what this model does and why..."
                rows={3}
                accent={accent}
              />
            </div>

            <div>
              <FieldLabel>Experiment Notes / Hypothesis</FieldLabel>
              <TextArea
                value={analysisConfig.experimentNotes}
                onChange={(v) => updateAnalysis({ experimentNotes: v })}
                placeholder="What do you expect? What are you testing?"
                rows={3}
                accent={accent}
              />
            </div>

            {/* Custom sections */}
            <div>
              <FieldLabel>Custom Analysis Sections</FieldLabel>
              <div className="space-y-2 mt-1">
                {analysisConfig.customSections.map((sec, idx) => (
                  <div key={idx} className="p-2 rounded" style={{ background: '#1a1a28', border: '1px solid #2a2a3d' }}>
                    <div className="flex items-center gap-1 mb-1">
                      <input
                        type="text"
                        value={sec.title}
                        onChange={(e) => {
                          const updated = [...analysisConfig.customSections];
                          updated[idx] = { ...updated[idx], title: e.target.value };
                          updateAnalysis({ customSections: updated });
                        }}
                        placeholder="Section title"
                        className="flex-1 px-2 py-1 rounded text-[10px] font-mono outline-none"
                        style={{ background: '#0a0a1a', border: '1px solid #2a2a3d', color: '#e2e2f0' }}
                      />
                      <button
                        onClick={() => {
                          const updated = analysisConfig.customSections.filter((_, i) => i !== idx);
                          updateAnalysis({ customSections: updated });
                        }}
                        className="p-1 rounded hover:bg-white/5"
                      >
                        <Trash2 size={10} color="#ff6584" />
                      </button>
                    </div>
                    <textarea
                      value={sec.content}
                      onChange={(e) => {
                        const updated = [...analysisConfig.customSections];
                        updated[idx] = { ...updated[idx], content: e.target.value };
                        updateAnalysis({ customSections: updated });
                      }}
                      placeholder="Section content..."
                      rows={2}
                      className="w-full px-2 py-1 rounded text-[10px] font-mono outline-none resize-none"
                      style={{ background: '#0a0a1a', border: '1px solid #2a2a3d', color: '#e2e2f0' }}
                    />
                  </div>
                ))}
              </div>

              <button
                onClick={() => updateAnalysis({
                  customSections: [
                    ...analysisConfig.customSections,
                    { title: '', content: '' },
                  ],
                })}
                className="flex items-center gap-1 mt-2 px-2 py-1 rounded text-[10px] font-mono transition-all"
                style={{ background: '#1a1a28', border: '1px solid #2a2a3d', color: '#8888aa' }}
              >
                <Plus size={10} /> Add Section
              </button>
            </div>
          </>
        )}
      </div>

      {/* Footer hint */}
      <div className="px-4 py-2 flex items-center gap-2" style={{ borderTop: '1px solid #1a1a28' }}>
        <span className="text-[9px] font-mono" style={{ color: '#4a4a6a' }}>
          All values are embedded in the exported architecture.py
        </span>
        <button
          onClick={() => setShowExport(true)}
          className="ml-auto flex items-center gap-1 px-2.5 py-1.5 rounded text-[10px] font-mono font-semibold transition-all"
          style={{
            background: 'linear-gradient(135deg, #6c63ff, #8b63ff)',
            color:      '#fff',
            boxShadow:  '0 2px 8px #6c63ff44',
          }}
        >
          <Download size={10} />
          Export
        </button>
      </div>
    </div>,
    document.body,
  );

  return (
    <>
      {panel}
      {showExport && <ExportDialog onClose={() => setShowExport(false)} />}
    </>
  );
}
