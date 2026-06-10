// ─────────────────────────────────────────────────────────────────────────────
// Elysian Modelling — Main Canvas & Modelling Workspace
// ─────────────────────────────────────────────────────────────────────────────

import React, { useRef, useMemo, useCallback, useState, useEffect } from 'react';
import { useCanvasStore, selectThemeColors } from '@/store/canvasStore';
import { useCanvasInteraction } from '@/hooks/useCanvasInteraction';
import { useSelectionBox } from '@/hooks/useSelectionBox';
import {
  GRID_COLS,
  GRID_ROWS,
  CELL_WIDTH,
  CELL_BASE_HEIGHT,
  CELL_GAP,
  CELL_MAX_HEIGHT,
  VISUAL_LAYER_WIDTH,
  VISUAL_LAYER_BASE_HEIGHT,
  NeuralLayer,
  Connection,
  neuronCountToHeight,
} from '@/types/modelling';
import { LayerCell }             from './LayerCell';
import { LayerModal }            from './LayerModal';
import { ConnectionLayer }       from './ConnectionLayer';
import { PipelineBoundsOverlay } from './PipelineBoundsOverlay';
import { GlobalParamsPanel }     from './GlobalParamsPanel';
import {
  ZoomIn, ZoomOut, RotateCcw, Grid3X3, ChevronDown, Check,
  Terminal, Play, Cpu, Sparkles, Database, Code, Sliders, X
} from 'lucide-react';

// ── Grid background ──────────────────────────────────────────────────────────

interface GridPatternProps {
  gridColor: string;
  gridBorder: string;
  opacity: number;
  rowOffsets: number[];
  rowHeights: number[];
  totalW: number;
  totalH: number;
  cols: number;
  rows: number;
}

function GridPattern({
  gridColor,
  gridBorder,
  opacity,
  rowOffsets,
  rowHeights,
  totalW,
  totalH,
  cols,
  rows,
}: GridPatternProps) {
  const cellStep = CELL_WIDTH + CELL_GAP;

  return (
    <svg
      className="absolute inset-0 pointer-events-none"
      width={totalW}
      height={totalH}
      style={{ opacity }}
    >
      {/* Vertical column lines */}
      {Array.from({ length: cols }, (_, col) => {
        const x = col * cellStep + CELL_WIDTH + CELL_GAP / 2;
        return (
          <line
            key={`vc-${col}`}
            x1={x} y1={0} x2={x} y2={totalH}
            stroke={gridColor}
            strokeWidth="1"
            strokeDasharray="3 6"
          />
        );
      })}

      {/* Per-row: horizontal separator + cell outlines */}
      {Array.from({ length: rows }, (_, row) => {
        const rowTop = rowOffsets[row] ?? 0;
        const rh     = rowHeights[row] ?? CELL_BASE_HEIGHT;
        const midY   = rowTop + rh + CELL_GAP / 2;

        return (
          <g key={`row-${row}`}>
            {/* Horizontal row separator */}
            <line
              x1={0} y1={midY} x2={totalW} y2={midY}
              stroke={gridColor}
              strokeWidth="1"
              strokeDasharray="3 6"
            />
            {/* Cell outlines per column */}
            {Array.from({ length: cols }, (_, col) => {
              const cx = col * cellStep + 1;
              const cy = rowTop + (rh - CELL_BASE_HEIGHT) / 2 + 1;
              return (
                <rect
                  key={`cell-${col}`}
                  x={cx}
                  y={cy}
                  width={CELL_WIDTH - 2}
                  height={CELL_BASE_HEIGHT - 2}
                  fill="none"
                  stroke={gridBorder}
                  strokeWidth="1.5"
                  rx="6"
                />
              );
            })}
            {/* Corner dots at intersections */}
            {Array.from({ length: cols }, (_, col) => {
              const x = col * cellStep + CELL_WIDTH + CELL_GAP / 2;
              return <circle key={`dot-${col}`} cx={x} cy={midY} r="2" fill={gridBorder} />;
            })}
          </g>
        );
      })}
    </svg>
  );
}

// ── Inactive slot ─────────────────────────────────────────────────────────────

interface InactiveSlotProps {
  col: number;
  row: number;
  rowOffset: number;
  rowHeight: number;
  cellColor: string;
  borderColor: string;
  textColor: string;
  onClickCell: (col: number, row: number, e: React.MouseEvent) => void;
}

function InactiveSlot({
  col,
  row,
  rowOffset,
  rowHeight,
  cellColor,
  borderColor,
  textColor,
  onClickCell,
}: InactiveSlotProps) {
  const [hovered, setHovered] = useState(false);
  const cellStep = CELL_WIDTH + CELL_GAP;
  
  const leftOffset = col * cellStep + (CELL_WIDTH - VISUAL_LAYER_WIDTH) / 2;
  const topOffset = rowOffset + (rowHeight - VISUAL_LAYER_BASE_HEIGHT) / 2;

  return (
    <div
      data-inactive-slot
      className="absolute rounded-lg transition-all duration-150 group cursor-pointer flex flex-col items-center justify-center"
      style={{
        left:       leftOffset,
        top:        topOffset,
        width:      VISUAL_LAYER_WIDTH,
        height:     VISUAL_LAYER_BASE_HEIGHT,
        background: hovered ? cellColor + 'cc' : cellColor + '55',
        border:     `1px dashed ${hovered ? borderColor : borderColor + '66'}`,
        opacity:    hovered ? 1 : 0.8,
      }}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onClick={(e) => onClickCell(col, row, e)}
    >
      <span
        className="text-[9px] font-mono select-none transition-opacity duration-150"
        style={{ color: textColor, opacity: hovered ? 1 : 0.4 }}
      >
        + Add
      </span>
      {!hovered && (
        <span
          className="absolute bottom-1 right-1 text-[7px] font-mono opacity-20"
          style={{ color: textColor }}
        >
          {col},{row}
        </span>
      )}
    </div>
  );
}

