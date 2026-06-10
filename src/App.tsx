import React from 'react';
import { Canvas }      from './components/Canvas';
import { TopBar }      from './components/TopBar';
import { Sidebar }     from './components/Sidebar';
import { FeaturePanel } from './components/FeaturePanel';
import { VisualPanel } from './components/VisualPanel';
import { MLConfigPanel } from './components/MLConfigPanel';
import { TuningPanel }  from './components/TuningPanel';
import { EvalPanel }    from './components/EvalPanel';
import { CompletePanel } from './components/CompletePanel';
import { useCanvasStore, selectThemeColors } from './store/canvasStore';
import { useSaveLoad } from './hooks/useSaveLoad';
import { Layers, Settings } from 'lucide-react';
import { LandingPage } from './components/LandingPage';

function AppInner() {
  // Auto-save to localStorage
  useSaveLoad();

  const activePipelineId = useCanvasStore((s) => s.activePipelineId);
  const activePipeline = useCanvasStore((s) => s.activePipelineId ? s.pipelines[s.activePipelineId] : null);
  const setPipelineModelMode = useCanvasStore((s) => s.setPipelineModelMode);
  const showLandingPage = useCanvasStore((s) => s.showLandingPage);
  const theme = useCanvasStore((s) => s.canvasSettings.theme);
  const colors = selectThemeColors(theme);
  const isDark = !(theme === 'light' || theme === 'light_dark_cells');

  // Accordion stages state
  const openStages = useCanvasStore((s) => s.openStages);
  const allowMultipleStages = useCanvasStore((s) => s.allowMultipleStages);

  const modelMode = activePipeline?.modelMode ?? 'nn';
  const pipelineColor = activePipeline?.boundingBoxColor ?? '#6c63ff';

  // Helper for single stage flex styles
  const getStageStyle = (stageNum: number, defaultWidth: string) => {
    const borderColor = isDark ? '#1a1a2e' : '#e2e8f0';
    return {
      width: allowMultipleStages ? defaultWidth : '100%',
      flex: allowMultipleStages ? 'none' : '1 1 0%',
      borderRight: allowMultipleStages ? `1px solid ${borderColor}` : 'none',
      borderLeft: allowMultipleStages ? `1px solid ${borderColor}` : 'none',
    };
  };

  if (showLandingPage) {
    return <LandingPage />;
  }

  return (
    <div className="flex flex-col w-full h-full transition-colors duration-300" style={{ background: colors.bg, color: isDark ? '#e2e2f0' : '#1e293b' }}>
      <TopBar />
      
      <div className="flex flex-1 min-h-0 overflow-x-auto w-full h-full" style={{ scrollbarWidth: 'thin' }}>
        
        {/* Stage 1: Input Setup */}
        {openStages[1] && (
          <div style={getStageStyle(1, '260px')} className="h-full flex-shrink-0">
            <Sidebar />
          </div>
        )}

        {/* Stage 2: Feature Engineering */}
        {openStages[2] && (
          <div style={getStageStyle(2, '800px')} className="h-full flex-shrink-0">
            <FeaturePanel />
          </div>
        )}

        {/* Stage 3: Data Visualization */}
        {openStages[3] && (
          <div style={getStageStyle(3, '500px')} className="h-full flex-shrink-0">
            <VisualPanel />
          </div>
        )}

        {/* Stage 4: Modelling (Canvas / ML panel) */}
        {openStages[4] && (
          <div
            className="h-full flex flex-col min-w-[320px] relative overflow-hidden"
            style={{
              flex: '1 1 0%',
              background: isDark ? '#0d0d14' : '#ffffff',
            }}
          >
            {/* Segmented Mode Selector */}
            {activePipelineId && (
              <div className="absolute top-4 left-1/2 -translate-x-1/2 z-[200] flex bg-[#12121a] border border-[#2a2a3d] rounded-xl p-1 shadow-2xl backdrop-blur-md">
                <button
                  onClick={() => setPipelineModelMode(activePipelineId, 'ml')}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[10px] font-mono font-semibold transition-all"
                  style={{
                    background: modelMode === 'ml' ? `${pipelineColor}15` : 'transparent',
                    color: modelMode === 'ml' ? pipelineColor : '#8888aa',
                  }}
                >
                  <Settings size={11} />
                  ML Model
                </button>
                <button
                  onClick={() => setPipelineModelMode(activePipelineId, 'nn')}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[10px] font-mono font-semibold transition-all"
                  style={{
                    background: modelMode === 'nn' ? `${pipelineColor}15` : 'transparent',
                    color: modelMode === 'nn' ? pipelineColor : '#8888aa',
                  }}
                >
                  <Layers size={11} />
                  NN Model
                </button>
              </div>
            )}

            <div className="flex-1 relative min-h-0">
              {modelMode === 'nn' ? <Canvas /> : <MLConfigPanel />}
            </div>
          </div>
        )}

        {/* Stage 5: Hyperparameter Tuning */}
        {openStages[5] && (
          <div style={getStageStyle(5, '288px')} className="h-full flex-shrink-0">
            <TuningPanel />
          </div>
        )}

        {/* Stage 6: Evaluation */}
        {openStages[6] && (
          <div style={getStageStyle(6, '288px')} className="h-full flex-shrink-0">
            <EvalPanel />
          </div>
        )}

        {/* Stage 7: Model Complete */}
        {openStages[7] && (
          <div style={getStageStyle(7, '320px')} className="h-full flex-shrink-0">
            <CompletePanel />
          </div>
        )}
      </div>
    </div>
  );
}

export default function App() {
  return (
    <AppInner />
  );
}
