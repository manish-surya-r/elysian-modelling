// ─────────────────────────────────────────────────────────────────────────────
// Elysian [modelling] — Core Type Definitions
// ─────────────────────────────────────────────────────────────────────────────

// ── Enum-style string unions ──────────────────────────────────────────────────

export type ActivationFunction =
  | 'relu'
  | 'leaky_relu'
  | 'elu'
  | 'gelu'
  | 'selu'
  | 'sigmoid'
  | 'tanh'
  | 'softmax'
  | 'softplus'
  | 'mish'
  | 'none';

export type WeightInitialization =
  | 'kaiming_uniform'
  | 'kaiming_normal'
  | 'xavier_uniform'
  | 'xavier_normal'
  | 'orthogonal'
  | 'normal'
  | 'uniform'
  | 'zeros'
  | 'ones'
  | 'default';

export type WeightBalancing =
  | 'none'
  | 'l1'
  | 'l2'
  | 'elastic_net'
  | 'batch_norm'
  | 'layer_norm'
  | 'group_norm';

export type LayerType =
  | 'linear'       // nn.Linear — fully connected
  | 'conv1d'       // nn.Conv1d
  | 'conv2d'       // nn.Conv2d
  | 'pool2d'       // nn.MaxPool2d or nn.AvgPool2d
  | 'batchnorm2d'  // nn.BatchNorm2d
  | 'dropout2d'    // nn.Dropout2d
  | 'flatten'      // nn.Flatten
  | 'lstm'         // nn.LSTM
  | 'gru'          // nn.GRU
  | 'transformer'  // nn.TransformerEncoderLayer
  | 'embedding'    // nn.Embedding
  | 'attention';   // nn.MultiheadAttention

export type LineStyle = 'solid' | 'dashed' | 'dotted' | 'animated';

export type CanvasTheme = 'dark' | 'midnight' | 'deep_space' | 'light' | 'forest' | 'ocean' | 'light_dark_cells';

/** Role of this layer in the network architecture */
export type LayerRole = 'input' | 'hidden' | 'output';

export interface InputSpec {
  name: string;
  shape: string;       // e.g. "128" or "10"
  dataType: string;    // e.g. "float32", "int32" etc.
}

// ── Neural Layer ──────────────────────────────────────────────────────────────

export interface NeuralLayer {
  /** Unique identifier (nanoid) */
  id: string;

  /** Grid column position (0-indexed) */
  gridX: number;

  /** Grid row position (0-indexed) */
  gridY: number;

  /** Whether the layer is active / visible in the architecture */
  isActive: boolean;

  /** Layer type — determines which PyTorch module is used */
  layerType: LayerType;

  /** Number of output neurons / features */
  neurons: number;

  /** Override for input features (auto-calculated when null) */
  inputFeatures: number | null;

  /** Activation function applied after this layer */
  activationFunction: ActivationFunction;

  /** Dropout probability (0 = disabled) */
  dropout: number;

  /** Weight initialization strategy */
  weightInitialization: WeightInitialization;

  /** Regularization / normalization strategy */
  weightBalancing: WeightBalancing;

  /** User-defined label, e.g. "Encoder Layer 1" */
  label: string;

  /** Layer role in the architecture (input / hidden / output) */
  layerRole: LayerRole;

  /** Accent color override (hex string) — falls back to pipeline color */
  colorOverride: string | null;

  /** Whether this layer is selected for multi-selection */
  isSelected: boolean;

  /** Inputs list for input role layers */
  inputs?: InputSpec[];

  // Conv/Pool-specific
  kernelSize?: number;
  stride?: number;
  padding?: number;
  poolType?: 'max' | 'avg'; // pool-specific

  // Flatten-specific
  startDim?: number;
  endDim?: number;

  // LSTM / GRU specific
  hiddenSize?: number;
  numLayers?: number;
  bidirectional?: boolean;

  // Attention specific
  numHeads?: number;
  dModel?: number;

  // Custom DAG routing
  inputLayerId?: string | null;
  outputLayerId?: string | null;
}

// ── Architecture Pipeline ─────────────────────────────────────────────────────

export interface GlobalParams {
  /** Mini-batch size */
  batchSize: number;

  /** Training epochs */
  epochs: number;

  /** Learning rate */
  learningRate: number;

