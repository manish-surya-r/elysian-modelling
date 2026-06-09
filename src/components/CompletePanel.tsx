// Elysian Modelling — Stage 7: Model Complete Stage
// ─────────────────────────────────────────────────────────────────────────────

import React, { useState } from 'react';
import { useCanvasStore } from '@/store/canvasStore';
import { CheckCircle2, Download, Copy, Share2, FileCode, Check } from 'lucide-react';
import { generateFullExport } from '@/utils/codeGenerator';

export function CompletePanel() {
  const activePipelineId = useCanvasStore((s) => s.activePipelineId);
  const activePipeline = useCanvasStore((s) => s.activePipelineId ? s.pipelines[s.activePipelineId] : null);
  const allLayers = useCanvasStore((s) => s.layers);

  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  if (!activePipeline) {
    return (
      <div className="w-80 shrink-0 h-full flex items-center justify-center p-4" style={{ background: '#12121a', borderLeft: '1px solid #1a1a28' }}>
        <span className="text-xs font-mono text-[#4a4a6a]">Select a pipeline first</span>
      </div>
    );
  }

  // Generate python code
  const code = activePipeline ? generateFullExport([activePipeline], allLayers, {
    filename: activePipeline.name,
    includeArchitectureCode: true,
    includeTrainingLoop: true,
    includeModelSummary: true,
    includeAnalysisReport: true,
    includeMetricsStubs: true,
    includeInlineComments: true,
    format: 'single_py'
  }) : '';

  const handleCopyCode = () => {
    navigator.clipboard.writeText(code).then(() => {
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 2000);
    });
  };

  const handleCopyLink = () => {
    const slug = useCanvasStore.getState().currentSlug ?? 'draft';
    const url = `${window.location.origin}${window.location.pathname}?layout=${slug}`;
    navigator.clipboard.writeText(url).then(() => {
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
    });
  };

  const handleDownload = () => {
    const blob = new Blob([code], { type: 'text/x-python' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${activePipeline.name.toLowerCase().replace(/\s+/g, '_')}_pipeline.py`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div
      className="w-full h-full flex flex-col overflow-hidden"
      style={{ background: '#12121a', borderLeft: '1px solid #1a1a28' }}
    >
      {/* Header */}
      <div className="px-4 py-3 border-b border-[#1a1a28] flex items-center gap-2">
        <CheckCircle2 size={13} color="#ff6584" />
        <span className="text-xs font-mono font-semibold" style={{ color: '#e2e2f0' }}>
          Stage 7: Model Complete
        </span>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-4" style={{ scrollbarWidth: 'thin' }}>
        
        {/* Success Card */}
        <div className="p-4 bg-[#ff6584]/5 border border-[#ff6584]/25 rounded-xl space-y-2 text-center">
          <div className="w-8 h-8 rounded-full bg-[#ff6584]/15 flex items-center justify-center mx-auto text-[#ff6584]">
            <CheckCircle2 size={18} />
          </div>
          <h3 className="text-xs font-mono font-bold text-white">Pipeline Compiled!</h3>
          <p className="text-[9px] font-mono text-[#8888aa]">
            Your model pipeline is complete and ready for deployment.
          </p>
        </div>

        {/* Dynamic summary */}
        <div className="space-y-1.5 p-3 bg-[#0a0a1a] rounded-lg border border-[#2a2a3d] text-[9px] font-mono text-[#8888aa]">
          <span className="block text-[10px] font-semibold text-white mb-1">Architecture Summary</span>
          <div className="flex justify-between">
            <span>Name:</span>
            <span className="text-[#ff6584]">{activePipeline.name}</span>
          </div>
          <div className="flex justify-between">
            <span>Model Mode:</span>
            <span className="text-[#ff6584] uppercase">{activePipeline.modelMode}</span>
          </div>
          {activePipeline.modelMode === 'nn' ? (
            <div className="flex justify-between">
              <span>Active Layers:</span>
              <span className="text-white">{activePipeline.layerIds.length} blocks</span>
            </div>
          ) : (
            <div className="flex justify-between">
              <span>Estimator Type:</span>
              <span className="text-white truncate max-w-[120px]">{activePipeline.mlConfig.modelType}</span>
            </div>
          )}
          <div className="flex justify-between">
            <span>Grid Bounds:</span>
            <span className="text-white">{activePipeline.gridSize?.cols ?? 8}x{activePipeline.gridSize?.rows ?? 8}</span>
          </div>
        </div>

        {/* Python Code block */}
        <div className="space-y-2 flex-1 flex flex-col min-h-[160px]">
          <div className="flex items-center justify-between">
            <span className="text-[9px] font-mono uppercase tracking-widest text-[#8888aa] flex items-center gap-1">
              <FileCode size={11} /> Executable python code
            </span>
          </div>

          <div className="relative flex-1 bg-[#05050a] border border-[#2a2a3d] rounded-lg overflow-hidden flex flex-col h-[200px]">
            <textarea
              readOnly
              value={code}
              className="w-full h-full p-2.5 font-mono text-[9px] text-[#a0a5b5] bg-transparent resize-none outline-none border-0 overflow-y-auto"
              style={{ lineBreak: 'anywhere' }}
            />
          </div>
        </div>

        {/* Share Section */}
        <div className="p-3 bg-[#0a0a1a] rounded-lg border border-[#2a2a3d] space-y-2">
          <span className="block text-[9px] font-mono uppercase tracking-widest text-[#8888aa]">Distribution</span>
          <button
            onClick={handleCopyLink}
            className="w-full py-1.5 rounded text-[10px] font-mono font-semibold flex items-center justify-center gap-1.5 bg-[#1a1a28] border border-[#2a2a3d] text-[#8888aa] hover:text-white transition-all"
          >
            {copiedLink ? (
              <><Check size={11} color="#43e97b" /> Link Copied!</>
            ) : (
              <><Share2 size={11} /> Copy Shareable URL</>
            )}
          </button>
        </div>

      </div>

      {/* Footer controls */}
      <div className="p-3 border-t border-[#1a1a28] flex gap-2">
        <button
          onClick={handleCopyCode}
          className="flex-1 py-2 rounded-lg text-[10px] font-mono font-semibold flex items-center justify-center gap-1.5 bg-[#1a1a28] border border-[#2a2a3d] text-[#8888aa] hover:text-white transition-all"
        >
          {copiedCode ? <Check size={11} color="#43e97b" /> : <Copy size={11} />}
          {copiedCode ? 'Copied' : 'Copy Code'}
        </button>

        <button
          onClick={handleDownload}
          className="flex-1 py-2 rounded-lg text-[10px] font-mono font-semibold flex items-center justify-center gap-1.5 text-white transition-all"
          style={{ background: 'linear-gradient(135deg, #ff6584, #ff8a65)' }}
        >
          <Download size={11} />
          Save File
        </button>
      </div>
    </div>
  );
}