// ── Rubber-band selection overlay ─────────────────────────────────────────────

function SelectionRectOverlay({ x, y, width, height }: {
  x: number; y: number; width: number; height: number;
}) {
  if (width < 4 && height < 4) return null;
  return (
    <svg className="absolute inset-0 pointer-events-none" style={{ overflow: 'visible', zIndex: 20 }}>
      <rect
        x={x} y={y} width={width} height={height}
        fill="#6c63ff11"
        stroke="#6c63ff"
        strokeWidth={1.5}
        strokeDasharray="6 3"
        rx={4}
      />
    </svg>
  );
}

// ── Main Canvas ───────────────────────────────────────────────────────────────

export function Canvas() {
  const containerRef = useRef<HTMLDivElement>(null);

  const layers          = useCanvasStore((s) => s.layers);
  const connections     = useCanvasStore((s) => s.getConnections());
  const canvasSettings  = useCanvasStore((s) => s.canvasSettings);
  const modal           = useCanvasStore((s) => s.modal);
  const pipelines       = useCanvasStore((s) => s.pipelines);
  const activePipelineId = useCanvasStore((s) => s.activePipelineId);
  const getOrCreateLayer = useCanvasStore((s) => s.getOrCreateLayer);
  const openModal       = useCanvasStore((s) => s.openModal);
  const closeModal      = useCanvasStore((s) => s.closeModal);
  const deselectAll     = useCanvasStore((s) => s.deselectAll);
  const setActivePipeline = useCanvasStore((s) => s.setActivePipeline);
  const updateGridSize   = useCanvasStore((s) => s.updatePipelineGridSize);
  const updateSettings   = useCanvasStore((s) => s.updateCanvasSettings);
  const setZoom          = useCanvasStore((s) => s.setZoom);
  const resetView        = useCanvasStore((s) => s.resetView);
  const addPipelineConnection = useCanvasStore((s) => s.addPipelineConnection);
  const deletePipelineConnection = useCanvasStore((s) => s.deletePipelineConnection);

  // Connection drawing & interaction states
  const [draggingConnectionFrom, setDraggingConnectionFrom] = React.useState<string | null>(null);
  const [dragMousePos, setDragMousePos] = React.useState<{ x: number; y: number } | null>(null);
  const [selectedConnectionId, setSelectedConnectionId] = React.useState<string | null>(null);

  // Keydown deletion listener for selected connections
  React.useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.key === 'Delete' || e.key === 'Backspace') && selectedConnectionId) {
        const conn = connections.find(c => c.id === selectedConnectionId);
        if (conn && activePipelineId) {
          deletePipelineConnection(activePipelineId, conn.fromLayerId, conn.toLayerId);
          setSelectedConnectionId(null);
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [selectedConnectionId, connections, activePipelineId, deletePipelineConnection]);

  const activePipeline = activePipelineId ? pipelines[activePipelineId] : null;
  if (!activePipeline) {
    return (
      <div className="w-full h-full flex items-center justify-center p-4 bg-[#12121a]">
        <span className="text-xs font-mono text-[#4a4a6a]">Select a pipeline first</span>
      </div>
    );
  }
  const gridSize = activePipeline.gridSize ?? { rows: 8, cols: 8 };
  const cols = gridSize.cols;
  const rows = gridSize.rows;

  const {
    zoom, panX, panY,
    theme, backgroundColorOverride, layerColorOverride,
    showGrid, gridOpacity,
  } = canvasSettings;

  const themeColors = useMemo(() => selectThemeColors(theme), [theme]);
  const bgColor     = backgroundColorOverride ?? themeColors.bg;
  const blockColor  = layerColorOverride ?? themeColors.cellActive;
  const accentColor = activePipeline.boundingBoxColor;

  const [globalPanelId, setGlobalPanelId] = useState<string | null>(null);

  // Figma Overlay State
  const [gridSizeOpen, setGridSizeOpen] = useState(false);

  // Jupyter simulator state
  const [showJupyter, setShowJupyter] = useState(false);
  const [cell1Run, setCell1Run] = useState(false);
  const [cell2Run, setCell2Run] = useState(false);
  const [cell3Run, setCell3Run] = useState(false);
  
  // Training (Cell 4) simulator
  const [training, setTraining] = useState(false);
  const [epoch, setEpoch] = useState(0);
  const [lossLogs, setLossLogs] = useState<{ ep: number; loss: number; acc: number }[]>([]);
  const [cpuVal, setCpuVal] = useState(0);
  const [memVal, setMemVal] = useState(0);
  const [elapsed, setElapsed] = useState(0);

  const {
    handleMouseDown,
    handleMouseMove,
    handleMouseUp,
    handleMouseLeave,
    handleContextMenu,
  } = useCanvasInteraction({ containerRef });

  const {
    selectionRect,
    onSelectionStart,
    onSelectionMove,
    onSelectionEnd,
  } = useSelectionBox(containerRef, zoom, panX, panY);

  const onMouseDown = useCallback(
    (e: React.MouseEvent<HTMLDivElement>) => {
      const didStart = onSelectionStart(e);
      if (!didStart) handleMouseDown(e);
    },
    [onSelectionStart, handleMouseDown],
  );

  const onMouseMove = useCallback(
    (e: React.MouseEvent<HTMLDivElement>) => {
      onSelectionMove(e);
      handleMouseMove(e);

      if (draggingConnectionFrom && containerRef.current) {
        const rect = containerRef.current.getBoundingClientRect();
        const clientX = e.clientX - rect.left;
        const clientY = e.clientY - rect.top;
        const worldX = (clientX - panX) / zoom;
        const worldY = (clientY - panY) / zoom;
        setDragMousePos({ x: worldX, y: worldY });
      }
    },
    [onSelectionMove, handleMouseMove, draggingConnectionFrom, panX, panY, zoom],
  );

  const onMouseUp = useCallback(
    (e: React.MouseEvent<HTMLDivElement>) => {
      onSelectionEnd();
      handleMouseUp(e);
      setDraggingConnectionFrom(null);
      setDragMousePos(null);
    },
    [onSelectionEnd, handleMouseUp],
  );

  // ── Dynamic row heights math ─────────────────────────────────────────────
  const { rowHeights, rowOffsets, worldW, worldH, occupiedCells } = useMemo(() => {
    const cellStep = CELL_WIDTH + CELL_GAP;
    const ROW_PAD  = CELL_GAP * 2;

    const maxH: number[] = Array.from({ length: rows }, () => CELL_BASE_HEIGHT);
    const map = new Map<string, NeuralLayer>();
    for (const layer of Object.values(layers)) {
      map.set(`${layer.gridX},${layer.gridY}`, layer);
      if (!layer.isActive) continue;
      const layerH = neuronCountToHeight(layer.neurons);
      if (layerH > maxH[layer.gridY]) maxH[layer.gridY] = layerH;
    }

    const rh = maxH.map((h) => h + ROW_PAD);
    const offsets: number[] = [];
    let acc = 0;
    for (let r = 0; r < rows; r++) {
      offsets.push(acc);
      acc += rh[r] + CELL_GAP;
    }
    const wW = cols * cellStep;
    const wH = acc + CELL_BASE_HEIGHT;

    return { rowHeights: rh, rowOffsets: offsets, worldW: wW, worldH: wH, occupiedCells: map };
  }, [layers, cols, rows]);

  const handleSlotClick = useCallback(
    (col: number, row: number, e: React.MouseEvent) => {
      e.stopPropagation();
      const layerId = getOrCreateLayer(col, row);
      const container = containerRef.current;
      const rect      = container?.getBoundingClientRect();
      if (!rect) return;
      const cellStep = CELL_WIDTH + CELL_GAP;
      const rowOff   = rowOffsets[row] ?? row * (CELL_BASE_HEIGHT + CELL_GAP);
      const rowH     = rowHeights[row] ?? CELL_BASE_HEIGHT;
      openModal(
        layerId,
        col * cellStep * zoom + panX + rect.left + (CELL_WIDTH * zoom) / 2,
        (rowOff + rowH / 2) * zoom + panY + rect.top,
      );
      deselectAll();
    },
    [getOrCreateLayer, openModal, zoom, panX, panY, rowOffsets, rowHeights, deselectAll],
  );

  // ── PyTorch Generation Helper for Notebook ─────────────────────────────────
  const getModelLayersPython = () => {
    const activeLayers = Object.values(layers).filter(l => l.isActive);
    if (activeLayers.length === 0) {
      return `class ElysianNet(nn.Module):
    def __init__(self, in_dim=10):
        super().__init__()
        self.layers = nn.Sequential(
            nn.Linear(in_dim, 128),
            nn.ReLU()
        )

    def forward(self, x):
        return self.layers(x)`;
    }

    const initLines: string[] = [];
    const forwardLines: string[] = [];
    
    activeLayers.forEach((l, idx) => {
      const layerIn = l.inputFeatures ?? (idx === 0 ? 'in_dim' : activeLayers[idx - 1].neurons);
      const layerOut = l.neurons;
      
      if (l.layerType === 'linear') {
        initLines.push(`        self.layer_${idx} = nn.Linear(${layerIn}, ${layerOut})`);
        forwardLines.push(`        x = self.layer_${idx}(x)`);
        
        if (l.weightBalancing === 'batch_norm') {
          initLines.push(`        self.bn_${idx} = nn.BatchNorm1d(${layerOut})`);
          forwardLines.push(`        x = self.bn_${idx}(x)`);
        } else if (l.weightBalancing === 'layer_norm') {
          initLines.push(`        self.ln_${idx} = nn.LayerNorm(${layerOut})`);
          forwardLines.push(`        x = self.ln_${idx}(x)`);
        }
        
        if (l.activationFunction !== 'none') {
          const act = l.activationFunction === 'relu' ? 'ReLU' : l.activationFunction === 'leaky_relu' ? 'LeakyReLU' : l.activationFunction === 'sigmoid' ? 'Sigmoid' : l.activationFunction === 'tanh' ? 'Tanh' : l.activationFunction === 'gelu' ? 'GELU' : l.activationFunction === 'mish' ? 'Mish' : 'ReLU';
          initLines.push(`        self.act_${idx} = nn.${act}()`);
          forwardLines.push(`        x = self.act_${idx}(x)`);
        }
        
        if (l.dropout > 0) {
          initLines.push(`        self.dropout_${idx} = nn.Dropout(p=${l.dropout})`);
          forwardLines.push(`        x = self.dropout_${idx}(x)`);
        }
      } else if (l.layerType === 'conv2d') {
        initLines.push(`        self.layer_${idx} = nn.Conv2d(in_channels=${idx === 0 ? 3 : layerIn}, out_channels=${layerOut}, kernel_size=${l.kernelSize ?? 3}, stride=${l.stride ?? 1}, padding=${l.padding ?? 1})`);
        forwardLines.push(`        x = self.layer_${idx}(x)`);
        if (l.activationFunction !== 'none') {
          const act = l.activationFunction === 'relu' ? 'ReLU' : l.activationFunction === 'leaky_relu' ? 'LeakyReLU' : 'ReLU';
          initLines.push(`        self.act_${idx} = nn.${act}()`);
          forwardLines.push(`        x = self.act_${idx}(x)`);
        }
      } else if (l.layerType === 'conv1d') {
        initLines.push(`        self.layer_${idx} = nn.Conv1d(in_channels=${idx === 0 ? 3 : layerIn}, out_channels=${layerOut}, kernel_size=${l.kernelSize ?? 3}, stride=${l.stride ?? 1}, padding=${l.padding ?? 1})`);
        forwardLines.push(`        x = self.layer_${idx}(x)`);
        if (l.activationFunction !== 'none') {
          initLines.push(`        self.act_${idx} = nn.ReLU()`);
          forwardLines.push(`        x = self.act_${idx}(x)`);
        }
      } else if (l.layerType === 'pool2d') {
        const pType = l.poolType === 'avg' ? 'AvgPool2d' : 'MaxPool2d';
        initLines.push(`        self.layer_${idx} = nn.${pType}(kernel_size=${l.kernelSize ?? 2}, stride=${l.stride ?? 2}, padding=${l.padding ?? 0})`);
        forwardLines.push(`        x = self.layer_${idx}(x)`);
      } else if (l.layerType === 'batchnorm2d') {
        initLines.push(`        self.layer_${idx} = nn.BatchNorm2d(num_features=${layerOut})`);
        forwardLines.push(`        x = self.layer_${idx}(x)`);
      } else if (l.layerType === 'dropout2d') {
        initLines.push(`        self.layer_${idx} = nn.Dropout2d(p=${l.dropout ?? 0.2})`);
        forwardLines.push(`        x = self.layer_${idx}(x)`);
      } else if (l.layerType === 'flatten') {
        initLines.push(`        self.layer_${idx} = nn.Flatten(start_dim=${l.startDim ?? 1}, end_dim=${l.endDim ?? -1})`);
        forwardLines.push(`        x = self.layer_${idx}(x)`);
      } else if (l.layerType === 'lstm' || l.layerType === 'gru') {
        const rType = l.layerType.toUpperCase();
        initLines.push(`        self.layer_${idx} = nn.${rType}(input_size=${layerIn}, hidden_size=${layerOut}, num_layers=${l.numLayers ?? 1}, batch_first=True, bidirectional=${l.bidirectional ? 'True' : 'False'})`);
        forwardLines.push(`        x, _ = self.layer_${idx}(x)`);
      } else if (l.layerType === 'embedding') {
        initLines.push(`        self.layer_${idx} = nn.Embedding(num_embeddings=10000, embedding_dim=${layerOut})`);
        forwardLines.push(`        x = self.layer_${idx}(x)`);
      } else if (l.layerType === 'attention') {
        initLines.push(`        self.layer_${idx} = nn.MultiheadAttention(embed_dim=${layerOut}, num_heads=${l.numHeads ?? 8})`);
        forwardLines.push(`        x, _ = self.layer_${idx}(x, x, x)`);
      }
    });

    return `class ElysianNet(nn.Module):
    def __init__(self, in_dim=10):
        super().__init__()
${initLines.join('\n')}

    def forward(self, x):
${forwardLines.join('\n')}
        return x`;
  };

  // ── Training Run Loop (Cell 4) ─────────────────────────────────────────────
  useEffect(() => {
    let timer: any;
    if (training) {
      timer = setInterval(() => {
        setEpoch((prev) => {
          const next = prev + 2;
          if (next >= 100) {
            setTraining(false);
            clearInterval(timer);
            return 100;
          }
          
          // Loss calculations
          const baseLoss = 0.7 * Math.exp(-next / 30);
          const noise = (Math.random() - 0.5) * 0.04;
          const curLoss = Math.max(0.01, baseLoss + noise);
          const curAcc = Math.min(99.9, 50 + 48 * (1 - Math.exp(-next / 35)) + Math.random() * 2);
          
          setLossLogs((logs) => [...logs, { ep: next, loss: curLoss, acc: curAcc }]);
          setCpuVal(Math.round(65 + Math.random() * 20));
          setMemVal(parseFloat((1.1 + Math.random() * 0.2).toFixed(2)));
          setElapsed((t) => t + 0.1);

          return next;
        });
      }, 50);
    }
    return () => clearInterval(timer);
  }, [training]);

  const handleRunCell4 = () => {
    if (!cell3Run) {
      alert("Please run prior cell setups first.");
      return;
    }
    setEpoch(0);
    setElapsed(0);
    setLossLogs([]);
    setTraining(true);
  };

  const handleConnectStart = (fromLayerId: string) => {
    setDraggingConnectionFrom(fromLayerId);
  };

  const handleConnectEnd = (toLayerId: string) => {
    if (draggingConnectionFrom && draggingConnectionFrom !== toLayerId && activePipelineId) {
      addPipelineConnection(activePipelineId, draggingConnectionFrom, toLayerId);
    }
    setDraggingConnectionFrom(null);
    setDragMousePos(null);
  };

  // Structural Validation logic
  const activeLayers = Object.values(layers).filter(l => activePipeline.layerIds.includes(l.id) && l.isActive);
  const inputLayersCount = activeLayers.filter(l => l.layerRole === 'input').length;
  const outputLayersCount = activeLayers.filter(l => l.layerRole === 'output').length;
  const showWarning = inputLayersCount !== 1 || outputLayersCount !== 1;

  return (
    <>
      <div
        ref={containerRef}
        className="relative w-full h-full overflow-hidden select-none"
        style={{ background: bgColor, cursor: selectionRect ? 'crosshair' : 'default' }}
        onMouseDown={onMouseDown}
        onMouseMove={onMouseMove}
        onMouseUp={onMouseUp}
        onMouseLeave={handleMouseLeave}
        onContextMenu={handleContextMenu}
        onClick={() => { deselectAll(); }}
      >
        {/* Structural Validation Warning Banner */}
        {showWarning && (
          <div className="absolute top-16 left-1/2 -translate-x-1/2 z-[250] flex items-center gap-2 px-4 py-2.5 rounded-xl border border-amber-500/20 bg-amber-500/10 backdrop-blur-md text-amber-500 text-xs font-mono font-semibold shadow-xl">
            <span className="w-2 h-2 rounded-full bg-amber-500 animate-ping" />
            Pipeline Warning: Exactly 1 Input & 1 Output layer required. Current: {inputLayersCount} Input, {outputLayersCount} Output.
          </div>
        )}

        {/* Transformable world */}
        <div
          className="absolute"
          style={{
            transform:       `translate(${panX}px, ${panY}px) scale(${zoom})`,
            transformOrigin: '0 0',
            width:           worldW,
            height:          worldH,
            willChange:      'transform',
          }}
        >
          {/* Grid overlay */}
          {showGrid && (
            <GridPattern
              gridColor={themeColors.grid}
              gridBorder={themeColors.gridBorder}
              opacity={gridOpacity}
              rowOffsets={rowOffsets}
              rowHeights={rowHeights}
              totalW={worldW}
              totalH={worldH}
              cols={cols}
              rows={rows}
            />
          )}

          {/* Pipeline bounds */}
          <PipelineBoundsOverlay
            worldW={worldW}
            worldH={worldH}
            rowOffsets={rowOffsets}
            rowHeights={rowHeights}
          />

          {/* Connections */}
          <ConnectionLayer
            connections={connections}
            layers={layers}
            worldW={worldW}
            worldH={worldH}
            rowOffsets={rowOffsets}
            rowHeights={rowHeights}
            selectedConnectionId={selectedConnectionId}
            onSelectConnection={setSelectedConnectionId}
            onDeleteConnection={(from, to) => {
              if (activePipelineId) deletePipelineConnection(activePipelineId, from, to);
            }}
          />

          {/* Temporary drag connection path */}
          {draggingConnectionFrom && dragMousePos && (() => {
            const startLayer = layers[draggingConnectionFrom];
            if (!startLayer) return null;
            const cellStep = CELL_WIDTH + CELL_GAP;
            const layerH = startLayer.isActive ? neuronCountToHeight(startLayer.neurons) : CELL_BASE_HEIGHT;
            const rowOff = rowOffsets[startLayer.gridY] ?? startLayer.gridY * (CELL_BASE_HEIGHT + CELL_GAP);
            const rowH = rowHeights[startLayer.gridY] ?? CELL_BASE_HEIGHT;
            const topY = rowOff + Math.max(0, (rowH - layerH) / 2);
            const yCenter = topY + layerH / 2;

            const leftPadding = (CELL_WIDTH - VISUAL_LAYER_WIDTH) / 2;
            const startX = startLayer.gridX * cellStep + leftPadding + VISUAL_LAYER_WIDTH;
            const startY = yCenter;

            const dx = Math.abs(dragMousePos.x - startX) * 0.5;
            const cx1 = startX + dx;
            const cy1 = startY;
            const cx2 = dragMousePos.x - dx;
            const cy2 = dragMousePos.y;
            const d = `M ${startX} ${startY} C ${cx1} ${cy1}, ${cx2} ${cy2}, ${dragMousePos.x} ${dragMousePos.y}`;

            return (
              <svg
                className="absolute inset-0 pointer-events-none"
                width={worldW}
                height={worldH}
                overflow="visible"
                style={{ zIndex: 100 }}
              >
                <path
                  d={d}
                  fill="none"
                  stroke={activePipeline.boundingBoxColor}
                  strokeWidth={2.5}
                  strokeDasharray="5 3"
                  opacity={0.85}
                />
              </svg>
            );
          })()}

          {/* Inactive slots */}
          {Array.from({ length: rows }, (_, row) =>
            Array.from({ length: cols }, (_, col) => {
              if (occupiedCells.has(`${col},${row}`)) return null;
              return (
                <InactiveSlot
                  key={`${col},${row}`}
                  col={col} row={row}
                  rowOffset={rowOffsets[row] ?? 0}
                  rowHeight={rowHeights[row] ?? CELL_BASE_HEIGHT}
                  cellColor={themeColors.cell}
                  borderColor={themeColors.gridBorder}
                  textColor={themeColors.cellText}
                  onClickCell={handleSlotClick}
                />
              );
            }),
          )}

          {/* Active cells */}
          {Object.values(layers).map((layer) => (
            <LayerCell
              key={layer.id}
              layer={layer}
              themeColors={themeColors}
              blockColor={blockColor}
              zoom={zoom}
              rowOffset={rowOffsets[layer.gridY] ?? 0}
              rowHeight={rowHeights[layer.gridY] ?? CELL_BASE_HEIGHT}
              isModalOpen={modal.isOpen && modal.layerId === layer.id}
              onOpenModal={(ax, ay) => openModal(layer.id, ax, ay)}
              onConnectStart={handleConnectStart}
              onConnectEnd={handleConnectEnd}
            />
          ))}

          {/* Selection box */}
          {selectionRect && (
            <SelectionRectOverlay
              x={selectionRect.x}
              y={selectionRect.y}
              width={selectionRect.width}
              height={selectionRect.height}
            />
          )}
        </div>

        {/* Figma Workspace controls overlay */}
        <div className="absolute bottom-4 right-4 flex items-center gap-1.5 p-1.5 rounded-xl border z-50 pointer-events-auto"
          style={{
            background: 'rgba(18, 18, 26, 0.85)',
            backdropFilter: 'blur(8px)',
            borderColor: themeColors.gridBorder,
            boxShadow: '0 8px 32px rgba(0, 0, 0, 0.4)'
          }}
        >
          {/* Grid Toggle */}
          <button
            onClick={() => updateSettings({ showGrid: !showGrid })}
            className="p-1.5 rounded hover:bg-white/10 text-gray-400 hover:text-white transition-all"
            style={{ color: showGrid ? accentColor : '#888' }}
            title="Toggle Grid"
          >
            <Grid3X3 size={13} />
          </button>

          {/* Grid size dropdown */}
          <div className="relative">
            <button
              onClick={() => setGridSizeOpen(!gridSizeOpen)}
              className="text-[9px] font-mono px-1.5 py-1 rounded bg-[#0a0a14] border border-[#2a2a3d] text-[#8888aa] hover:text-[#e2e2f0]"
            >
              {gridSize.cols}x{gridSize.rows}
            </button>
            {gridSizeOpen && (
              <div className="absolute bottom-full mb-1 right-0 rounded-xl bg-[#12121a] border border-[#2a2a3d] p-3 w-40 space-y-2.5 z-[100] shadow-xl">
                <span className="block text-[8px] font-mono uppercase tracking-widest text-[#8888aa]">Grid Dimensions</span>
                <div className="space-y-1.5">
                  <div>
                    <div className="flex justify-between text-[7px] text-[#8888aa] mb-0.5">
                      <span>Cols</span>
                      <span>{gridSize.cols}</span>
                    </div>
                    <input
                      type="range"
                      min={4}
                      max={12}
                      value={gridSize.cols}
                      onChange={(e) => updateGridSize(activePipelineId!, gridSize.rows, parseInt(e.target.value, 10))}
                      className="w-full h-1 rounded bg-[#0a0a14] cursor-pointer"
                      style={{ accentColor }}
                    />
                  </div>
                  <div>
                    <div className="flex justify-between text-[7px] text-[#8888aa] mb-0.5">
                      <span>Rows</span>
                      <span>{gridSize.rows}</span>
                    </div>
                    <input
                      type="range"
                      min={4}
                      max={12}
                      value={gridSize.rows}
                      onChange={(e) => updateGridSize(activePipelineId!, parseInt(e.target.value, 10), gridSize.cols)}
                      className="w-full h-1 rounded bg-[#0a0a14] cursor-pointer"
                      style={{ accentColor }}
                    />
                  </div>
                </div>
              </div>
            )}
          </div>

          <div className="w-px h-4 bg-[#2a2a3d]" />

          {/* Zoom controls */}
          <button
            onClick={() => setZoom(Math.max(zoom - 0.1, 0.2))}
            className="p-1.5 rounded hover:bg-white/10 text-gray-400 hover:text-white transition-all"
            title="Zoom Out"
          >
            <ZoomOut size={13} />
          </button>
          <button
            onClick={() => setZoom(1)}
            className="text-[10px] font-mono w-9 text-center text-[#8888aa] hover:text-[#e2e2f0]"
            title="Reset Zoom"
          >
            {Math.round(zoom * 100)}%
          </button>
          <button
            onClick={() => setZoom(Math.min(zoom + 0.1, 2.5))}
            className="p-1.5 rounded hover:bg-white/10 text-gray-400 hover:text-white transition-all"
            title="Zoom In"
          >
            <ZoomIn size={13} />
          </button>

          <div className="w-px h-4 bg-[#2a2a3d]" />

          {/* Reset View */}
          <button
            onClick={resetView}
            className="p-1.5 rounded hover:bg-white/10 text-gray-400 hover:text-white transition-all"
            title="Reset Pan/Zoom"
          >
            <RotateCcw size={13} />
          </button>
        </div>

        {/* Pipeline tabs bottom-left & Jupyter run */}
        <div className="absolute bottom-4 left-4 flex items-center gap-2 pointer-events-auto">
          {Object.values(pipelines).map((p) => (
            <button
              key={p.id}
              onClick={(e) => {
                e.stopPropagation();
                setActivePipeline(p.id);
                setGlobalPanelId(globalPanelId === p.id ? null : p.id);
              }}
              className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[10px] font-mono transition-all"
              style={{
                background: p.id === activePipelineId ? `${p.boundingBoxColor}22` : `${themeColors.cell}cc`,
                border:     `1px solid ${p.id === activePipelineId ? p.boundingBoxColor : themeColors.gridBorder}`,
                color:      p.id === activePipelineId ? p.boundingBoxColor : themeColors.cellSubtext ?? '#888',
              }}
            >
              <span className="w-1.5 h-1.5 rounded-full inline-block animate-pulse" style={{ background: p.boundingBoxColor }} />
              {p.name}
            </button>
          ))}

          <button
            onClick={() => setShowJupyter(true)}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[10px] font-mono font-bold bg-[#6c63ff] hover:bg-[#8b83ff] text-white shadow-lg transition-all"
          >
            <Terminal size={12} /> Open Jupyter Notebook
          </button>
        </div>
      </div>

      {/* Layer Modal config popover */}
      {modal.isOpen && modal.layerId && (
        <LayerModal
          layerId={modal.layerId}
          anchorX={modal.anchorX}
          anchorY={modal.anchorY}
          onClose={closeModal}
        />
      )}

      {/* Global parameters configs */}
      {globalPanelId && (
        <GlobalParamsPanel
          pipelineId={globalPanelId}
          onClose={() => setGlobalPanelId(null)}
        />
      )}

      {/* Jupyter Notebook Absolute Overlay Simulator */}
      {showJupyter && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[300] flex items-center justify-center p-4">
          <div className="bg-[#0c0c12] border border-[#2a2a3d] rounded-2xl w-full max-w-4xl h-[80vh] flex flex-col shadow-2xl overflow-hidden font-mono text-xs">
            {/* Window header */}
            <div className="flex justify-between items-center px-4 py-3 border-b border-[#2a2a3d] bg-[#07070a]">
              <div className="flex items-center gap-2">
                <div className="w-4 h-4 rounded bg-[#f37626] text-white font-bold flex items-center justify-center text-[10px]">J</div>
                <span className="text-xs font-semibold text-[#e2e2f0]">model_training.ipynb — Local Jupyter Environment</span>
              </div>
              <button
                onClick={() => setShowJupyter(false)}
                className="text-xs text-[#8888aa] hover:text-white p-1 hover:bg-white/5 rounded"
              >
                <X size={14} />
              </button>
            </div>

            {/* Main Notebook Content */}
            <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-[#08080c]" style={{ scrollbarWidth: 'thin' }}>
              
              {/* CELL 1: Imports */}
              <div className="p-3 bg-[#111118] border border-[#1e1e2d] rounded-xl space-y-2">
                <div className="flex items-center gap-2 justify-between">
                  <span className="text-[10px] text-gray-500 font-bold">In [1]</span>
                  <button
                    onClick={() => setCell1Run(true)}
                    className={`p-1 rounded flex items-center gap-1 ${cell1Run ? 'bg-[#43e97b22] text-[#43e97b]' : 'bg-[#6c63ff22] text-[#6c63ff]'}`}
                  >
                    <Play size={10} /> Run Cell
                  </button>
                </div>
                <pre className="text-[10px] text-[#86e3ce] bg-black/40 p-2.5 rounded-lg border border-[#1c1c28]">
{`# Import Deep Learning Core Modules
import torch
import torch.nn as nn
import torch.optim as optim
import numpy as np

print("Active Framework: PyTorch v" + torch.__version__)`}
                </pre>
                {cell1Run && (
                  <div className="text-[10px] text-gray-400 bg-black/60 p-2 rounded border border-dashed border-[#2a2a3d]">
                    Active Framework: PyTorch v2.1.2+cu121
                  </div>
                )}
              </div>

              {/* CELL 2: Data Loading */}
              <div className="p-3 bg-[#111118] border border-[#1e1e2d] rounded-xl space-y-2">
                <div className="flex items-center gap-2 justify-between">
                  <span className="text-[10px] text-gray-500 font-bold">In [2]</span>
                  <button
                    onClick={() => {
                      if (!cell1Run) return alert("Run Cell [1] first.");
                      setCell2Run(true);
                    }}
                    className={`p-1 rounded flex items-center gap-1 ${cell2Run ? 'bg-[#43e97b22] text-[#43e97b]' : 'bg-[#6c63ff22] text-[#6c63ff]'}`}
                  >
                    <Play size={10} /> Run Cell
                  </button>
                </div>
                <pre className="text-[10px] text-[#86e3ce] bg-black/40 p-2.5 rounded-lg border border-[#1c1c28]">
{`# Create Synthetic datasets mimicking input config
features_list = ${JSON.stringify(activePipeline.inputsConfig?.inputs.map(i => i.name) ?? [])}
print("Parsed feature variables:", len(features_list))

# Mock train dataloaders
X_train = torch.randn(1000, max(1, len(features_list)))
y_train = torch.randint(0, 2, (1000,))
loader = DataLoader(TensorDataset(X_train, y_train), batch_size=${activePipeline.globalParams?.batchSize ?? 32}, shuffle=True)`}
                </pre>
                {cell2Run && (
                  <div className="text-[10px] text-gray-400 bg-black/60 p-2 rounded border border-dashed border-[#2a2a3d]">
                    Parsed feature variables: {activePipeline.inputsConfig?.inputs.length || 0}
                    <br />
                    Train Dataloader compiled successfully. Batch size: {activePipeline.globalParams?.batchSize ?? 32}.
                  </div>
                )}
              </div>

              {/* CELL 3: Model Parsing */}
              <div className="p-3 bg-[#111118] border border-[#1e1e2d] rounded-xl space-y-2">
                <div className="flex items-center gap-2 justify-between">
                  <span className="text-[10px] text-gray-500 font-bold">In [3]</span>
                  <button
                    onClick={() => {
                      if (!cell2Run) return alert("Run Cell [2] first.");
                      setCell3Run(true);
                    }}
                    className={`p-1 rounded flex items-center gap-1 ${cell3Run ? 'bg-[#43e97b22] text-[#43e97b]' : 'bg-[#6c63ff22] text-[#6c63ff]'}`}
                  >
                    <Play size={10} /> Run Cell
                  </button>
                </div>
                <pre className="text-[10px] text-[#86e3ce] bg-black/40 p-2.5 rounded-lg border border-[#1c1c28] overflow-x-auto">
{`# Define model class matching Elysian canvas architecture
${getModelLayersPython()}

model = ElysianNet(in_dim=${activePipeline.inputsConfig?.inputs.length || 10})
print(model)`}
                </pre>
                {cell3Run && (
                  <div className="text-[10px] text-gray-400 bg-black/60 p-2 rounded border border-dashed border-[#2a2a3d] whitespace-pre-wrap">
                    ElysianNet(
                      (layers): Custom sequential list mapping to grid...
                    )
                  </div>
                )}
              </div>

              {/* CELL 4: Training Run */}
              <div className="p-3 bg-[#111118] border border-[#1e1e2d] rounded-xl space-y-2">
                <div className="flex items-center gap-2 justify-between">
                  <span className="text-[10px] text-gray-500 font-bold">In [4]</span>
                  <button
                    onClick={handleRunCell4}
                    disabled={training}
                    className={`p-1 rounded flex items-center gap-1 bg-[#6c63ff22] text-[#6c63ff] hover:bg-[#6c63ff44] disabled:opacity-50`}
                  >
                    <Play size={10} /> Run Training
                  </button>
                </div>
                <pre className="text-[10px] text-[#86e3ce] bg-black/40 p-2.5 rounded-lg border border-[#1c1c28]">
{`# Start training model fit epoch iteration loop
optimizer = optim.${(activePipeline.globalParams?.optimizer || 'adam').toUpperCase()}(model.parameters(), lr=${activePipeline.globalParams?.learningRate ?? 0.001})
criterion = nn.CrossEntropyLoss()

for epoch in range(1, 101):
    # Live training epochs simulation
    ...`}
                </pre>
                
                {/* Live Training Output */}
                {(training || epoch > 0) && (
                  <div className="space-y-3 p-3 bg-black/70 border border-[#2a2a3d] rounded-lg">
                    {/* Live hardware meters */}
                    <div className="grid grid-cols-4 gap-2 text-[9px] text-gray-400 font-bold bg-[#12121a] p-2 rounded border border-white/5">
                      <div className="flex items-center gap-1.5 text-orange-400">
                        <Cpu size={12} /> CPU: {cpuVal}%
                      </div>
                      <div className="flex items-center gap-1.5 text-[#ce93d8]">
                        <Sparkles size={12} /> Memory: {memVal} GB
                      </div>
                      <div className="flex items-center gap-1.5 text-[#43e97b]">
                        <Database size={12} /> Epoch: {epoch}/100
                      </div>
                      <div className="flex items-center gap-1.5 text-sky-400">
                        <Code size={12} /> Elapsed: {elapsed.toFixed(1)}s
                      </div>
                    </div>

                    {/* Progress Bar */}
                    <div className="w-full bg-[#1e1e2f] h-2 rounded overflow-hidden">
                      <div className="bg-[#6c63ff] h-full transition-all duration-75" style={{ width: `${epoch}%` }} />
                    </div>

                    {/* Scrolling Console log */}
                    <div className="text-[9.5px] max-h-[120px] overflow-y-auto text-gray-300 font-mono space-y-0.5" style={{ scrollbarWidth: 'thin' }}>
                      {lossLogs.slice(-6).map((log, idx) => (
                        <div key={idx} className="flex justify-between">
                          <span>Epoch {String(log.ep).padStart(3)}/100  {"->"} loss: {log.loss.toFixed(5)}</span>
                          <span className="text-[#43e97b]">accuracy: {log.acc.toFixed(1)}%</span>
                        </div>
                      ))}
                    </div>

                    {/* Plot Curve (Once training completes) */}
                    {epoch === 100 && (
                      <div className="mt-3 bg-[#0d0d14] p-3 rounded-lg border border-white/5 space-y-2">
                        <span className="text-[9px] font-bold text-[#8888aa] block">Epoch Loss Curve Chart</span>
                        <svg className="w-full h-32 bg-black/40 border border-white/5 p-2 rounded">
                          <polyline
                            fill="none"
                            stroke="#6c63ff"
                            strokeWidth="2"
                            points={lossLogs.map((log, i) => `${(i / lossLogs.length) * 700 + 40},${110 - log.loss * 120}`).join(' ')}
                          />
                          <text x="40" y="125" fill="#5a5a7a" className="text-[7.5px]">Epoch 0</text>
                          <text x="700" y="125" fill="#5a5a7a" className="text-[7.5px]" textAnchor="end">Epoch 100</text>
                        </svg>
                      </div>
                    )}
                  </div>
                )}
              </div>

            </div>
          </div>
        </div>
      )}
    </>
  );
}