  /** Loss function */
  lossFunction: 'cross_entropy' | 'mse' | 'bce' | 'nll' | 'huber' | 'custom';

  /** Optimizer */
  optimizer: 'adam' | 'sgd' | 'adamw' | 'rmsprop' | 'adagrad';

  /** Evaluation metric labels */
  metrics: string[];
}

/** Result analysis / evaluation config attached to a pipeline */
export interface AnalysisConfig {
  /** Free-text description of the model */
  modelDescription: string;

  /** Free-text notes on expected results / hypothesis */
  experimentNotes: string;

  /** Target dataset description */
  datasetDescription: string;

  /** Input shape description, e.g. "(batch, 128)" */
  inputShape: string;

  /** Output shape / task description */
  outputDescription: string;

  /** Whether to include a confusion matrix stub */
  includeConfusionMatrix: boolean;

  /** Whether to include a loss curve stub */
  includeLossCurve: boolean;

  /** Whether to include a classification report stub */
  includeClassificationReport: boolean;

  /** Whether to include a ROC/AUC stub */
  includeROC: boolean;

  /** Extra custom analysis sections (title → content) */
  customSections: { title: string; content: string }[];
}

export interface FeatureEngineeringStep {
  id: string;
  gridX: number;
  gridY: number;
  isActive: boolean;
  type: 'scaler' | 'encoder' | 'imputer' | 'selection' | 'split' | 'custom' | 'cleaning' | 'column_edit' | 'row_edit' | 'aggregation' | 'transformation' | 'separation';
  method: string;      // e.g. 'standard', 'minmax', 'onehot', 'label', 'mean', 'pca'
  columns: string;     // e.g. 'all', 'numerical', 'categorical' or specific
  params: Record<string, any>;
}

export interface InputVariable {
  name: string;
  dataType: 'float32' | 'float64' | 'int32' | 'int64' | 'categorical' | 'string' | 'bool';
}

export interface InputSetupConfig {
  numInputs: number;
  inputs: InputVariable[];
  sourceFile?: string;
}

export interface MLModelConfig {
  modelType: string;
  task: 'classification' | 'regression' | 'clustering' | 'association';
  hyperparams: Record<string, any>;
  tuningEnabled?: boolean;
  tuningStrategy?: 'grid' | 'random';
  tuningSearchSpace?: Record<string, string>;
}

export interface EvaluationConfig {
  validationStrategy: 'train_test_split' | 'k_fold' | 'stratified_k_fold';
  testSize: number;
  nSplits: number;
  metrics: string[];
  plots: string[];
  outputFormat: 'csv' | 'json' | 'pickle' | 'onnx' | 'pth' | 'joblib';
}

export interface ArchitecturePipeline {
  /** Unique identifier */
  id: string;

  /** Human-readable name */
  name: string;

  /** Ordered list of layer IDs (index = execution order) */
  layerIds: string[];

  /** Training / execution parameters */
  globalParams: GlobalParams & {
    nnTuning?: {
      enabled: boolean;
      learningRateSearchSpace: string;
      batchSizeSearchSpace: string;
      optimizers: string[];
    };
  };

  /** Analysis / evaluation configuration */
  analysisConfig: AnalysisConfig;

  /** Accent color for this pipeline's connections and bounding box */
  boundingBoxColor: string;

  /** Whether the global-params panel is open */
  isGlobalPanelOpen: boolean;

  /** Model builder mode: PyTorch (NN) or Scikit-learn (ML) */
  modelMode: 'nn' | 'ml';

  /** Configuration for Scikit-learn models */
  mlConfig: MLModelConfig;

  /** Feature engineering steps in the 6x6 grid */
  featureSteps: Record<string, FeatureEngineeringStep>;

  /** Connections between Feature Engineering cells */
  featureConnections?: { from: string; to: string }[];
  connections?: { from: string; to: string }[];

  /** Grid dimension configuration for this pipeline's modelling canvas */
  gridSize?: { rows: number; cols: number };

  /** Input setup configuration */
  inputsConfig?: InputSetupConfig;

  /** Validation and formatting configurations */
  evaluationConfig: EvaluationConfig;

  /** Dynamic stats and visualization attributes */
  datasetStats?: DatasetStats;
  visualizationConfig?: VisualizationConfig;
  targetColumn?: string;
  taskCategory?: string;

