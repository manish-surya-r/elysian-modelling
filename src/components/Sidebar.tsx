// ─────────────────────────────────────────────────────────────────────────────
// Elysian Modelling — Stage 1: Input Setup
// ─────────────────────────────────────────────────────────────────────────────

import React, { useRef, useState } from 'react';
import { Database, FileCode, Upload, Trash2, Cpu, Sparkles, Check, Layers, Zap, Eye, BarChart } from 'lucide-react';
import { useCanvasStore } from '@/store/canvasStore';
import { InputVariable, makeDefaultLayer } from '@/types/modelling';
import { nanoid } from 'nanoid';

export function Sidebar() {
  const activePipelineId = useCanvasStore((s) => s.activePipelineId);
  const activePipeline = useCanvasStore((s) => s.activePipelineId ? s.pipelines[s.activePipelineId] : null);
  const updateInputsConfig = useCanvasStore((s) => s.updatePipelineInputsConfig);
  const resetCanvas = useCanvasStore((s) => s.resetCanvas);
  const setPipelineTaskAndTarget = useCanvasStore((s) => s.setPipelineTaskAndTarget);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const [dragActive, setDragActive] = useState(false);
  const [showStatsModal, setShowStatsModal] = useState(false);

  if (!activePipeline) {
    return (
      <div className="w-64 shrink-0 h-full flex items-center justify-center p-4" style={{ background: '#12121a', borderRight: '1px solid #1a1a28' }}>
        <span className="text-xs font-mono text-[#4a4a6a]">Select a pipeline first</span>
      </div>
    );
  }

  const inputsConfig = activePipeline.inputsConfig ?? { numInputs: 0, inputs: [] };
  const inputsList = inputsConfig.inputs;

  // ── Manual Input Changes ────────────────────────────────────────────────────
  const handleNumInputsChange = (val: number) => {
    const nextCount = Math.max(0, val);
    const currentList = [...inputsList];
    
    if (nextCount > currentList.length) {
      for (let i = currentList.length; i < nextCount; i++) {
        currentList.push({ name: `feature_${i}`, dataType: 'float32' });
      }
    } else if (nextCount < currentList.length) {
      currentList.splice(nextCount);
    }
    
    if (activePipelineId) {
      updateInputsConfig(activePipelineId, {
        numInputs: nextCount,
        inputs: currentList
      });
    }
  };

  const handleInputNameChange = (idx: number, newName: string) => {
    const list = [...inputsList];
    if (list[idx]) {
      list[idx] = { ...list[idx], name: newName.replace(/[^a-zA-Z0-9_]/g, '_') };
      if (activePipelineId) updateInputsConfig(activePipelineId, { inputs: list });
    }
  };

  const handleInputTypeChange = (idx: number, type: any) => {
    const list = [...inputsList];
    if (list[idx]) {
      list[idx] = { ...list[idx], dataType: type };
      if (activePipelineId) updateInputsConfig(activePipelineId, { inputs: list });
    }
  };

  // ── CSV/JSON File Parser & Stats Computation ────────────────────────────────
  const handleFileUpload = (file: File) => {
    const reader = new FileReader();
    reader.onload = (event) => {
      const text = event.target?.result as string;
      let rowCount = 0;
      let inferredInputs: InputVariable[] = [];
      const columnData: Record<string, any[]> = {};

      if (file.name.endsWith('.csv')) {
        const lines = text.split('\n').map(l => l.trim()).filter(Boolean);
        if (lines.length > 0) {
          const headers = lines[0].split(',').map((h) => h.trim().replace(/"/g, '')).filter(Boolean);
          rowCount = lines.length - 1;
          headers.forEach(h => columnData[h] = []);

          for (let i = 1; i < lines.length; i++) {
            const cells = lines[i].split(',').map(c => c.trim().replace(/"/g, ''));
            headers.forEach((h, idx) => {
              if (cells[idx] !== undefined && cells[idx] !== '') {
                columnData[h].push(cells[idx]);
              }
            });
          }

          inferredInputs = headers.map((header) => {
            const vals = columnData[header] || [];
            let dataType: InputVariable['dataType'] = 'float32';
            
            const nonNullVals = vals.filter(v => v !== null && v !== undefined && v !== '');
            const allNumeric = nonNullVals.length > 0 && nonNullVals.every(v => !isNaN(Number(v)));
            const allInt = allNumeric && nonNullVals.every(v => Number.isInteger(Number(v)));
            const allBool = nonNullVals.length > 0 && nonNullVals.every(v => v.toLowerCase() === 'true' || v.toLowerCase() === 'false' || v === '0' || v === '1');

            if (allBool) dataType = 'bool';
            else if (allInt) dataType = 'int32';
            else if (allNumeric) dataType = 'float32';
            else dataType = 'categorical';

            return { name: header, dataType };
          });
        }
      } else if (file.name.endsWith('.json')) {
        try {
          const parsed = JSON.parse(text);
          let records: any[] = [];
          if (Array.isArray(parsed)) {
            records = parsed;
          } else if (typeof parsed === 'object') {
            records = [parsed];
          }

          if (records.length > 0) {
            rowCount = records.length;
            const headers = Object.keys(records[0]);
            headers.forEach(h => columnData[h] = []);

            records.forEach(r => {
              headers.forEach(h => {
                if (r[h] !== undefined && r[h] !== null && r[h] !== '') {
                  columnData[h].push(r[h]);
                }
              });
            });

            inferredInputs = headers.map((header) => {
              const vals = columnData[header] || [];
              let dataType: InputVariable['dataType'] = 'float32';
              const nonNullVals = vals.filter(v => v !== null && v !== undefined && v !== '');
              const allNumeric = nonNullVals.length > 0 && nonNullVals.every(v => typeof v === 'number' || !isNaN(Number(v)));
              const allInt = allNumeric && nonNullVals.every(v => typeof v === 'number' ? Number.isInteger(v) : Number.isInteger(Number(v)));
              const allBool = nonNullVals.length > 0 && nonNullVals.every(v => typeof v === 'boolean' || v.toString().toLowerCase() === 'true' || v.toString().toLowerCase() === 'false');

              if (allBool) dataType = 'bool';
              else if (allInt) dataType = 'int32';
              else if (allNumeric) dataType = 'float32';
              else dataType = 'categorical';

              return { name: header, dataType };
            });
          }
        } catch (err) {
          alert('Failed to parse JSON file syntax.');
          return;
        }
      }

      if (inferredInputs.length > 0 && activePipelineId) {
        const columnsStats = inferredInputs.map((input) => {
          const vals = columnData[input.name] || [];
          const count = vals.length;
          const nullCount = rowCount - count;
          const nullPercentage = rowCount > 0 ? (nullCount / rowCount) * 100 : 0;
          
          const numericVals = vals.map(v => Number(v)).filter(v => !isNaN(v));
          
          if (input.dataType === 'float32' || input.dataType === 'float64' || input.dataType === 'int32' || input.dataType === 'int64') {
            if (numericVals.length > 0) {
              numericVals.sort((a, b) => a - b);
              const sum = numericVals.reduce((a, b) => a + b, 0);
              const mean = sum / numericVals.length;
              const variance = numericVals.reduce((a, b) => a + Math.pow(b - mean, 2), 0) / numericVals.length;
              const std = Math.sqrt(variance);
              const min = numericVals[0];
              const max = numericVals[numericVals.length - 1];
              
              const getPercentile = (p: number) => {
                const idx = (numericVals.length - 1) * p;
                const base = Math.floor(idx);
                const rest = idx - base;
                if (numericVals[base + 1] !== undefined) {
                  return numericVals[base] + rest * (numericVals[base + 1] - numericVals[base]);
                }
                return numericVals[base];
              };
              
              return {
                name: input.name,
                dataType: input.dataType,
                count,
                nullCount,
                nullPercentage,
                mean,
                std,
                min,
                p25: getPercentile(0.25),
                p50: getPercentile(0.50),
                p75: getPercentile(0.75),
                max,
              };
            }
          }
          
          const uniqueVals = new Set(vals);
          return {
            name: input.name,
            dataType: input.dataType,
            count,
            nullCount,
            nullPercentage,
            uniqueCount: uniqueVals.size,
          };
        });

        const datasetStats = {
          rowCount,
          columnCount: inferredInputs.length,
          columns: columnsStats,
          infoOutput: `RangeIndex: ${rowCount} entries, 0 to ${rowCount - 1}\nData columns (total ${inferredInputs.length} columns):\n` +
            columnsStats.map((c, i) => `#   Column          Non-Null Count   Dtype\n---  ------          --------------   -----\n${i}   ${c.name.padEnd(15)} ${c.count} non-null       ${c.dataType}`).join('\n')
        };

        // Write to Zustand
        updateInputsConfig(activePipelineId, {
          numInputs: inferredInputs.length,
          inputs: inferredInputs,
          sourceFile: file.name
        });
        useCanvasStore.getState().updatePipelineStats(activePipelineId, datasetStats);
        
        // Also set taskCategory to classification by default and pick target
        const lastInput = inferredInputs[inferredInputs.length - 1]?.name;
        setPipelineTaskAndTarget(activePipelineId, 'classification', lastInput);
      }
    };
    reader.readAsText(file);
  };

  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === 'dragenter' || e.type === 'dragover') {
      setDragActive(true);
    } else if (e.type === 'dragleave') {
      setDragActive(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleFileUpload(e.dataTransfer.files[0]);
    }
  };

  // ── Example Preset Loaders ──────────────────────────────────────────────────
  const setupPresetBase = (name: string, sourceFile: string, numInputs: number, inputs: InputVariable[], definitions: any[]) => {
    resetCanvas();
    const pid = useCanvasStore.getState().activePipelineId;
    if (!pid) return;

    updateInputsConfig(pid, {
      numInputs,
      inputs,
      sourceFile
    });

    useCanvasStore.getState().updatePipeline(pid, {
      name,
      modelMode: 'nn',
    });

    const layersMap: Record<string, any> = {};
    const layerIds: string[] = [];

    definitions.forEach((def, index) => {
      const lid = nanoid(8);
      const layer = makeDefaultLayer(def.x, def.y, lid);
      layer.isActive = true;
      layer.layerType = def.type as any;
      layer.neurons = def.neurons;
      layer.label = def.label;
      layer.activationFunction = def.act as any;
      if (def.k !== undefined) layer.kernelSize = def.k;
      if (def.s !== undefined) layer.stride = def.s;
      if (def.p !== undefined) layer.padding = def.p;
      if (def.heads !== undefined) layer.numHeads = def.heads;
      
      if (index === 0) layer.layerRole = 'input';
      else if (index === definitions.length - 1) layer.layerRole = 'output';
      else layer.layerRole = 'hidden';

      layersMap[lid] = layer;
      layerIds.push(lid);
    });

    useCanvasStore.setState({
      layers: layersMap,
      pipelines: {
        ...useCanvasStore.getState().pipelines,
        [pid]: {
          ...useCanvasStore.getState().pipelines[pid],
          layerIds: layerIds,
        }
      }
    });
  };

  const loadPresetMobileNet = () => {
    if (!window.confirm('This will load MobileNetV2 preset and replace current canvas layers. Continue?')) return;
    const definitions = [
      { x: 0, y: 0, type: 'conv2d', label: 'Conv2d Stem', neurons: 32, k: 3, s: 2, p: 1, act: 'relu' },
      { x: 1, y: 0, type: 'conv2d', label: 'Depthwise Bottleneck', neurons: 32, k: 3, s: 1, p: 1, act: 'relu' },
      { x: 2, y: 0, type: 'linear', label: 'Pointwise Conv', neurons: 16, act: 'none' },
      { x: 3, y: 0, type: 'conv2d', label: 'Expansion Block', neurons: 96, k: 1, s: 1, p: 0, act: 'relu' },
      { x: 4, y: 0, type: 'linear', label: 'Classifier Head', neurons: 1000, act: 'softmax' }
    ];
    setupPresetBase(
      'MobileNet Preset',
      'mobilenet_v2_input.tensor',
      1,
      [{ name: 'image_tensor', dataType: 'float32' }],
      definitions
    );
  };

  const loadPresetGPT2 = () => {
    if (!window.confirm('This will load OpenAI GPT-2 preset and replace current canvas layers. Continue?')) return;
    const definitions = [
      { x: 0, y: 0, type: 'embedding', label: 'Token Embedding', neurons: 768, act: 'none' },
      { x: 1, y: 0, type: 'attention', label: 'Multi-Head Attention', neurons: 768, heads: 12, act: 'none' },
      { x: 2, y: 0, type: 'linear', label: 'FFN Layer 1', neurons: 3072, act: 'mish' },
      { x: 3, y: 0, type: 'linear', label: 'FFN Layer 2', neurons: 768, act: 'none' },
      { x: 4, y: 0, type: 'linear', label: 'LM Head Projection', neurons: 50257, act: 'none' }
    ];
    setupPresetBase(
      'GPT-2 Preset',
      'text_vocab_tokens.json',
      1,
      [{ name: 'token_ids', dataType: 'int32' }],
      definitions
    );
  };

  const loadPresetResNet50 = () => {
    if (!window.confirm('This will load ResNet-50 preset and replace current canvas layers. Continue?')) return;
    const definitions = [
      { x: 0, y: 0, type: 'conv2d', label: 'Conv1 Stem', neurons: 64, k: 7, s: 2, p: 3, act: 'relu' },
      { x: 1, y: 0, type: 'conv2d', label: 'Layer1 Bottleneck', neurons: 256, k: 3, s: 1, p: 1, act: 'relu' },
      { x: 2, y: 0, type: 'conv2d', label: 'Layer2 Bottleneck', neurons: 512, k: 3, s: 2, p: 1, act: 'relu' },
      { x: 3, y: 0, type: 'conv2d', label: 'Layer3 Bottleneck', neurons: 1024, k: 3, s: 2, p: 1, act: 'relu' },
      { x: 4, y: 0, type: 'conv2d', label: 'Layer4 Bottleneck', neurons: 2048, k: 3, s: 2, p: 1, act: 'relu' },
      { x: 5, y: 0, type: 'linear', label: 'FC Output Head', neurons: 1000, act: 'softmax' }
    ];
    setupPresetBase(
      'ResNet-50 Preset',
      'resnet50_input.tensor',
      1,
      [{ name: 'image_tensor', dataType: 'float32' }],
      definitions
    );
  };

  const loadPresetBERTBase = () => {
    if (!window.confirm('This will load BERT-Base preset and replace current canvas layers. Continue?')) return;
    const definitions = [
      { x: 0, y: 0, type: 'embedding', label: 'Word Embedding', neurons: 768, act: 'none' },
      { x: 1, y: 0, type: 'attention', label: 'Self-Attention Block', neurons: 768, heads: 12, act: 'none' },
      { x: 2, y: 0, type: 'linear', label: 'Intermediate FFN', neurons: 3072, act: 'gelu' },
      { x: 3, y: 0, type: 'linear', label: 'Output Projection', neurons: 768, act: 'none' },
      { x: 4, y: 0, type: 'linear', label: 'Classification/NSP Head', neurons: 2, act: 'softmax' }
    ];
    setupPresetBase(
      'BERT-Base Preset',
      'bert_vocab_tokens.json',
      1,
      [{ name: 'token_ids', dataType: 'int32' }],
      definitions
    );
  };

  const loadPresetYOLOv8 = () => {
    if (!window.confirm('This will load YOLOv8 preset and replace current canvas layers. Continue?')) return;
    const definitions = [
      { x: 0, y: 0, type: 'conv2d', label: 'Stem Conv P1/2', neurons: 16, k: 3, s: 2, p: 1, act: 'relu' },
      { x: 1, y: 0, type: 'conv2d', label: 'Darknet Conv P2/4', neurons: 32, k: 3, s: 2, p: 1, act: 'relu' },
      { x: 2, y: 0, type: 'conv2d', label: 'C2f Stage 1', neurons: 32, k: 3, s: 1, p: 1, act: 'relu' },
      { x: 3, y: 0, type: 'conv2d', label: 'SPPF Pooling', neurons: 64, k: 5, s: 1, p: 2, act: 'relu' },
      { x: 4, y: 0, type: 'conv2d', label: 'Detect Head Output', neurons: 80, k: 1, s: 1, p: 0, act: 'none' }
    ];
    setupPresetBase(
      'YOLOv8 Preset',
      'yolov8_input.tensor',
      1,
      [{ name: 'image_tensor', dataType: 'float32' }],
      definitions
    );
  };

  return (
    <div
      className="flex flex-col w-full h-full overflow-hidden"
      style={{ background: '#12121a', borderRight: '1px solid #1a1a28' }}
    >
      {/* Pane Header */}
      <div className="px-4 py-3 border-b border-[#1a1a28] flex items-center gap-2">
        <Database size={13} color="#43e97b" />
        <span className="text-xs font-mono font-semibold" style={{ color: '#e2e2f0' }}>
          Stage 1: Input Setup
        </span>
      </div>

      <div className="flex-1 overflow-y-auto p-3 space-y-4" style={{ scrollbarWidth: 'thin' }}>
        
        {/* Presets Row */}
        <div className="space-y-2">
          <span className="block text-[9px] font-mono uppercase tracking-widest text-[#8888aa]">Model presets</span>
          <div className="flex justify-between items-center gap-1 bg-[#1a1a28] p-1.5 rounded-xl border border-[#2a2a3d]">
            <button onClick={loadPresetMobileNet} title="MobileNetV2" className="flex-1 flex flex-col items-center justify-center p-2 rounded-lg hover:bg-[#43e97b]/10 text-[#8888aa] hover:text-[#43e97b] transition-all">
              <Cpu size={14} />
              <span className="text-[7.5px] font-mono mt-1">Mobile</span>
            </button>
            <button onClick={loadPresetGPT2} title="OpenAI GPT-2" className="flex-1 flex flex-col items-center justify-center p-2 rounded-lg hover:bg-[#6c63ff]/10 text-[#8888aa] hover:text-[#6c63ff] transition-all">
              <Sparkles size={14} />
              <span className="text-[7.5px] font-mono mt-1">GPT-2</span>
            </button>
            <button onClick={loadPresetResNet50} title="ResNet-50" className="flex-1 flex flex-col items-center justify-center p-2 rounded-lg hover:bg-[#4fc3f7]/10 text-[#8888aa] hover:text-[#4fc3f7] transition-all">
              <Layers size={14} />
              <span className="text-[7.5px] font-mono mt-1">ResNet</span>
            </button>
            <button onClick={loadPresetBERTBase} title="BERT-Base" className="flex-1 flex flex-col items-center justify-center p-2 rounded-lg hover:bg-[#f7971e]/10 text-[#8888aa] hover:text-[#f7971e] transition-all">
              <Zap size={14} />
              <span className="text-[7.5px] font-mono mt-1">BERT</span>
            </button>
            <button onClick={loadPresetYOLOv8} title="YOLOv8" className="flex-1 flex flex-col items-center justify-center p-2 rounded-lg hover:bg-[#ff6584]/10 text-[#8888aa] hover:text-[#ff6584] transition-all">
              <Eye size={14} />
              <span className="text-[7.5px] font-mono mt-1">YOLOv8</span>
            </button>
          </div>
        </div>

        <div style={{ borderTop: '1px solid #1a1a28' }} />

        {/* Dataset File Uploader */}
        <div className="space-y-2">
          <span className="block text-[9px] font-mono uppercase tracking-widest text-[#8888aa]">Load features from file</span>
          
          <div
            onDragEnter={handleDrag}
            onDragOver={handleDrag}
            onDragLeave={handleDrag}
            onDrop={handleDrop}
            onClick={() => fileInputRef.current?.click()}
            className={`border-2 border-dashed rounded-xl p-3 flex flex-col items-center justify-center cursor-pointer transition-all ${
              dragActive ? 'border-[#43e97b] bg-[#43e97b05]' : 'border-[#2a2a3d] hover:border-[#43e97b33] bg-[#0a0a15]'
            }`}
          >
            <Upload size={16} className="text-[#8888aa] mb-1 animate-pulse" />
            <span className="text-[10px] font-mono text-[#e2e2f0] text-center">
              Drag & Drop file here
            </span>
            <span className="text-[8px] font-mono text-[#4b4b6b] mt-0.5">
              Supports .csv or .json
            </span>
            <input
              ref={fileInputRef}
              type="file"
              accept=".csv,.json"
              onChange={(e) => e.target.files?.[0] && handleFileUpload(e.target.files[0])}
              className="hidden"
            />
          </div>

          {inputsConfig.sourceFile && (
            <div className="space-y-1.5">
              <div className="flex items-center gap-1.5 p-2 rounded bg-[#43e97b10] border border-[#43e97b33]">
                <Check size={11} color="#43e97b" />
                <span className="text-[8px] font-mono text-[#43e97b] truncate flex-1">
                  Parsed: {inputsConfig.sourceFile}
                </span>
              </div>
              {activePipeline.datasetStats && (
                <button
                  onClick={() => setShowStatsModal(true)}
                  className="w-full py-1.5 px-2.5 rounded-lg text-[10px] font-mono flex items-center justify-center gap-1.5 bg-[#43e97b22] border border-[#43e97b55] text-[#43e97b] hover:bg-[#43e97b33] transition-all"
                >
                  <FileCode size={12} /> View df.describe() & df.info()
                </button>
              )}
            </div>
          )}
        </div>

        <div style={{ borderTop: '1px solid #1a1a28' }} />

        {/* Task & Target Setup */}
        <div className="space-y-3">
          <span className="block text-[9px] font-mono uppercase tracking-widest text-[#8888aa]">Pipeline task config</span>
          
          <div className="space-y-2">
            <div>
              <span className="block text-[8px] font-mono text-[#5a5a7a] mb-1">Target Task Mode</span>
              <select
                value={activePipeline.taskCategory ?? 'classification'}
                onChange={(e) => {
                  const task = e.target.value;
                  const isSupervised = ['classification', 'regression', 'detection'].includes(task);
                  const defaultTarget = isSupervised && inputsList.length > 0 ? inputsList[inputsList.length - 1].name : undefined;
                  setPipelineTaskAndTarget(activePipeline.id, task, defaultTarget);
                }}
                className="w-full bg-[#1a1a28] border border-[#2a2a3d] text-white rounded p-1.5 text-xs font-mono outline-none"
              >
                <option value="classification">Classification</option>
                <option value="regression">Regression</option>
                <option value="clustering">Clustering</option>
                <option value="association">Association</option>
                <option value="detection">Object Detection</option>
              </select>
            </div>

            {/* Target Variable Dropdown (if supervised) */}
            {['classification', 'regression', 'detection'].includes(activePipeline.taskCategory ?? 'classification') && (
              <div>
                <span className="block text-[8px] font-mono text-[#5a5a7a] mb-1">Target Column (Y label)</span>
                <select
                  value={activePipeline.targetColumn ?? ''}
                  onChange={(e) => setPipelineTaskAndTarget(activePipeline.id, activePipeline.taskCategory ?? 'classification', e.target.value)}
                  className="w-full bg-[#1a1a28] border border-[#2a2a3d] text-white rounded p-1.5 text-xs font-mono outline-none"
                >
                  <option value="">-- Select Target --</option>
                  {inputsList.map((input) => (
                    <option key={input.name} value={input.name}>
                      {input.name} ({input.dataType})
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>
        </div>

        <div style={{ borderTop: '1px solid #1a1a28' }} />

        {/* Manual Feature Variables Configuration */}
        <div className="space-y-2.5">
          <div className="flex justify-between items-center">
            <span className="text-[9px] font-mono uppercase tracking-widest text-[#8888aa]">Inputs list</span>
            <div className="flex items-center gap-1">
              <span className="text-[9px] font-mono text-gray-500">count:</span>
              <input
                type="number"
                min={0}
                max={50}
                value={inputsConfig.numInputs}
                onChange={(e) => handleNumInputsChange(parseInt(e.target.value, 10))}
                className="w-10 bg-[#0a0a14] border border-[#2a2a3d] text-white rounded p-0.5 text-center text-[10px] outline-none"
              />
            </div>
          </div>

          {inputsList.length === 0 ? (
            <div className="p-3 text-center border border-dashed border-[#2a2a3d] rounded-lg text-[9px] font-mono text-[#4a4a6a]">
              No variables added. Increase count above or upload a dataset.
            </div>
          ) : (
            <div className="space-y-1.5 max-h-[220px] overflow-y-auto pr-1" style={{ scrollbarWidth: 'thin' }}>
              {inputsList.map((input, idx) => (
                <div
                  key={idx}
                  className="flex items-center gap-1 p-1 bg-[#1a1a28] border border-[#2a2a3d] rounded-md"
                >
                  <span className="text-[8px] font-mono text-[#4a4a6a] w-4 text-center shrink-0">
                    {idx + 1}
                  </span>
                  
                  <input
                    type="text"
                    value={input.name}
                    onChange={(e) => handleInputNameChange(idx, e.target.value)}
                    className="flex-1 min-w-0 bg-[#0a0a14] border border-[#2a2a3d] rounded p-0.5 px-1 text-[9px] font-mono text-[#e2e2f0] outline-none"
                    placeholder="Var name"
                  />

                  <select
                    value={input.dataType}
                    onChange={(e) => handleInputTypeChange(idx, e.target.value)}
                    className="bg-[#0a0a14] border border-[#2a2a3d] rounded p-0.5 text-[9px] font-mono text-[#8888aa] outline-none shrink-0"
                  >
                    <option value="float32">float32</option>
                    <option value="float64">float64</option>
                    <option value="int32">int32</option>
                    <option value="int64">int64</option>
                    <option value="categorical">categorical</option>
                    <option value="bool">bool</option>
                    <option value="string">string</option>
                  </select>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Pane Footer */}
      <div className="p-3 border-t border-[#1a1a28]">
        <button
          onClick={() => {
            if (window.confirm('Reset all input variable configurations?')) {
              if (activePipelineId) {
                updateInputsConfig(activePipelineId, {
                  numInputs: 3,
                  inputs: [
                    { name: 'input_feature_0', dataType: 'float32' },
                    { name: 'input_feature_1', dataType: 'float32' },
                    { name: 'input_feature_2', dataType: 'categorical' }
                  ],
                  sourceFile: undefined
                });
              }
            }
          }}
          className="w-full py-1.5 rounded-lg text-[10px] font-mono flex items-center justify-center gap-1 bg-[#1a1a28] border border-[#2a2a3d] text-[#8888aa] hover:text-[#ff6584] hover:border-[#ff6584]/30 transition-all"
        >
          <Trash2 size={10} /> Reset Setup
        </button>
      </div>

      {/* Stats Viewer Modal Drawer */}
      {showStatsModal && activePipeline.datasetStats && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[200] flex items-center justify-center p-4">
          <div className="bg-[#12121a] border border-[#2a2a3d] rounded-2xl w-full max-w-4xl max-h-[85vh] overflow-hidden flex flex-col shadow-2xl animate-fade-in">
            {/* Header */}
            <div className="flex justify-between items-center px-4 py-3 border-b border-[#2a2a3d] bg-[#0c0c12]">
              <div className="flex items-center gap-2">
                <Database size={14} color="#43e97b" />
                <span className="text-xs font-mono font-bold text-[#e2e2f0]">
                  Dataset Statistics — {activePipeline.inputsConfig?.sourceFile}
                </span>
              </div>
              <button
                onClick={() => setShowStatsModal(false)}
                className="text-xs font-mono text-[#8888aa] hover:text-white px-2.5 py-1 bg-[#1a1a28] rounded border border-[#2a2a3d]"
              >
                Close
              </button>
            </div>
            
            {/* Content */}
            <div className="flex-1 overflow-y-auto p-4 space-y-6" style={{ scrollbarWidth: 'thin' }}>
              
              {/* df.info() summary */}
              <div>
                <span className="block text-[10px] font-mono uppercase tracking-widest text-[#8888aa] mb-2">df.info() Summary</span>
                <div className="bg-[#0a0a14] border border-[#2a2a3d] rounded-lg p-3 font-mono text-[9px] text-[#a0a0c0] leading-relaxed whitespace-pre">
                  {activePipeline.datasetStats.infoOutput || `RangeIndex: ${activePipeline.datasetStats.rowCount} entries\nTotal columns: ${activePipeline.datasetStats.columnCount}`}
                </div>
              </div>

              {/* df.describe() metrics */}
              <div>
                <span className="block text-[10px] font-mono uppercase tracking-widest text-[#8888aa] mb-2">df.describe() Statistics</span>
                <div className="overflow-x-auto border border-[#2a2a3d] rounded-lg" style={{ scrollbarWidth: 'thin' }}>
                  <table className="w-full text-left font-mono text-[9px] border-collapse">
                    <thead>
                      <tr className="bg-[#0c0c12] border-b border-[#2a2a3d] text-[#8888aa]">
                        <th className="p-2 border-r border-[#2a2a3d] min-w-[110px]">Metric</th>
                        {activePipeline.datasetStats.columns.map((c: any) => (
                          <th key={c.name} className="p-2 border-r border-[#2a2a3d] text-center min-w-[120px]">
                            {c.name}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      <tr className="border-b border-[#1a1a28] hover:bg-[#1a1a28]/40">
                        <td className="p-2 border-r border-[#2a2a3d] font-bold text-[#e2e2f0]">type</td>
                        {activePipeline.datasetStats.columns.map((c: any) => (
                          <td key={c.name} className="p-2 border-r border-[#2a2a3d] text-center text-[#8888aa]">
                            {c.dataType}
                          </td>
                        ))}
                      </tr>
                      <tr className="border-b border-[#1a1a28] hover:bg-[#1a1a28]/40">
                        <td className="p-2 border-r border-[#2a2a3d] font-bold text-[#e2e2f0]">count</td>
                        {activePipeline.datasetStats.columns.map((c: any) => (
                          <td key={c.name} className="p-2 border-r border-[#2a2a3d] text-center text-white">
                            {c.count}
                          </td>
                        ))}
                      </tr>
                      <tr className="border-b border-[#1a1a28] hover:bg-[#1a1a28]/40">
                        <td className="p-2 border-r border-[#2a2a3d] font-bold text-[#e2e2f0]">nulls</td>
                        {activePipeline.datasetStats.columns.map((c: any) => (
                          <td key={c.name} className={`p-2 border-r border-[#2a2a3d] text-center ${c.nullCount > 0 ? 'text-[#ff6584]' : 'text-gray-500'}`}>
                            {c.nullCount} ({c.nullPercentage.toFixed(1)}%)
                          </td>
                        ))}
                      </tr>
                      <tr className="border-b border-[#1a1a28] hover:bg-[#1a1a28]/40">
                        <td className="p-2 border-r border-[#2a2a3d] font-bold text-[#e2e2f0]">mean</td>
                        {activePipeline.datasetStats.columns.map((c: any) => (
                          <td key={c.name} className="p-2 border-r border-[#2a2a3d] text-center text-[#43e97b]">
                            {c.mean !== undefined ? c.mean.toFixed(4) : '—'}
                          </td>
                        ))}
                      </tr>
                      <tr className="border-b border-[#1a1a28] hover:bg-[#1a1a28]/40">
                        <td className="p-2 border-r border-[#2a2a3d] font-bold text-[#e2e2f0]">std</td>
                        {activePipeline.datasetStats.columns.map((c: any) => (
                          <td key={c.name} className="p-2 border-r border-[#2a2a3d] text-center text-[#ce93d8]">
                            {c.std !== undefined ? c.std.toFixed(4) : '—'}
                          </td>
                        ))}
                      </tr>
                      <tr className="border-b border-[#1a1a28] hover:bg-[#1a1a28]/40">
                        <td className="p-2 border-r border-[#2a2a3d] font-bold text-[#e2e2f0]">min</td>
                        {activePipeline.datasetStats.columns.map((c: any) => (
                          <td key={c.name} className="p-2 border-r border-[#2a2a3d] text-center text-[#ff8a65]">
                            {c.min !== undefined ? c.min.toFixed(4) : '—'}
                          </td>
                        ))}
                      </tr>
                      <tr className="border-b border-[#1a1a28] hover:bg-[#1a1a28]/40">
                        <td className="p-2 border-r border-[#2a2a3d] font-bold text-[#e2e2f0]">25%</td>
                        {activePipeline.datasetStats.columns.map((c: any) => (
                          <td key={c.name} className="p-2 border-r border-[#2a2a3d] text-center text-gray-400">
                            {c.p25 !== undefined ? c.p25.toFixed(4) : '—'}
                          </td>
                        ))}
                      </tr>
                      <tr className="border-b border-[#1a1a28] hover:bg-[#1a1a28]/40">
                        <td className="p-2 border-r border-[#2a2a3d] font-bold text-[#e2e2f0]">50% (median)</td>
                        {activePipeline.datasetStats.columns.map((c: any) => (
                          <td key={c.name} className="p-2 border-r border-[#2a2a3d] text-center text-gray-300">
                            {c.p50 !== undefined ? c.p50.toFixed(4) : '—'}
                          </td>
                        ))}
                      </tr>
                      <tr className="border-b border-[#1a1a28] hover:bg-[#1a1a28]/40">
                        <td className="p-2 border-r border-[#2a2a3d] font-bold text-[#e2e2f0]">75%</td>
                        {activePipeline.datasetStats.columns.map((c: any) => (
                          <td key={c.name} className="p-2 border-r border-[#2a2a3d] text-center text-gray-400">
                            {c.p75 !== undefined ? c.p75.toFixed(4) : '—'}
                          </td>
                        ))}
                      </tr>
                      <tr className="border-b border-[#1a1a28] hover:bg-[#1a1a28]/40">
                        <td className="p-2 border-r border-[#2a2a3d] font-bold text-[#e2e2f0]">max</td>
                        {activePipeline.datasetStats.columns.map((c: any) => (
                          <td key={c.name} className="p-2 border-r border-[#2a2a3d] text-center text-[#ff8a65]">
                            {c.max !== undefined ? c.max.toFixed(4) : '—'}
                          </td>
                        ))}
                      </tr>
                      <tr className="border-b border-[#1a1a28] hover:bg-[#1a1a28]/40">
                        <td className="p-2 border-r border-[#2a2a3d] font-bold text-[#e2e2f0]">unique count</td>
                        {activePipeline.datasetStats.columns.map((c: any) => (
                          <td key={c.name} className="p-2 border-r border-[#2a2a3d] text-center text-amber-500">
                            {c.uniqueCount !== undefined ? c.uniqueCount : '—'}
                          </td>
                        ))}
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>

            </div>
          </div>
        </div>
      )}
    </div>
  );
}
