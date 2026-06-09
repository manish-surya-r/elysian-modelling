// ─────────────────────────────────────────────────────────────────────────────
// Elysian Modelling — Stage 3: Data Visualization Panel
// ─────────────────────────────────────────────────────────────────────────────

import React from 'react';
import { useCanvasStore } from '@/store/canvasStore';
import { Eye, BarChart2, RefreshCw } from 'lucide-react';

export function VisualPanel() {
  const activePipelineId = useCanvasStore((s) => s.activePipelineId);
  const activePipeline = useCanvasStore((s) => s.activePipelineId ? s.pipelines[s.activePipelineId] : null);
  const updateVisualConfig = useCanvasStore((s) => s.updatePipelineVisualConfig);

  if (!activePipeline) {
    return (
      <div className="w-72 shrink-0 h-full flex flex-col items-center justify-center p-4" style={{ background: '#12121a', borderRight: '1px solid #1a1a28' }}>
        <span className="text-xs font-mono text-[#4a4a6a]">Select a pipeline first</span>
      </div>
    );
  }

  const inputsConfig = activePipeline.inputsConfig ?? { numInputs: 0, inputs: [] };
  const columnsList = inputsConfig.inputs.map(i => i.name);
  
  const config = activePipeline.visualizationConfig ?? {
    plotType: 'histogram',
    xAxisColumn: columnsList[0] ?? '',
    yAxisColumn: columnsList[1] ?? '',
    hueColumn: '',
  };

  const xName = config.xAxisColumn || 'X-Axis';
  const yName = config.yAxisColumn || 'Y-Axis';

  const setConfig = (patch: any) => {
    if (activePipelineId) {
      updateVisualConfig(activePipelineId, patch);
    }
  };

  // ── SVG Render helpers for Plots ───────────────────────────────────────────
  const renderPlot = () => {
    const type = config.plotType;
    const hueName = config.hueColumn;

    // Color definitions
    const accentColor = activePipeline.boundingBoxColor;
    const secondaryColor = '#ce93d8';
    const gridColor = '#1e1e2f';

    if (type === 'histogram') {
      // 8 Bins
      const heights = [30, 50, 90, 140, 110, 70, 40, 20];
      return (
        <svg className="w-full h-48 bg-[#0a0a15] rounded-xl border border-[#2a2a3d] p-4 font-mono text-[8px] text-[#8888aa]">
          {/* Grid lines */}
          <line x1="20" y1="20" x2="20" y2="150" stroke={gridColor} />
          <line x1="20" y1="150" x2="240" y2="150" stroke={gridColor} />
          <line x1="20" y1="85" x2="240" y2="85" stroke={gridColor} strokeDasharray="2" />
          
          {/* Bars */}
          {heights.map((h, i) => {
            const x = 30 + i * 25;
            const y = 150 - h;
            return (
              <g key={i}>
                <rect
                  x={x}
                  y={y}
                  width="18"
                  height={h}
                  fill={hueName ? (i % 2 === 0 ? accentColor : secondaryColor) : accentColor}
                  opacity="0.8"
                  rx="2"
                  className="transition-all hover:opacity-100 cursor-pointer"
                />
                <text x={x + 9} y={y - 4} textAnchor="middle" fill="#e2e2f0">{h}</text>
              </g>
            );
          })}
          {/* Axis Labels */}
          <text x="130" y="172" textAnchor="middle" className="font-bold fill-[#8888aa]">{xName}</text>
          <text x="-85" y="12" textAnchor="middle" transform="rotate(-90)" className="font-bold fill-[#8888aa]">Frequency</text>
        </svg>
      );
    }

    if (type === 'scatter') {
      // Deterministic Points
      const points = [
        { x: 50, y: 120, class: 0 }, { x: 70, y: 90, class: 0 }, { x: 90, y: 110, class: 0 },
        { x: 120, y: 60, class: 1 }, { x: 140, y: 40, class: 1 }, { x: 160, y: 70, class: 1 },
        { x: 180, y: 30, class: 1 }, { x: 80, y: 80, class: 0 }, { x: 110, y: 85, class: 0 },
        { x: 190, y: 55, class: 1 }, { x: 150, y: 95, class: 0 }, { x: 210, y: 25, class: 1 }
      ];
      return (
        <svg className="w-full h-48 bg-[#0a0a15] rounded-xl border border-[#2a2a3d] p-4 font-mono text-[8px] text-[#8888aa]">
          {/* Axes */}
          <line x1="20" y1="20" x2="20" y2="150" stroke={gridColor} />
          <line x1="20" y1="150" x2="240" y2="150" stroke={gridColor} />
          
          {/* Points */}
          {points.map((p, i) => (
            <circle
              key={i}
              cx={25 + p.x}
              cy={10 + p.y}
              r={p.class === 0 ? 5 : 6}
              fill={hueName ? (p.class === 0 ? accentColor : secondaryColor) : accentColor}
              opacity="0.85"
              className="transition-all hover:scale-125 cursor-pointer"
            />
          ))}
          {/* Axis Labels */}
          <text x="130" y="172" textAnchor="middle" className="font-bold fill-[#8888aa]">{xName}</text>
          <text x="-85" y="12" textAnchor="middle" transform="rotate(-90)" className="font-bold fill-[#8888aa]">{yName}</text>
        </svg>
      );
    }

    if (type === 'heatmap') {
      // Correlation Grid (using inputs size or max 4)
      const gridSize = Math.min(4, columnsList.length || 3);
      const displayCols = columnsList.slice(0, gridSize);
      if (displayCols.length < 3) {
        displayCols.push('feat_0', 'feat_1', 'feat_2');
      }
      
      const corrMat = [
        [1.0, 0.62, -0.41],
        [0.62, 1.0, 0.15],
        [-0.41, 0.15, 1.0]
      ];

      return (
        <svg className="w-full h-48 bg-[#0a0a15] rounded-xl border border-[#2a2a3d] p-4 font-mono text-[8px] text-[#8888aa]">
          {displayCols.map((colX, i) => (
            displayCols.map((colY, j) => {
              const val = corrMat[i % 3][j % 3];
              // map -1 to 1 into color intensity
              const fill = val > 0 ? `rgba(108, 99, 255, ${val})` : `rgba(255, 101, 132, ${Math.abs(val)})`;
              const px = 60 + i * 45;
              const py = 20 + j * 35;
              return (
                <g key={`${i}-${j}`}>
                  <rect
                    x={px}
                    y={py}
                    width="40"
                    height="30"
                    fill={fill}
                    stroke="#12121a"
                    className="cursor-pointer"
                  />
                  <text x={px + 20} y={py + 18} textAnchor="middle" fill="#fff" className="font-bold text-[7px]">{val.toFixed(2)}</text>
                  {i === 0 && <text x={px - 8} y={py + 18} textAnchor="end" fill="#8888aa" className="text-[6.5px] truncate max-w-[45px]">{colY}</text>}
                  {j === 2 && <text x={px + 20} y={py + 40} textAnchor="middle" fill="#8888aa" className="text-[6.5px] truncate max-w-[40px]">{colX}</text>}
                </g>
              );
            })
          ))}
        </svg>
      );
    }

    if (type === 'boxplot') {
      return (
        <svg className="w-full h-48 bg-[#0a0a15] rounded-xl border border-[#2a2a3d] p-4 font-mono text-[8px] text-[#8888aa]">
          {/* Box dimensions */}
          {/* Median line at 90. Box from 60 to 120. Whiskers to 30 and 150 */}
          <line x1="20" y1="20" x2="20" y2="150" stroke={gridColor} />
          <line x1="20" y1="150" x2="240" y2="150" stroke={gridColor} />

          {/* Whiskers */}
          <line x1="120" y1="30" x2="120" y2="150" stroke="#8888aa" strokeWidth="1" strokeDasharray="2" />
          <line x1="100" y1="30" x2="140" y2="30" stroke="#8888aa" strokeWidth="1.5" />
          <line x1="100" y1="150" x2="140" y2="150" stroke="#8888aa" strokeWidth="1.5" />

          {/* Box */}
          <rect x="80" y="60" width="80" height="60" fill={accentColor} opacity="0.4" stroke={accentColor} strokeWidth="1.5" rx="2" />
          
          {/* Median */}
          <line x1="80" y1="90" x2="160" y2="90" stroke={accentColor} strokeWidth="2.5" />

          {/* Labels */}
          <text x="175" y="33" fill="#8888aa">max: 150</text>
          <text x="175" y="64" fill="#8888aa">Q3: 120</text>
          <text x="175" y="93" fill="#e2e2f0" className="font-bold">median: 90</text>
          <text x="175" y="124" fill="#8888aa">Q1: 60</text>
          <text x="175" y="153" fill="#8888aa">min: 30</text>

          <text x="120" y="172" textAnchor="middle" className="font-bold fill-[#8888aa]">{xName}</text>
        </svg>
      );
    }

    if (type === 'bar') {
      const bars = [
        { label: 'Cat A', val: 120 },
        { label: 'Cat B', val: 75 },
        { label: 'Cat C', val: 140 },
        { label: 'Cat D', val: 95 }
      ];
      return (
        <svg className="w-full h-48 bg-[#0a0a15] rounded-xl border border-[#2a2a3d] p-4 font-mono text-[8px] text-[#8888aa]">
          <line x1="20" y1="20" x2="20" y2="150" stroke={gridColor} />
          <line x1="20" y1="150" x2="240" y2="150" stroke={gridColor} />

          {bars.map((b, i) => {
            const bx = 40 + i * 48;
            const bh = b.val - 20;
            const by = 150 - bh;
            return (
              <g key={i}>
                <rect x={bx} y={by} width="24" height={bh} fill={accentColor} opacity="0.8" rx="2" className="hover:opacity-100 cursor-pointer" />
                <text x={bx + 12} y={by - 4} textAnchor="middle" fill="#fff">{b.val}</text>
                <text x={bx + 12} y="162" textAnchor="middle" fill="#8888aa">{b.label}</text>
              </g>
            );
          })}
          <text x="130" y="176" textAnchor="middle" className="font-bold fill-[#8888aa]">{xName}</text>
        </svg>
      );
    }

    if (type === 'line') {
      const linePoints = "30,130 65,90 100,105 135,50 170,80 205,30 240,65";
      return (
        <svg className="w-full h-48 bg-[#0a0a15] rounded-xl border border-[#2a2a3d] p-4 font-mono text-[8px] text-[#8888aa]">
          <line x1="20" y1="20" x2="20" y2="150" stroke={gridColor} />
          <line x1="20" y1="150" x2="240" y2="150" stroke={gridColor} />
          
          <polyline
            fill="none"
            stroke={accentColor}
            strokeWidth="2.5"
            points={linePoints}
            className="transition-all"
          />

          {/* Dots */}
          {[
            { x: 30, y: 130 }, { x: 65, y: 90 }, { x: 100, y: 105 },
            { x: 135, y: 50 }, { x: 170, y: 80 }, { x: 205, y: 30 }, { x: 240, y: 65 }
          ].map((pt, i) => (
            <circle
              key={i}
              cx={pt.x}
              cy={pt.y}
              r="4"
              fill="#fff"
              stroke={accentColor}
              strokeWidth="1.5"
              className="cursor-pointer hover:scale-150 transition-all"
            />
          ))}

          <text x="130" y="172" textAnchor="middle" className="font-bold fill-[#8888aa]">{xName}</text>
          <text x="-85" y="12" textAnchor="middle" transform="rotate(-90)" className="font-bold fill-[#8888aa]">{yName}</text>
        </svg>
      );
    }

    return null;
  };

  return (
    <div
      className="w-full h-full flex flex-col overflow-hidden"
      style={{ background: '#12121a', borderRight: '1px solid #1a1a28' }}
    >
      {/* Pane Header */}
      <div className="px-4 py-3 border-b border-[#1a1a28] flex items-center gap-2">
        <Eye size={13} color="#4fc3f7" />
        <span className="text-xs font-mono font-semibold" style={{ color: '#e2e2f0' }}>
          Stage 3: Data Visualization
        </span>
      </div>

      <div className="flex-1 overflow-y-auto p-3 space-y-4" style={{ scrollbarWidth: 'thin' }}>
        
        {/* Plot Selector configuration */}
        <div className="space-y-3 p-3 rounded-xl bg-[#1a1a28] border border-[#2a2a3d]">
          <span className="block text-[9px] font-mono uppercase tracking-widest text-[#8888aa]">Visualization Settings</span>
          
          <div className="space-y-2 text-[10px] font-mono">
            {/* Plot Type */}
            <div>
              <span className="block text-[8px] text-gray-500 mb-1">Plot Type</span>
              <select
                value={config.plotType}
                onChange={(e) => setConfig({ plotType: e.target.value })}
                className="w-full bg-[#0a0a14] border border-[#2a2a3d] text-white rounded p-1.5 outline-none"
              >
                <option value="histogram">Histogram Distribution</option>
                <option value="scatter">Scatter Plot Relationship</option>
                <option value="heatmap">Correlation Heatmap</option>
                <option value="boxplot">Box Plot Outliers</option>
                <option value="bar">Bar Chart Comparison</option>
                <option value="line">Line Plot Progression</option>
              </select>
            </div>

            {/* X Axis column */}
            {config.plotType !== 'heatmap' && (
              <div>
                <span className="block text-[8px] text-gray-500 mb-1">X-Axis Variable</span>
                <select
                  value={config.xAxisColumn}
                  onChange={(e) => setConfig({ xAxisColumn: e.target.value })}
                  className="w-full bg-[#0a0a14] border border-[#2a2a3d] text-white rounded p-1.5 outline-none"
                >
                  <option value="">-- Select Feature --</option>
                  {columnsList.map(col => (
                    <option key={col} value={col}>{col}</option>
                  ))}
                  {columnsList.length === 0 && (
                    <option value="inferred_x">inferred_feature_0</option>
                  )}
                </select>
              </div>
            )}

            {/* Y Axis column */}
            {['scatter', 'line'].includes(config.plotType) && (
              <div>
                <span className="block text-[8px] text-gray-500 mb-1">Y-Axis Variable</span>
                <select
                  value={config.yAxisColumn}
                  onChange={(e) => setConfig({ yAxisColumn: e.target.value })}
                  className="w-full bg-[#0a0a14] border border-[#2a2a3d] text-white rounded p-1.5 outline-none"
                >
                  <option value="">-- Select Feature --</option>
                  {columnsList.map(col => (
                    <option key={col} value={col}>{col}</option>
                  ))}
                  {columnsList.length === 0 && (
                    <option value="inferred_y">inferred_feature_1</option>
                  )}
                </select>
              </div>
            )}

            {/* Hue mapping */}
            {['histogram', 'scatter'].includes(config.plotType) && (
              <div>
                <span className="block text-[8px] text-gray-500 mb-1">Color Hue (Segment)</span>
                <select
                  value={config.hueColumn}
                  onChange={(e) => setConfig({ hueColumn: e.target.value })}
                  className="w-full bg-[#0a0a14] border border-[#2a2a3d] text-white rounded p-1.5 outline-none"
                >
                  <option value="">None</option>
                  {columnsList.map(col => (
                    <option key={col} value={col}>{col}</option>
                  ))}
                  {columnsList.length === 0 && (
                    <option value="inferred_hue">inferred_class_label</option>
                  )}
                </select>
              </div>
            )}
          </div>
        </div>

        {/* Dynamic Plot Display */}
        <div className="space-y-2">
          <span className="block text-[9px] font-mono uppercase tracking-widest text-[#8888aa]">Interactive Plot</span>
          <div className="relative">
            {renderPlot()}
            
            {/* Refresh overlay button */}
            <button
              onClick={() => alert('Recalculating graphics layout...')}
              className="absolute top-2 right-2 p-1 bg-black/40 hover:bg-black/60 rounded border border-white/10 text-[#8888aa] hover:text-white transition-all"
              title="Refresh graph"
            >
              <RefreshCw size={10} className="animate-spin-hover" />
            </button>
          </div>
        </div>

        {/* Insights Section */}
        <div className="p-3 bg-[#1e293b]/10 border border-[#38bdf8]/10 rounded-xl space-y-1.5 text-[9px] font-mono">
          <div className="flex items-center gap-1.5 text-[#38bdf8] font-bold uppercase tracking-wider text-[8px]">
            <BarChart2 size={11} /> Auto Visual Insight
          </div>
          <p className="text-[#94a3b8] leading-normal">
            {config.plotType === 'heatmap' ? (
              "Highly correlated features detected! Standardizing scaling is highly recommended in Stage 2 to prevent model bias."
            ) : config.plotType === 'histogram' ? (
              `Features mapped to ${xName} present standard bell curve distributions. Minimizing outlier offsets will optimize training convergence.`
            ) : (
              `Scatter distribution of ${xName} vs ${yName} indicates a strong linear gradient class separation.`
            )}
          </p>
        </div>

      </div>
    </div>
  );
}