  /** Simulated execution notebook properties */
  jupyterLogs?: string[];
  jupyterIsRunning?: boolean;
  jupyterProgress?: number;
}

/** Export options selected by the user in ExportDialog */
export interface ExportOptions {
  filename: string;
  includeArchitectureCode: boolean;
  includeTrainingLoop: boolean;
  includeModelSummary: boolean;
  includeAnalysisReport: boolean;
  includeMetricsStubs: boolean;
  includeInlineComments: boolean;
  format: 'single_py' | 'zip';
}

// ── Canvas Settings ───────────────────────────────────────────────────────────

export interface CanvasSettings {
  /** CSS transform scale */
  zoom: number;

  /** Pan offset X (px in world space) */
  panX: number;

  /** Pan offset Y (px in world space) */
  panY: number;

  /** Active color theme */
  theme: CanvasTheme;

  /** Background color override (null = use theme default) */
  backgroundColorOverride: string | null;

  /** Layer (block) fill color override (null = use theme default) */
  layerColorOverride: string | null;

  /** Hex color for connection lines */
  lineColor: string;

  /** Connection line style */
  lineStyle: LineStyle;

  /** Whether to show the grid overlay */
  showGrid: boolean;

  /** Grid line opacity (0–1) */
  gridOpacity: number;

  /** Whether to show neuron count labels on active cells */
  showLabels: boolean;

  /** Whether to show mini-map */
  showMiniMap: boolean;

  /** Snap-to-grid on drag */
  snapToGrid: boolean;
}

// ── Saved Layout (Convex document) ───────────────────────────────────────────

export interface SavedLayout {
  /** Convex document _id */
  _id?: string;

  /** Short shareable slug */
  slug: string;

  /** Human-readable title */
  title: string;

  /** Serialised layers map */
  layers: Record<string, NeuralLayer>;

  /** Serialised pipelines map */
  pipelines: Record<string, ArchitecturePipeline>;

  /** Canvas view state */
  canvasSettings: CanvasSettings;

  /** ISO timestamp */
  createdAt: string;

  /** ISO timestamp */
  updatedAt: string;
}

// ── UI / Interaction State ────────────────────────────────────────────────────

export interface ModalState {
  isOpen: boolean;
  layerId: string | null;
  /** Screen-space position of the clicked cell (for popover placement) */
  anchorX: number;
  anchorY: number;
}

export interface SelectionBox {
  startX: number;
  startY: number;
  endX: number;
  endY: number;
  isActive: boolean;
}

// ── Derived / Utility Types ───────────────────────────────────────────────────

/** A flattened connection edge used by the SVG renderer */
export interface Connection {
  id: string;
  fromLayerId: string;
  toLayerId: string;
  pipelineId: string;
  color: string;
  style: LineStyle;
}

/** Computed bounding rect of a pipeline in world-space px */
export interface PipelineBounds {
  pipelineId: string;
  x: number;
  y: number;
  width: number;
  height: number;
}

// ── Constant look-up tables for UI dropdowns ──────────────────────────────────

export const ACTIVATION_OPTIONS: { value: ActivationFunction; label: string }[] = [
  { value: 'relu',       label: 'ReLU' },
  { value: 'leaky_relu', label: 'Leaky ReLU' },
  { value: 'elu',        label: 'ELU' },
  { value: 'gelu',       label: 'GELU' },
  { value: 'selu',       label: 'SELU' },
  { value: 'sigmoid',    label: 'Sigmoid' },
  { value: 'tanh',       label: 'Tanh' },
  { value: 'softmax',    label: 'Softmax' },
  { value: 'softplus',   label: 'Softplus' },
  { value: 'mish',       label: 'Mish' },
  { value: 'none',       label: 'None (Linear)' },
];

export const WEIGHT_INIT_OPTIONS: { value: WeightInitialization; label: string }[] = [
  { value: 'kaiming_uniform', label: 'Kaiming Uniform (He)' },
  { value: 'kaiming_normal',  label: 'Kaiming Normal (He)' },
  { value: 'xavier_uniform',  label: 'Xavier Uniform (Glorot)' },
  { value: 'xavier_normal',   label: 'Xavier Normal (Glorot)' },
  { value: 'orthogonal',      label: 'Orthogonal' },
  { value: 'normal',          label: 'Normal (μ=0, σ=0.01)' },
  { value: 'uniform',         label: 'Uniform' },
  { value: 'zeros',           label: 'Zeros' },
  { value: 'ones',            label: 'Ones' },
  { value: 'default',         label: 'PyTorch Default' },
];

