import React from 'react';
import { useCanvasStore } from '@/store/canvasStore';
import { BarChart3, Save, FileSpreadsheet, Image } from 'lucide-react';

const VALIDATION_STRATEGIES = [
  { value: 'train_test_split', label: 'Train / Test Split' },
  { value: 'k_fold', label: 'K-Fold Cross Val' },
  { value: 'stratified_k_fold', label: 'Stratified K-Fold' },
];

const METRICS_OPTIONS = [
  { value: 'accuracy', label: 'Accuracy' },
  { value: 'loss', label: 'Loss / Error' },
  { value: 'precision', label: 'Precision' },
  { value: 'recall', label: 'Recall' },
  { value: 'f1', label: 'F1 Score' },
  { value: 'auc', label: 'ROC-AUC' },
  { value: 'mse', label: 'MSE' },
  { value: 'mae', label: 'MAE' },
  { value: 'r2', label: 'R2 Score' },
];

const PLOTS_OPTIONS = [
  { value: 'confusion_matrix', label: 'Confusion Matrix' },
  { value: 'roc_curve', label: 'ROC Curve' },
  { value: 'loss_curve', label: 'Loss Curves' },
  { value: 'feature_importance', label: 'Feature Importance' },
  { value: 'classification_report', label: 'Classification Report' },
];

