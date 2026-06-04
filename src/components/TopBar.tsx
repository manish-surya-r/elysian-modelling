// ─────────────────────────────────────────────────────────────────────────────
// Zeal Neural — Top Control Bar (Full Implementation)
// ─────────────────────────────────────────────────────────────────────────────

import React, { useState, useRef, useEffect } from 'react';
import {
  Zap, RotateCcw, ZoomIn, ZoomOut, Grid3X3, Plus, Palette,
  Minus, Moon, Sun, Monitor, Waves, Leaf, ChevronDown, Link,
  Check, Copy
} from 'lucide-react';
import { useCanvasStore } from '@/store/canvasStore';
import { CanvasTheme, LineStyle } from '@/types/neural';

// ── Small shared primitives ───────────────────────────────────────────────────

function TopBtn({
  onClick, title, active, children,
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

// ── Theme picker dropdown ─────────────────────────────────────────────────────

const THEMES: { value: CanvasTheme; label: string; bg: string; icon: React.ReactNode }[] = [
  { value: 'dark',       label: 'Dark',       bg: '#0a0a0f', icon: <Moon    size={11} /> },
  { value: 'midnight',   label: 'Midnight',   bg: '#050510', icon: <Moon    size={11} /> },
  { value: 'deep_space', label: 'Deep Space', bg: '#030308', icon: <Monitor size={11} /> },
  { value: 'light',      label: 'Light',      bg: '#f0f0f8', icon: <Sun     size={11} /> },
  { value: 'forest',     label: 'Forest',     bg: '#050f08', icon: <Leaf    size={11} /> },
  { value: 'ocean',      label: 'Ocean',      bg: '#030a12', icon: <Waves   size={11} /> },
];

function ThemeDropdown() {
  const [open, setOpen] = useState(false);
  const ref             = useRef<HTMLDivElement>(null);
  const theme           = useCanvasStore((s) => s.canvasSettings.theme);
  const setTheme        = useCanvasStore((s) => s.setTheme);
  const bgOverride      = useCanvasStore((s) => s.canvasSettings.backgroundColorOverride);
  const updateSettings  = useCanvasStore((s) => s.updateCanvasSettings);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const current = THEMES.find((t) => t.value === theme) ?? THEMES[0];

  return (
    <div ref={ref} className="relative">
      <button
        onClick={() => setOpen(!open)}
        className="flex items-center gap-1.5 px-2 py-1.5 rounded text-xs font-mono transition-all"
        style={{
          background: '#1a1a28',
          border:     '1px solid #2a2a3d',
          color:      '#8888aa',
        }}
        title="Canvas theme"
      >
        <span
          className="w-3 h-3 rounded-full border border-white/10"
          style={{ background: current.bg }}
        />
        {current.label}
        <ChevronDown size={11} />
      </button>

      {open && (
        <div
          className="absolute top-full mt-1 left-0 rounded-lg overflow-hidden z-50 animate-fade-in"
          style={{
            background: '#12121a',
            border:     '1px solid #2a2a3d',
            minWidth:   160,
            boxShadow:  '0 8px 24px #00000066',
          }}
        >
          {THEMES.map((t) => (
            <button
              key={t.value}
              onClick={() => { setTheme(t.value); updateSettings({ backgroundColorOverride: null }); setOpen(false); }}
              className="flex items-center gap-2 w-full px-3 py-2 text-xs font-mono text-left transition-colors"
              style={{ color: theme === t.value ? '#6c63ff' : '#8888aa' }}
              onMouseEnter={(e) => { e.currentTarget.style.background = '#1a1a28'; }}
              onMouseLeave={(e) => { e.currentTarget.style.background = 'transparent'; }}
            >
              <span className="w-3 h-3 rounded-full border border-white/10" style={{ background: t.bg }} />
              {t.label}
              {theme === t.value && <Check size={10} className="ml-auto" />}
            </button>
          ))}

          {/* Custom color */}
          <div className="px-3 py-2" style={{ borderTop: '1px solid #1a1a28' }}>
            <span className="text-[9px] font-mono uppercase tracking-wider mb-1 block" style={{ color: '#4a4a6a' }}>
              Custom BG
            </span>
            <div className="flex items-center gap-2">
              <input
                type="color"
                value={bgOverride ?? '#0a0a0f'}
                onChange={(e) => updateSettings({ backgroundColorOverride: e.target.value })}
                className="w-7 h-7 rounded cursor-pointer border-0 bg-transparent"
              />
              {bgOverride && (
                <button
                  onClick={() => updateSettings({ backgroundColorOverride: null })}
                  className="text-[9px] font-mono underline"
                  style={{ color: '#8888aa' }}
                >
                  reset
                </button>
              )}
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
  { value: 'dotted',   label: 'Dotted',   preview: '· · · · ·' },
  { value: 'animated', label: 'Animated', preview: '~~►~~►~' },
];

function LineStyleDropdown() {
  const [open, setOpen] = useState(false);
  const ref             = useRef<HTMLDivElement>(null);
  const lineStyle       = useCanvasStore((s) => s.canvasSettings.lineStyle);
  const lineColor       = useCanvasStore((s) => s.canvasSettings.lineColor);
  const setLineStyle    = useCanvasStore((s) => s.setLineStyle);
  const updateSettings  = useCanvasStore((s) => s.updateCanvasSettings);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const current = LINE_STYLES.find((l) => l.value === lineStyle) ?? LINE_STYLES[0];

  return (
    <div ref={ref} className="relative">
      <button
        onClick={() => setOpen(!open)}
        className="flex items-center gap-1.5 px-2 py-1.5 rounded text-xs font-mono transition-all"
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
            background: '#12121a',
            border:     '1px solid #2a2a3d',
            minWidth:   170,
            boxShadow:  '0 8px 24px #00000066',
          }}
        >
          {LINE_STYLES.map((s) => (
            <button
              key={s.value}
              onClick={() => { setLineStyle(s.value); setOpen(false); }}
              className="flex items-center gap-2 w-full px-3 py-2 text-xs font-mono text-left"
              style={{ color: lineStyle === s.value ? '#6c63ff' : '#8888aa' }}
              onMouseEnter={(e) => { e.currentTarget.style.background = '#1a1a28'; }}
              onMouseLeave={(e) => { e.currentTarget.style.background = 'transparent'; }}
            >
              <span className="w-16 text-[10px]" style={{ color: lineColor }}>{s.preview}</span>
              <span>{s.label}</span>
              {lineStyle === s.value && <Check size={10} className="ml-auto" />}
            </button>
          ))}

          {/* Line color */}
          <div className="px-3 py-2" style={{ borderTop: '1px solid #1a1a28' }}>
            <span className="text-[9px] font-mono uppercase tracking-wider mb-1 block" style={{ color: '#4a4a6a' }}>
              Line Color
            </span>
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

// ── Share URL button ──────────────────────────────────────────────────────────

function ShareButton() {
  const [copied, setCopied] = useState(false);
  const slug    = useCanvasStore((s) => s.currentSlug);
  const isDirty = useCanvasStore((s) => s.isDirty);

  const handleCopy = () => {
    if (!slug) return;
    const url = `${window.location.origin}${window.location.pathname}?layout=${slug}`;
    navigator.clipboard.writeText(url).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  };

  if (!slug) return null;

  return (
    <button
      onClick={handleCopy}
      className="flex items-center gap-1.5 px-2 py-1.5 rounded text-xs font-mono transition-all"
      style={{
        background: copied ? '#43e97b22' : '#1a1a28',
        border:     `1px solid ${copied ? '#43e97b' : '#2a2a3d'}`,
        color:      copied ? '#43e97b' : '#8888aa',
      }}
      title="Copy share link"
    >
      {copied ? <Check size={11} /> : <Link size={11} />}
      {copied ? 'Copied!' : 'Share'}
    </button>
  );
}

// ── Main TopBar ───────────────────────────────────────────────────────────────

export function TopBar() {
  const zoom              = useCanvasStore((s) => s.canvasSettings.zoom);
  const setZoom           = useCanvasStore((s) => s.setZoom);
  const resetView         = useCanvasStore((s) => s.resetView);
  const showGrid          = useCanvasStore((s) => s.canvasSettings.showGrid);
  const showLabels        = useCanvasStore((s) => s.canvasSettings.showLabels);
  const updateSettings    = useCanvasStore((s) => s.updateCanvasSettings);
  const pipelines         = useCanvasStore((s) => s.pipelines);
  const createPipeline    = useCanvasStore((s) => s.createPipeline);
  const deletePipeline    = useCanvasStore((s) => s.deletePipeline);
  const updatePipeline    = useCanvasStore((s) => s.updatePipeline);
  const activePipelineId  = useCanvasStore((s) => s.activePipelineId);
  const setActivePipeline = useCanvasStore((s) => s.setActivePipeline);
  const isDirty           = useCanvasStore((s) => s.isDirty);
  const isSaving          = useCanvasStore((s) => s.isSaving);

  const [editingName, setEditingName] = useState<string | null>(null);

  return (
    <div
      className="flex items-center gap-2 px-4 h-12 shrink-0 z-50"
      style={{ background: '#12121a', borderBottom: '1px solid #1a1a28' }}
    >
      {/* ── Logo ─────────────────────────────────────────────────────────── */}
      <div className="flex items-center gap-2 mr-2 select-none">
        <Zap size={18} color="#6c63ff" fill="#6c63ff" />
        <span className="text-sm font-bold tracking-tight" style={{ color: '#e2e2f0' }}>
          Zeal<span style={{ color: '#6c63ff' }}>Neural</span>
        </span>
        {/* Dirty indicator */}
        {isDirty && !isSaving && (
          <span className="w-1.5 h-1.5 rounded-full" style={{ background: '#f7971e' }} title="Unsaved changes" />
        )}
        {isSaving && (
          <span className="text-[9px] font-mono animate-pulse" style={{ color: '#6c63ff' }}>saving…</span>
        )}
      </div>

      {/* ── Divider ──────────────────────────────────────────────────────── */}
      <div className="w-px h-6 mx-1" style={{ background: '#2a2a3d' }} />

      {/* ── Pipeline tabs ─────────────────────────────────────────────────── */}
      <div className="flex items-center gap-1 flex-1 overflow-x-auto min-w-0">
        {Object.values(pipelines).map((p) => (
          <div key={p.id} className="flex items-center shrink-0">
            {editingName === p.id ? (
              <input
                autoFocus
                value={p.name}
                onChange={(e) => updatePipeline(p.id, { name: e.target.value })}
                onBlur={() => setEditingName(null)}
                onKeyDown={(e) => { if (e.key === 'Enter' || e.key === 'Escape') setEditingName(null); }}
                className="px-2 py-0.5 rounded text-xs font-mono outline-none w-32"
                style={{ background: `${p.boundingBoxColor}22`, border: `1px solid ${p.boundingBoxColor}`, color: p.boundingBoxColor }}
              />
            ) : (
              <button
                onClick={() => setActivePipeline(p.id)}
                onDoubleClick={() => setEditingName(p.id)}
                className="flex items-center gap-1.5 px-2.5 py-1 rounded text-xs font-mono transition-all group"
                style={{
                  background: p.id === activePipelineId ? `${p.boundingBoxColor}22` : '#1a1a28',
                  border:     `1px solid ${p.id === activePipelineId ? p.boundingBoxColor : '#2a2a3d'}`,
                  color:      p.id === activePipelineId ? p.boundingBoxColor : '#8888aa',
                }}
                title="Click to select · Double-click to rename"
              >
                <span className="w-2 h-2 rounded-full" style={{ background: p.boundingBoxColor }} />
                {p.name}
                {/* Delete × on hover */}
                {Object.keys(pipelines).length > 1 && (
                  <span
                    className="ml-0.5 opacity-0 group-hover:opacity-60 hover:!opacity-100 transition-opacity text-[10px]"
                    onClick={(e) => { e.stopPropagation(); deletePipeline(p.id); }}
                    title="Delete pipeline"
                  >
                    ×
                  </span>
                )}
              </button>
            )}
          </div>
        ))}
        <button
          onClick={createPipeline}
          className="flex items-center gap-1 px-2 py-1 rounded text-xs font-mono transition-all shrink-0"
          style={{ background: '#1a1a28', border: '1px solid #2a2a3d', color: '#8888aa' }}
          title="New architecture pipeline"
        >
          <Plus size={11} /> pipeline
        </button>
      </div>

      {/* ── Divider ──────────────────────────────────────────────────────── */}
      <div className="w-px h-6 mx-1" style={{ background: '#2a2a3d' }} />

      {/* ── Right-side controls ────────────────────────────────────────────── */}
      <div className="flex items-center gap-1.5 shrink-0">
        {/* Theme */}
        <ThemeDropdown />

        {/* Line style */}
        <LineStyleDropdown />

        {/* Grid toggle */}
        <TopBtn
          onClick={() => updateSettings({ showGrid: !showGrid })}
          title="Toggle grid overlay"
          active={showGrid}
        >
          <Grid3X3 size={14} color={showGrid ? '#6c63ff' : '#8888aa'} />
        </TopBtn>

        {/* Divider */}
        <div className="w-px h-5" style={{ background: '#2a2a3d' }} />

        {/* Zoom out */}
        <TopBtn onClick={() => setZoom(Math.max(zoom - 0.15, 0.15))} title="Zoom out (scroll)">
          <ZoomOut size={14} color="#8888aa" />
        </TopBtn>

        {/* Zoom label */}
        <button
          onClick={() => setZoom(1)}
          className="text-xs font-mono w-10 text-center transition-all"
          style={{ color: '#8888aa' }}
          title="Reset zoom to 100%"
        >
          {Math.round(zoom * 100)}%
        </button>

        {/* Zoom in */}
        <TopBtn onClick={() => setZoom(Math.min(zoom + 0.15, 3))} title="Zoom in (scroll)">
          <ZoomIn size={14} color="#8888aa" />
        </TopBtn>

        {/* Reset view */}
        <TopBtn onClick={resetView} title="Reset pan & zoom">
          <RotateCcw size={14} color="#8888aa" />
        </TopBtn>

        {/* Share link */}
        <ShareButton />
      </div>
    </div>
  );
}
