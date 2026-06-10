import React from 'react';
import { useCanvasStore } from '@/store/canvasStore';
import {
  Sparkles, Layers, Cpu, Database, Eye, CheckCircle2,
  Sliders, ArrowRight, Sun, Moon, Github, Laptop, Terminal, Play
} from 'lucide-react';
import { makeDefaultLayer } from '@/types/modelling';
import { nanoid } from 'nanoid';

export function LandingPage() {
  const setShowLandingPage = useCanvasStore((s) => s.setShowLandingPage);
  const theme = useCanvasStore((s) => s.canvasSettings.theme);
  const setTheme = useCanvasStore((s) => s.setTheme);
  const resetCanvas = useCanvasStore((s) => s.resetCanvas);
  const updateInputsConfig = useCanvasStore((s) => s.updatePipelineInputsConfig);

  const isDark = theme === 'dark' || theme === 'midnight' || theme === 'deep_space' || theme === 'forest' || theme === 'ocean';

  const toggleTheme = () => {
    setTheme(isDark ? 'light_dark_cells' : 'dark');
  };

  // Preset loading helpers
  const setupPresetBase = (name: string, sourceFile: string, numInputs: number, inputs: any[], definitions: any[]) => {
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

    // Populate sequential connections in store
    const connections: { from: string; to: string }[] = [];
    for (let i = 0; i < layerIds.length - 1; i++) {
      connections.push({ from: layerIds[i], to: layerIds[i+1] });
    }

    useCanvasStore.setState({
      layers: layersMap,
      pipelines: {
        ...useCanvasStore.getState().pipelines,
        [pid]: {
          ...useCanvasStore.getState().pipelines[pid],
          layerIds: layerIds,
          connections: connections
        }
      }
    });
    
    setShowLandingPage(false);
  };

  const loadPresetMobileNet = () => {
    const definitions = [
      { x: 0, y: 0, type: 'conv2d', label: 'Conv2d Stem', neurons: 32, k: 3, s: 2, p: 1, act: 'relu' },
      { x: 1, y: 0, type: 'conv2d', label: 'Depthwise Bottleneck', neurons: 32, k: 3, s: 1, p: 1, act: 'relu' },
      { x: 2, y: 0, type: 'linear', label: 'Pointwise Conv', neurons: 16, act: 'none' },
      { x: 3, y: 0, type: 'conv2d', label: 'Expansion Block', neurons: 96, k: 1, s: 1, p: 0, act: 'relu' },
      { x: 4, y: 0, type: 'linear', label: 'Classifier Head', neurons: 1000, act: 'softmax' }
    ];
    setupPresetBase('MobileNet Preset', 'mobilenet_v2_input.tensor', 1, [{ name: 'image_tensor', dataType: 'float32' }], definitions);
  };

  const loadPresetGPT2 = () => {
    const definitions = [
      { x: 0, y: 0, type: 'embedding', label: 'Token Embedding', neurons: 768, act: 'none' },
      { x: 1, y: 0, type: 'attention', label: 'Multi-Head Attention', neurons: 768, heads: 12, act: 'none' },
      { x: 2, y: 0, type: 'linear', label: 'FFN Layer 1', neurons: 3072, act: 'mish' },
      { x: 3, y: 0, type: 'linear', label: 'FFN Layer 2', neurons: 768, act: 'none' },
      { x: 4, y: 0, type: 'linear', label: 'LM Head Projection', neurons: 50257, act: 'none' }
    ];
    setupPresetBase('GPT-2 Preset', 'text_vocab_tokens.json', 1, [{ name: 'token_ids', dataType: 'int32' }], definitions);
  };

  const loadPresetResNet50 = () => {
    const definitions = [
      { x: 0, y: 0, type: 'conv2d', label: 'Conv1 Stem', neurons: 64, k: 7, s: 2, p: 3, act: 'relu' },
      { x: 1, y: 0, type: 'conv2d', label: 'Layer1 Bottleneck', neurons: 256, k: 3, s: 1, p: 1, act: 'relu' },
      { x: 2, y: 0, type: 'conv2d', label: 'Layer2 Bottleneck', neurons: 512, k: 3, s: 2, p: 1, act: 'relu' },
      { x: 3, y: 0, type: 'conv2d', label: 'Layer3 Bottleneck', neurons: 1024, k: 3, s: 2, p: 1, act: 'relu' },
      { x: 4, y: 0, type: 'conv2d', label: 'Layer4 Bottleneck', neurons: 2048, k: 3, s: 2, p: 1, act: 'relu' },
      { x: 5, y: 0, type: 'linear', label: 'FC Output Head', neurons: 1000, act: 'softmax' }
    ];
    setupPresetBase('ResNet-50 Preset', 'resnet50_input.tensor', 1, [{ name: 'image_tensor', dataType: 'float32' }], definitions);
  };

  const loadPresetBERTBase = () => {
    const definitions = [
      { x: 0, y: 0, type: 'embedding', label: 'Word Embedding', neurons: 768, act: 'none' },
      { x: 1, y: 0, type: 'attention', label: 'Self-Attention Block', neurons: 768, heads: 12, act: 'none' },
      { x: 2, y: 0, type: 'linear', label: 'Intermediate FFN', neurons: 3072, act: 'gelu' },
      { x: 3, y: 0, type: 'linear', label: 'Output Projection', neurons: 768, act: 'none' },
      { x: 4, y: 0, type: 'linear', label: 'Classification/NSP Head', neurons: 2, act: 'softmax' }
    ];
    setupPresetBase('BERT-Base Preset', 'bert_vocab_tokens.json', 1, [{ name: 'token_ids', dataType: 'int32' }], definitions);
  };

  return (
    <div
      className="w-full min-h-screen flex flex-col font-sans transition-all duration-300"
      style={{
        background: isDark ? '#06060c' : '#f8f9fc',
        color: isDark ? '#e2e2f0' : '#1e293b'
      }}
    >
      {/* Glow decorations (Dark Theme only) */}
      {isDark && (
        <div className="absolute top-0 left-1/4 w-96 h-96 rounded-full bg-[#6c63ff] opacity-[0.07] blur-[120px] pointer-events-none" />
      )}
      {isDark && (
        <div className="absolute top-1/3 right-1/4 w-96 h-96 rounded-full bg-[#ff6584] opacity-[0.06] blur-[120px] pointer-events-none" />
      )}

      {/* Navigation Header */}
      <header
        className="w-full h-16 flex items-center justify-between px-6 md:px-12 border-b backdrop-blur-md sticky top-0 z-50 transition-all duration-300"
        style={{
          background: isDark ? 'rgba(6, 6, 12, 0.75)' : 'rgba(255, 255, 255, 0.75)',
          borderColor: isDark ? '#1a1a2e' : '#e2e8f0'
        }}
      >
        <div className="flex flex-col select-none leading-none">
          <span style={{ fontFamily: 'monospace', fontWeight: 'bold', fontSize: '9px', textTransform: 'uppercase', letterSpacing: '0.12em', color: isDark ? '#8888aa' : '#5a5a7a' }}>
            ELYSIAN DESIGNS
          </span>
          <div className="flex items-baseline mt-0.5">
            <span style={{ fontWeight: 'bold', fontSize: '16px', color: isDark ? '#e2e2f0' : '#1e293b', letterSpacing: '0.02em' }}>
              ELYSIAN
            </span>
            <span style={{ fontFamily: 'serif', fontSize: '12px', color: '#6c63ff', marginLeft: '3px', fontWeight: 'bold' }}>
              [modelling]
            </span>
          </div>
        </div>

        <nav className="hidden md:flex items-center gap-8 text-sm font-semibold">
          <a href="#features" className={`hover:text-[#6c63ff] transition-colors ${isDark ? 'text-gray-400' : 'text-gray-600'}`}>Features</a>
          <a href="#templates" className={`hover:text-[#6c63ff] transition-colors ${isDark ? 'text-gray-400' : 'text-gray-600'}`}>Templates</a>
          <a href="#docs" className={`hover:text-[#6c63ff] transition-colors ${isDark ? 'text-gray-400' : 'text-gray-600'}`}>Documentation</a>
        </nav>

        <div className="flex items-center gap-3">
          {/* Light/Dark Toggle */}
          <button
            onClick={toggleTheme}
            className={`p-2 rounded-xl border transition-all ${
              isDark ? 'bg-[#1a1a2e] border-[#2a2a3d] hover:bg-[#25253b] text-yellow-400' : 'bg-white border-[#e2e8f0] hover:bg-gray-50 text-indigo-600'
            }`}
            title="Toggle color theme"
          >
            {isDark ? <Sun size={15} /> : <Moon size={15} />}
          </button>

          {/* Launch Builder */}
          <button
            onClick={() => setShowLandingPage(false)}
            className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-mono font-bold text-white shadow-lg shadow-indigo-600/20 hover:shadow-indigo-600/35 transition-all hover:scale-105 active:scale-95"
            style={{ background: 'linear-gradient(135deg, #6c63ff, #8b63ff)' }}
          >
            Launch Builder
            <ArrowRight size={13} />
          </button>
        </div>
      </header>

      {/* Hero Section */}
      <section className="flex flex-col items-center text-center px-6 py-20 md:py-28 max-w-5xl mx-auto space-y-8 relative z-10">
        <div className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-full border text-xs font-mono font-semibold transition-all ${
          isDark ? 'bg-indigo-950/20 border-indigo-500/20 text-[#8b63ff]' : 'bg-indigo-50 border-indigo-100 text-indigo-600'
        }`}>
          <Sparkles size={12} className="animate-pulse" />
          No-Code Visual Deep Learning Platform
        </div>

        <h1 className="text-4xl sm:text-5xl md:text-6xl font-extrabold tracking-tight leading-tight max-w-4xl" style={{ fontFamily: 'system-ui' }}>
          Design, Train & Deploy <br />
          <span className="text-transparent bg-clip-text bg-gradient-to-r from-[#6c63ff] to-[#ff6584] animate-gradient">
            AI Networks Visually
          </span>
        </h1>

        <p className={`text-base md:text-lg max-w-2xl leading-relaxed ${isDark ? 'text-gray-400' : 'text-gray-600'}`}>
          Construct complex PyTorch pipelines interactively. Drag, connect, and customize deep neural layers or machine learning models. Upload features, visualize metrics, and export clean, production-ready Python code.
        </p>

        <div className="flex flex-col sm:flex-row items-center gap-4 pt-4">
          <button
            onClick={() => setShowLandingPage(false)}
            className="w-full sm:w-auto px-8 py-4 rounded-2xl text-sm font-bold text-white shadow-xl shadow-indigo-600/20 hover:shadow-indigo-600/35 transition-all hover:scale-105 active:scale-95"
            style={{ background: 'linear-gradient(135deg, #6c63ff, #ff6584)' }}
          >
            Try it, it's free to start
          </button>
          
          <a
            href="#templates"
            className={`w-full sm:w-auto px-8 py-4 rounded-2xl text-sm font-semibold border transition-all text-center ${
              isDark ? 'bg-[#12121e] border-[#2a2a3d] hover:bg-[#1a1a2e] text-white' : 'bg-white border-[#e2e8f0] hover:bg-gray-50 text-[#1e293b]'
            }`}
          >
            Explore Templates
          </a>
        </div>

        {/* Browser Mockup */}
        <div className="w-full pt-12">
          <div className={`rounded-2xl border p-2 shadow-2xl overflow-hidden ${
            isDark ? 'bg-[#0d0d15] border-[#1e1e2f]/80' : 'bg-white border-[#e2e8f0]'
          }`}>
            <div className="flex items-center justify-between px-3 py-1.5 border-b border-white/5 bg-black/10 rounded-t-lg">
              <div className="flex gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-red-500" />
                <span className="w-2.5 h-2.5 rounded-full bg-yellow-500" />
                <span className="w-2.5 h-2.5 rounded-full bg-green-500" />
              </div>
              <span className="text-[10px] font-mono text-gray-500">Workspace Editor — Elysian [modelling]</span>
              <div className="w-10" />
            </div>
            
            {/* Visual preview graphic */}
            <div className={`h-64 md:h-80 w-full rounded-b-lg relative flex items-center justify-center font-mono ${
              isDark ? 'bg-[#08080f]' : 'bg-gray-50'
            }`}>
              {/* Dummy nodes */}
              <div className="absolute left-10 md:left-24 p-3 rounded-xl border flex flex-col items-center justify-center bg-indigo-600/10 border-indigo-500/30 text-indigo-400 w-24">
                <Database size={16} />
                <span className="text-[10px] mt-1.5">Input Layer</span>
                <span className="text-[8px] opacity-60">128 features</span>
              </div>
              
              {/* Bezier connector */}
              <svg className="absolute inset-0 w-full h-full pointer-events-none">
                <path d="M 175 140 C 240 140, 240 100, 310 100" fill="none" stroke="#6c63ff" strokeWidth="2.5" strokeDasharray="5 3" />
                <path d="M 175 140 C 240 140, 240 180, 310 180" fill="none" stroke="#6c63ff" strokeWidth="2.5" strokeDasharray="5 3" />
                <path d="M 405 100 C 470 100, 470 140, 540 140" fill="none" stroke="#ff6584" strokeWidth="2.5" />
                <path d="M 405 180 C 470 180, 470 140, 540 140" fill="none" stroke="#ff6584" strokeWidth="2.5" />
              </svg>

              <div className="absolute flex flex-col gap-8">
                <div className="p-3 rounded-xl border flex flex-col items-center justify-center bg-[#ce93d8]/10 border-[#ce93d8]/30 text-[#ce93d8] w-24">
                  <Cpu size={16} />
                  <span className="text-[10px] mt-1.5">Conv2D</span>
                  <span className="text-[8px] opacity-60">k=3 s=1</span>
                </div>
                <div className="p-3 rounded-xl border flex flex-col items-center justify-center bg-[#ce93d8]/10 border-[#ce93d8]/30 text-[#ce93d8] w-24">
                  <Layers size={16} />
                  <span className="text-[10px] mt-1.5">BatchNorm</span>
                  <span className="text-[8px] opacity-60">64 channels</span>
                </div>
              </div>

              <div className="absolute right-10 md:right-24 p-3 rounded-xl border flex flex-col items-center justify-center bg-[#ff6584]/10 border-[#ff6584]/30 text-[#ff6584] w-24">
                <CheckCircle2 size={16} />
                <span className="text-[10px] mt-1.5">Output Layer</span>
                <span className="text-[8px] opacity-60">2 classes</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Stage Flow Showcase */}
      <section id="features" className={`py-20 px-6 border-t ${isDark ? 'border-[#121225] bg-[#080812]' : 'border-gray-200 bg-white'}`}>
        <div className="max-w-6xl mx-auto space-y-12">
          <div className="text-center space-y-4">
            <h2 className="text-3xl font-extrabold tracking-tight">Structured Procedural Flow</h2>
            <p className={`max-w-2xl mx-auto text-sm ${isDark ? 'text-gray-400' : 'text-gray-600'}`}>
              Elysian walks you step-by-step through a professional pipeline design, from loading feature tables to compiling deployable models.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {[
              { step: '1', title: 'Data Import & Stats', icon: Database, color: '#43e97b', desc: 'Drag-and-drop CSV or JSON. Automatically infer datatypes, compute null rates, and describe feature summaries.' },
              { step: '2', title: 'Feature Engineering', icon: Sparkles, color: '#ce93d8', desc: 'Deploy categorized sub-pipelines for Aggregation, Cleaning, Transformation, and Separation with independent cogs.' },
              { step: '3', title: 'Dashboard Studio', icon: Eye, color: '#4fc3f7', desc: 'Build multiple dynamic SVG visualization charts (Violin, Scatter, Heatmap, Pie) inside an interactive analytics dashboard.' },
              { step: '4', title: 'Neural Canvas Designer', icon: Cpu, color: '#6c63ff', desc: 'Connect neural layer blocks (Conv2d, Pooling, LSTM, Flatten) manually via canvas handles, with structural warnings.' },
            ].map((f) => {
              const Icon = f.icon;
              return (
                <div
                  key={f.step}
                  className={`p-6 rounded-2xl border transition-all hover:-translate-y-1 duration-300 flex flex-col gap-4 relative overflow-hidden ${
                    isDark ? 'bg-[#121222] border-[#22223a]/80' : 'bg-gray-50 border-gray-100'
                  }`}
                >
                  <div className="absolute top-4 right-4 text-4xl font-bold font-mono opacity-[0.06] select-none" style={{ color: f.color }}>
                    0{f.step}
                  </div>
                  <div className="w-10 h-10 rounded-xl flex items-center justify-center" style={{ background: `${f.color}15`, border: `1px solid ${f.color}30` }}>
                    <Icon size={16} style={{ color: f.color }} />
                  </div>
                  <h3 className="font-bold text-base">{f.title}</h3>
                  <p className={`text-xs leading-relaxed ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>{f.desc}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Preset templates showcase */}
      <section id="templates" className={`py-20 px-6 border-t ${isDark ? 'border-[#121225] bg-[#06060c]' : 'border-gray-200 bg-[#fbfbfe]'}`}>
        <div className="max-w-5xl mx-auto space-y-12">
          <div className="text-center space-y-4">
            <h2 className="text-3xl font-extrabold tracking-tight">Launch from Preset Templates</h2>
            <p className={`max-w-xl mx-auto text-sm ${isDark ? 'text-gray-400' : 'text-gray-600'}`}>
              Speed up development by loading pre-defined deep learning architectures in one click.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
            {[
              { name: 'GPT-2 Language Model', icon: Sparkles, badge: 'Transformer', action: loadPresetGPT2, color: '#6c63ff' },
              { name: 'ResNet-50 Classifier', icon: Layers, badge: 'Residual CNN', action: loadPresetResNet50, color: '#4fc3f7' },
              { name: 'MobileNetV2 Stem', icon: Cpu, badge: 'Mobile CNN', action: loadPresetMobileNet, color: '#43e97b' },
              { name: 'BERT-Base NSP Model', icon: Terminal, badge: 'Attention Block', action: loadPresetBERTBase, color: '#f7971e' },
            ].map((t, i) => {
              const Icon = t.icon;
              return (
                <div
                  key={i}
                  className={`p-5 rounded-2xl border text-center flex flex-col justify-between items-center h-48 transition-all hover:scale-[1.03] ${
                    isDark ? 'bg-[#0f0f1b] border-[#25253b] hover:border-[#6c63ff]/30' : 'bg-white border-[#e6e8f0]'
                  }`}
                >
                  <div className="w-8 h-8 rounded-full flex items-center justify-center bg-black/10">
                    <Icon size={14} style={{ color: t.color }} />
                  </div>
                  <div className="space-y-1">
                    <span className="text-[8px] font-mono font-bold uppercase tracking-wider px-1.5 py-0.5 rounded bg-black/20 text-[#8888aa]">{t.badge}</span>
                    <h4 className="font-bold text-xs mt-1 text-white/90 truncate max-w-[170px]">{t.name}</h4>
                  </div>
                  <button
                    onClick={t.action}
                    className="w-full py-1.5 rounded-xl text-[10px] font-semibold text-white transition-all shadow-md"
                    style={{ background: t.color }}
                  >
                    Quick Load
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer
        className="w-full py-8 text-center text-xs border-t transition-all duration-300 mt-auto"
        style={{
          background: isDark ? '#06060c' : '#f4f5f8',
          borderColor: isDark ? '#1a1a2e' : '#e2e8f0',
          color: isDark ? '#4a4a60' : '#8888aa'
        }}
      >
        <p>© 2026 ELYSIAN DESIGNS. All rights reserved.</p>
        <p className="text-[10px] opacity-70 mt-1">Free to start. Open source. Compiles to clean PyTorch code.</p>
      </footer>
    </div>
  );
}
