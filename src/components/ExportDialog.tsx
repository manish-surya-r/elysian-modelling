// ─────────────────────────────────────────────────────────────────────────────
// Elysian [modelling] — Export Dialog
// User picks what to include, types a filename, downloads to their machine
// ─────────────────────────────────────────────────────────────────────────────

import React, { useRef, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { X, Download, FileCode, FileText, BarChart3, Settings, Zap, Check, FolderOpen } from 'lucide-react';
import { useCanvasStore } from '@/store/canvasStore';
import { ExportOptions } from '@/types/modelling';
import { generateFullExport } from '@/utils/codeGenerator';

interface ExportDialogProps {
  onClose: () => void;
}

function Toggle({
  checked,
  onChange,
  label,
  description,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  label: string;
  description?: string;
}) {
  return (
    <label className="flex items-start gap-3 cursor-pointer group py-2" style={{ borderBottom: '1px solid #1a1a28' }}>
      <div
        className="relative w-8 h-4 rounded-full transition-colors mt-0.5 flex-shrink-0"
        style={{ background: checked ? '#6c63ff' : '#2a2a3d' }}
        onClick={(e) => { e.preventDefault(); onChange(!checked); }}
      >
        <div
          className="absolute top-0.5 w-3 h-3 rounded-full transition-transform"
          style={{ background: '#fff', transform: checked ? 'translateX(18px)' : 'translateX(2px)' }}
        />
      </div>
      <div>
        <div className="text-xs font-mono" style={{ color: checked ? '#e2e2f0' : '#8888aa' }}>{label}</div>
        {description && (
          <div className="text-[9px] font-mono mt-0.5" style={{ color: '#4a4a6a' }}>{description}</div>
        )}
      </div>
    </label>
  );
}

// Check if File System Access API is available
const hasFilePicker = typeof window !== 'undefined' && 'showSaveFilePicker' in window;

export function ExportDialog({ onClose }: ExportDialogProps) {
  const ref = useRef<HTMLDivElement>(null);
  const pipelines  = useCanvasStore((s) => s.pipelines);
  const allLayers  = useCanvasStore((s) => s.layers);
  const [exporting, setExporting] = useState(false);
  const [done, setDone]           = useState(false);
  const [savedPath, setSavedPath] = useState<string | null>(null);
  const [saveMode, setSaveMode]   = useState<'download' | 'picker'>(hasFilePicker ? 'picker' : 'download');

  const [opts, setOpts] = useState<ExportOptions>({
    filename:                 'architecture',
    includeArchitectureCode:  true,
    includeTrainingLoop:      true,
    includeModelSummary:      true,
    includeAnalysisReport:    true,
    includeMetricsStubs:      true,
    includeInlineComments:    true,
    format:                   'single_py',
  });

  const set = (patch: Partial<ExportOptions>) => setOpts((o) => ({ ...o, ...patch }));

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) onClose();
    };
    const id = setTimeout(() => document.addEventListener('mousedown', handler), 50);
    return () => { clearTimeout(id); document.removeEventListener('mousedown', handler); };
  }, [onClose]);

  useEffect(() => {
    const handler = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [onClose]);

  const activePipelines = Object.values(pipelines).filter((p) =>
    p.modelMode === 'ml' || p.layerIds.some((id) => allLayers[id]?.isActive),
  );

  const handleExport = async () => {
    if (activePipelines.length === 0) return;
    setExporting(true);
    setSavedPath(null);
    try {
      const code = generateFullExport(activePipelines, allLayers, opts);
      const filename = (opts.filename.trim() || 'architecture') + '.py';

      if (saveMode === 'picker' && hasFilePicker) {
        // Use File System Access API to let user pick exact save location
        try {
          const fileHandle = await (window as any).showSaveFilePicker({
            suggestedName: filename,
            types: [
              {
                description: 'Python file',
                accept: { 'text/x-python': ['.py'] },
              },
            ],
          });
          const writable = await fileHandle.createWritable();
          await writable.write(code);
          await writable.close();
          // Show the file name they saved to
          setSavedPath(fileHandle.name ?? filename);
          setDone(true);
          setTimeout(() => { setDone(false); onClose(); }, 2000);
          return;
        } catch (err: any) {
          // User cancelled the picker — fall through to browser download
          if (err?.name === 'AbortError') { setExporting(false); return; }
          // Other error — fall back to download
        }
      }

      // Fallback: browser download to default Downloads folder
      const blob = new Blob([code], { type: 'text/x-python' });
      const url  = URL.createObjectURL(blob);
      const a    = document.createElement('a');
      a.href     = url;
      a.download = filename;
      a.click();
      URL.revokeObjectURL(url);
      setSavedPath(`Downloads/${filename}`);
      setDone(true);
      setTimeout(() => { setDone(false); onClose(); }, 1500);
    } finally {
      setExporting(false);
    }
  };

  // Estimate lines of output
  const estLines = (
    (opts.includeArchitectureCode ? activePipelines.reduce((a, p) => a + (p.modelMode === 'nn' ? p.layerIds.filter((id) => allLayers[id]?.isActive).length * 4 : 15), 20) : 0) +
    (opts.includeTrainingLoop     ? 40  : 0) +
    (opts.includeModelSummary     ? 15  : 0) +
    (opts.includeAnalysisReport   ? 30  : 0) +
    (opts.includeMetricsStubs     ? 50  : 0)
  );

  return createPortal(
    <div
      className="fixed inset-0 z-[99999] flex items-center justify-center"
      style={{ background: '#00000077', backdropFilter: 'blur(4px)' }}
    >
      <div
        ref={ref}
        className="relative rounded-2xl overflow-hidden animate-slide-up flex flex-col"
        style={{
          width:      460,
          maxHeight:  '88vh',
          background: '#12121a',
          border:     '1.5px solid #6c63ff55',
          boxShadow:  '0 20px 60px #00000099',
        }}
      >
        {/* Accent strip */}
        <div className="h-[3px]" style={{ background: 'linear-gradient(90deg, #6c63ff, #ff6584)' }} />

        {/* Header */}
        <div className="flex items-center gap-2 px-5 py-4" style={{ borderBottom: '1px solid #1a1a28' }}>
          <Download size={16} color="#6c63ff" />
          <span className="text-sm font-semibold" style={{ color: '#e2e2f0' }}>Export Architecture</span>
          <button onClick={onClose} className="ml-auto p-1 rounded hover:bg-white/5">
            <X size={14} color="#8888aa" />
          </button>
        </div>

        {/* Body */}
        <div className="overflow-y-auto flex-1 px-5 py-4 space-y-4" style={{ scrollbarWidth: 'thin' }}>

          {/* Save mode selector */}
          <div>
            <span className="block text-[9px] font-mono uppercase tracking-widest mb-1.5" style={{ color: '#8888aa' }}>
              Save Method
            </span>
            <div className="grid grid-cols-2 gap-1.5">
              <button
                onClick={() => setSaveMode('picker')}
                className="flex items-center gap-1.5 px-3 py-2 rounded-lg text-[10px] font-mono transition-all"
                style={{
                  background: saveMode === 'picker' ? '#6c63ff22' : '#1a1a28',
                  border:     `1px solid ${saveMode === 'picker' ? '#6c63ff' : '#2a2a3d'}`,
                  color:      saveMode === 'picker' ? '#6c63ff' : '#8888aa',
                  opacity:    hasFilePicker ? 1 : 0.4,
                  cursor:     hasFilePicker ? 'pointer' : 'not-allowed',
                }}
                disabled={!hasFilePicker}
                title={hasFilePicker ? 'Choose exact save location' : 'Not supported in this browser — use Chrome or Edge'}
              >
                <FolderOpen size={11} />
                Choose location
                {!hasFilePicker && <span className="ml-auto text-[9px] opacity-60">N/A</span>}
              </button>
              <button
                onClick={() => setSaveMode('download')}
                className="flex items-center gap-1.5 px-3 py-2 rounded-lg text-[10px] font-mono transition-all"
                style={{
                  background: saveMode === 'download' ? '#6c63ff22' : '#1a1a28',
                  border:     `1px solid ${saveMode === 'download' ? '#6c63ff' : '#2a2a3d'}`,
                  color:      saveMode === 'download' ? '#6c63ff' : '#8888aa',
                }}
              >
                <Download size={11} />
                Download folder
              </button>
            </div>
            <div className="text-[9px] font-mono mt-1.5" style={{ color: '#4a4a6a' }}>
              {saveMode === 'picker'
                ? '✦ A system dialog will open — navigate to any folder on your computer.'
                : '✦ File will be saved to your browser\'s default Downloads folder.'}
            </div>
          </div>

          {/* Filename */}
          <div>
            <span className="block text-[9px] font-mono uppercase tracking-widest mb-1.5" style={{ color: '#8888aa' }}>
              Filename
            </span>
            <div className="flex items-center gap-1">
              <input
                type="text"
                value={opts.filename}
                onChange={(e) => set({ filename: e.target.value.replace(/[^a-zA-Z0-9_-]/g, '_') })}
                className="flex-1 px-3 py-2 rounded-l text-sm font-mono outline-none"
                style={{ background: '#0a0a1a', border: '1px solid #2a2a3d', borderRight: 'none', color: '#e2e2f0' }}
                placeholder="architecture"
              />
              <span
                className="px-3 py-2 rounded-r text-sm font-mono"
                style={{ background: '#1a1a28', border: '1px solid #2a2a3d', borderLeft: 'none', color: '#8888aa' }}
              >
                .py
              </span>
            </div>
          </div>

          {/* What to include */}
          <div>
            <span className="block text-[9px] font-mono uppercase tracking-widest mb-2" style={{ color: '#8888aa' }}>
              What to Include
            </span>
            <div className="space-y-0">
              <Toggle
                checked={opts.includeArchitectureCode}
                onChange={(v) => set({ includeArchitectureCode: v })}
                label="nn.Module architecture class"
                description="Complete PyTorch model definition for each pipeline"
              />
              <Toggle
                checked={opts.includeTrainingLoop}
                onChange={(v) => set({ includeTrainingLoop: v })}
                label="Training loop"
                description="Optimizer, loss, epoch loop, gradient clipping"
              />
              <Toggle
                checked={opts.includeModelSummary}
                onChange={(v) => set({ includeModelSummary: v })}
                label="Model summary & parameter count"
                description="Layer-by-layer breakdown in comments"
              />
              <Toggle
                checked={opts.includeMetricsStubs}
                onChange={(v) => set({ includeMetricsStubs: v })}
                label="Evaluation & metrics stubs"
                description="Confusion matrix, loss curves, classification report, ROC"
              />
              <Toggle
                checked={opts.includeAnalysisReport}
                onChange={(v) => set({ includeAnalysisReport: v })}
                label="Analysis report & notes"
                description="Model description, experiment notes, dataset info"
              />
              <Toggle
                checked={opts.includeInlineComments}
                onChange={(v) => set({ includeInlineComments: v })}
                label="Inline explanatory comments"
                description="Annotations explaining each section"
              />
            </div>
          </div>

          {/* Pipelines summary */}
          <div>
            <span className="block text-[9px] font-mono uppercase tracking-widest mb-1.5" style={{ color: '#8888aa' }}>
              Exporting {activePipelines.length} pipeline{activePipelines.length !== 1 ? 's' : ''}
            </span>
            <div className="space-y-1">
              {activePipelines.map((p) => {
                const layers = p.layerIds.filter((id) => allLayers[id]?.isActive).length;
                return (
                  <div
                    key={p.id}
                    className="flex items-center gap-2 px-3 py-1.5 rounded"
                    style={{ background: '#1a1a28', border: `1px solid ${p.boundingBoxColor}33` }}
                  >
                    <span className="w-2 h-2 rounded-full" style={{ background: p.boundingBoxColor }} />
                    <span className="text-[10px] font-mono" style={{ color: '#e2e2f0' }}>{p.name}</span>
                    <span className="ml-auto text-[9px] font-mono" style={{ color: '#8888aa' }}>
                      {p.modelMode === 'nn' ? `${layers} layers` : 'scikit-learn model'}
                    </span>
                  </div>
                );
              })}
              {activePipelines.length === 0 && (
                <div className="text-[10px] font-mono px-2" style={{ color: '#ff6584' }}>
                  ⚠ No active layers found. Add and activate some layers in NN mode or switch to ML mode first.
                </div>
              )}
            </div>
          </div>

          {/* Estimated size */}
          <div className="flex items-center justify-between px-3 py-2 rounded" style={{ background: '#0a0a1a', border: '1px solid #1a1a28' }}>
            <span className="text-[9px] font-mono" style={{ color: '#4a4a6a' }}>Estimated output</span>
            <span className="text-[10px] font-mono" style={{ color: '#8888aa' }}>~{estLines} lines of Python</span>
          </div>

          {/* Saved path feedback */}
          {savedPath && (
            <div className="flex items-center gap-1.5 px-3 py-2 rounded" style={{ background: '#43e97b11', border: '1px solid #43e97b44' }}>
              <Check size={11} color="#43e97b" />
              <span className="text-[10px] font-mono" style={{ color: '#43e97b' }}>
                Saved → {savedPath}
              </span>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex gap-2 px-5 py-4" style={{ borderTop: '1px solid #1a1a28' }}>
          <button
            onClick={onClose}
            className="px-4 py-2 rounded-lg text-xs font-mono transition-all"
            style={{ background: '#1a1a28', border: '1px solid #2a2a3d', color: '#8888aa' }}
          >
            Cancel
          </button>
          <button
            onClick={handleExport}
            disabled={exporting || activePipelines.length === 0}
            className="flex-1 py-2 rounded-lg text-xs font-mono font-semibold flex items-center justify-center gap-2 transition-all"
            style={{
              background: done
                ? '#43e97b'
                : exporting
                  ? '#6c63ff66'
                  : 'linear-gradient(135deg, #6c63ff, #8b63ff)',
              color:      '#fff',
              boxShadow:  done ? '0 4px 12px #43e97b44' : '0 4px 12px #6c63ff44',
              opacity:    activePipelines.length === 0 ? 0.4 : 1,
            }}
          >
            {done ? (
              <><Check size={13} /> Saved!</>
            ) : exporting ? (
              <><Zap size={13} className="animate-pulse" /> Generating…</>
            ) : saveMode === 'picker' ? (
              <><FolderOpen size={13} /> Choose location & save…</>
            ) : (
              <><Download size={13} /> Download {opts.filename || 'architecture'}.py</>
            )}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
