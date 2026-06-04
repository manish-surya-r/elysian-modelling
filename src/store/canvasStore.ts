// ─────────────────────────────────────────────────────────────────────────────
// Zeal Neural — Global Zustand Store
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
} from '@/types/neural';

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
}

// ── Actions shape ─────────────────────────────────────────────────────────────

export interface CanvasActions {
  // ─ Layer CRUD ────────────────────────────────────────────────────────────
  activateLayer: (gridX: number, gridY: number) => string;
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
};

// ── Store ─────────────────────────────────────────────────────────────────────

export const useCanvasStore = create<CanvasState & CanvasActions>()((set, get) => ({
  ...initialState,

  // ─────────────────── Layer CRUD ──────────────────────────────────────────

  activateLayer: (gridX, gridY) => {
    const existing = get().getLayerAt(gridX, gridY);
    if (existing) {
      // Already exists — just toggle active + open modal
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

  deactivateLayer: (id) => {
    set((s) => ({
      layers: {
        ...s.layers,
        [id]: { ...s.layers[id], isActive: false },
      },
      isDirty: true,
    }));
  },

  updateLayer: (id, patch) => {
    set((s) => ({
      layers: {
        ...s.layers,
        [id]: { ...s.layers[id], ...patch },
      },
      isDirty: true,
    }));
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
    return connections;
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
}));

// ── Convenience selectors (use outside component for memoisation) ─────────────

export const selectActiveLayers = (s: CanvasState) =>
  Object.values(s.layers).filter((l) => l.isActive);

export const selectActivePipeline = (s: CanvasState & CanvasActions) =>
  s.activePipelineId ? s.pipelines[s.activePipelineId] : null;

export const selectThemeColors = (theme: CanvasTheme) => {
  const map: Record<CanvasTheme, { bg: string; grid: string; cell: string; cellActive: string }> = {
    dark:       { bg: '#0a0a0f', grid: '#1a1a28',  cell: '#12121a', cellActive: '#1e1e30' },
    midnight:   { bg: '#050510', grid: '#10102a',  cell: '#0a0a1e', cellActive: '#141430' },
    deep_space: { bg: '#030308', grid: '#0d0d1a',  cell: '#08080f', cellActive: '#101020' },
    light:      { bg: '#f0f0f8', grid: '#d0d0e0',  cell: '#e8e8f4', cellActive: '#ffffff' },
    forest:     { bg: '#050f08', grid: '#0d1f10',  cell: '#081408', cellActive: '#101e12' },
    ocean:      { bg: '#030a12', grid: '#0a1830',  cell: '#060e1a', cellActive: '#0e1e32' },
  };
  return map[theme] ?? map.dark;
};
