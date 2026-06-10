// ─────────────────────────────────────────────────────────────────────────────
// Elysian [modelling] — Global Zustand Store
// ─────────────────────────────────────────────────────────────────────────────

import { create } from 'zustand';
import { nanoid } from 'nanoid';
import {
  NeuralLayer,
  ArchitecturePipeline,
  CanvasSettings,
  ModalState,
  Connection,
  DEFAULT_CANVAS_SETTINGS,
  GRID_COLS,
  GRID_ROWS,
  makeDefaultLayer,
  makeDefaultPipeline,
  PIPELINE_COLORS,
  LineStyle,
  CanvasTheme,
  ActivationFunction,
  WeightInitialization,
  WeightBalancing,
  LayerType,
  FeatureEngineeringStep,
  MLModelConfig,
  EvaluationConfig,
  InputSetupConfig,
  InputVariable,
} from '@/types/modelling';

// ── State shape ───────────────────────────────────────────────────────────────

export interface CanvasState {
  // Core data
  layers: Record<string, NeuralLayer>;
  pipelines: Record<string, ArchitecturePipeline>;
  activePipelineId: string | null;

  // Canvas view
  canvasSettings: CanvasSettings;

  // UI
  modal: ModalState;
  hoveredLayerId: string | null;
  selectedLayerIds: Set<string>;

  // Clipboard
  clipboard: NeuralLayer | null;

  // Save/load
  currentSlug: string | null;
  isDirty: boolean;
  isSaving: boolean;
  activeStage: number;
  openStages: Record<number, boolean>;
  allowMultipleStages: boolean;
  showLandingPage: boolean;
}

// ── Actions shape ─────────────────────────────────────────────────────────────

export interface CanvasActions {
  // ─ Layer CRUD ────────────────────────────────────────────────────────────
  activateLayer: (gridX: number, gridY: number) => string;
  getOrCreateLayer: (gridX: number, gridY: number) => string;
  deactivateLayer: (id: string) => void;
  updateLayer: (id: string, patch: Partial<NeuralLayer>) => void;
  deleteLayer: (id: string) => void;
  duplicateLayer: (id: string) => void;
  copyLayer: (id: string) => void;
  pasteLayer: (gridX: number, gridY: number) => void;

  // ─ Pipeline CRUD ─────────────────────────────────────────────────────────
  createPipeline: () => string;
  deletePipeline: (id: string) => void;
  updatePipeline: (id: string, patch: Partial<ArchitecturePipeline>) => void;
  setActivePipeline: (id: string | null) => void;
  addLayerToPipeline: (pipelineId: string, layerId: string) => void;
  removeLayerFromPipeline: (pipelineId: string, layerId: string) => void;
  reorderPipelineLayers: (pipelineId: string, fromIdx: number, toIdx: number) => void;
  toggleGlobalPanel: (pipelineId: string) => void;

  // ─ Pipeline Extended configurations ──────────────────────────────────────
  setPipelineModelMode: (pipelineId: string, mode: 'nn' | 'ml') => void;
  updatePipelineMLConfig: (pipelineId: string, patch: Partial<MLModelConfig>) => void;
  updatePipelineEvaluationConfig: (pipelineId: string, patch: Partial<EvaluationConfig>) => void;
  updateFeatureStep: (pipelineId: string, stepId: string, patch: Partial<FeatureEngineeringStep>) => void;
  deleteFeatureStep: (pipelineId: string, stepId: string) => void;

  // ─ Canvas controls ────────────────────────────────────────────────────────
  setZoom: (zoom: number) => void;
  setPan: (panX: number, panY: number) => void;
  resetView: () => void;
  updateCanvasSettings: (patch: Partial<CanvasSettings>) => void;
  setTheme: (theme: CanvasTheme) => void;
  setLineStyle: (style: LineStyle) => void;

  // ─ Modal ─────────────────────────────────────────────────────────────────
  openModal: (layerId: string, anchorX: number, anchorY: number) => void;
  closeModal: () => void;

  // ─ Selection ──────────────────────────────────────────────────────────────
  selectLayer: (id: string, additive?: boolean) => void;
  deselectAll: () => void;
  selectAll: () => void;

