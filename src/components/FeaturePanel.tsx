// ─────────────────────────────────────────────────────────────────────────────
// Elysian Modelling — Stage 2: Feature Engineering (Lane-Based Sub-Pipelines)
// ─────────────────────────────────────────────────────────────────────────────

import React, { useState } from 'react';
import { useCanvasStore } from '@/store/canvasStore';
import { selectThemeColors } from '@/store/canvasStore';
import { FeatureEngineeringStep } from '@/types/modelling';
import { Sparkles, Trash2, Settings, Plus, X, ArrowDown } from 'lucide-react';

const LANES = [
  {
    index: 0,
    title: 'Data Aggregation',
    color: '#10b981', // Emerald
    bgColor: 'rgba(16, 185, 129, 0.1)',
    type: 'aggregation',
    methods: ['GroupBy', 'Pivot', 'Rolling Windows', 'Merging']
  },
  {
    index: 1,
    title: 'Data Cleaning',
    color: '#f97316', // Orange
    bgColor: 'rgba(249, 115, 22, 0.1)',
    type: 'cleaning',
    methods: ['Impute Nulls', 'Drop Null Rows', 'Remove Outliers', 'De-duplicate']
  },
  {
    index: 2,
    title: 'Data Transformation',
    color: '#a855f7', // Purple
    bgColor: 'rgba(168, 85, 247, 0.1)',
    type: 'transformation',
    methods: ['StandardScaler', 'MinMaxScaler', 'RobustScaler', 'OneHotEncoder', 'OrdinalEncoder', 'LabelEncoder', 'LogTransform', 'PolynomialFeatures']
  },
  {
    index: 3,
    title: 'Data Separation',
    color: '#06b6d4', // Cyan
    bgColor: 'rgba(6, 182, 212, 0.1)',
    type: 'separation',
    methods: ['ColumnSplitter', 'DataTypeSplitter', 'PCA', 'SelectKBest', 'VarianceThreshold']
  }
];

