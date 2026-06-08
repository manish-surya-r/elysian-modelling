import React, { useState, useEffect } from 'react';
import { useCanvasStore } from '@/store/canvasStore';
import { Sparkles, Settings, Play, Sliders, Check } from 'lucide-react';

const ML_MODELS = {
  classification: [
    { value: 'random_forest', label: 'Random Forest Classifier', defaults: { n_estimators: 100, max_depth: 6, min_samples_split: 2 } },
    { value: 'logistic_regression', label: 'Logistic Regression', defaults: { C: 1.0, penalty: 'l2', solver: 'lbfgs' } },
    { value: 'svc', label: 'Support Vector Classifier (SVC)', defaults: { C: 1.0, kernel: 'rbf', gamma: 'scale' } },
    { value: 'gradient_boosting', label: 'Gradient Boosting Classifier', defaults: { n_estimators: 100, learning_rate: 0.1, max_depth: 3 } },
    { value: 'xgboost', label: 'XGBoost Classifier', defaults: { n_estimators: 100, max_depth: 6, learning_rate: 0.3 } },
  ],
  regression: [
    { value: 'linear_regression', label: 'Linear Regression', defaults: {} },
    { value: 'ridge', label: 'Ridge Regression', defaults: { alpha: 1.0 } },
    { value: 'decision_tree', label: 'Decision Tree Regressor', defaults: { max_depth: 6, min_samples_split: 2 } },
    { value: 'random_forest_reg', label: 'Random Forest Regressor', defaults: { n_estimators: 100, max_depth: 6 } },
  ],
  clustering: [
    { value: 'kmeans', label: 'K-Means Clustering', defaults: { n_clusters: 8, max_iter: 300 } },
    { value: 'dbscan', label: 'DBSCAN', defaults: { eps: 0.5, min_samples: 5 } },
    { value: 'agglomerative', label: 'Agglomerative Clustering', defaults: { n_clusters: 2, linkage: 'ward' } },
  ],
  association: [
    { value: 'apriori', label: 'Apriori Association Rules', defaults: { min_support: 0.1, min_threshold: 0.5 } },
    { value: 'fpgrowth', label: 'FP-Growth Association', defaults: { min_support: 0.1, min_threshold: 0.5 } }
  ]
};