export const WEIGHT_BALANCING_OPTIONS: { value: WeightBalancing; label: string }[] = [
  { value: 'none',        label: 'None' },
  { value: 'l1',          label: 'L1 Regularization' },
  { value: 'l2',          label: 'L2 Regularization (Weight Decay)' },
  { value: 'elastic_net', label: 'Elastic Net (L1 + L2)' },
  { value: 'batch_norm',  label: 'Batch Normalization' },
  { value: 'layer_norm',  label: 'Layer Normalization' },
  { value: 'group_norm',  label: 'Group Normalization' },
];

export const LAYER_TYPE_OPTIONS: { value: LayerType; label: string; description: string }[] = [
  { value: 'linear',      label: 'Linear',      description: 'nn.Linear — fully connected' },
  { value: 'conv1d',      label: 'Conv1D',       description: 'nn.Conv1d — 1D convolution' },
  { value: 'conv2d',      label: 'Conv2D',       description: 'nn.Conv2d — 2D convolution' },
  { value: 'pool2d',      label: 'Pool2D',       description: 'nn.MaxPool2d or nn.AvgPool2d — 2D pooling' },
  { value: 'batchnorm2d', label: 'BatchNorm2D',  description: 'nn.BatchNorm2d — 2D batch normalization' },
  { value: 'dropout2d',   label: 'Dropout2D',    description: 'nn.Dropout2d — 2D dropout' },
  { value: 'flatten',     label: 'Flatten',      description: 'nn.Flatten — Flattens tensor dimensions' },
  { value: 'lstm',        label: 'LSTM',         description: 'nn.LSTM — long short-term memory' },
  { value: 'gru',         label: 'GRU',          description: 'nn.GRU — gated recurrent unit' },
  { value: 'transformer', label: 'Transformer',  description: 'nn.TransformerEncoderLayer' },
  { value: 'embedding',   label: 'Embedding',    description: 'nn.Embedding — lookup table' },
  { value: 'attention',   label: 'Attention',    description: 'nn.MultiheadAttention' },
];

export const NEURON_PRESETS = [8, 16, 32, 64, 128, 256, 512, 1024, 2048, 4096];

export const DROPOUT_PRESETS = [0, 0.05, 0.1, 0.2, 0.25, 0.3, 0.4, 0.5];

export const LAYER_ROLE_OPTIONS: { value: LayerRole; label: string; color: string }[] = [
  { value: 'input',  label: 'Input Layer',  color: '#43e97b' },
  { value: 'hidden', label: 'Hidden Layer', color: '#6c63ff' },
  { value: 'output', label: 'Output Layer', color: '#ff6584' },
];

export const PIPELINE_COLORS = [
  '#6c63ff', // violet
  '#ff6584', // rose
  '#43e97b', // green
  '#f7971e', // amber
  '#4fc3f7', // sky
  '#ce93d8', // purple
  '#ff8a65', // coral
  '#26c6da', // teal
];

// ── Layout constants ──────────────────────────────────────────────────────────

export const GRID_COLS         = 24;
export const GRID_ROWS         = 16;
export const CELL_WIDTH        = 140;
export const CELL_BASE_HEIGHT  = 64;
export const CELL_GAP          = 24; // increased from 12 to add more gap
export const CELL_MAX_HEIGHT   = 280;

export const VISUAL_LAYER_WIDTH = 106;
export const VISUAL_LAYER_BASE_HEIGHT = 52;
export const VISUAL_LAYER_MAX_HEIGHT = 200;

/** Given a neuron count, compute the visual cell height in pixels */
export function neuronCountToHeight(neurons: number): number {
  const t = Math.sqrt(neurons / 4096);
  return Math.round(VISUAL_LAYER_BASE_HEIGHT + t * (VISUAL_LAYER_MAX_HEIGHT - VISUAL_LAYER_BASE_HEIGHT));
}