export function FeaturePanel() {
  const activePipelineId = useCanvasStore((s) => s.activePipelineId);
  const activePipeline = useCanvasStore((s) => s.activePipelineId ? s.pipelines[s.activePipelineId] : null);
  const updateFeatureStep = useCanvasStore((s) => s.updateFeatureStep);
  const deleteFeatureStep = useCanvasStore((s) => s.deleteFeatureStep);
  const theme = useCanvasStore((s) => s.canvasSettings.theme);
  const colors = selectThemeColors(theme);
  const isDark = !(theme === 'light' || theme === 'light_dark_cells');

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editStep, setEditStep] = useState<Partial<FeatureEngineeringStep> | null>(null);

  if (!activePipeline) {
    return (
      <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center" style={{ background: colors.bg }}>
        <span className="text-sm font-mono text-gray-500">Select or create a pipeline first</span>
      </div>
    );
  }

  const steps = activePipeline.featureSteps || {};

  const handleOpenAddStep = (laneIndex: number) => {
    const lane = LANES.find(l => l.index === laneIndex)!;
    const laneSteps = Object.values(steps).filter(s => s.gridX === laneIndex && s.isActive);
    const nextY = laneSteps.length > 0 ? Math.max(...laneSteps.map(s => s.gridY)) + 1 : 0;
    const stepId = `${laneIndex},${nextY}`;

    const newStep: FeatureEngineeringStep = {
      id: stepId,
      gridX: laneIndex,
      gridY: nextY,
      isActive: true,
      type: lane.type as any,
      method: lane.methods[0],
      columns: 'all',
      params: {
        strategy: 'mean',
        formula: '',
        filterCondition: '',
        tuningEnabled: false,
        searchSpace: '',
        n_components: 5
      }
    };

    setEditingId(stepId);
    setEditStep(newStep);
  };

  const handleOpenEditStep = (step: FeatureEngineeringStep) => {
    setEditingId(step.id);
    setEditStep({ ...step });
  };

  const handleSave = () => {
    if (editingId && editStep && activePipelineId) {
      updateFeatureStep(activePipelineId, editingId, {
        ...editStep,
        isActive: true
      });
      setEditingId(null);
      setEditStep(null);
    }
  };

  const handleRemove = (stepId: string) => {
    if (activePipelineId) {
      deleteFeatureStep(activePipelineId, stepId);
      if (editingId === stepId) {
        setEditingId(null);
        setEditStep(null);
      }
    }
  };

  return (
    <div
      className="w-full h-full flex flex-col overflow-hidden transition-all duration-300"
      style={{
        background: isDark ? '#111119' : '#f8f9fc',
        borderRight: `1px solid ${isDark ? '#222233' : '#e2e8f0'}`
      }}
    >
      {/* Header */}
      <div className="px-6 py-4 border-b flex items-center justify-between" style={{ borderColor: isDark ? '#222233' : '#e2e8f0' }}>
        <div className="flex items-center gap-2.5">
          <Sparkles size={16} color="#a855f7" className="animate-pulse" />
          <h2 className="text-sm font-bold tracking-wide uppercase font-mono" style={{ color: isDark ? '#ffffff' : '#1f2937' }}>
            Feature Engineering Pipelines
          </h2>
        </div>
        <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-full" style={{ background: isDark ? 'rgba(168, 85, 247, 0.15)' : '#f3e8ff', color: '#a855f7' }}>
          {Object.values(steps).filter(s => s.isActive).length} Transform Steps
        </span>
      </div>

      {/* Lanes Layout Container */}
      <div className="flex-1 overflow-x-auto overflow-y-hidden p-6 flex gap-6" style={{ scrollbarWidth: 'thin' }}>
        {LANES.map((lane) => {
          const laneSteps = Object.values(steps)
            .filter((s) => s.gridX === lane.index && s.isActive)
            .sort((a, b) => a.gridY - b.gridY);

          return (
            <div
              key={lane.index}
              className="w-44 flex-shrink-0 flex flex-col h-full rounded-2xl border p-3.5 space-y-4"
              style={{
                background: isDark ? '#0a0a0f' : '#ffffff',
                borderColor: isDark ? '#222233' : '#e2e8f0',
                boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.05)'
              }}
            >
              {/* Lane Header */}
              <div className="flex items-center justify-between border-b pb-2" style={{ borderColor: isDark ? 'rgba(255,255,255,0.05)' : '#f3f4f6' }}>
                <div className="flex items-center gap-2">
                  <div className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: lane.color }} />
                  <span className="text-xs font-bold uppercase tracking-wider font-mono" style={{ color: isDark ? '#e5e7eb' : '#374151' }}>
                    {lane.title.split(' ')[1]}
                  </span>
                </div>
                <span className="text-[10px] font-mono font-semibold opacity-60">
                  {laneSteps.length}
                </span>
              </div>

              {/* Lane Steps Stack */}
              <div className="flex-1 overflow-y-auto space-y-3 pr-1" style={{ scrollbarWidth: 'thin' }}>
                {laneSteps.map((step, idx) => (
                  <div key={step.id}>
                    {idx > 0 && (
                      <div className="flex justify-center my-1.5 text-gray-500 opacity-40">
                        <ArrowDown size={12} />
                      </div>
                    )}
                    <div
                      className="group relative rounded-xl border p-3 transition-all hover:scale-[1.02] cursor-pointer"
                      style={{
                        background: isDark ? '#14141e' : '#f9fafb',
                        borderColor: editingId === step.id ? lane.color : isDark ? '#2e2e42' : '#e5e7eb',
                      }}
                      onClick={() => handleOpenEditStep(step)}
                    >
                      <div className="flex justify-between items-start gap-1">
                        <span className="text-[11px] font-bold truncate max-w-[95px]" style={{ color: isDark ? '#f3f4f6' : '#1f2937' }}>
                          {step.method}
                        </span>
                        <div className="flex items-center gap-1 opacity-60 group-hover:opacity-100 transition-opacity">
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              handleOpenEditStep(step);
                            }}
                            className="p-0.5 rounded hover:bg-gray-700/20 text-gray-400 hover:text-white"
                          >
                            <Settings size={10} />
                          </button>
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              handleRemove(step.id);
                            }}
                            className="p-0.5 rounded hover:bg-red-500/10 text-gray-400 hover:text-red-400"
                          >
                            <Trash2 size={10} />
                          </button>
                        </div>
                      </div>

                      <div className="text-[9px] opacity-70 mt-1 font-mono">
                        <span className="text-gray-400">Cols:</span> {step.columns}
                      </div>

                      {/* Params summary */}
                      {Object.keys(step.params || {}).length > 0 && (
                        <div className="text-[8px] font-mono text-gray-500 mt-1.5 pt-1 border-t border-dashed border-gray-700/30 truncate">
                          {JSON.stringify(step.params)}
                        </div>
                      )}
                    </div>
                  </div>
                ))}

                {/* Empty State */}
                {laneSteps.length === 0 && (
                  <div className="h-32 border border-dashed rounded-xl flex items-center justify-center p-3 text-center text-[10px] font-mono text-gray-500" style={{ borderColor: isDark ? '#2e2e42' : '#e5e7eb' }}>
                    No steps added
                  </div>
                )}
              </div>

              {/* Add Step Button */}
              <button
                onClick={() => handleOpenAddStep(lane.index)}
                className="w-full py-2 rounded-xl border border-dashed flex items-center justify-center gap-1.5 text-xs font-semibold transition-all hover:scale-[1.02] active:scale-[0.98]"
                style={{
                  borderColor: isDark ? 'rgba(255, 255, 255, 0.1)' : 'rgba(0, 0, 0, 0.1)',
                  background: isDark ? 'rgba(255,255,255,0.02)' : 'rgba(0,0,0,0.01)',
                  color: lane.color
                }}
              >
                <Plus size={12} />
                Add Step
              </button>
            </div>
          );
        })}
      </div>

      {/* Slide-Up Parameter Editor */}
      {editingId && editStep && (
        <div className="px-6 py-4 border-t bg-[#0d0d14] space-y-4 shrink-0 z-10 relative" style={{ borderColor: isDark ? '#222233' : '#e2e8f0' }}>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Settings size={14} className="text-[#a855f7]" />
              <span className="text-xs font-mono font-bold text-white">
                Configure Pipeline Step ({editStep.gridX}, {editStep.gridY})
              </span>
            </div>
            <button
              onClick={() => {
                setEditingId(null);
                setEditStep(null);
              }}
              className="p-1 rounded hover:bg-white/10"
            >
              <X size={14} color="#8888aa" />
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs font-mono">
            {/* Algorithm / Method */}
            <div>
              <span className="block text-[10px] text-gray-400 mb-1">Method Type</span>
              <select
                value={editStep.method}
                onChange={(e) => setEditStep((prev: any) => ({ ...prev, method: e.target.value }))}
                className="w-full bg-[#07070a] border border-[#2a2a3d] rounded-lg p-2 text-white outline-none focus:border-[#a855f7]"
              >
                {(LANES.find(l => l.index === editStep.gridX)?.methods || []).map(m => (
                  <option key={m} value={m}>{m}</option>
                ))}
              </select>
            </div>

            {/* Target Columns */}
            <div>
              <span className="block text-[10px] text-gray-400 mb-1">Target Column(s)</span>
              <input
                type="text"
                placeholder="e.g. all, numerical, categorical, or col1,col2"
                value={editStep.columns}
                onChange={(e) => setEditStep((prev: any) => ({ ...prev, columns: e.target.value }))}
                className="w-full bg-[#07070a] border border-[#2a2a3d] rounded-lg p-2 text-white outline-none focus:border-[#a855f7]"
              />
            </div>

            {/* Parameter settings based on method */}
            <div>
              {editStep.method === 'Impute Nulls' && (
                <>
                  <span className="block text-[10px] text-gray-400 mb-1">Imputation Strategy</span>
                  <select
                    value={editStep.params?.strategy ?? 'mean'}
                    onChange={(e) => setEditStep((prev: any) => ({
                      ...prev,
                      params: { ...prev?.params, strategy: e.target.value }
                    }))}
                    className="w-full bg-[#07070a] border border-[#2a2a3d] rounded-lg p-2 text-white outline-none focus:border-[#a855f7]"
                  >
                    <option value="mean">mean</option>
                    <option value="median">median</option>
                    <option value="most_frequent">most frequent</option>
                    <option value="constant">constant (zero)</option>
                  </select>
                </>
              )}

              {editStep.method === 'PCA' && (
                <>
                  <span className="block text-[10px] text-gray-400 mb-1">n_components</span>
                  <input
                    type="number"
                    min={1}
                    value={editStep.params?.n_components ?? 5}
                    onChange={(e) => setEditStep((prev: any) => ({
                      ...prev,
                      params: { ...prev?.params, n_components: parseInt(e.target.value, 10) }
                    }))}
                    className="w-full bg-[#07070a] border border-[#2a2a3d] rounded-lg p-2 text-white outline-none focus:border-[#a855f7]"
                  />
                </>
              )}

              {editStep.method === 'Filter Rows' && (
                <>
                  <span className="block text-[10px] text-gray-400 mb-1">Filter Condition</span>
                  <input
                    type="text"
                    placeholder="e.g. age > 25"
                    value={editStep.params?.filterCondition ?? ''}
                    onChange={(e) => setEditStep((prev: any) => ({
                      ...prev,
                      params: { ...prev?.params, filterCondition: e.target.value }
                    }))}
                    className="w-full bg-[#07070a] border border-[#2a2a3d] rounded-lg p-2 text-white outline-none focus:border-[#a855f7]"
                  />
                </>
              )}

              {/* Default fallback parameters label */}
              {editStep.method !== 'Impute Nulls' && editStep.method !== 'PCA' && editStep.method !== 'Filter Rows' && (
                <>
                  <span className="block text-[10px] text-gray-400 mb-1">Search Space Tuning</span>
                  <label className="flex items-center gap-2 cursor-pointer mt-2.5">
                    <input
                      type="checkbox"
                      checked={!!editStep.params?.tuningEnabled}
                      onChange={(e) => setEditStep((prev: any) => ({
                        ...prev,
                        params: { ...prev?.params, tuningEnabled: e.target.checked }
                      }))}
                      className="rounded bg-[#07070a] border-[#2a2a3d] text-[#a855f7] focus:ring-0 w-4 h-4"
                    />
                    <span className="text-xs text-gray-300">Enable hyperparameter sweep</span>
                  </label>
                </>
              )}
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex gap-4 justify-end pt-1">
            <button
              onClick={() => handleRemove(editingId)}
              className="px-5 py-2 rounded-xl bg-red-500/10 border border-red-500/20 text-red-400 hover:bg-red-500/20 text-xs font-bold transition-all"
            >
              Delete Step
            </button>
            <button
              onClick={handleSave}
              className="px-6 py-2 rounded-xl bg-purple-500 hover:bg-purple-600 text-white text-xs font-bold transition-all shadow-lg shadow-purple-500/20"
            >
              Apply Transformations
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
