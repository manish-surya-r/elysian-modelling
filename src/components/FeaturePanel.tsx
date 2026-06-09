// ─────────────────────────────────────────────────────────────────────────────
// Elysian Modelling — Stage 2: Feature Engineering Components
// ─────────────────────────────────────────────────────────────────────────────

import React, { useState } from 'react';
import { useCanvasStore } from '@/store/canvasStore';
import { selectThemeColors } from '@/store/canvasStore';
import { FeatureEngineeringStep } from '@/types/modelling';
import { Sparkles, Trash2, X, Plus } from 'lucide-react';

const TRANSFORM_TYPES = [
  { value: 'cleaning', label: 'Data Cleaning', methods: ['Impute Nulls', 'Drop Null Rows', 'Remove Duplicates'] },
  { value: 'scaler', label: 'Scaling', methods: ['StandardScaler', 'MinMaxScaler', 'RobustScaler', 'Normalizer'] },
  { value: 'column_edit', label: 'Column Edits', methods: ['Add Column (formula)', 'Rename Column', 'Delete Column', 'Change Column Type'] },
  { value: 'row_edit', label: 'Row Edits', methods: ['Filter Rows', 'Conditional Deletion'] },
  { value: 'encoder', label: 'Encoder', methods: ['OneHotEncoder', 'OrdinalEncoder', 'LabelEncoder'] },
  { value: 'selection', label: 'Feature Selector', methods: ['PCA', 'SelectKBest', 'VarianceThreshold'] },
  { value: 'split', label: 'Split Data', methods: ['ColumnSplitter', 'DataTypeSplitter'] },
];

