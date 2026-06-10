// ─────────────────────────────────────────────────────────────────────────────
// Elysian Modelling — Stage 3: Dashboard Visualization Studio
// ─────────────────────────────────────────────────────────────────────────────

import React, { useState } from 'react';
import { useCanvasStore } from '@/store/canvasStore';
import { selectThemeColors } from '@/store/canvasStore';
import { Eye, Plus, Trash2, LayoutGrid, Info } from 'lucide-react';
import { nanoid } from 'nanoid';

interface DashboardChart {
  id: string;
  type: 'histogram' | 'scatter' | 'heatmap' | 'boxplot' | 'bar' | 'line' | 'pie' | 'violin' | 'pair';
  xAxis: string;
  yAxis: string;
  title: string;
}

const PLOT_TYPES = [
  { value: 'histogram', label: 'Histogram Distribution' },
  { value: 'scatter', label: 'Scatter Plot' },
  { value: 'heatmap', label: 'Correlation Heatmap' },
  { value: 'boxplot', label: 'Box Plot Outliers' },
  { value: 'bar', label: 'Bar Chart Comparison' },
  { value: 'line', label: 'Line Plot Progression' },
  { value: 'pie', label: 'Pie Chart Composition' },
  { value: 'violin', label: 'Violin Density' },
  { value: 'pair', label: 'Pair Plot Grid' }
];

