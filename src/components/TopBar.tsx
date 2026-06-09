// ─────────────────────────────────────────────────────────────────────────────
// Elysian [modelling] — Top Control Bar
// ─────────────────────────────────────────────────────────────────────────────

import React, { useState, useRef, useEffect } from 'react';
import {
  Zap, RotateCcw, ZoomIn, ZoomOut, Grid3X3, Plus,
  Moon, Sun, ChevronDown, Link, Check, Layers,
  Database, Sparkles, Eye, Cpu, BarChart3, CheckCircle2, Columns, Sliders, Download, Copy, Share2,
  Palette
} from 'lucide-react';
import { useCanvasStore } from '@/store/canvasStore';
import { CanvasTheme, LineStyle } from '@/types/modelling';

// ── Small shared primitives ───────────────────────────────────────────────────

function TopBtn({
  onClick, title, active = false, children,
}: {
  onClick?: () => void; title?: string; active?: boolean; children: React.ReactNode;
}) {
  return (
    <button
      onClick={onClick}
      title={title}
      className="p-1.5 rounded transition-all"
      style={{
        background: active ? '#6c63ff22' : '#1a1a28',
        border:     `1px solid ${active ? '#6c63ff' : '#2a2a3d'}`,
      }}
    >
      {children}
    </button>
  );
}

function useClickOutside(ref: React.RefObject<HTMLDivElement>, cb: () => void) {
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) cb();
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [ref, cb]);
}

// ── Canvas Color Customization Dropdown ──────────────────────────────────────

const THEMES: { value: CanvasTheme; label: string; bg: string }[] = [
  { value: 'dark',       label: 'Dark',       bg: '#0f0f13' },
  { value: 'midnight',   label: 'Midnight',   bg: '#08081a' },
  { value: 'deep_space', label: 'Deep Space', bg: '#050508' },
  { value: 'light',      label: 'Light',      bg: '#e8e8f0' },
  { value: 'light_dark_cells', label: 'Light (Dark Cells)', bg: '#f4f5f8' },
  { value: 'forest',     label: 'Forest',     bg: '#080f0a' },
  { value: 'ocean',      label: 'Ocean',      bg: '#060c14' },
];

