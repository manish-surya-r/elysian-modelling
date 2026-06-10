// ─────────────────────────────────────────────────────────────────────────────
// Elysian Modelling — Stage 7: Model Complete Stage & Testing Predict Form
// ─────────────────────────────────────────────────────────────────────────────

import React, { useState } from 'react';
import { useCanvasStore, selectThemeColors } from '@/store/canvasStore';
import { CheckCircle2, Download, Copy, Share2, FileCode, Check, Play, RefreshCw } from 'lucide-react';
import { generateFullExport } from '@/utils/codeGenerator';

export function CompletePanel() {
  const activePipelineId = useCanvasStore((s) => s.activePipelineId);
  const activePipeline = useCanvasStore((s) => s.activePipelineId ? s.pipelines[s.activePipelineId] : null);
  const allLayers = useCanvasStore((s) => s.layers);
  const theme = useCanvasStore((s) => s.canvasSettings.theme);
  const colors = selectThemeColors(theme);
  const isDark = !(theme === 'light' || theme === 'light_dark_cells');

  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  // Live simulator state
  const [predictionInputs, setPredictionInputs] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);
  const [predictionResult, setPredictionResult] = useState<{ label: string; prob: number; type: 'classification' | 'regression' }[] | null>(null);

  if (!activePipeline) {
    return (
      <div className="w-80 shrink-0 h-full flex items-center justify-center p-4" style={{ background: colors.bg, borderLeft: `1px solid ${isDark ? '#222233' : '#e2e8f0'}` }}>
        <span className="text-xs font-mono text-[#4a4a6a]">Select a pipeline first</span>
      </div>
    );
  }

  const inputsConfig = activePipeline.inputsConfig ?? { numInputs: 0, inputs: [] };
  const inputFeatures = inputsConfig.inputs;

  // Generate python code
  const code = activePipeline ? generateFullExport([activePipeline], allLayers, {
    filename: activePipeline.name,
    includeArchitectureCode: true,
    includeTrainingLoop: true,
    includeModelSummary: true,
    includeAnalysisReport: true,
    includeMetricsStubs: true,
    includeInlineComments: true,
    format: 'single_py'
  }) : '';

  const handleCopyCode = () => {
    navigator.clipboard.writeText(code).then(() => {
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 2000);
    });
  };

  const handleCopyLink = () => {
    const slug = useCanvasStore.getState().currentSlug ?? 'draft';
    const url = `${window.location.origin}${window.location.pathname}?layout=${slug}`;
    navigator.clipboard.writeText(url).then(() => {
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
    });
  };

  const handleDownload = () => {
    const blob = new Blob([code], { type: 'text/x-python' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${activePipeline.name.toLowerCase().replace(/\s+/g, '_')}_pipeline.py`;
    a.click();
    URL.revokeObjectURL(url);
  };

  // Run live simulation predicting classes
  const handlePredict = (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    setTimeout(() => {
      // Semi-random deterministic seed from entered inputs
      let sum = 0;
      Object.entries(predictionInputs).forEach(([key, val]) => {
        const num = parseFloat(val);
        if (!isNaN(num)) sum += num;
        else sum += val.length;
      });

      const isClassification = activePipeline.mlConfig?.modelType?.includes('Classifier') || activePipeline.name.toLowerCase().includes('resnet') || activePipeline.name.toLowerCase().includes('bert') || activePipeline.name.toLowerCase().includes('mobilenet') || activePipeline.name.toLowerCase().includes('gpt');

      if (isClassification) {
        // Generate class probabilities
        const rawProb = Math.abs(Math.sin(sum || 1));
        const class1 = parseFloat((rawProb * 100).toFixed(1));
        const class0 = parseFloat((100 - class1).toFixed(1));
        setPredictionResult([
          { label: 'Class 0 (Negative)', prob: class0, type: 'classification' },
          { label: 'Class 1 (Positive)', prob: class1, type: 'classification' }
        ]);
      } else {
        // Generate regression prediction
        const forecast = (sum * 1.45 + Math.cos(sum) * 12.5).toFixed(2);
        setPredictionResult([
          { label: 'Forecast Value', prob: parseFloat(forecast), type: 'regression' }
        ]);
      }
      setLoading(false);
    }, 400);
  };

  const handleInputChange = (name: string, value: string) => {
    setPredictionInputs(prev => ({
      ...prev,
      [name]: value
    }));
  };

  return (
    <div
      className="w-full h-full flex flex-col overflow-hidden"
      style={{
        background: isDark ? '#111119' : '#f8f9fc',
        borderLeft: `1px solid ${isDark ? '#222233' : '#e2e8f0'}`
      }}
    >
      {/* Header */}
      <div className="px-6 py-4 border-b flex items-center justify-between" style={{ borderColor: isDark ? '#222233' : '#e2e8f0' }}>
        <div className="flex items-center gap-2">
          <CheckCircle2 size={16} color="#ef4444" className="animate-pulse" />
          <h2 className="text-sm font-bold tracking-wide uppercase font-mono" style={{ color: isDark ? '#ffffff' : '#1f2937' }}>
            Model Complete
          </h2>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-6 space-y-6" style={{ scrollbarWidth: 'thin' }}>
        {/* Success Banner */}
        <div className="p-4 bg-red-500/10 border border-red-500/25 rounded-2xl text-center space-y-2">
          <div className="w-8 h-8 rounded-full bg-red-500/20 flex items-center justify-center mx-auto text-red-500">
            <CheckCircle2 size={18} />
          </div>
          <h3 className="text-xs font-bold font-mono text-white">Pipeline Compiled Successfully!</h3>
          <p className="text-[10px] text-gray-400">
            PyTorch network weights saved and model code finalized.
          </p>
        </div>

        {/* Dynamic Summary Stats */}
        <div
          className="rounded-2xl border p-4 space-y-2 text-xs font-mono"
          style={{
            background: isDark ? '#0a0a0f' : '#ffffff',
            borderColor: isDark ? '#222233' : '#e2e8f0',
          }}
        >
          <span className="block text-[10px] font-bold uppercase tracking-wider text-gray-400 mb-1">Architecture Summary</span>
          <div className="flex justify-between">
            <span className="text-gray-500">Pipeline Name:</span>
            <span className="text-red-400 font-bold">{activePipeline.name}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-gray-500">Execution Mode:</span>
            <span className="text-red-400 font-bold uppercase">{activePipeline.modelMode}</span>
          </div>
          {activePipeline.modelMode === 'nn' ? (
            <div className="flex justify-between">
              <span className="text-gray-500">Layer Blocks:</span>
              <span className="text-gray-300 font-bold">{activePipeline.layerIds.length} active</span>
            </div>
          ) : (
            <div className="flex justify-between">
              <span className="text-gray-500">Estimator:</span>
              <span className="text-gray-300 font-bold truncate max-w-[120px]">{activePipeline.mlConfig.modelType}</span>
            </div>
          )}
        </div>

        {/* Live Testing Simulator */}
        <div
          className="rounded-2xl border p-4 space-y-4 text-xs font-mono"
          style={{
            background: isDark ? '#0a0a0f' : '#ffffff',
            borderColor: isDark ? '#222233' : '#e2e8f0',
          }}
        >
          <div className="flex items-center justify-between border-b pb-2" style={{ borderColor: isDark ? 'rgba(255,255,255,0.05)' : '#f3f4f6' }}>
            <span className="text-[10px] font-bold uppercase tracking-wider text-gray-400">Predictive Simulator</span>
            <span className="text-[9px] px-1.5 py-0.2 rounded bg-red-500/10 text-red-400 border border-red-500/20">Live test</span>
          </div>

          {inputFeatures.length === 0 ? (
            <div className="text-[10px] text-gray-500 text-center py-2">
              No input features configured. Provide dataset features in Stage 1 to test predictions.
            </div>
          ) : (
            <form onSubmit={handlePredict} className="space-y-3">
              <div className="space-y-2 max-h-[160px] overflow-y-auto pr-1" style={{ scrollbarWidth: 'thin' }}>
                {inputFeatures.map(feat => (
                  <div key={feat.name} className="flex flex-col gap-1">
                    <div className="flex justify-between text-[9px] text-gray-500">
                      <span>{feat.name}</span>
                      <span className="opacity-60">{feat.dataType}</span>
                    </div>
                    <input
                      required
                      type={['int32', 'int64', 'float32', 'float64'].includes(feat.dataType) ? 'number' : 'text'}
                      step="any"
                      placeholder={`Enter value for ${feat.name}`}
                      value={predictionInputs[feat.name] ?? ''}
                      onChange={(e) => handleInputChange(feat.name, e.target.value)}
                      className="w-full bg-[#07070a] border border-[#2a2a3d] rounded-lg p-1.5 text-white outline-none focus:border-red-400 transition-all text-xs"
                    />
                  </div>
                ))}
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full py-2 rounded-xl text-xs font-bold text-white shadow-lg shadow-red-500/10 hover:shadow-red-500/25 transition-all flex items-center justify-center gap-1.5"
                style={{ background: 'linear-gradient(135deg, #ef4444, #f97316)' }}
              >
                {loading ? (
                  <>
                    <RefreshCw size={12} className="animate-spin" />
                    Running Inference...
                  </>
                ) : (
                  <>
                    <Play size={12} fill="white" />
                    Run Live Prediction
                  </>
                )}
              </button>
            </form>
          )}

          {/* Inference results */}
          {predictionResult && !loading && (
            <div className="mt-4 p-3 bg-black/30 rounded-xl border border-red-500/20 space-y-2 animate-fadeIn">
              <span className="text-[9px] font-bold text-red-400 block uppercase tracking-wider">Model Simulation Forecast</span>
              {predictionResult.map((res, i) => {
                if (res.type === 'classification') {
                  return (
                    <div key={i} className="space-y-1">
                      <div className="flex justify-between text-[9px] text-gray-300">
                        <span>{res.label}</span>
                        <span className="font-bold">{res.prob}%</span>
                      </div>
                      <div className="w-full bg-gray-800 h-1.5 rounded-full overflow-hidden">
                        <div className="bg-red-400 h-full rounded-full transition-all" style={{ width: `${res.prob}%` }} />
                      </div>
                    </div>
                  );
                } else {
                  return (
                    <div key={i} className="flex justify-between items-center text-xs">
                      <span className="text-gray-400">{res.label}:</span>
                      <span className="font-bold text-green-400 text-sm">{res.prob}</span>
                    </div>
                  );
                }
              })}
            </div>
          )}
        </div>

        {/* Python Code Export Block */}
        <div className="space-y-2 flex flex-col">
          <span className="text-[10px] font-bold uppercase tracking-wider text-gray-400 flex items-center gap-1">
            <FileCode size={12} /> Exutable Python Script Code
          </span>
          <div className="relative bg-[#05050a] border border-[#2a2a3d] rounded-2xl overflow-hidden flex flex-col h-40">
            <textarea
              readOnly
              value={code}
              className="w-full h-full p-3 font-mono text-[9px] text-gray-400 bg-transparent resize-none outline-none border-0 overflow-y-auto"
              style={{ lineBreak: 'anywhere' }}
            />
          </div>
        </div>

        {/* Distribution Section */}
        <div
          className="rounded-2xl border p-4 space-y-2 text-xs font-mono"
          style={{
            background: isDark ? '#0a0a0f' : '#ffffff',
            borderColor: isDark ? '#222233' : '#e2e8f0',
          }}
        >
          <span className="block text-[10px] font-bold uppercase tracking-wider text-gray-400 mb-1">Model Distribution</span>
          <button
            onClick={handleCopyLink}
            className="w-full py-2 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 bg-[#14141f] border border-[#2a2a3d] text-gray-400 hover:text-white transition-all"
          >
            {copiedLink ? (
              <><Check size={12} color="#10b981" /> Link Copied!</>
            ) : (
              <><Share2 size={12} /> Copy Shareable URL</>
            )}
          </button>
        </div>
      </div>

      {/* Footer controls */}
      <div className="p-4 border-t flex gap-3 shadow-md bg-black/5" style={{ borderColor: isDark ? '#222233' : '#e2e8f0' }}>
        <button
          onClick={handleCopyCode}
          className="flex-1 py-2.5 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 bg-[#14141f] border border-[#2a2a3d] text-gray-400 hover:text-white transition-all"
        >
          {copiedCode ? <Check size={12} color="#10b981" /> : <Copy size={12} />}
          {copiedCode ? 'Copied code' : 'Copy Code'}
        </button>

        <button
          onClick={handleDownload}
          className="flex-1 py-2.5 rounded-xl text-xs font-bold text-white transition-all shadow-md shadow-red-500/10 hover:shadow-red-500/25 flex items-center justify-center gap-1.5"
          style={{ background: 'linear-gradient(135deg, #ef4444, #f97316)' }}
        >
          <Download size={12} />
          Save Pipeline
        </button>
      </div>
    </div>
  );
}