/** Default layer factory */
export function makeDefaultLayer(gridX: number, gridY: number, id: string): NeuralLayer {
  return {
    id,
    gridX,
    gridY,
    isActive: false,
    layerType: 'linear',
    neurons: 128,
    inputFeatures: null,
    activationFunction: 'relu',
    dropout: 0,
    weightInitialization: 'kaiming_uniform',
    weightBalancing: 'none',
    label: '',
    layerRole: 'hidden',
    colorOverride: null,
    isSelected: false,
  };
}

export function makeDefaultAnalysisConfig(): AnalysisConfig {
  return {
    modelDescription: '',
    experimentNotes: '',
    datasetDescription: '',
    inputShape: '',
    outputDescription: '',
    includeConfusionMatrix: false,
    includeLossCurve: true,
    includeClassificationReport: false,
    includeROC: false,
    customSections: [],
  };
}

export function makeDefaultMLConfig(): MLModelConfig {
  return {
    modelType: 'random_forest',
    task: 'classification',
    hyperparams: {
      n_estimators: 100,
      max_depth: 6,
      min_samples_split: 2,
      random_state: 42,
    },
    tuningEnabled: false,
    tuningStrategy: 'grid',
    tuningSearchSpace: {
      n_estimators: '[50, 100, 200]',
      max_depth: '[4, 6, 8]'
    }
  };
}

export function makeDefaultEvaluationConfig(): EvaluationConfig {
  return {
    validationStrategy: 'train_test_split',
    testSize: 0.2,
    nSplits: 5,
    metrics: ['accuracy', 'loss'],
    plots: ['confusion_matrix', 'roc_curve', 'feature_importance'],
    outputFormat: 'csv',
  };
}

/** Default pipeline factory */
export function makeDefaultPipeline(id: string, colorIndex = 0): ArchitecturePipeline {
  return {
    id,
    name: `Architecture ${colorIndex + 1}`,
    layerIds: [],
    globalParams: {
      batchSize: 32,
      epochs: 100,
      learningRate: 0.001,
      lossFunction: 'cross_entropy',
      optimizer: 'adam',
      metrics: ['accuracy', 'loss'],
      nnTuning: {
        enabled: false,
        learningRateSearchSpace: '0.0001, 0.001, 0.01',
        batchSizeSearchSpace: '16, 32, 64',
        optimizers: ['adam', 'adamw'],
      }
    },
    analysisConfig: makeDefaultAnalysisConfig(),
    boundingBoxColor: PIPELINE_COLORS[colorIndex % PIPELINE_COLORS.length],
    isGlobalPanelOpen: false,
    modelMode: 'nn',
    mlConfig: makeDefaultMLConfig(),
    featureSteps: {},
    featureConnections: [],
    gridSize: { rows: 8, cols: 8 },
    inputsConfig: {
      numInputs: 3,
      inputs: [
        { name: 'input_feature_0', dataType: 'float32' },
        { name: 'input_feature_1', dataType: 'float32' },
        { name: 'input_feature_2', dataType: 'categorical' }
      ]
    },
    evaluationConfig: makeDefaultEvaluationConfig(),
  };
}

/** Default canvas settings */
export const DEFAULT_CANVAS_SETTINGS: CanvasSettings = {
  zoom: 1,
  panX: 0,
  panY: 0,
  theme: 'dark',
  backgroundColorOverride: null,
  layerColorOverride: null,
  lineColor: '#6c63ff',
  lineStyle: 'solid',
  showGrid: true,
  gridOpacity: 1.0,   // fully visible by default
  showLabels: true,
  showMiniMap: false,
  snapToGrid: false,
};

// ── Dataset Statistics & Visualizations ───────────────────────────────────────

export interface DatasetColumnStats {
  name: string;
  dataType: string;
  count: number;
  nullCount: number;
  nullPercentage: number;
  mean?: number;
  std?: number;
  min?: number;
  p25?: number;
  p50?: number;
  p75?: number;
  max?: number;
  uniqueCount?: number;
}

export interface DatasetStats {
  rowCount: number;
  columnCount: number;
  columns: DatasetColumnStats[];
  infoOutput?: string;
}

export interface VisualizationConfig {
  plotType: 'histogram' | 'scatter' | 'heatmap' | 'boxplot' | 'bar' | 'line';
  xAxisColumn: string;
  yAxisColumn: string;
  hueColumn: string;
}