function ColorCustomizeDropdown() {
  const [open, setOpen]     = useState(false);
  const ref                 = useRef<HTMLDivElement>(null);
  useClickOutside(ref, () => setOpen(false));

  const theme             = useCanvasStore((s) => s.canvasSettings.theme);
  const bgOverride        = useCanvasStore((s) => s.canvasSettings.backgroundColorOverride);
  const layerColorOverride = useCanvasStore((s) => s.canvasSettings.layerColorOverride);
  const gridOpacity       = useCanvasStore((s) => s.canvasSettings.gridOpacity);
  const setTheme          = useCanvasStore((s) => s.setTheme);
  const updateSettings    = useCanvasStore((s) => s.updateCanvasSettings);

  const current = THEMES.find((t) => t.value === theme) ?? THEMES[0];

  return (
    <div ref={ref} className="relative">
      <button
        onClick={() => setOpen(!open)}
        className="flex items-center gap-1.5 px-2 py-1.5 rounded text-xs font-mono transition-all"
        style={{ background: '#1a1a28', border: '1px solid #2a2a3d', color: '#8888aa' }}
        title="Colors & theme"
      >
        <Palette size={12} color="#8888aa" />
        Colors
        <ChevronDown size={11} />
      </button>

      {open && (
        <div
          className="absolute top-full mt-1 left-0 rounded-xl z-[200] animate-fade-in"
          style={{
            background: '#12121a',
            border:     '1px solid #2a2a3d',
            width:      260,
            boxShadow:  '0 12px 40px #00000088',
            padding:    '10px 0',
          }}
        >
          {/* Theme presets */}
          <div className="px-3 pb-2">
            <span className="text-[9px] font-mono uppercase tracking-widest block mb-1.5" style={{ color: '#4a4a6a' }}>
              Canvas Theme
            </span>
            <div className="grid grid-cols-3 gap-1">
              {THEMES.map((t) => (
                <button
                  key={t.value}
                  onClick={() => {
                    setTheme(t.value);
                    updateSettings({ backgroundColorOverride: null, layerColorOverride: null });
                  }}
                  className="flex items-center gap-1.5 px-2 py-1.5 rounded text-[10px] font-mono transition-all"
                  style={{
                    background: theme === t.value ? '#6c63ff22' : '#1a1a28',
                    border:     `1px solid ${theme === t.value ? '#6c63ff' : '#2a2a3d'}`,
                    color:      theme === t.value ? '#6c63ff' : '#8888aa',
                  }}
                >
                  <span className="w-2.5 h-2.5 rounded-full flex-shrink-0" style={{ background: t.bg }} />
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          <div style={{ borderTop: '1px solid #1a1a28', margin: '4px 0' }} />

          {/* Custom colors */}
          <div className="px-3 space-y-2.5 pt-2">
            {/* Canvas background */}
            <div>
              <span className="text-[9px] font-mono uppercase tracking-widest block mb-1" style={{ color: '#4a4a6a' }}>
                Canvas Background
              </span>
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  value={bgOverride ?? current.bg}
                  onChange={(e) => updateSettings({ backgroundColorOverride: e.target.value })}
                  className="w-8 h-8 rounded cursor-pointer border-0 bg-transparent flex-shrink-0"
                  title="Pick canvas background color"
                />
                <span className="text-[10px] font-mono" style={{ color: '#8888aa' }}>
                  {bgOverride ?? current.bg}
                </span>
                {bgOverride && (
                  <button
                    onClick={() => updateSettings({ backgroundColorOverride: null })}
                    className="ml-auto text-[9px] font-mono underline"
                    style={{ color: '#4a4a6a' }}
                  >
                    reset
                  </button>
                )}
              </div>
            </div>

            {/* Layer (block) color */}
            <div>
              <span className="text-[9px] font-mono uppercase tracking-widest block mb-1" style={{ color: '#4a4a6a' }}>
                Layer Block Color
              </span>
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  value={layerColorOverride ?? '#ffffff'}
                  onChange={(e) => updateSettings({ layerColorOverride: e.target.value })}
                  className="w-8 h-8 rounded cursor-pointer border-0 bg-transparent flex-shrink-0"
                  title="Pick layer block fill color"
                />
                <span className="text-[10px] font-mono" style={{ color: '#8888aa' }}>
                  {layerColorOverride ?? 'white (default)'}
                </span>
                {layerColorOverride && (
                  <button
                    onClick={() => updateSettings({ layerColorOverride: null })}
                    className="ml-auto text-[9px] font-mono underline"
                    style={{ color: '#4a4a6a' }}
                  >
                    reset
                  </button>
                )}
              </div>
            </div>

            {/* Grid opacity slider */}
            <div>
              <span className="text-[9px] font-mono uppercase tracking-widest block mb-1" style={{ color: '#4a4a6a' }}>
                Grid Visibility — {Math.round((gridOpacity ?? 0.7) * 100)}%
              </span>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={gridOpacity ?? 0.7}
                onChange={(e) => updateSettings({ gridOpacity: parseFloat(e.target.value) })}
                className="w-full h-1.5 rounded cursor-pointer"
                style={{ accentColor: '#6c63ff' }}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ── Line style picker ────────────────────────────────────────────────────────

const LINE_STYLES: { value: LineStyle; label: string; preview: string }[] = [
  { value: 'solid',    label: 'Solid',    preview: '──────' },
  { value: 'dashed',   label: 'Dashed',   preview: '── ── ──' },
  { value: 'dotted',   label: 'Dotted',   preview: '· · · ·' },
  { value: 'animated', label: 'Flow',     preview: '~~►~~►~' },
];

function LineStyleDropdown() {
  const [open, setOpen] = useState(false);
  const ref             = useRef<HTMLDivElement>(null);
  useClickOutside(ref, () => setOpen(false));

  const lineStyle      = useCanvasStore((s) => s.canvasSettings.lineStyle);
  const lineColor      = useCanvasStore((s) => s.canvasSettings.lineColor);
  const setLineStyle   = useCanvasStore((s) => s.setLineStyle);
  const updateSettings = useCanvasStore((s) => s.updateCanvasSettings);

  const current = LINE_STYLES.find((l) => l.value === lineStyle) ?? LINE_STYLES[0];

  return (
    <div ref={ref} className="relative">
      <button
        onClick={() => setOpen(!open)}
        className="flex items-center gap-1.5 px-2 py-1.5 rounded text-xs font-mono"
        style={{ background: '#1a1a28', border: '1px solid #2a2a3d', color: '#8888aa' }}
        title="Connection line style"
      >
        <span className="text-[10px]" style={{ color: lineColor }}>{current.preview}</span>
        <ChevronDown size={11} />
      </button>

      {open && (
        <div
          className="absolute top-full mt-1 left-0 rounded-lg overflow-hidden z-50 animate-fade-in"
          style={{
            background: '#12121a', border: '1px solid #2a2a3d',
            minWidth: 180, boxShadow: '0 8px 24px #00000066',
          }}
        >
          {LINE_STYLES.map((s) => (
            <button
              key={s.value}
              onClick={() => { setLineStyle(s.value); setOpen(false); }}
              className="flex items-center gap-2 w-full px-3 py-2 text-xs font-mono"
              style={{ color: lineStyle === s.value ? '#6c63ff' : '#8888aa' }}
              onMouseEnter={(e) => { e.currentTarget.style.background = '#1a1a28'; }}
              onMouseLeave={(e) => { e.currentTarget.style.background = 'transparent'; }}
            >
              <span className="w-16 text-[10px]" style={{ color: lineColor }}>{s.preview}</span>
              {s.label}
              {lineStyle === s.value && <Check size={10} className="ml-auto" />}
            </button>
          ))}
          <div className="px-3 py-2" style={{ borderTop: '1px solid #1a1a28' }}>
            <span className="text-[9px] font-mono uppercase tracking-wider mb-1 block" style={{ color: '#4a4a6a' }}>Line Color</span>
            <input
              type="color"
              value={lineColor}
              onChange={(e) => updateSettings({ lineColor: e.target.value })}
              className="w-7 h-7 rounded cursor-pointer border-0 bg-transparent"
            />
          </div>
        </div>
      )}
    </div>
  );
}

// ── Share URL button ─────────────────────────────────────────────────────────

function ShareButton() {
  const [copied, setCopied] = useState(false);
  const slug    = useCanvasStore((s) => s.currentSlug);
  if (!slug) return null;

  const handleCopy = () => {
    const url = `${window.location.origin}${window.location.pathname}?layout=${slug}`;
    navigator.clipboard.writeText(url).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  };

  return (
    <button
      onClick={handleCopy}
      className="flex items-center gap-1.5 px-2 py-1.5 rounded text-xs font-mono transition-all"
      style={{
        background: copied ? '#43e97b22' : '#1a1a28',
        border:     `1px solid ${copied ? '#43e97b' : '#2a2a3d'}`,
        color:      copied ? '#43e97b' : '#8888aa',
      }}
    >
      {copied ? <Check size={11} /> : <Link size={11} />}
      {copied ? 'Copied!' : 'Share'}
    </button>
  );
}

// ── Main TopBar ──────────────────────────────────────────────────────────────

function GridSizeDropdown() {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useClickOutside(ref, () => setOpen(false));

  const activePipelineId = useCanvasStore((s) => s.activePipelineId);
  const activePipeline = useCanvasStore((s) => s.activePipelineId ? s.pipelines[s.activePipelineId] : null);
  const updateGridSize = useCanvasStore((s) => s.updatePipelineGridSize);

  if (!activePipeline) return null;
  const gridSize = activePipeline.gridSize ?? { rows: 8, cols: 8 };

  return (
    <div ref={ref} className="relative">
      <button
        onClick={() => setOpen(!open)}
        className="flex items-center gap-1.5 px-2 py-1.5 rounded text-xs font-mono transition-all bg-[#1a1a28] border border-[#2a2a3d] text-[#8888aa] hover:text-[#e2e2f0]"
      >
        <Grid3X3 size={12} />
        {gridSize.cols}x{gridSize.rows}
        <ChevronDown size={11} />
      </button>

      {open && (
        <div
          className="absolute top-full mt-1 left-0 rounded-xl z-[200] animate-fade-in p-3 space-y-3"
          style={{
            background: '#12121a',
            border:     '1px solid #2a2a3d',
            width:      200,
            boxShadow:  '0 12px 40px #00000088',
          }}
        >
          <span className="text-[9px] font-mono uppercase tracking-widest block mb-1" style={{ color: '#4a4a6a' }}>
            Grid Dimensions
          </span>
          
          <div className="space-y-2">
            <div>
              <div className="flex justify-between text-[9px] font-mono text-[#8888aa] mb-1">
                <span>Columns (X)</span>
                <span>{gridSize.cols}</span>
              </div>
              <input
                type="range"
                min={4}
                max={12}
                value={gridSize.cols}
                onChange={(e) => updateGridSize(activePipelineId!, gridSize.rows, parseInt(e.target.value, 10))}
                className="w-full h-1 rounded cursor-pointer"
                style={{ accentColor: activePipeline.boundingBoxColor }}
              />
            </div>

            <div>
              <div className="flex justify-between text-[9px] font-mono text-[#8888aa] mb-1">
                <span>Rows (Y)</span>
                <span>{gridSize.rows}</span>
              </div>
              <input
                type="range"
                min={4}
                max={12}
                value={gridSize.rows}
                onChange={(e) => updateGridSize(activePipelineId!, parseInt(e.target.value, 10), gridSize.cols)}
                className="w-full h-1 rounded cursor-pointer"
                style={{ accentColor: activePipeline.boundingBoxColor }}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export function TopBar() {
  const zoom              = useCanvasStore((s) => s.canvasSettings.zoom);
  const setZoom           = useCanvasStore((s) => s.setZoom);
  const resetView         = useCanvasStore((s) => s.resetView);
  const showGrid          = useCanvasStore((s) => s.canvasSettings.showGrid);
  const updateSettings    = useCanvasStore((s) => s.updateCanvasSettings);
  const pipelines         = useCanvasStore((s) => s.pipelines);
  const createPipeline    = useCanvasStore((s) => s.createPipeline);
  const deletePipeline    = useCanvasStore((s) => s.deletePipeline);
  const updatePipeline    = useCanvasStore((s) => s.updatePipeline);
  const activePipelineId  = useCanvasStore((s) => s.activePipelineId);
  const setActivePipeline = useCanvasStore((s) => s.setActivePipeline);
  const isDirty           = useCanvasStore((s) => s.isDirty);
  const isSaving          = useCanvasStore((s) => s.isSaving);
  const theme             = useCanvasStore((s) => s.canvasSettings.theme);
  const setTheme          = useCanvasStore((s) => s.setTheme);

  // Stages store bindings
  const activeStage       = useCanvasStore((s) => s.activeStage);
  const openStages        = useCanvasStore((s) => s.openStages);
  const allowMultipleStages = useCanvasStore((s) => s.allowMultipleStages);
  const setStageActive    = useCanvasStore((s) => s.setStageActive);
  const toggleStageOpen   = useCanvasStore((s) => s.toggleStageOpen);
  const setAllowMultipleStages = useCanvasStore((s) => s.setAllowMultipleStages);

  const [editingName, setEditingName] = useState<string | null>(null);

  const activePipeline = activePipelineId ? pipelines[activePipelineId] : null;
  const accentColor = activePipeline?.boundingBoxColor ?? '#6c63ff';

  const stagesList = [
    { num: 1, label: 'Input Setup', icon: Database, color: '#43e97b' },
    { num: 2, label: 'Feature Eng', icon: Sparkles, color: '#ce93d8' },
    { num: 3, label: 'Data Visual', icon: Eye, color: '#4fc3f7' },
    { num: 4, label: 'Modelling', icon: Cpu, color: '#6c63ff' },
    { num: 5, label: 'Tuning', icon: Sliders, color: '#f7971e' },
    { num: 6, label: 'Evaluation', icon: BarChart3, color: '#ff8a65' },
    { num: 7, label: 'Complete', icon: CheckCircle2, color: '#ff6584' },
  ];

  const handleStageClick = (num: number) => {
    if (allowMultipleStages) {
      toggleStageOpen(num);
    } else {
      setStageActive(num);
    }
  };

  const isStageOpen = (num: number) => openStages[num] === true;

  return (
    <div
      className="flex items-center gap-2 px-4 h-12 shrink-0 z-50 border-b border-[#1a1a28] justify-between"
      style={{ background: '#12121a' }}
    >
      {/* Left Area: Logo + Architectures */}
      <div className="flex items-center gap-2 shrink-0">
        {/* Elysian Designs Logo */}
        <div className="flex flex-col select-none leading-none mr-2">
          <span style={{ fontFamily: '"Arial Rounded MT Bold", "Helvetica Rounded", Arial, sans-serif', fontWeight: 'bold', fontSize: '8px', textTransform: 'uppercase', letterSpacing: '0.12em', color: '#8888aa' }}>
            ELYSIAN DESIGNS
          </span>
          <div className="flex items-baseline mt-0.5">
            <span style={{ fontFamily: '"Arial Rounded MT Bold", "Helvetica Rounded", Arial, sans-serif', fontWeight: 'bold', fontSize: '13px', color: '#e2e2f0', letterSpacing: '0.02em' }}>
              ELYSIAN
            </span>
            <span style={{ fontFamily: '"Gungsuh", "GungsuhChe", Batang, serif', fontSize: '10.4px', color: '#6c63ff', marginLeft: '2px', fontWeight: 'bold' }}>
              [modelling]
            </span>
          </div>
        </div>

        {isDirty && !isSaving && (
          <span className="w-1.5 h-1.5 rounded-full animate-pulse mr-2" style={{ background: '#f7971e' }} title="Unsaved" />
        )}
        {isSaving && (
          <span className="text-[9px] font-mono animate-pulse mr-2" style={{ color: '#6c63ff' }}>saving…</span>
        )}

        <div className="w-px h-6 mx-1" style={{ background: '#2a2a3d' }} />

        {/* Architectures Tabs */}
        <div className="flex items-center gap-1 max-w-[200px] md:max-w-[320px] overflow-x-auto min-w-0" style={{ scrollbarWidth: 'none' }}>
          {Object.values(pipelines).map((p) => (
            <div key={p.id} className="flex items-center shrink-0">
              {editingName === p.id ? (
                <input
                  autoFocus
                  value={p.name}
                  onChange={(e) => updatePipeline(p.id, { name: e.target.value })}
                  onBlur={() => setEditingName(null)}
                  onKeyDown={(e) => { if (e.key === 'Enter' || e.key === 'Escape') setEditingName(null); }}
                  className="px-2 py-0.5 rounded text-[10px] font-mono outline-none w-24"
                  style={{
                    background: `${p.boundingBoxColor}22`,
                    border:     `1px solid ${p.boundingBoxColor}`,
                    color:      p.boundingBoxColor,
                  }}
                />
              ) : (
                <button
                  onClick={() => setActivePipeline(p.id)}
                  onDoubleClick={() => setEditingName(p.id)}
                  className="flex items-center gap-1 px-2 py-1 rounded text-[10px] font-mono transition-all group"
                  style={{
                    background: p.id === activePipelineId ? `${p.boundingBoxColor}22` : '#1a1a28',
                    border:     `1px solid ${p.id === activePipelineId ? p.boundingBoxColor : '#2a2a3d'}`,
                    color:      p.id === activePipelineId ? p.boundingBoxColor : '#8888aa',
                  }}
                  title="Double-click to rename"
                >
                  <span className="w-1.5 h-1.5 rounded-full" style={{ background: p.boundingBoxColor }} />
                  {p.name}
                  {Object.keys(pipelines).length > 1 && (
                    <span
                      className="ml-1 opacity-0 group-hover:opacity-60 hover:!opacity-100 transition-opacity text-[10px]"
                      onClick={(e) => { e.stopPropagation(); deletePipeline(p.id); }}
                    >×</span>
                  )}
                </button>
              )}
            </div>
          ))}
          <button
            onClick={createPipeline}
            className="flex items-center gap-0.5 px-2 py-1 rounded text-[10px] font-mono transition-all shrink-0"
            style={{ background: '#1a1a28', border: '1px solid #2a2a3d', color: '#8888aa' }}
          >
            <Plus size={10} />
          </button>
        </div>
      </div>

      {/* Middle Area: Accordion 7 Stages Control */}
      <div className="flex items-center gap-1 bg-[#12121a] p-1 rounded-xl border border-[#2a2a3d]">
        {stagesList.map((st) => {
          const open = isStageOpen(st.num);
          const active = activeStage === st.num;
          const IconComp = st.icon;
          return (
            <button
              key={st.num}
              onClick={() => handleStageClick(st.num)}
              className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[10px] font-mono font-semibold transition-all overflow-hidden"
              style={{
                background: open ? `${st.color}22` : 'transparent',
                border:     `1px solid ${open ? st.color : 'transparent'}`,
                color:      open ? st.color : '#8888aa',
                boxShadow:  open && active ? `0 0 6px ${st.color}44` : 'none',
              }}
              title={open ? `Stage ${st.num}: ${st.label} (Click to toggle close)` : `Stage ${st.num}: ${st.label} (Click to open)`}
            >
              <IconComp size={11} className="shrink-0" />
              {open && (
                <span className="animate-fade-in whitespace-nowrap overflow-hidden transition-all duration-300 max-w-[120px]">
                  {st.label}
                </span>
              )}
              {open && <span className="w-1.5 h-1.5 rounded-full shrink-0" style={{ background: st.color }} />}
            </button>
          );
        })}
      </div>

      {/* Right Area: Stage-specific controls + Global control toggles */}
      <div className="flex items-center gap-2 shrink-0">
        
        {/* Allow Multiple Stages Toggle (Split Stage View) */}
        <button
          onClick={() => setAllowMultipleStages(!allowMultipleStages)}
          title={allowMultipleStages ? 'Disable multi-stage split view (Single Stage Accordion)' : 'Enable multi-stage split view (Side-by-side Layout)'}
          className="p-1.5 rounded-lg transition-all"
          style={{
            background: allowMultipleStages ? '#ce93d822' : '#1a1a28',
            border:     `1px solid ${allowMultipleStages ? '#ce93d8' : '#2a2a3d'}`,
            color:      allowMultipleStages ? '#ce93d8' : '#8888aa',
          }}
        >
          <Columns size={13} />
        </button>

        {/* Light / Dark Mode Toggle */}
        <button
          onClick={() => setTheme(theme === 'dark' ? 'light_dark_cells' : 'dark')}
          title={theme === 'dark' ? 'Switch to Light Theme' : 'Switch to Dark Theme'}
          className="p-1.5 rounded-lg transition-all bg-[#1a1a28] border border-[#2a2a3d] text-[#8888aa] hover:text-[#e2e2f0]"
        >
          {theme === 'dark' ? <Sun size={13} /> : <Moon size={13} />}
        </button>

        <ShareButton />
      </div>
    </div>
  );
}