export function VisualPanel() {
  const activePipelineId = useCanvasStore((s) => s.activePipelineId);
  const activePipeline = useCanvasStore((s) => s.activePipelineId ? s.pipelines[s.activePipelineId] : null);
  const updateVisualConfig = useCanvasStore((s) => s.updatePipelineVisualConfig);
  const theme = useCanvasStore((s) => s.canvasSettings.theme);
  const colors = selectThemeColors(theme);
  const isDark = !(theme === 'light' || theme === 'light_dark_cells');

  // Local state for the chart creator
  const [plotType, setPlotType] = useState<DashboardChart['type']>('histogram');
  const [xAxis, setXAxis] = useState('');
  const [yAxis, setYAxis] = useState('');
  const [customTitle, setCustomTitle] = useState('');

  if (!activePipeline) {
    return (
      <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center" style={{ background: colors.bg }}>
        <span className="text-sm font-mono text-gray-500">Select or create a pipeline first</span>
      </div>
    );
  }

  const inputsConfig = activePipeline.inputsConfig ?? { numInputs: 0, inputs: [] };
  const columnsList = inputsConfig.inputs.map(i => i.name);

  // Load existing dashboard charts from pipeline config (with fallback)
  const config = (activePipeline.visualizationConfig as any) ?? {};
  const charts: DashboardChart[] = config.charts ?? [];

  const handleAddChart = () => {
    const xName = xAxis || columnsList[0] || 'Feature_X';
    const yName = yAxis || columnsList[1] || 'Feature_Y';
    const defaultTitle = `${plotType.toUpperCase()} of ${xName}${['scatter', 'line', 'violin', 'boxplot'].includes(plotType) ? ` vs ${yName}` : ''}`;

    const newChart: DashboardChart = {
      id: nanoid(8),
      type: plotType,
      xAxis: xName,
      yAxis: yName,
      title: customTitle.trim() || defaultTitle
    };

    if (activePipelineId) {
      updateVisualConfig(activePipelineId, {
        charts: [...charts, newChart]
      });
      setCustomTitle('');
    }
  };

  const handleRemoveChart = (id: string) => {
    if (activePipelineId) {
      updateVisualConfig(activePipelineId, {
        charts: charts.filter(c => c.id !== id)
      });
    }
  };

  // ── Render Specific SVGs for the 9 Plot Types ──────────────────────────────
  const renderSVGChart = (chart: DashboardChart) => {
    const accent = activePipeline.boundingBoxColor || '#a855f7';
    const fillLight = `${accent}33`;
    const lineStroke = isDark ? '#2e2e42' : '#e5e7eb';

    switch (chart.type) {
      case 'histogram':
        return (
          <svg className="w-full h-28 bg-black/10 rounded-lg p-2 text-[6px] font-mono text-gray-400">
            <line x1="15" y1="10" x2="15" y2="90" stroke={lineStroke} strokeWidth="1" />
            <line x1="15" y1="90" x2="140" y2="90" stroke={lineStroke} strokeWidth="1" />
            <rect x="25" y="50" width="12" height="40" fill={accent} opacity="0.8" rx="1" />
            <rect x="42" y="30" width="12" height="60" fill={accent} opacity="0.8" rx="1" />
            <rect x="59" y="15" width="12" height="75" fill={accent} opacity="0.8" rx="1" />
            <rect x="76" y="40" width="12" height="50" fill={accent} opacity="0.8" rx="1" />
            <rect x="93" y="65" width="12" height="25" fill={accent} opacity="0.8" rx="1" />
            <rect x="110" y="75" width="12" height="15" fill={accent} opacity="0.8" rx="1" />
            <text x="75" y="100" textAnchor="middle" fill="currentColor">{chart.xAxis}</text>
          </svg>
        );
      case 'scatter':
        return (
          <svg className="w-full h-28 bg-black/10 rounded-lg p-2 text-[6px] font-mono text-gray-400">
            <line x1="15" y1="10" x2="15" y2="90" stroke={lineStroke} strokeWidth="1" />
            <line x1="15" y1="90" x2="140" y2="90" stroke={lineStroke} strokeWidth="1" />
            {/* Deterministic points scatter */}
            {[
              { x: 30, y: 70 }, { x: 45, y: 55 }, { x: 50, y: 75 },
              { x: 70, y: 40 }, { x: 85, y: 30 }, { x: 95, y: 50 },
              { x: 110, y: 25 }, { x: 125, y: 15 }
            ].map((p, i) => (
              <circle key={i} cx={p.x} cy={p.y} r="3" fill={accent} opacity="0.85" />
            ))}
            <text x="75" y="100" textAnchor="middle" fill="currentColor">{chart.xAxis}</text>
          </svg>
        );
      case 'heatmap':
        return (
          <svg className="w-full h-28 bg-black/10 rounded-lg p-2 text-[6px] font-mono text-gray-400">
            {/* Correlation Grid of 3x3 */}
            {Array.from({ length: 3 }).map((_, r) =>
              Array.from({ length: 3 }).map((_, c) => {
                const colorsArr = ['rgba(168, 85, 247, 0.9)', 'rgba(168, 85, 247, 0.5)', 'rgba(239, 68, 68, 0.4)', 'rgba(168, 85, 247, 0.2)'];
                const fill = r === c ? colorsArr[0] : colorsArr[(r + c) % 4];
                return (
                  <rect
                    key={`${r}-${c}`}
                    x={25 + c * 30}
                    y={15 + r * 22}
                    width="26"
                    height="18"
                    fill={fill}
                    rx="1"
                  />
                );
              })
            )}
            <text x="75" y="96" textAnchor="middle" fill="currentColor">Features Correlation</text>
          </svg>
        );
      case 'boxplot':
        return (
          <svg className="w-full h-28 bg-black/10 rounded-lg p-2 text-[6px] font-mono text-gray-400">
            <line x1="15" y1="10" x2="15" y2="90" stroke={lineStroke} strokeWidth="1" />
            <line x1="15" y1="90" x2="140" y2="90" stroke={lineStroke} strokeWidth="1" />
            {/* Whiskers */}
            <line x1="75" y1="20" x2="75" y2="80" stroke="currentColor" strokeWidth="1" strokeDasharray="2" />
            <line x1="60" y1="20" x2="90" y2="20" stroke="currentColor" strokeWidth="1" />
            <line x1="60" y1="80" x2="90" y2="80" stroke="currentColor" strokeWidth="1" />
            {/* Box */}
            <rect x="45" y="35" width="60" height="30" fill={fillLight} stroke={accent} strokeWidth="1" rx="1" />
            {/* Median line */}
            <line x1="45" y1="48" x2="105" y2="48" stroke={accent} strokeWidth="2" />
            <text x="75" y="100" textAnchor="middle" fill="currentColor">{chart.xAxis}</text>
          </svg>
        );
      case 'bar':
        return (
          <svg className="w-full h-28 bg-black/10 rounded-lg p-2 text-[6px] font-mono text-gray-400">
            <line x1="15" y1="10" x2="15" y2="90" stroke={lineStroke} strokeWidth="1" />
            <line x1="15" y1="90" x2="140" y2="90" stroke={lineStroke} strokeWidth="1" />
            <rect x="25" y="90" width="22" height="-60" fill={accent} opacity="0.8" rx="1" />
            <rect x="55" y="90" width="22" height="-40" fill={accent} opacity="0.6" rx="1" />
            <rect x="85" y="90" width="22" height="-75" fill={accent} opacity="0.9" rx="1" />
            <rect x="115" y="90" width="22" height="-25" fill={accent} opacity="0.5" rx="1" />
            <text x="75" y="100" textAnchor="middle" fill="currentColor">Categories of {chart.xAxis}</text>
          </svg>
        );
      case 'line':
        return (
          <svg className="w-full h-28 bg-black/10 rounded-lg p-2 text-[6px] font-mono text-gray-400">
            <line x1="15" y1="10" x2="15" y2="90" stroke={lineStroke} strokeWidth="1" />
            <line x1="15" y1="90" x2="140" y2="90" stroke={lineStroke} strokeWidth="1" />
            <path d="M20,75 Q40,40 60,65 T100,25 T140,55" fill="none" stroke={accent} strokeWidth="2" />
            <circle cx="20" cy="75" r="2" fill="currentColor" />
            <circle cx="60" cy="65" r="2" fill="currentColor" />
            <circle cx="100" cy="25" r="2" fill="currentColor" />
            <circle cx="140" cy="55" r="2" fill="currentColor" />
            <text x="75" y="100" textAnchor="middle" fill="currentColor">{chart.xAxis} Trend</text>
          </svg>
        );
      case 'pie':
        return (
          <svg className="w-full h-28 bg-black/10 rounded-lg p-2 text-[6px] font-mono text-gray-400">
            {/* Simple Pie paths */}
            <circle cx="75" cy="45" r="30" fill="none" stroke={accent} strokeWidth="8" strokeDasharray="60 120" />
            <circle cx="75" cy="45" r="30" fill="none" stroke="#ef4444" strokeWidth="8" strokeDasharray="40 140" strokeDashoffset="-60" />
            <circle cx="75" cy="45" r="30" fill="none" stroke="#10b981" strokeWidth="8" strokeDasharray="80 100" strokeDashoffset="-100" />
            <text x="75" y="96" textAnchor="middle" fill="currentColor">{chart.xAxis} Breakdown</text>
          </svg>
        );
      case 'violin':
        return (
          <svg className="w-full h-28 bg-black/10 rounded-lg p-2 text-[6px] font-mono text-gray-400">
            <line x1="15" y1="10" x2="15" y2="90" stroke={lineStroke} strokeWidth="1" />
            <line x1="15" y1="90" x2="140" y2="90" stroke={lineStroke} strokeWidth="1" />
            {/* Left violin path shape */}
            <path d="M 50,20 C 35,35 30,55 50,80 C 70,80 65,35 50,20 Z" fill={fillLight} stroke={accent} strokeWidth="1" />
            <line x1="50" y1="25" x2="50" y2="75" stroke="#fff" strokeWidth="1" />
            <circle cx="50" cy="50" r="2" fill="#fff" />

            {/* Right violin path shape */}
            <path d="M 100,20 C 85,35 80,55 100,80 C 120,80 115,35 100,20 Z" fill={fillLight} stroke={accent} strokeWidth="1" />
            <line x1="100" y1="25" x2="100" y2="75" stroke="#fff" strokeWidth="1" />
            <circle cx="100" cy="50" r="2" fill="#fff" />

            <text x="75" y="100" textAnchor="middle" fill="currentColor">Density of {chart.xAxis}</text>
          </svg>
        );
      case 'pair':
        return (
          <svg className="w-full h-28 bg-black/10 rounded-lg p-1 text-[5px] font-mono text-gray-400">
            {/* 2x2 grid of small scatter/histogram stubs */}
            <rect x="20" y="10" width="45" height="33" fill="none" stroke={lineStroke} strokeWidth="0.5" />
            <rect x="70" y="10" width="45" height="33" fill="none" stroke={lineStroke} strokeWidth="0.5" />
            <rect x="20" y="48" width="45" height="33" fill="none" stroke={lineStroke} strokeWidth="0.5" />
            <rect x="70" y="48" width="45" height="33" fill="none" stroke={lineStroke} strokeWidth="0.5" />
            
            <path d="M 25,35 Q 35,15 42,40 Q 55,20 60,35" fill="none" stroke={accent} strokeWidth="1" />
            <circle cx="80" cy="20" r="1.5" fill={accent} />
            <circle cx="95" cy="28" r="1.5" fill={accent} />
            <circle cx="102" cy="18" r="1.5" fill={accent} />
            
            <circle cx="30" cy="65" r="1.5" fill={accent} />
            <circle cx="45" cy="55" r="1.5" fill={accent} />
            <circle cx="50" cy="70" r="1.5" fill={accent} />
            <path d="M 75,75 Q 85,55 92,80 Q 105,60 110,75" fill="none" stroke={accent} strokeWidth="1" />
            <text x="70" y="93" textAnchor="middle" fill="currentColor">Pair Plot Matrix</text>
          </svg>
        );
      default:
        return null;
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
      <div className="px-6 py-4 border-b flex items-center justify-between shadow-sm" style={{ borderColor: isDark ? '#222233' : '#e2e8f0' }}>
        <div className="flex items-center gap-2.5">
          <Eye size={16} color="#38bdf8" className="animate-pulse" />
          <h2 className="text-sm font-bold tracking-wide uppercase font-mono" style={{ color: isDark ? '#ffffff' : '#1f2937' }}>
            Visualization Studio
          </h2>
        </div>
        <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-full" style={{ background: isDark ? 'rgba(56, 189, 248, 0.15)' : '#e0f2fe', color: '#0284c7' }}>
          {charts.length} Charts
        </span>
      </div>

      <div className="flex-1 overflow-y-auto p-6 space-y-6" style={{ scrollbarWidth: 'thin' }}>
        {/* Chart Builder Controls Form */}
        <div
          className="rounded-2xl border p-4 space-y-4"
          style={{
            background: isDark ? '#0a0a0f' : '#ffffff',
            borderColor: isDark ? '#222233' : '#e2e8f0',
            boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.05)'
          }}
        >
          <div className="flex items-center gap-2 border-b pb-2 mb-2" style={{ borderColor: isDark ? 'rgba(255,255,255,0.05)' : '#f3f4f6' }}>
            <LayoutGrid size={13} className="text-[#38bdf8]" />
            <span className="text-xs font-bold uppercase tracking-wider font-mono" style={{ color: isDark ? '#e5e7eb' : '#374151' }}>
              Chart Builder
            </span>
          </div>

          <div className="grid grid-cols-2 gap-4 text-xs font-mono">
            {/* Plot Type selection */}
            <div className="col-span-2">
              <span className="block text-[10px] text-gray-400 mb-1">Select Plot Type</span>
              <select
                value={plotType}
                onChange={(e) => setPlotType(e.target.value as any)}
                className="w-full bg-[#07070a] border border-[#2a2a3d] rounded-lg p-2 text-white outline-none focus:border-[#38bdf8] transition-all"
              >
                {PLOT_TYPES.map(p => (
                  <option key={p.value} value={p.value}>{p.label}</option>
                ))}
              </select>
            </div>

            {/* X Axis column */}
            {plotType !== 'heatmap' && (
              <div>
                <span className="block text-[10px] text-gray-400 mb-1">X-Axis Variable</span>
                <select
                  value={xAxis}
                  onChange={(e) => setXAxis(e.target.value)}
                  className="w-full bg-[#07070a] border border-[#2a2a3d] rounded-lg p-2 text-white outline-none focus:border-[#38bdf8] transition-all"
                >
                  <option value="">-- Choose X --</option>
                  {columnsList.map(col => (
                    <option key={col} value={col}>{col}</option>
                  ))}
                  {columnsList.length === 0 && <option value="inferred_x">x_features</option>}
                </select>
              </div>
            )}

            {/* Y Axis column */}
            {['scatter', 'line', 'violin', 'boxplot'].includes(plotType) && (
              <div>
                <span className="block text-[10px] text-gray-400 mb-1">Y-Axis Variable</span>
                <select
                  value={yAxis}
                  onChange={(e) => setYAxis(e.target.value)}
                  className="w-full bg-[#07070a] border border-[#2a2a3d] rounded-lg p-2 text-white outline-none focus:border-[#38bdf8] transition-all"
                >
                  <option value="">-- Choose Y --</option>
                  {columnsList.map(col => (
                    <option key={col} value={col}>{col}</option>
                  ))}
                  {columnsList.length === 0 && <option value="inferred_y">y_target</option>}
                </select>
              </div>
            )}

            {/* Custom chart title */}
            <div className="col-span-2">
              <span className="block text-[10px] text-gray-400 mb-1">Custom Title (Optional)</span>
              <input
                type="text"
                placeholder="e.g. Sales Revenue scatter plot"
                value={customTitle}
                onChange={(e) => setCustomTitle(e.target.value)}
                className="w-full bg-[#07070a] border border-[#2a2a3d] rounded-lg p-2 text-white outline-none focus:border-[#38bdf8] transition-all"
              />
            </div>
          </div>

          <button
            onClick={handleAddChart}
            className="w-full py-2.5 rounded-xl text-xs font-bold text-white shadow-lg shadow-sky-600/10 hover:shadow-sky-600/25 transition-all hover:scale-[1.01] active:scale-[0.99]"
            style={{ background: 'linear-gradient(135deg, #0284c7, #38bdf8)' }}
          >
            <Plus size={12} className="inline mr-1" />
            Add to Dashboard Report
          </button>
        </div>

        {/* Dashboard Grid of Charts */}
        <div className="space-y-4">
          <span className="block text-[10px] font-mono font-bold uppercase tracking-wider text-gray-400">
            Interactive Report Dashboard
          </span>

          {charts.length === 0 ? (
            <div
              className="border border-dashed rounded-2xl p-8 text-center flex flex-col items-center justify-center space-y-2"
              style={{ borderColor: isDark ? '#222233' : '#e2e8f0' }}
            >
              <Info size={20} className="text-gray-500" />
              <p className="text-xs font-mono text-gray-500">
                Dashboard report is empty. Select variables above to add visual cards.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {charts.map((chart) => (
                <div
                  key={chart.id}
                  className="rounded-2xl border p-3 flex flex-col justify-between space-y-3 relative group transition-all hover:border-[#38bdf8]/40"
                  style={{
                    background: isDark ? '#0a0a0f' : '#ffffff',
                    borderColor: isDark ? '#222233' : '#e2e8f0',
                  }}
                >
                  <div className="flex items-start justify-between">
                    <div>
                      <h4 className="text-[10px] font-bold tracking-tight text-white leading-tight truncate max-w-[170px]" style={{ color: isDark ? '#ffffff' : '#1f2937' }}>
                        {chart.title}
                      </h4>
                      <span className="text-[7.5px] uppercase font-mono px-1 py-0.2 rounded bg-sky-500/10 text-[#38bdf8]">
                        {chart.type}
                      </span>
                    </div>

                    <button
                      onClick={() => handleRemoveChart(chart.id)}
                      className="p-1 rounded text-gray-500 hover:text-red-400 hover:bg-red-500/10 transition-colors"
                      title="Remove plot"
                    >
                      <Trash2 size={11} />
                    </button>
                  </div>

                  {/* Render SVG Plot */}
                  <div className="relative">
                    {renderSVGChart(chart)}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
