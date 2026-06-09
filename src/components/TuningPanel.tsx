// ─────────────────────────────────────────────────────────────────────────────
// Elysian Modelling — Stage 5: Hyperparameter Tuning Panel
// ─────────────────────────────────────────────────────────────────────────────

import React from 'react';
import { useCanvasStore } from '@/store/canvasStore';
import { Sliders, Sparkles, Cpu, Check, AlertCircle } from 'lucide-react';

export function TuningPanel() {
  const activePipelineId = useCanvasStore((s) => s.activePipelineId);
  const activePipeline = useCanvasStore((s) => s.activePipelineId ? s.pipelines[s.activePipelineId] : null);
  const updatePipeline = useCanvasStore((s) => s.updatePipeline);
  const updateMLConfig = useCanvasStore((s) => s.updatePipelineMLConfig);

  if (!activePipeline) {
    return (
      <div className="w-72 shrink-0 h-full flex flex-col items-center justify-center p-4" style={{ background: '#12121a', borderRight: '1px solid #1a1a28' }}>
        <span className="text-xs font-mono text-[#4a4a6a]">Select a pipeline first</span>
      </div>
    );
  }

  const modelMode = activePipeline.modelMode; // 'nn' or 'ml'
  const isMlMode = modelMode === 'ml';

  // ML Tuning parameters (from activePipeline.mlConfig)
  const mlConfig = activePipeline.mlConfig;
  const mlTuningEnabled = !!mlConfig.tuningEnabled;
  const mlTuningStrategy = mlConfig.tuningStrategy ?? 'grid';
  const mlSearchSpace = mlConfig.tuningSearchSpace ?? { n_estimators: '[50, 100, 200]', max_depth: '[4, 6, 8]' };

  // NN Tuning parameters (from activePipeline.globalParams.nnTuning)
  const nnTuning = activePipeline.globalParams?.nnTuning ?? {
    enabled: false,
    learningRateSearchSpace: '0.0001, 0.001, 0.01',
    batchSizeSearchSpace: '16, 32, 64',
    optimizers: ['adam', 'adamw'],
  };

  const handleNNTuningChange = (patch: any) => {
    if (activePipelineId) {
      updatePipeline(activePipelineId, {
        globalParams: {
          ...activePipeline.globalParams,
          nnTuning: {
            ...nnTuning,
            ...patch,
          }
        }
      });
    }
  };

  const handleOptimizerToggle = (opt: string) => {
    const nextOpts = nnTuning.optimizers.includes(opt)
      ? nnTuning.optimizers.filter(o => o !== opt)
      : [...nnTuning.optimizers, opt];
    handleNNTuningChange({ optimizers: nextOpts });
  };

  return (
    <div
      className="w-full h-full flex flex-col overflow-hidden"
      style={{ background: '#12121a', borderRight: '1px solid #1a1a28' }}
    >
      {/* Pane Header */}
      <div className="px-4 py-3 border-b border-[#1a1a28] flex items-center gap-2">
        <Sliders size={13} color="#f7971e" />
        <span className="text-xs font-mono font-semibold" style={{ color: '#e2e2f0' }}>
          Stage 5: Hyperparameter Tuning
        </span>
      </div>

      <div className="flex-1 overflow-y-auto p-3 space-y-4" style={{ scrollbarWidth: 'thin' }}>
        
        {/* Toggle Mode info */}
        <div className="p-2.5 rounded-lg bg-[#1a1a28] border border-[#2a2a3d] flex items-center justify-between text-[10px] font-mono">
          <span className="text-[#8888aa]">Tuning Target Model Mode:</span>
          <span className="text-[#f7971e] font-bold uppercase">{modelMode === 'nn' ? 'Neural Network' : 'Scikit-Learn (ML)'}</span>
        </div>

        {/* ── Scikit-Learn Model Tuning Form ──────────────────────────────────── */}
        {isMlMode && (
          <div className="space-y-3.5">
            <div className="space-y-2">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={mlTuningEnabled}
                  onChange={(e) => updateMLConfig(activePipelineId!, { tuningEnabled: e.target.checked })}
                  className="rounded bg-[#0a0a1a] border-[#2a2a3d] text-[#f7971e] focus:ring-0 w-3.5 h-3.5"
                />
                <span className="text-[10px] font-bold text-[#e2e2f0] font-mono">Enable ML Estimator Tuning</span>
              </label>
            </div>

            {mlTuningEnabled && (
              <div className="space-y-3 p-3 rounded-xl bg-[#0a0a14] border border-[#2a2a3d] text-[10px] font-mono">
                {/* Search Strategy */}
                <div>
                  <span className="block text-[8px] text-gray-500 mb-1">Search Strategy</span>
                  <select
                    value={mlTuningStrategy}
                    onChange={(e) => updateMLConfig(activePipelineId!, { tuningStrategy: e.target.value as any })}
                    className="w-full bg-[#1a1a28] border border-[#2a2a3d] text-white rounded p-1.5 outline-none text-[10px]"
                  >
                    <option value="grid">GridSearchCV (Exhaustive search)</option>
                    <option value="random">RandomizedSearchCV (Randomized sampling)</option>
                  </select>
                </div>

                {/* CV splits */}
                <div>
                  <span className="block text-[8px] text-gray-500 mb-1">Cross-Validation Splits (k-fold)</span>
                  <input
                    type="number"
                    min={2}
                    max={10}
                    value={activePipeline.evaluationConfig?.nSplits ?? 5}
                    onChange={(e) => {
                      if (activePipelineId) {
                        useCanvasStore.getState().updatePipelineEvaluationConfig(activePipelineId, {
                          nSplits: parseInt(e.target.value, 10)
                        });
                      }
                    }}
                    className="w-full bg-[#1a1a28] border border-[#2a2a3d] text-white rounded p-1 px-1.5 outline-none"
                  />
                </div>

                {/* Estimator search space grid */}
                <div style={{ borderTop: '1px solid #1a1a28', margin: '10px 0' }} />
                <span className="block text-[8px] uppercase tracking-widest text-[#8888aa] mb-2">Algorithm Search Space</span>
                
                {mlConfig.modelType === 'random_forest' && (
                  <div className="space-y-2.5">
                    <div>
                      <span className="block text-[7px] text-gray-500 mb-0.5">n_estimators Search List</span>
                      <input
                        type="text"
                        value={mlSearchSpace.n_estimators ?? '[50, 100, 200]'}
                        onChange={(e) => updateMLConfig(activePipelineId!, {
                          tuningSearchSpace: { ...mlSearchSpace, n_estimators: e.target.value }
                        })}
                        className="w-full bg-[#1a1a28] border border-[#2a2a3d] text-white rounded p-1 px-1.5 outline-none text-[9px]"
                      />
                    </div>
                    <div>
                      <span className="block text-[7px] text-gray-500 mb-0.5">max_depth Search List</span>
                      <input
                        type="text"
                        value={mlSearchSpace.max_depth ?? '[4, 6, 8]'}
                        onChange={(e) => updateMLConfig(activePipelineId!, {
                          tuningSearchSpace: { ...mlSearchSpace, max_depth: e.target.value }
                        })}
                        className="w-full bg-[#1a1a28] border border-[#2a2a3d] text-white rounded p-1 px-1.5 outline-none text-[9px]"
                      />
                    </div>
                  </div>
                )}

                {mlConfig.modelType !== 'random_forest' && (
                  <div>
                    <span className="block text-[7.5px] text-gray-500 mb-0.5">Hyperparameters JSON Space</span>
                    <textarea
                      rows={3}
                      value={JSON.stringify(mlSearchSpace)}
                      onChange={(e) => {
                        try {
                          const parsed = JSON.parse(e.target.value);
                          updateMLConfig(activePipelineId!, { tuningSearchSpace: parsed });
                        } catch (err) {}
                      }}
                      className="w-full bg-[#1a1a28] border border-[#2a2a3d] text-white rounded p-1 px-1.5 outline-none text-[9px] font-mono"
                    />
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* ── Neural Network Model Tuning Form ────────────────────────────────── */}
        {!isMlMode && (
          <div className="space-y-3.5">
            <div className="space-y-2">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={nnTuning.enabled}
                  onChange={(e) => handleNNTuningChange({ enabled: e.target.checked })}
                  className="rounded bg-[#0a0a1a] border-[#2a2a3d] text-[#f7971e] focus:ring-0 w-3.5 h-3.5"
                />
                <span className="text-[10px] font-bold text-[#e2e2f0] font-mono">Enable Neural Net Tuning</span>
              </label>
            </div>

            {nnTuning.enabled && (
              <div className="space-y-3.5 p-3 rounded-xl bg-[#0a0a14] border border-[#2a2a3d] text-[10px] font-mono">
                
                {/* Learning Rates search list */}
                <div>
                  <span className="block text-[8px] text-gray-500 mb-1">Learning Rates Search List</span>
                  <input
                    type="text"
                    value={nnTuning.learningRateSearchSpace}
                    onChange={(e) => handleNNTuningChange({ learningRateSearchSpace: e.target.value })}
                    className="w-full bg-[#1a1a28] border border-[#2a2a3d] text-white rounded p-1.5 outline-none text-[10px]"
                    placeholder="e.g. 0.0001, 0.001, 0.01"
                  />
                </div>

                {/* Batch Sizes search list */}
                <div>
                  <span className="block text-[8px] text-gray-500 mb-1">Batch Sizes Search List</span>
                  <input
                    type="text"
                    value={nnTuning.batchSizeSearchSpace}
                    onChange={(e) => handleNNTuningChange({ batchSizeSearchSpace: e.target.value })}
                    className="w-full bg-[#1a1a28] border border-[#2a2a3d] text-white rounded p-1.5 outline-none text-[10px]"
                    placeholder="e.g. 16, 32, 64"
                  />
                </div>

                {/* Optimizers Checkbox Grid */}
                <div>
                  <span className="block text-[8px] text-gray-500 mb-1.5">Optimizers Grid Selection</span>
                  <div className="grid grid-cols-2 gap-1.5">
                    {['adam', 'adamw', 'sgd', 'rmsprop'].map((opt) => {
                      const selected = nnTuning.optimizers.includes(opt);
                      return (
                        <button
                          key={opt}
                          onClick={() => handleOptimizerToggle(opt)}
                          className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-[9px] font-semibold transition-all text-left uppercase"
                          style={{
                            background: selected ? 'rgba(247, 151, 30, 0.1)' : '#1a1a28',
                            borderColor: selected ? '#f7971e' : '#2a2a3d',
                            color: selected ? '#f7971e' : '#8888aa',
                          }}
                        >
                          <Check size={9} className={selected ? 'opacity-100' : 'opacity-0'} />
                          {opt}
                        </button>
                      );
                    })}
                  </div>
                </div>

              </div>
            )}
          </div>
        )}

        {/* Dynamic Alert Advice */}
        <div className="p-3 bg-[#eab308]/5 border border-[#eab308]/20 rounded-xl space-y-1.5 text-[9px] font-mono">
          <div className="flex items-center gap-1.5 text-[#eab308] font-bold uppercase tracking-wider text-[8.5px]">
            <AlertCircle size={12} /> Tuning Best Practice
          </div>
          <p className="text-[#a1a1aa] leading-normal">
            Adding many parameter search dimensions exponentially increases total training execution time. Ensure your learning rate ranges do not cross orders of magnitude too abruptly.
          </p>
        </div>

      </div>
    </div>
  );
}