  // ─ Hover ─────────────────────────────────────────────────────────────────
  setHoveredLayer: (id: string | null) => void;

  // ─ Derived helpers ────────────────────────────────────────────────────────
  getLayerAt: (gridX: number, gridY: number) => NeuralLayer | undefined;
  getLayersForPipeline: (pipelineId: string) => NeuralLayer[];
  getConnections: () => Connection[];
  getPipelineForLayer: (layerId: string) => ArchitecturePipeline | undefined;

  // ─ Persistence ────────────────────────────────────────────────────────────
  loadFromSaved: (
    layers: Record<string, NeuralLayer>,
    pipelines: Record<string, ArchitecturePipeline>,
    settings: CanvasSettings,
    slug: string,
  ) => void;
  markClean: (slug: string) => void;
  resetCanvas: () => void;
  setStageActive: (stage: number) => void;
  toggleStageOpen: (stage: number) => void;
  setAllowMultipleStages: (allow: boolean) => void;
  updatePipelineGridSize: (pipelineId: string, rows: number, cols: number) => void;
  updatePipelineInputsConfig: (pipelineId: string, patch: Partial<InputSetupConfig>) => void;
  updatePipelineFeatureConnections: (pipelineId: string, connections: { from: string; to: string }[]) => void;
  updatePipelineGlobalParams: (pipelineId: string, patch: any) => void;
  updatePipelineStats: (pipelineId: string, stats: any | undefined) => void;
  updatePipelineVisualConfig: (pipelineId: string, patch: any) => void;
  updateLayerConnections: (layerId: string, inputLayerId: string | null, outputLayerId: string | null) => void;
  setPipelineTaskAndTarget: (pipelineId: string, taskCategory: string, targetColumn: string | undefined) => void;
  updateJupyterState: (pipelineId: string, patch: { logs?: string[]; isRunning?: boolean; progress?: number }) => void;
  setShowLandingPage: (show: boolean) => void;
  addPipelineConnection: (pipelineId: string, from: string, to: string) => void;
  deletePipelineConnection: (pipelineId: string, from: string, to: string) => void;
}

// ── Initial state ─────────────────────────────────────────────────────────────

const initialPipelineId = nanoid(8);

const initialState: CanvasState = {
  layers: {},
  pipelines: {
    [initialPipelineId]: makeDefaultPipeline(initialPipelineId, 0),
  },
  activePipelineId: initialPipelineId,
  canvasSettings: { ...DEFAULT_CANVAS_SETTINGS },
  modal: { isOpen: false, layerId: null, anchorX: 0, anchorY: 0 },
  hoveredLayerId: null,
  selectedLayerIds: new Set(),
  clipboard: null,
  currentSlug: null,
  isDirty: false,
  isSaving: false,
  activeStage: 4,
  openStages: { 1: false, 2: false, 3: false, 4: true, 5: false, 6: false, 7: false },
  allowMultipleStages: false,
  showLandingPage: true,
};

// ── Store ─────────────────────────────────────────────────────────────────────