export function EvalPanel() {
  const activePipelineId = useCanvasStore((s) => s.activePipelineId);
  const activePipeline = useCanvasStore((s) => s.activePipelineId ? s.pipelines[s.activePipelineId] : null);
  const updatePipelineEvaluationConfig = useCanvasStore((s) => s.updatePipelineEvaluationConfig);

  if (!activePipeline) {
    return (
      <div className="w-72 border-l border-[#1a1a28] h-full flex flex-col items-center justify-center p-4" style={{ background: '#12121a' }}>
        <span className="text-xs font-mono text-[#4a4a6a]">Select or create a pipeline first</span>
      </div>
    );
  }

  const evalConfig = activePipeline.evaluationConfig || {
    validationStrategy: 'train_test_split',
    testSize: 0.2,
    nSplits: 5,
    metrics: ['accuracy', 'loss'],
    plots: ['confusion_matrix', 'roc_curve', 'feature_importance'],
    outputFormat: 'csv',
  };

  const handleUpdate = (patch: any) => {
    if (activePipelineId) {
      updatePipelineEvaluationConfig(activePipelineId, patch);
    }
  };

  const toggleMetric = (m: string) => {
    const next = evalConfig.metrics.includes(m)
      ? evalConfig.metrics.filter((x) => x !== m)
      : [...evalConfig.metrics, m];
    handleUpdate({ metrics: next });
  };

  const togglePlot = (p: string) => {
    const next = evalConfig.plots.includes(p)
      ? evalConfig.plots.filter((x) => x !== p)
      : [...evalConfig.plots, p];
    handleUpdate({ plots: next });
  };

  return (
    <div className="w-full h-full flex flex-col overflow-hidden" style={{ background: '#12121a', borderLeft: '1px solid #1a1a28' }}>
      {/* Header */}
      <div className="px-4 py-3 border-b border-[#1a1a28] flex items-center gap-2">
        <BarChart3 size={13} color="#ff8a65" />
        <span className="text-xs font-mono font-semibold" style={{ color: '#e2e2f0' }}>
          Stage 6: Evaluation Config
        </span>
      </div>

      {/* Settings list */}
      <div className="flex-1 overflow-y-auto p-4 space-y-5" style={{ scrollbarWidth: 'thin' }}>
        
        {/* Validation Strategy */}
        <div className="space-y-2.5">
          <span className="block text-[9px] font-mono uppercase tracking-widest text-[#8888aa]">Validation Strategy</span>
          <select
            value={evalConfig.validationStrategy}
            onChange={(e) => handleUpdate({ validationStrategy: e.target.value })}
            className="w-full bg-[#0a0a1a] border border-[#2a2a3d] rounded-lg p-2 text-xs font-mono text-white outline-none"
          >
            {VALIDATION_STRATEGIES.map((v) => (
              <option key={v.value} value={v.value}>{v.label}</option>
            ))}
          </select>

          {evalConfig.validationStrategy === 'train_test_split' ? (
            <div className="flex items-center justify-between p-2 rounded bg-[#0a0a1a] border border-[#2a2a3d]">
              <span className="text-[9px] font-mono text-[#8888aa]">Test Size Ratio</span>
              <input
                type="number"
                min={0.05}
                max={0.9}
                step={0.05}
                value={evalConfig.testSize}
                onChange={(e) => handleUpdate({ testSize: parseFloat(e.target.value) })}
                className="w-16 bg-[#12121a] border border-[#2a2a3d] rounded text-right text-xs font-mono p-1 text-white outline-none"
              />
            </div>
          ) : (
            <div className="flex items-center justify-between p-2 rounded bg-[#0a0a1a] border border-[#2a2a3d]">
              <span className="text-[9px] font-mono text-[#8888aa]">Number of Folds</span>
              <input
                type="number"
                min={2}
                max={20}
                value={evalConfig.nSplits}
                onChange={(e) => handleUpdate({ nSplits: parseInt(e.target.value, 10) })}
                className="w-16 bg-[#12121a] border border-[#2a2a3d] rounded text-right text-xs font-mono p-1 text-white outline-none"
              />
            </div>
          )}
        </div>

        {/* Metrics selection */}
        <div className="space-y-2">
          <span className="block text-[9px] font-mono uppercase tracking-widest text-[#8888aa]">Tracked Metrics</span>
          <div className="grid grid-cols-2 gap-1.5 p-2 bg-[#0a0a1a] rounded-lg border border-[#2a2a3d]">
            {METRICS_OPTIONS.map((m) => {
              const selected = evalConfig.metrics.includes(m.value);
              return (
                <button
                  key={m.value}
                  onClick={() => toggleMetric(m.value)}
                  className="px-1.5 py-1 rounded text-[9px] font-mono transition-all text-left truncate flex items-center gap-1"
                  style={{
                    background: selected ? '#ff8a6515' : 'transparent',
                    color: selected ? '#ff8a65' : '#8888aa',
                  }}
                >
                  <input
                    type="checkbox"
                    checked={selected}
                    onChange={() => {}}
                    className="accent-[#ff8a65] pointer-events-none w-2.5 h-2.5"
                  />
                  {m.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Dynamic Model Saving Options */}
        <div className="space-y-2">
          <div className="flex items-center gap-1">
            <Save size={11} className="text-[#ff8a65]" />
            <span className="text-[9px] font-mono uppercase tracking-widest text-[#8888aa]">Model Saving Options</span>
          </div>
          <div className="p-3 bg-[#0a0a1a] rounded-lg border border-[#2a2a3d] space-y-3">
            <div>
              <span className="block text-[8px] text-gray-500 mb-1">Serialize Weights Format</span>
              <select
                value={evalConfig.outputFormat}
                onChange={(e) => handleUpdate({ outputFormat: e.target.value })}
                className="w-full bg-[#12121a] border border-[#2a2a3d] rounded p-1.5 text-xs font-mono text-white outline-none"
              >
                <option value="pth">PyTorch State Dict (.pth)</option>
                <option value="onnx">ONNX Model Interchange (.onnx)</option>
                <option value="joblib">Joblib Serializer (.joblib)</option>
                <option value="pickle">Pickle Serialization (.pkl)</option>
              </select>
            </div>
          </div>
        </div>

        {/* Dynamic Outputs Options */}
        <div className="space-y-2">
          <div className="flex items-center gap-1">
            <FileSpreadsheet size={11} className="text-[#ff8a65]" />
            <span className="text-[9px] font-mono uppercase tracking-widest text-[#8888aa]">Outputs & Predictions</span>
          </div>
          <div className="p-3 bg-[#0a0a1a] rounded-lg border border-[#2a2a3d] space-y-2.5 text-[10px] font-mono text-[#8888aa]">
            <label className="flex items-center gap-2 cursor-pointer">
              <input type="checkbox" defaultChecked className="rounded bg-[#12121a] border-[#2a2a3d] text-[#ff8a65] focus:ring-0 w-3 h-3" />
              <span>Save Predictions to CSV (`predictions.csv`)</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input type="checkbox" defaultChecked className="rounded bg-[#12121a] border-[#2a2a3d] text-[#ff8a65] focus:ring-0 w-3 h-3" />
              <span>Save Predictions to JSON (`predictions.json`)</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input type="checkbox" defaultChecked className="rounded bg-[#12121a] border-[#2a2a3d] text-[#ff8a65] focus:ring-0 w-3 h-3" />
              <span>Save Metrics Summary (`metrics.json`)</span>
            </label>
          </div>
        </div>

        {/* Visualizations / Plots */}
        <div className="space-y-2">
          <div className="flex items-center gap-1">
            <Image size={11} className="text-[#ff8a65]" />
            <span className="text-[9px] font-mono uppercase tracking-widest text-[#8888aa]">Report Charts</span>
          </div>
          <div className="flex flex-col gap-1 bg-[#0a0a1a] p-2 rounded-lg border border-[#2a2a3d]">
            {PLOTS_OPTIONS.map((p) => {
              const selected = evalConfig.plots.includes(p.value);
              return (
                <button
                  key={p.value}
                  onClick={() => togglePlot(p.value)}
                  className="w-full px-2 py-1.5 rounded text-[10px] font-mono transition-all text-left flex items-center gap-2"
                  style={{
                    background: selected ? '#ff8a6515' : 'transparent',
                    color: selected ? '#ff8a65' : '#8888aa',
                  }}
                >
                  <span className="w-1.5 h-1.5 rounded-full inline-block" style={{ background: selected ? '#ff8a65' : '#2a2a3d' }} />
                  {p.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