export function FeaturePanel() {
  const activePipelineId = useCanvasStore((s) => s.activePipelineId);
  const activePipeline = useCanvasStore((s) => s.activePipelineId ? s.pipelines[s.activePipelineId] : null);
  const updateFeatureStep = useCanvasStore((s) => s.updateFeatureStep);
  const deleteFeatureStep = useCanvasStore((s) => s.deleteFeatureStep);
  const updateFeatureConnections = useCanvasStore((s) => s.updatePipelineFeatureConnections);
  const theme = useCanvasStore((s) => s.canvasSettings.theme);
  const themeColors = selectThemeColors(theme);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editStep, setEditStep] = useState<Partial<FeatureEngineeringStep> | null>(null);
  
  // Connection state
  const [connectingPort, setConnectingPort] = useState<{ cellId: string; port: string } | null>(null);

  if (!activePipeline) {
    return (
      <div className="w-72 shrink-0 h-full flex flex-col items-center justify-center p-4" style={{ background: '#12121a', borderRight: '1px solid #1a1a28' }}>
        <span className="text-xs font-mono text-[#4a4a6a]">Select a pipeline first</span>
      </div>
    );
  }

  const steps = activePipeline.featureSteps || {};
  const connections = activePipeline.featureConnections ?? [];

  const handleOpenEditor = (x: number, y: number) => {
    const stepId = `${x},${y}`;
    const existing = steps[stepId] || {
      id: stepId,
      gridX: x,
      gridY: y,
      isActive: true,
      type: 'cleaning',
      method: 'Impute Nulls',
      columns: 'all',
      params: { strategy: 'mean', formula: '', filterCondition: '', tuningEnabled: false, searchSpace: '' },
    };
    setEditingId(stepId);
    setEditStep({ ...existing });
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

  const handlePortClick = (cellId: string, port: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!connectingPort) {
      setConnectingPort({ cellId, port });
    } else {
      if (connectingPort.cellId !== cellId) {
        const newConnection = {
          from: `${connectingPort.cellId}-${connectingPort.port}`,
          to: `${cellId}-${port}`
        };
        // Prevent duplicates
        if (!connections.some(c => c.from === newConnection.from && c.to === newConnection.to)) {
          if (activePipelineId) {
            updateFeatureConnections(activePipelineId, [...connections, newConnection]);
          }
        }
      }
      setConnectingPort(null);
    }
  };

  const deleteConnection = (idx: number) => {
    if (activePipelineId) {
      const nextConns = [...connections];
      nextConns.splice(idx, 1);
      updateFeatureConnections(activePipelineId, nextConns);
    }
  };

  // ── Grid Math for Connections ────────────────────────────────────────────────
  const colWidth = 32;
  const colGap = 10;
  const colStep = colWidth + colGap;
  const padding = 12;

  const getPortCoords = (cellId: string, port: string) => {
    const [xs, ys] = cellId.split(',');
    const x = parseInt(xs, 10);
    const y = parseInt(ys, 10);
    const cx = padding + x * colStep + colWidth / 2;
    const cy = padding + y * colStep + colWidth / 2;
    if (port === 'top') return { x: cx, y: cy - colWidth / 2 };
    if (port === 'bottom') return { x: cx, y: cy + colWidth / 2 };
    if (port === 'left') return { x: cx - colWidth / 2, y: cy };
    return { x: cx + colWidth / 2, y: cy };
  };

  return (
    <div
      className="w-full h-full flex flex-col overflow-hidden"
      style={{ background: '#12121a', borderRight: '1px solid #1a1a28' }}
    >
      {/* Stage Header */}
      <div className="px-4 py-3 border-b border-[#1a1a28] flex items-center gap-2">
        <Sparkles size={13} color="#ce93d8" />
        <span className="text-xs font-mono font-semibold" style={{ color: '#e2e2f0' }}>
          Stage 2: Feature Engineering
        </span>
        <span className="ml-auto text-[9px] font-mono px-1.5 rounded bg-[#ce93d822] text-[#ce93d8] border border-[#ce93d833]">
          {Object.values(steps).filter(s => s.isActive).length} comps
        </span>
      </div>

      <div className="flex-1 overflow-y-auto p-3 space-y-4" style={{ scrollbarWidth: 'thin' }}>
        
        {/* Component Grid */}
        <div>
          <div className="flex justify-between items-center mb-1.5">
            <span className="text-[9px] font-mono uppercase tracking-widest text-[#8888aa]">Component grid (6x6)</span>
            {connectingPort && (
              <span className="text-[8px] font-mono text-[#ce93d8] animate-pulse">
                Click target port to connect...
              </span>
            )}
          </div>

          <div className="relative bg-[#0a0a1a] p-[12px] rounded-xl border border-[#1a1a28] w-[266px] h-[266px] mx-auto select-none">
            {/* SVG Connection Lines Overlay */}
            <svg className="absolute inset-0 w-full h-full pointer-events-none" style={{ zIndex: 10 }}>
              <defs>
                <marker
                  id="arrow"
                  viewBox="0 0 10 10"
                  refX="6"
                  refY="5"
                  markerWidth="6"
                  markerHeight="6"
                  orient="auto-start-reverse"
                >
                  <path d="M 0 2 L 8 5 L 0 8 z" fill="#ce93d8" />
                </marker>
              </defs>
              {connections.map((conn, idx) => {
                const [fromCell, fromPort] = conn.from.split('-');
                const [toCell, toPort] = conn.to.split('-');
                const start = getPortCoords(fromCell, fromPort);
                const end = getPortCoords(toCell, toPort);
                
                const dx = end.x - start.x;
                const dy = end.y - start.y;
                const cx1 = start.x + dx * 0.25;
                const cy1 = start.y + dy * 0.1;
                const cx2 = start.x + dx * 0.75;
                const cy2 = start.y + dy * 0.9;

                // Cubic Bezier Midpoint
                const midX = 0.125 * start.x + 0.375 * cx1 + 0.375 * cx2 + 0.125 * end.x;
                const midY = 0.125 * start.y + 0.375 * cy1 + 0.375 * cy2 + 0.125 * end.y;

                return (
                  <g key={idx} className="group/conn pointer-events-auto">
                    <path
                      d={`M ${start.x} ${start.y} C ${cx1} ${cy1}, ${cx2} ${cy2}, ${end.x} ${end.y}`}
                      fill="none"
                      stroke="#ce93d8"
                      strokeWidth="1.5"
                      markerEnd="url(#arrow)"
                      opacity="0.75"
                      className="group-hover/conn:stroke-red-400 group-hover/conn:stroke-2 transition-all cursor-pointer"
                    />
                    <foreignObject
                      x={midX - 7}
                      y={midY - 7}
                      width={14}
                      height={14}
                      className="opacity-0 group-hover/conn:opacity-100 transition-opacity z-40"
                    >
                      <button
                        onClick={() => deleteConnection(idx)}
                        className="w-3.5 h-3.5 rounded-full bg-red-500 hover:bg-red-600 text-white flex items-center justify-center text-[8px] font-bold shadow-md leading-none border border-black/30"
                        title="Delete connection"
                      >
                        ×
                      </button>
                    </foreignObject>
                  </g>
                );
              })}
            </svg>

            {/* Grid Elements */}
            <div className="grid grid-cols-6 gap-[10px] w-full h-full relative" style={{ zIndex: 20 }}>
              {Array.from({ length: 6 }, (_, y) =>
                Array.from({ length: 6 }, (_, x) => {
                  const stepId = `${x},${y}`;
                  const step = steps[stepId];
                  const isActive = step && step.isActive;

                  return (
                    <div
                      key={stepId}
                      className="relative w-8 h-8 group"
                    >
                      <button
                        onClick={() => handleOpenEditor(x, y)}
                        title={isActive ? `Component: ${step.method}` : 'Click to configure Component'}
                        className="w-full h-full rounded border flex items-center justify-center text-[7.5px] font-mono transition-all hover:scale-105 active:scale-95 text-center font-bold"
                        style={{
                          background: isActive ? '#ce93d822' : '#12121a',
                          borderColor: editingId === stepId ? '#ce93d8' : isActive ? '#ce93d899' : '#2a2a3d',
                          color: isActive ? '#ce93d8' : '#4a4a6a',
                        }}
                      >
                        {isActive ? (
                          step.type === 'cleaning' ? 'CL' :
                          step.type === 'scaler' ? 'SC' :
                          step.type === 'column_edit' ? 'CE' :
                          step.type === 'row_edit' ? 'RE' :
                          step.type === 'encoder' ? 'EN' :
                          step.type === 'selection' ? 'SE' : 'SP'
                        ) : <Plus size={8} />}
                      </button>

                      {/* Port Connections */}
                      {isActive && (
                        <>
                          {['top', 'right', 'bottom', 'left'].map((port) => {
                            const isConnectingSource = connectingPort?.cellId === stepId && connectingPort?.port === port;
                            return (
                              <button
                                key={port}
                                onClick={(e) => handlePortClick(stepId, port, e)}
                                className="absolute w-1.5 h-1.5 rounded-full border bg-black border-[#ce93d8] hover:bg-[#ce93d8] group-hover:opacity-100 transition-all hover:scale-125 z-30 opacity-0"
                                style={{
                                  borderColor: '#ce93d8',
                                  top: port === 'top' ? '-4px' : port === 'bottom' ? 'auto' : '12px',
                                  bottom: port === 'bottom' ? '-4px' : 'auto',
                                  left: port === 'left' ? '-4px' : port === 'right' ? 'auto' : '12px',
                                  right: port === 'right' ? '-4px' : 'auto',
                                  boxShadow: isConnectingSource ? '0 0 6px #ce93d8' : 'none',
                                  opacity: isConnectingSource ? 1 : undefined,
                                }}
                              />
                            );
                          })}
                        </>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>

        {/* Workflow Connections List */}
        {connections.length > 0 && (
          <div className="space-y-1.5">
            <span className="block text-[9px] font-mono uppercase tracking-widest text-[#8888aa]">Workflow Connections</span>
            <div className="space-y-1 max-h-[100px] overflow-y-auto" style={{ scrollbarWidth: 'thin' }}>
              {connections.map((c, idx) => (
                <div key={idx} className="flex items-center justify-between p-1.5 rounded bg-[#1a1a28] border border-[#2a2a3d] text-[9px] font-mono text-white">
                  <div className="flex items-center gap-1">
                    <span className="text-[#ce93d8]">{c.from}</span>
                    <span>→</span>
                    <span className="text-[#ce93d8]">{c.to}</span>
                  </div>
                  <button onClick={() => deleteConnection(idx)} className="text-[#ff6584] hover:bg-white/5 p-0.5 rounded">
                    ×
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        <div style={{ borderTop: '1px solid #1a1a28' }} />

        {/* Active Components List */}
        <div className="space-y-2">
          <span className="block text-[9px] font-mono uppercase tracking-widest text-[#8888aa]">Active components</span>
          <div className="space-y-1.5">
            {Object.values(steps).filter((s) => s.isActive).length === 0 ? (
              <div className="p-3 text-center border border-dashed border-[#2a2a3d] rounded-lg text-[9px] font-mono text-[#4a4a6a]">
                No components added. Configure grid cells above.
              </div>
            ) : (
              Object.values(steps)
                .filter((s) => s.isActive)
                .sort((a, b) => (a.gridY * 6 + a.gridX) - (b.gridY * 6 + b.gridX))
                .map((step) => (
                  <div
                    key={step.id}
                    onClick={() => handleOpenEditor(step.gridX, step.gridY)}
                    className="flex items-center justify-between p-2 rounded-lg bg-[#1a1a28] border border-[#2a2a3d] hover:border-[#ce93d855] transition-all cursor-pointer group"
                  >
                    <div>
                      <div className="flex items-center gap-1.5">
                        <span className="text-[8px] font-mono px-1 rounded uppercase bg-[#ce93d822] text-[#ce93d8]">
                          {step.type}
                        </span>
                        <span className="text-[10px] font-mono font-semibold text-[#e2e2f0]">
                          {step.method}
                        </span>
                      </div>
                      <div className="text-[8px] font-mono text-[#8888aa] mt-0.5">
                        Cols: {step.columns} · Params: {JSON.stringify(step.params || {})}
                      </div>
                    </div>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        if (activePipelineId) deleteFeatureStep(activePipelineId, step.id);
                      }}
                      className="p-1 rounded text-[#8888aa] hover:text-[#ff6584] hover:bg-white/5 opacity-0 group-hover:opacity-100 transition-opacity"
                    >
                      <Trash2 size={11} />
                    </button>
                  </div>
                ))
            )}
          </div>
        </div>
      </div>

      {/* Popover Editor Panel */}
      {editingId && editStep && (
        <div className="px-4 py-3 border-t border-[#1a1a28] bg-[#0d0d14] space-y-3 shrink-0">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-mono font-bold text-[#ce93d8]">
              Configure Component ({editStep.gridX}, {editStep.gridY})
            </span>
            <button
              onClick={() => {
                setEditingId(null);
                setEditStep(null);
              }}
              className="p-0.5 rounded hover:bg-white/10"
            >
              <X size={12} color="#8888aa" />
            </button>
          </div>

          <div className="space-y-2 text-[10px] font-mono">
            {/* Component type */}
            <div>
              <span className="block text-[8px] text-gray-500 mb-1">Component category</span>
              <select
                value={editStep.type}
                onChange={(e) => {
                  const type = e.target.value as any;
                  const methods = TRANSFORM_TYPES.find(t => t.value === type)?.methods || [];
                  setEditStep((prev: any) => ({ ...prev, type, method: methods[0] ?? '' }));
                }}
                className="w-full bg-[#0a0a1a] border border-[#2a2a3d] rounded p-1 text-white outline-none"
              >
                {TRANSFORM_TYPES.map(t => (
                  <option key={t.value} value={t.value}>{t.label}</option>
                ))}
              </select>
            </div>

            {/* Algorithm / Method */}
            <div>
              <span className="block text-[8px] text-gray-500 mb-1">Method</span>
              <select
                value={editStep.method}
                onChange={(e) => setEditStep((prev: any) => ({ ...prev, method: e.target.value }))}
                className="w-full bg-[#0a0a1a] border border-[#2a2a3d] rounded p-1 text-white outline-none"
              >
                {(TRANSFORM_TYPES.find(t => t.value === editStep.type)?.methods || []).map(m => (
                  <option key={m} value={m}>{m}</option>
                ))}
              </select>
            </div>

            {/* Columns Target definition */}
            <div>
              <div className="flex justify-between items-center mb-1">
                <span className="text-[8px] text-gray-500">Target Column(s)</span>
                <span className="text-[7px] text-[#8888aa]">all / custom list</span>
              </div>
              <input
                type="text"
                placeholder="e.g. all, numerical, or col1,col2"
                value={editStep.columns}
                onChange={(e) => setEditStep((prev: any) => ({ ...prev, columns: e.target.value }))}
                className="w-full bg-[#0a0a1a] border border-[#2a2a3d] rounded p-1 px-1.5 text-white outline-none"
              />
            </div>

            {/* Imputer specific parameter */}
            {editStep.method === 'Impute Nulls' && (
              <div>
                <span className="block text-[8px] text-gray-500 mb-1">Imputation Strategy</span>
                <select
                  value={editStep.params?.strategy ?? 'mean'}
                  onChange={(e) => setEditStep((prev: any) => ({
                    ...prev,
                    params: { ...prev?.params, strategy: e.target.value }
                  }))}
                  className="w-full bg-[#0a0a1a] border border-[#2a2a3d] rounded p-1 text-white outline-none"
                >
                  <option value="mean">mean</option>
                  <option value="median">median</option>
                  <option value="most_frequent">most frequent</option>
                  <option value="constant">constant (zero)</option>
                </select>
              </div>
            )}

            {/* Add Column (formula) specific parameter */}
            {editStep.method === 'Add Column (formula)' && (
              <div>
                <span className="block text-[8px] text-gray-500 mb-1">Formula Equation</span>
                <input
                  type="text"
                  placeholder="e.g. col1 * 2 + col2"
                  value={editStep.params?.formula ?? ''}
                  onChange={(e) => setEditStep((prev: any) => ({
                    ...prev,
                    params: { ...prev?.params, formula: e.target.value }
                  }))}
                  className="w-full bg-[#0a0a1a] border border-[#2a2a3d] rounded p-1 px-1.5 text-white outline-none"
                />
              </div>
            )}

            {/* Row filter condition */}
            {editStep.method === 'Filter Rows' && (
              <div>
                <span className="block text-[8px] text-gray-500 mb-1">Filter Condition</span>
                <input
                  type="text"
                  placeholder="e.g. col1 > 100"
                  value={editStep.params?.filterCondition ?? ''}
                  onChange={(e) => setEditStep((prev: any) => ({
                    ...prev,
                    params: { ...prev?.params, filterCondition: e.target.value }
                  }))}
                  className="w-full bg-[#0a0a1a] border border-[#2a2a3d] rounded p-1 px-1.5 text-white outline-none"
                />
              </div>
            )}

            {/* Feature Selector (PCA) parameter */}
            {editStep.method === 'PCA' && (
              <div>
                <span className="block text-[8px] text-gray-500 mb-1">n_components</span>
                <input
                  type="number"
                  min={1}
                  value={editStep.params?.n_components ?? 10}
                  onChange={(e) => setEditStep((prev: any) => ({
                    ...prev,
                    params: { ...prev?.params, n_components: parseInt(e.target.value, 10) }
                  }))}
                  className="w-full bg-[#0a0a1a] border border-[#2a2a3d] rounded p-1 px-1.5 text-white outline-none"
                />
              </div>
            )}

            {/* Tuning Search Space option */}
            <div className="pt-1.5">
              <label className="flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={!!editStep.params?.tuningEnabled}
                  onChange={(e) => setEditStep((prev: any) => ({
                    ...prev,
                    params: { ...prev?.params, tuningEnabled: e.target.checked }
                  }))}
                  className="rounded bg-[#0a0a1a] border-[#2a2a3d] text-[#ce93d8] focus:ring-0 w-3 h-3"
                />
                <span className="text-[9px] font-semibold text-gray-400">Search Space Tuning</span>
              </label>
              
              {editStep.params?.tuningEnabled && (
                <div className="mt-1.5">
                  <span className="block text-[7px] text-gray-500 mb-1">Search Space values</span>
                  <input
                    type="text"
                    placeholder="e.g. [5, 10, 20] or ['mean', 'median']"
                    value={editStep.params?.searchSpace ?? ''}
                    onChange={(e) => setEditStep((prev: any) => ({
                      ...prev,
                      params: { ...prev?.params, searchSpace: e.target.value }
                    }))}
                    className="w-full bg-[#0a0a1a] border border-[#2a2a3d] rounded p-1 px-1.5 text-white outline-none text-[9px]"
                  />
                </div>
              )}
            </div>
          </div>

          {/* Controls */}
          <div className="flex gap-2 pt-1">
            <button
              onClick={() => {
                if (activePipelineId && editingId) {
                  deleteFeatureStep(activePipelineId, editingId);
                  setEditingId(null);
                  setEditStep(null);
                }
              }}
              className="flex-1 py-1 rounded bg-[#ff6584]/10 border border-[#ff6584]/20 text-[#ff6584] text-[10px] font-mono font-bold transition-all hover:bg-[#ff6584]/20"
            >
              Reset
            </button>
            <button
              onClick={handleSave}
              className="flex-1 py-1 rounded bg-[#ce93d8] text-[#12121a] text-[10px] font-mono font-bold transition-all hover:bg-[#d8a4e2]"
            >
              Apply Step
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