export const useCanvasStore = create<CanvasState & CanvasActions>()((set, get) => ({
  ...initialState,

  // ─────────────────── Layer CRUD ──────────────────────────────────────────

  activateLayer: (gridX, gridY) => {
    const existing = get().getLayerAt(gridX, gridY);
    if (existing) {
      get().updateLayer(existing.id, { isActive: true });
      return existing.id;
    }
    const id = nanoid(8);
    const layer = makeDefaultLayer(gridX, gridY, id);
    layer.isActive = true;
    set((s) => ({
      layers: { ...s.layers, [id]: layer },
      isDirty: true,
    }));
    // Auto-add to active pipeline
    const { activePipelineId } = get();
    if (activePipelineId) get().addLayerToPipeline(activePipelineId, id);
    return id;
  },

  getOrCreateLayer: (gridX, gridY) => {
    const existing = get().getLayerAt(gridX, gridY);
    if (existing) {
      return existing.id;
    }
    const id = nanoid(8);
    const layer = makeDefaultLayer(gridX, gridY, id);
    layer.isActive = false; // Start inactive until activated in modal
    set((s) => ({
      layers: { ...s.layers, [id]: layer },
      isDirty: true,
    }));
    return id;
  },

  deactivateLayer: (id) => {
    get().updateLayer(id, { isActive: false });
  },

  updateLayer: (id, patch) => {
    set((s) => {
      const existingLayer = s.layers[id];
      if (!existingLayer) return {};

      // Initialize default inputs if transitioning to input role
      let nextInputs = patch.inputs ?? existingLayer.inputs;
      if (patch.layerRole === 'input' && (!existingLayer.inputs || existingLayer.inputs.length === 0)) {
        nextInputs = [{ name: 'input_0', shape: '128', dataType: 'float32' }];
      }

      const updatedLayer = {
        ...existingLayer,
        ...patch,
        inputs: nextInputs,
      };

      // Add to pipeline if activated
      let nextPipelines = s.pipelines;
      if (patch.isActive === true && s.activePipelineId) {
        const pipeline = s.pipelines[s.activePipelineId];
        if (pipeline && !pipeline.layerIds.includes(id)) {
          const sortedIds = [...pipeline.layerIds, id].sort((a, b) => {
            const la = a === id ? updatedLayer : s.layers[a];
            const lb = b === id ? updatedLayer : s.layers[b];
            if (!la || !lb) return 0;
            if (la.gridY !== lb.gridY) return la.gridY - lb.gridY;
            return la.gridX - lb.gridX;
          });
          nextPipelines = {
            ...s.pipelines,
            [s.activePipelineId]: {
              ...pipeline,
              layerIds: sortedIds,
            }
          };
        }
      }

      // Enforce output layer rule (only one output per pipeline)
      const roleIsOutput = patch.layerRole === 'output' || (patch.isActive === true && updatedLayer.layerRole === 'output');
      if (roleIsOutput) {
        const pipelineId = Object.keys(s.pipelines).find((pid) =>
          s.pipelines[pid].layerIds.includes(id)
        );
        if (pipelineId) {
          const pipeline = s.pipelines[pipelineId];
          const nextLayers = { ...s.layers, [id]: updatedLayer };
          pipeline.layerIds.forEach((lid) => {
            if (lid !== id && nextLayers[lid]?.layerRole === 'output') {
              nextLayers[lid] = { ...nextLayers[lid], layerRole: 'hidden' };
            }
          });
          return {
            layers: nextLayers,
            pipelines: nextPipelines,
            isDirty: true,
          };
        }
      }

      return {
        layers: {
          ...s.layers,
          [id]: updatedLayer,
        },
        pipelines: nextPipelines,
        isDirty: true,
      };
    });
  },

  deleteLayer: (id) => {
    set((s) => {
      const { [id]: _removed, ...rest } = s.layers;
      // Remove from all pipelines
      const pipelines = Object.fromEntries(
        Object.entries(s.pipelines).map(([pid, p]) => [
          pid,
          { ...p, layerIds: p.layerIds.filter((lid) => lid !== id) },
        ]),
      );
      return { layers: rest, pipelines, isDirty: true };
    });
  },

  duplicateLayer: (id) => {
    const original = get().layers[id];
    if (!original) return;
    const newId = nanoid(8);
    const duplicate: NeuralLayer = {
      ...original,
      id: newId,
      gridX: original.gridX + 1,
      gridY: original.gridY,
      label: original.label ? `${original.label} (copy)` : '',
    };
    set((s) => ({
      layers: { ...s.layers, [newId]: duplicate },
      isDirty: true,
    }));
    const pipeline = get().getPipelineForLayer(id);
    if (pipeline) {
      const idx = pipeline.layerIds.indexOf(id);
      const newLayerIds = [...pipeline.layerIds];
      newLayerIds.splice(idx + 1, 0, newId);
      get().updatePipeline(pipeline.id, { layerIds: newLayerIds });
    }
  },

  copyLayer: (id) => {
    const layer = get().layers[id];
    if (layer) set({ clipboard: { ...layer } });
  },

  pasteLayer: (gridX, gridY) => {
    const { clipboard } = get();
    if (!clipboard) return;
    const newId = nanoid(8);
    const pasted: NeuralLayer = { ...clipboard, id: newId, gridX, gridY };
    set((s) => ({
      layers: { ...s.layers, [newId]: pasted },
      isDirty: true,
    }));
    const { activePipelineId } = get();
    if (activePipelineId) get().addLayerToPipeline(activePipelineId, newId);
  },

  // ─────────────────── Pipeline CRUD ───────────────────────────────────────

  createPipeline: () => {
    const id = nanoid(8);
    const colorIndex = Object.keys(get().pipelines).length;
    const pipeline = makeDefaultPipeline(id, colorIndex);
    set((s) => ({
      pipelines: { ...s.pipelines, [id]: pipeline },
      activePipelineId: id,
      isDirty: true,
    }));
    return id;
  },

  deletePipeline: (id) => {
    set((s) => {
      const { [id]: _removed, ...rest } = s.pipelines;
      const remaining = Object.keys(rest);
      return {
        pipelines: rest,
        activePipelineId:
          s.activePipelineId === id
            ? (remaining[0] ?? null)
            : s.activePipelineId,
        isDirty: true,
      };
    });
  },

  updatePipeline: (id, patch) => {
    set((s) => ({
      pipelines: {
        ...s.pipelines,
        [id]: { ...s.pipelines[id], ...patch },
      },
      isDirty: true,
    }));
  },

  setActivePipeline: (id) => set({ activePipelineId: id }),

  addLayerToPipeline: (pipelineId, layerId) => {
    const pipeline = get().pipelines[pipelineId];
    if (!pipeline) return;
    if (pipeline.layerIds.includes(layerId)) return;

    // Sort new layer into pipeline by grid position (left-to-right, top-to-bottom)
    const layer = get().layers[layerId];
    if (!layer) return;

    const sortedIds = [...pipeline.layerIds, layerId].sort((a, b) => {
      const la = get().layers[a];
      const lb = get().layers[b];
      if (!la || !lb) return 0;
      if (la.gridY !== lb.gridY) return la.gridY - lb.gridY;
      return la.gridX - lb.gridX;
    });

    set((s) => ({
      pipelines: {
        ...s.pipelines,
        [pipelineId]: { ...s.pipelines[pipelineId], layerIds: sortedIds },
      },
    }));
  },

  removeLayerFromPipeline: (pipelineId, layerId) => {
    set((s) => ({
      pipelines: {
        ...s.pipelines,
        [pipelineId]: {
          ...s.pipelines[pipelineId],
          layerIds: s.pipelines[pipelineId].layerIds.filter((id) => id !== layerId),
        },
      },
    }));
  },

  reorderPipelineLayers: (pipelineId, fromIdx, toIdx) => {
    const pipeline = get().pipelines[pipelineId];
    if (!pipeline) return;
    const ids = [...pipeline.layerIds];
    const [moved] = ids.splice(fromIdx, 1);
    ids.splice(toIdx, 0, moved);
    get().updatePipeline(pipelineId, { layerIds: ids });
  },

  toggleGlobalPanel: (pipelineId) => {
    const pipeline = get().pipelines[pipelineId];
    if (!pipeline) return;
    get().updatePipeline(pipelineId, {
      isGlobalPanelOpen: !pipeline.isGlobalPanelOpen,
    });
  },

  setPipelineModelMode: (pipelineId, mode) => {
    set((s) => ({
      pipelines: {
        ...s.pipelines,
        [pipelineId]: { ...s.pipelines[pipelineId], modelMode: mode },
      },
      isDirty: true,
    }));
  },

  updatePipelineMLConfig: (pipelineId, patch) => {
    set((s) => ({
      pipelines: {
        ...s.pipelines,
        [pipelineId]: {
          ...s.pipelines[pipelineId],
          mlConfig: { ...s.pipelines[pipelineId].mlConfig, ...patch },
        },
      },
      isDirty: true,
    }));
  },

  updatePipelineEvaluationConfig: (pipelineId, patch) => {
    set((s) => ({
      pipelines: {
        ...s.pipelines,
        [pipelineId]: {
          ...s.pipelines[pipelineId],
          evaluationConfig: { ...s.pipelines[pipelineId].evaluationConfig, ...patch },
        },
      },
      isDirty: true,
    }));
  },

  updateFeatureStep: (pipelineId, stepId, patch) => {
    set((s) => {
      const pipeline = s.pipelines[pipelineId];
      if (!pipeline) return {};
      const existing = pipeline.featureSteps[stepId] ?? {
        id: stepId,
        gridX: parseInt(stepId.split(',')[0], 10),
        gridY: parseInt(stepId.split(',')[1], 10),
        isActive: false,
        type: 'scaler',
        method: 'standard',
        columns: 'all',
        params: {},
      };
      return {
        pipelines: {
          ...s.pipelines,
          [pipelineId]: {
            ...pipeline,
            featureSteps: {
              ...pipeline.featureSteps,
              [stepId]: { ...existing, ...patch },
            },
          },
        },
        isDirty: true,
      };
    });
  },

  deleteFeatureStep: (pipelineId, stepId) => {
    set((s) => {
      const pipeline = s.pipelines[pipelineId];
      if (!pipeline) return {};
      const { [stepId]: _, ...rest } = pipeline.featureSteps;
      return {
        pipelines: {
          ...s.pipelines,
          [pipelineId]: {
            ...pipeline,
            featureSteps: rest,
          },
        },
        isDirty: true,
      };
    });
  },

  // ─────────────────── Canvas controls ─────────────────────────────────────

  setZoom: (zoom) => {
    const clamped = Math.min(Math.max(zoom, 0.15), 3);
    set((s) => ({
      canvasSettings: { ...s.canvasSettings, zoom: clamped },
    }));
  },

  setPan: (panX, panY) => {
    set((s) => ({
      canvasSettings: { ...s.canvasSettings, panX, panY },
    }));
  },

  resetView: () => {
    set((s) => ({
      canvasSettings: {
        ...s.canvasSettings,
        zoom: 1,
        panX: 0,
        panY: 0,
      },
    }));
  },

  updateCanvasSettings: (patch) => {
    set((s) => ({
      canvasSettings: { ...s.canvasSettings, ...patch },
    }));
  },

  setTheme: (theme) => {
    set((s) => ({
      canvasSettings: { ...s.canvasSettings, theme },
    }));
  },

  setLineStyle: (style) => {
    set((s) => ({
      canvasSettings: { ...s.canvasSettings, lineStyle: style },
    }));
  },

  // ─────────────────── Modal ────────────────────────────────────────────────

  openModal: (layerId, anchorX, anchorY) => {
    set({ modal: { isOpen: true, layerId, anchorX, anchorY } });
  },

  closeModal: () => {
    set({ modal: { isOpen: false, layerId: null, anchorX: 0, anchorY: 0 } });
  },

  // ─────────────────── Selection ────────────────────────────────────────────

  selectLayer: (id, additive = false) => {
    set((s) => {
      const next = additive ? new Set(s.selectedLayerIds) : new Set<string>();
      next.has(id) && additive ? next.delete(id) : next.add(id);
      return { selectedLayerIds: next };
    });
  },

  deselectAll: () => set({ selectedLayerIds: new Set() }),

  selectAll: () => {
    const all = new Set(Object.keys(get().layers));
    set({ selectedLayerIds: all });
  },

  // ─────────────────── Hover ────────────────────────────────────────────────

  setHoveredLayer: (id) => set({ hoveredLayerId: id }),

  // ─────────────────── Derived helpers ─────────────────────────────────────

  getLayerAt: (gridX, gridY) => {
    return Object.values(get().layers).find(
      (l) => l.gridX === gridX && l.gridY === gridY,
    );
  },

  getLayersForPipeline: (pipelineId) => {
    const pipeline = get().pipelines[pipelineId];
    if (!pipeline) return [];
    return pipeline.layerIds
      .map((id) => get().layers[id])
      .filter(Boolean) as NeuralLayer[];
  },

  getConnections: (): Connection[] => {
    const { pipelines, layers } = get();
    const connections: Connection[] = [];

    for (const pipeline of Object.values(pipelines)) {
      const activeLayers = pipeline.layerIds
        .map((id) => layers[id])
        .filter((l) => l?.isActive);

      if (pipeline.connections && pipeline.connections.length > 0) {
        pipeline.connections.forEach((conn) => {
          const fromL = layers[conn.from];
          const toL = layers[conn.to];
          if (fromL?.isActive && toL?.isActive) {
            connections.push({
              id: `${conn.from}-${conn.to}`,
              fromLayerId: conn.from,
              toLayerId: conn.to,
              pipelineId: pipeline.id,
              color: pipeline.boundingBoxColor,
              style: get().canvasSettings.lineStyle,
            });
          }
        });
      } else {
        const hasCustomConnections = activeLayers.some(l => l.inputLayerId || l.outputLayerId);

        if (hasCustomConnections) {
          activeLayers.forEach((layer) => {
            if (layer.inputLayerId && layers[layer.inputLayerId]?.isActive) {
              connections.push({
                id: `${layer.inputLayerId}-${layer.id}`,
                fromLayerId: layer.inputLayerId,
                toLayerId: layer.id,
                pipelineId: pipeline.id,
                color: pipeline.boundingBoxColor,
                style: get().canvasSettings.lineStyle,
              });
            }
            if (layer.outputLayerId && layers[layer.outputLayerId]?.isActive) {
              connections.push({
                id: `${layer.id}-${layer.outputLayerId}`,
                fromLayerId: layer.id,
                toLayerId: layer.outputLayerId,
                pipelineId: pipeline.id,
                color: pipeline.boundingBoxColor,
                style: get().canvasSettings.lineStyle,
              });
            }
          });
        } else {
          for (let i = 0; i < activeLayers.length - 1; i++) {
            const from = activeLayers[i];
            const to = activeLayers[i + 1];
            if (from && to) {
              connections.push({
                id: `${from.id}-${to.id}`,
                fromLayerId: from.id,
                toLayerId: to.id,
                pipelineId: pipeline.id,
                color: pipeline.boundingBoxColor,
                style: get().canvasSettings.lineStyle,
              });
            }
          }
        }
      }
    }

    const seen = new Set<string>();
    return connections.filter(conn => {
      const key = `${conn.fromLayerId}->${conn.toLayerId}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  },

  getPipelineForLayer: (layerId) => {
    return Object.values(get().pipelines).find((p) =>
      p.layerIds.includes(layerId),
    );
  },

  // ─────────────────── Persistence ─────────────────────────────────────────

  loadFromSaved: (layers, pipelines, settings, slug) => {
    const pipelineIds = Object.keys(pipelines);
    set({
      layers,
      pipelines,
      canvasSettings: settings,
      activePipelineId: pipelineIds[0] ?? null,
      currentSlug: slug,
      isDirty: false,
      modal: { isOpen: false, layerId: null, anchorX: 0, anchorY: 0 },
      selectedLayerIds: new Set(),
      hoveredLayerId: null,
    });
  },

  markClean: (slug) => set({ isDirty: false, currentSlug: slug }),

  resetCanvas: () => {
    const newPipelineId = nanoid(8);
    set({
      ...initialState,
      layers: {},
      pipelines: {
        [newPipelineId]: makeDefaultPipeline(newPipelineId, 0),
      },
      activePipelineId: newPipelineId,
      currentSlug: null,
      isDirty: false,
    });
  },

  setStageActive: (stage) => {
    set((s) => {
      const nextOpen = s.allowMultipleStages
        ? { ...s.openStages, [stage]: true }
        : { 1: false, 2: false, 3: false, 4: false, 5: false, 6: false, 7: false, [stage]: true };
      return {
        activeStage: stage,
        openStages: nextOpen,
      };
    });
  },

  toggleStageOpen: (stage) => {
    set((s) => {
      const nextOpen = { ...s.openStages, [stage]: !s.openStages[stage] };
      // If we closed the active stage, set activeStage to first open stage if any
      let nextActive = s.activeStage;
      if (!nextOpen[stage] && s.activeStage === stage) {
        const firstOpen = [1, 2, 3, 4, 5, 6, 7].find((i) => nextOpen[i]);
        if (firstOpen) nextActive = firstOpen;
      }
      // If we opened a stage and multiple stages is off, close others
      if (nextOpen[stage] && !s.allowMultipleStages) {
        [1, 2, 3, 4, 5, 6, 7].forEach((i) => {
          nextOpen[i] = i === stage;
        });
        nextActive = stage;
      }
      return {
        openStages: nextOpen,
        activeStage: nextActive,
      };
    });
  },

  setAllowMultipleStages: (allow) => {
    set((s) => {
      const nextOpen = { ...s.openStages };
      if (!allow) {
        // Only keep active stage open
        [1, 2, 3, 4, 5, 6, 7].forEach((i) => {
          nextOpen[i] = i === s.activeStage;
        });
      }
      return {
        allowMultipleStages: allow,
        openStages: nextOpen,
      };
    });
  },

  updatePipelineGridSize: (pipelineId, rows, cols) => {
    set((s) => {
      const pipeline = s.pipelines[pipelineId];
      if (!pipeline) return {};
      return {
        pipelines: {
          ...s.pipelines,
          [pipelineId]: {
            ...pipeline,
            gridSize: { rows, cols },
          },
        },
        isDirty: true,
      };
    });
  },

  updatePipelineInputsConfig: (pipelineId, patch) => {
    set((s) => {
      const pipeline = s.pipelines[pipelineId];
      if (!pipeline) return {};
      const current = pipeline.inputsConfig ?? { numInputs: 0, inputs: [] };
      return {
        pipelines: {
          ...s.pipelines,
          [pipelineId]: {
            ...pipeline,
            inputsConfig: { ...current, ...patch },
          },
        },
        isDirty: true,
      };
    });
  },

  updatePipelineFeatureConnections: (pipelineId, connections) => {
    set((s) => {
      const pipeline = s.pipelines[pipelineId];
      if (!pipeline) return {};
      return {
        pipelines: {
          ...s.pipelines,
          [pipelineId]: {
            ...pipeline,
            featureConnections: connections,
          },
        },
        isDirty: true,
      };
    });
  },

  updatePipelineGlobalParams: (pipelineId, patch) => {
    set((s) => {
      const pipeline = s.pipelines[pipelineId];
      if (!pipeline) return {};
      return {
        pipelines: {
          ...s.pipelines,
          [pipelineId]: {
            ...pipeline,
            globalParams: { ...pipeline.globalParams, ...patch },
          },
        },
        isDirty: true,
      };
    });
  },

  updatePipelineStats: (pipelineId, stats) => {
    set((s) => {
      const pipeline = s.pipelines[pipelineId];
      if (!pipeline) return {};
      return {
        pipelines: {
          ...s.pipelines,
          [pipelineId]: { ...pipeline, datasetStats: stats },
        },
        isDirty: true,
      };
    });
  },

  updatePipelineVisualConfig: (pipelineId, patch) => {
    set((s) => {
      const pipeline = s.pipelines[pipelineId];
      if (!pipeline) return {};
      const current = pipeline.visualizationConfig ?? {
        plotType: 'histogram',
        xAxisColumn: '',
        yAxisColumn: '',
        hueColumn: '',
      };
      return {
        pipelines: {
          ...s.pipelines,
          [pipelineId]: {
            ...pipeline,
            visualizationConfig: { ...current, ...patch },
          },
        },
        isDirty: true,
      };
    });
  },

  updateLayerConnections: (layerId, inputLayerId, outputLayerId) => {
    set((s) => {
      const layer = s.layers[layerId];
      if (!layer) return {};
      return {
        layers: {
          ...s.layers,
          [layerId]: { ...layer, inputLayerId, outputLayerId },
        },
        isDirty: true,
      };
    });
  },

  setPipelineTaskAndTarget: (pipelineId, taskCategory, targetColumn) => {
    set((s) => {
      const pipeline = s.pipelines[pipelineId];
      if (!pipeline) return {};
      return {
        pipelines: {
          ...s.pipelines,
          [pipelineId]: { ...pipeline, taskCategory, targetColumn },
        },
        isDirty: true,
      };
    });
  },

  updateJupyterState: (pipelineId, patch) => {
    set((s) => {
      const pipeline = s.pipelines[pipelineId];
      if (!pipeline) return {};
      return {
        pipelines: {
          ...s.pipelines,
          [pipelineId]: {
            ...pipeline,
            jupyterLogs: patch.logs ?? pipeline.jupyterLogs,
            jupyterIsRunning: patch.isRunning !== undefined ? patch.isRunning : pipeline.jupyterIsRunning,
            jupyterProgress: patch.progress !== undefined ? patch.progress : pipeline.jupyterProgress,
          },
        },
      };
    });
  },

  setShowLandingPage: (show) => set({ showLandingPage: show }),

  addPipelineConnection: (pipelineId, from, to) => {
    set((s) => {
      const pipeline = s.pipelines[pipelineId];
      if (!pipeline) return {};
      const current = pipeline.connections ?? [];
      
      // Prevent self loops
      if (from === to) return {};
      // Prevent duplicates
      if (current.some((c) => c.from === from && c.to === to)) return {};
      
      return {
        pipelines: {
          ...s.pipelines,
          [pipelineId]: {
            ...pipeline,
            connections: [...current, { from, to }],
          },
        },
        isDirty: true,
      };
    });
  },

  deletePipelineConnection: (pipelineId, from, to) => {
    set((s) => {
      const pipeline = s.pipelines[pipelineId];
      if (!pipeline) return {};
      const current = pipeline.connections ?? [];
      const filtered = current.filter((c) => !(c.from === from && c.to === to));
      return {
        pipelines: {
          ...s.pipelines,
          [pipelineId]: {
            ...pipeline,
            connections: filtered,
          },
        },
        isDirty: true,
      };
    });
  },
}));

// ── Convenience selectors (use outside component for memoisation) ─────────────

export const selectActiveLayers = (s: CanvasState) =>
  Object.values(s.layers).filter((l) => l.isActive);

export const selectActivePipeline = (s: CanvasState & CanvasActions) =>
  s.activePipelineId ? s.pipelines[s.activePipelineId] : null;

export const selectThemeColors = (theme: CanvasTheme) => {
  // Each theme: dark canvas background, WHITE layer blocks, clearly visible grid
  const map: Record<CanvasTheme, {
    bg: string;          // canvas background
    grid: string;        // grid line color
    gridBorder: string;  // cell-outline color (more visible than grid dots)
    cell: string;        // inactive slot fill
    cellActive: string;  // active layer block fill
    cellText: string;    // primary text on active block
    cellSubtext: string; // secondary text on active block
  }> = {
    dark: {
      bg:          '#0d0d14',
      grid:        '#3a3a58',   // more visible grid lines
      gridBorder:  '#5a5a80',   // clearly visible cell outlines
      cell:        '#1e1e2e',   // slightly lighter inactive slots
      cellActive:  '#ffffff',
      cellText:    '#111118',
      cellSubtext: '#44444f',
    },
    midnight: {
      bg:          '#08081a',
      grid:        '#2a2a52',
      gridBorder:  '#3d3d70',
      cell:        '#14143a',
      cellActive:  '#f5f5ff',
      cellText:    '#0d0d20',
      cellSubtext: '#3a3a55',
    },
    deep_space: {
      bg:          '#050508',
      grid:        '#252538',
      gridBorder:  '#38384d',
      cell:        '#121220',
      cellActive:  '#f0f0f8',
      cellText:    '#0a0a14',
      cellSubtext: '#333345',
    },
    light: {
      bg:          '#e0e0ee',
      grid:        '#8888bb',
      gridBorder:  '#7070a8',
      cell:        '#d0d0e8',
      cellActive:  '#ffffff',
      cellText:    '#1a1a2e',
      cellSubtext: '#6060a0',
    },
    light_dark_cells: {
      bg:          '#f4f5f8',
      grid:        '#d0d2d9',
      gridBorder:  '#b0b4c3',
      cell:        '#e4e6ec',
      cellActive:  '#1e2230',
      cellText:    '#ffffff',
      cellSubtext: '#a0a3b2',
    },
    forest: {
      bg:          '#080f0a',
      grid:        '#253828',
      gridBorder:  '#3a5040',
      cell:        '#121e14',
      cellActive:  '#f0fff2',
      cellText:    '#0d1a0f',
      cellSubtext: '#2a4a2e',
    },
    ocean: {
      bg:          '#060c14',
      grid:        '#183050',
      gridBorder:  '#244266',
      cell:        '#0e1e2e',
      cellActive:  '#f0f8ff',
      cellText:    '#0a1424',
      cellSubtext: '#1e3850',
    },
  };
  return map[theme] ?? map.dark;
};