export function MLConfigPanel() {
  const activePipelineId = useCanvasStore((s) => s.activePipelineId);
  const activePipeline = useCanvasStore((s) => s.activePipelineId ? s.pipelines[s.activePipelineId] : null);
  const updatePipelineMLConfig = useCanvasStore((s) => s.updatePipelineMLConfig);

  if (!activePipeline) return null;

  const mlConfig = activePipeline.mlConfig || {
    modelType: 'random_forest',
    task: 'classification',
    hyperparams: { n_estimators: 100, max_depth: 6, min_samples_split: 2 },
  };

  const handleTaskChange = (task: 'classification' | 'regression' | 'clustering' | 'association') => {
    const defaultModel = ML_MODELS[task][0];
    if (activePipelineId) {
      updatePipelineMLConfig(activePipelineId, {
        task,
        modelType: defaultModel.value,
        hyperparams: { ...defaultModel.defaults },
        tuningEnabled: false,
        tuningSearchSpace: {}
      });
    }
  };

  const handleModelChange = (modelType: string) => {
    const modelList = ML_MODELS[mlConfig.task];
    const model = modelList.find((m) => m.value === modelType);
    if (model && activePipelineId) {
      updatePipelineMLConfig(activePipelineId, {
        modelType,
        hyperparams: { ...model.defaults },
        tuningEnabled: false,
        tuningSearchSpace: {}
      });
    }
  };

  const handleParamChange = (key: string, val: any) => {
    if (activePipelineId) {
      updatePipelineMLConfig(activePipelineId, {
        hyperparams: {
          ...mlConfig.hyperparams,
          [key]: val,
        },
      });
    }
  };

  const handleTuningToggle = (enabled: boolean) => {
    if (activePipelineId) {
      updatePipelineMLConfig(activePipelineId, {
        tuningEnabled: enabled
      });
    }
  };

  const handleTuningStrategyChange = (strategy: 'grid' | 'random') => {
    if (activePipelineId) {
      updatePipelineMLConfig(activePipelineId, {
        tuningStrategy: strategy
      });
    }
  };

  const handleSearchSpaceChange = (key: string, searchVal: string) => {
    if (activePipelineId) {
      const currentSpaces = mlConfig.tuningSearchSpace ?? {};
      updatePipelineMLConfig(activePipelineId, {
        tuningSearchSpace: {
          ...currentSpaces,
          [key]: searchVal
        }
      });
    }
  };

  return (
    <div className="w-full h-full flex flex-col items-center justify-center p-8 overflow-y-auto" style={{ background: '#0d0d14' }}>
      <div
        className="w-full max-w-xl p-6 rounded-2xl border border-[#2a2a3d] space-y-6 shadow-2xl transition-all"
        style={{
          background: 'rgba(18, 18, 26, 0.75)',
          backdropFilter: 'blur(16px)',
          WebkitBackdropFilter: 'blur(16px)',
        }}
      >
        {/* Title */}
        <div className="flex items-center gap-2.5 pb-4 border-b border-[#2a2a3d]">
          <Settings size={18} className="text-[#43e97b]" />
          <div>
            <h2 className="text-sm font-semibold text-[#e2e2f0] font-sans">Elysian ML Modelling</h2>
            <p className="text-[10px] font-mono text-[#8888aa] mt-0.5">Configure advanced classic ML models & hyperparameter searches</p>
          </div>
        </div>

        {/* Task Category selection */}
        <div className="space-y-2">
          <span className="block text-[10px] font-mono uppercase tracking-widest text-[#8888aa]">Task Category</span>
          <div className="grid grid-cols-4 gap-2">
            {(['classification', 'regression', 'clustering', 'association'] as const).map((task) => (
              <button
                key={task}
                onClick={() => handleTaskChange(task)}
                className="py-2 rounded-lg text-[10px] font-mono font-semibold transition-all border uppercase"
                style={{
                  background: mlConfig.task === task ? '#43e97b15' : '#12121a',
                  borderColor: mlConfig.task === task ? '#43e97b' : '#2a2a3d',
                  color: mlConfig.task === task ? '#43e97b' : '#8888aa',
                }}
              >
                {task.substring(0, 5)}
              </button>
            ))}
          </div>
        </div>

        {/* Model select */}
        <div className="space-y-2">
          <span className="block text-[10px] font-mono uppercase tracking-widest text-[#8888aa]">Model Selection</span>
          <select
            value={mlConfig.modelType}
            onChange={(e) => handleModelChange(e.target.value)}
            className="w-full bg-[#12121a] border border-[#2a2a3d] rounded-lg p-2.5 text-xs font-mono text-[#e2e2f0] cursor-pointer outline-none transition-all focus:border-[#43e97b]"
          >
            {(ML_MODELS[mlConfig.task] ?? []).map((m) => (
              <option key={m.value} value={m.value}>
                {m.label}
              </option>
            ))}
          </select>
        </div>

        {/* Hyperparameters form */}
        <div className="space-y-4">
          <span className="block text-[10px] font-mono uppercase tracking-widest text-[#8888aa]">Hyperparameters & Ranges</span>
          <div className="grid grid-cols-2 gap-4 p-4 bg-[#0a0a1a] rounded-xl border border-[#2a2a3d] max-h-[200px] overflow-y-auto">
            {Object.keys(mlConfig.hyperparams).length === 0 ? (
              <div className="col-span-2 text-center py-4 text-xs font-mono text-[#4a4a6a]">
                No hyperparameters required for this model
              </div>
            ) : (
              Object.entries(mlConfig.hyperparams).map(([key, val]) => {
                const isNumeric = typeof val === 'number';
                return (
                  <div key={key} className="space-y-1">
                    <label className="block text-[9px] font-mono text-[#8888aa] capitalize">
                      {key.replace(/_/g, ' ')}
                    </label>
                    {isNumeric ? (
                      <input
                        type="number"
                        step={key.includes('rate') || key.includes('alpha') || key === 'C' || key === 'eps' || key === 'min_support' ? 0.05 : 1}
                        value={val}
                        onChange={(e) => handleParamChange(key, parseFloat(e.target.value))}
                        className="w-full bg-[#12121a] border border-[#2a2a3d] rounded p-1.5 text-xs font-mono text-[#e2e2f0] outline-none focus:border-[#43e97b]"
                      />
                    ) : (
                      <input
                        type="text"
                        value={val}
                        onChange={(e) => handleParamChange(key, e.target.value)}
                        className="w-full bg-[#12121a] border border-[#2a2a3d] rounded p-1.5 text-xs font-mono text-[#e2e2f0] outline-none focus:border-[#43e97b]"
                      />
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Tuning section */}
        <div className="p-4 bg-[#0a0a15] border border-[#2a2a3d] rounded-xl space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5">
              <Sliders size={13} className="text-[#ce93d8]" />
              <span className="text-[10px] font-mono uppercase tracking-widest text-[#8888aa]">Hyperparameter Tuning</span>
            </div>
            <label className="relative inline-flex items-center cursor-pointer">
              <input
                type="checkbox"
                checked={!!mlConfig.tuningEnabled}
                onChange={(e) => handleTuningToggle(e.target.checked)}
                className="rounded bg-[#0a0a1a] border-[#2a2a3d] text-[#ce93d8] focus:ring-0 w-3 h-3 cursor-pointer"
              />
              <span className="ml-1.5 text-[10px] font-mono text-gray-400">Enable</span>
            </label>
          </div>

          {mlConfig.tuningEnabled && (
            <div className="space-y-3 pt-1 border-t border-[#2a2a3d]/40">
              <div className="space-y-1">
                <span className="block text-[8px] text-gray-500 font-mono">Tuning Strategy</span>
                <select
                  value={mlConfig.tuningStrategy ?? 'grid'}
                  onChange={(e) => handleTuningStrategyChange(e.target.value as any)}
                  className="w-full bg-[#12121a] border border-[#2a2a3d] rounded p-1.5 text-xs font-mono text-[#e2e2f0] outline-none"
                >
                  <option value="grid">Grid Search CV (GridSearchCV)</option>
                  <option value="random">Randomized Search CV (RandomizedSearchCV)</option>
                </select>
              </div>

              <div className="space-y-2">
                <span className="block text-[8px] text-gray-500 font-mono">Tuning Search Spaces (list format)</span>
                <div className="grid grid-cols-2 gap-2">
                  {Object.keys(mlConfig.hyperparams).map((key) => {
                    const searchVal = mlConfig.tuningSearchSpace?.[key] ?? '';
                    return (
                      <div key={key} className="space-y-0.5">
                        <span className="text-[8px] font-mono text-[#8888aa] truncate block">{key}</span>
                        <input
                          type="text"
                          placeholder="e.g. [50, 100, 200]"
                          value={searchVal}
                          onChange={(e) => handleSearchSpaceChange(key, e.target.value)}
                          className="w-full bg-[#12121a] border border-[#2a2a3d] rounded p-1 text-[9px] font-mono text-white outline-none"
                        />
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Info panel */}
        <div className="flex gap-2.5 p-3 rounded-lg border border-[#43e97b33] bg-[#43e97b11] text-[10px] font-mono leading-relaxed text-[#43e97b]">
          <Play size={13} className="shrink-0 mt-0.5" />
          <span>
            Instantiates `{mlConfig.modelType}` model. {mlConfig.tuningEnabled ? `Strategy: ${mlConfig.tuningStrategy === 'grid' ? 'GridSearchCV' : 'RandomizedSearchCV'}.` : 'No tuning.'}
          </span>
        </div>
      </div>
    </div>
  );
}
