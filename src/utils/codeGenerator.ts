// ─────────────────────────────────────────────────────────────────────────────
// Elysian [modelling] — Python End-to-End Pipeline Code Generator
// Generates a structured Python script containing Feature_engineering,
// Modelling, and Evaluation classes based on workspace configurations.
// ─────────────────────────────────────────────────────────────────────────────

import {
  NeuralLayer,
  ArchitecturePipeline,
  FeatureEngineeringStep,
  MLModelConfig,
  EvaluationConfig,
  ExportOptions,
  ActivationFunction,
  WeightInitialization,
  WeightBalancing,
} from '@/types/modelling';

const ind = (n: number) => '    '.repeat(n);
const nl = '\n';

function sanitizeName(raw: string, fallback: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_]/g, '_').replace(/^(\d)/, '_$1');
  return cleaned.trim() || fallback;
}

function toPascalCase(str: string): string {
  return str
    .replace(/[_\s]+(\w)/g, (_, c: string) => c.toUpperCase())
    .replace(/^(\w)/, (c: string) => c.toUpperCase());
}

// ── Activation function → PyTorch string ─────────────────────────────────────
function activationModule(fn: ActivationFunction): string {
  const map: Record<ActivationFunction, string> = {
    relu:       'nn.ReLU()',
    leaky_relu: 'nn.LeakyReLU(0.01)',
    elu:        'nn.ELU()',
    gelu:       'nn.GELU()',
    selu:       'nn.SELU()',
    sigmoid:    'nn.Sigmoid()',
    tanh:       'nn.Tanh()',
    softmax:    'nn.Softmax(dim=-1)',
    softplus:   'nn.Softplus()',
    mish:       'nn.Mish()',
    none:       '',
  };
  return map[fn] ?? '';
}

// ── Weight initialisation → inline call ──────────────────────────────────────
function weightInitCode(varName: string, init: WeightInitialization): string {
  if (init === 'default') return '';
  const map: Record<WeightInitialization, string> = {
    kaiming_uniform: `nn.init.kaiming_uniform_(${varName}.weight, nonlinearity='relu')`,
    kaiming_normal:  `nn.init.kaiming_normal_(${varName}.weight, nonlinearity='relu')`,
    xavier_uniform:  `nn.init.xavier_uniform_(${varName}.weight)`,
    xavier_normal:   `nn.init.xavier_normal_(${varName}.weight)`,
    orthogonal:      `nn.init.orthogonal_(${varName}.weight)`,
    normal:          `nn.init.normal_(${varName}.weight, mean=0.0, std=0.01)`,
    uniform:         `nn.init.uniform_(${varName}.weight, -0.1, 0.1)`,
    zeros:           `nn.init.zeros_(${varName}.weight)`,
    ones:            `nn.init.ones_(${varName}.weight)`,
    default:         '',
  };
  return map[init] ?? '';
}

// ── Normalization layer ──────────────────────────────────────────────────────
function normLayer(balancing: WeightBalancing, outFeatures: number): string {
  switch (balancing) {
    case 'batch_norm':  return `nn.BatchNorm1d(${outFeatures})`;
    case 'layer_norm':  return `nn.LayerNorm(${outFeatures})`;
    case 'group_norm':  return `nn.GroupNorm(min(32, ${outFeatures}), ${outFeatures})`;
    default:            return '';
  }
}

// ── Optimizer ────────────────────────────────────────────────────────────────
function optimizerCode(opt: string, lr: number): string {
  switch (opt) {
    case 'adam':    return `torch.optim.Adam(self.parameters(), lr=${lr})`;
    case 'adamw':   return `torch.optim.AdamW(self.parameters(), lr=${lr}, weight_decay=1e-4)`;
    case 'sgd':     return `torch.optim.SGD(self.parameters(), lr=${lr}, momentum=0.9)`;
    case 'rmsprop': return `torch.optim.RMSprop(self.parameters(), lr=${lr})`;
    case 'adagrad': return `torch.optim.Adagrad(self.parameters(), lr=${lr})`;
    default:        return `torch.optim.Adam(self.parameters(), lr=${lr})`;
  }
}

// ── Loss function ────────────────────────────────────────────────────────────
function lossCode(fn: string): string {
  switch (fn) {
    case 'cross_entropy': return 'nn.CrossEntropyLoss()';
    case 'mse':           return 'nn.MSELoss()';
    case 'bce':           return 'nn.BCEWithLogitsLoss()';
    case 'nll':           return 'nn.NLLLoss()';
    case 'huber':         return 'nn.HuberLoss()';
    default:              return 'nn.CrossEntropyLoss()';
  }
}

// ── Compile Feature Engineering class ────────────────────────────────────────
function generateFeatureEngineeringClass(steps: Record<string, FeatureEngineeringStep>): string {
  const activeSteps = Object.values(steps)
    .filter((s) => s.isActive)
    .sort((a, b) => (a.gridX * 100 + a.gridY) - (b.gridX * 100 + b.gridY));

  const code: string[] = [];
  code.push('class Feature_engineering:');
  code.push(`${ind(1)}"""`);
  code.push(`${ind(1)}Encapsulates imputers, encoders, scaling, splitting, and custom transforms.`);
  code.push(`${ind(1)}"""`);
  code.push(`${ind(1)}def __init__(self):`);

  if (activeSteps.length === 0) {
    code.push(`${ind(2)}# No transforms configured`);
    code.push(`${ind(2)}self.transforms = []`);
  } else {
    code.push(`${ind(2)}self.transforms = []`);
    activeSteps.forEach((step, idx) => {
      code.push(`${ind(2)}# Step ${idx + 1}: ${step.method} (on ${step.columns})`);
      if (step.type === 'scaler') {
        if (step.method === 'StandardScaler') code.push(`${ind(2)}self.transforms.push(('scaler_${idx}', StandardScaler()))`);
        else if (step.method === 'MinMaxScaler') code.push(`${ind(2)}self.transforms.push(('scaler_${idx}', MinMaxScaler()))`);
        else if (step.method === 'RobustScaler') code.push(`${ind(2)}self.transforms.push(('scaler_${idx}', RobustScaler()))`);
        else code.push(`${ind(2)}self.transforms.push(('scaler_${idx}', Normalizer()))`);
      } else if (step.type === 'imputer') {
        const strategy = step.params?.strategy || 'mean';
        if (step.method === 'KNNImputer') code.push(`${ind(2)}self.transforms.push(('imputer_${idx}', KNNImputer(n_neighbors=5)))`);
        else code.push(`${ind(2)}self.transforms.push(('imputer_${idx}', SimpleImputer(strategy='${strategy}')))`);
      } else if (step.type === 'encoder') {
        if (step.method === 'OneHotEncoder') code.push(`${ind(2)}self.transforms.push(('encoder_${idx}', OneHotEncoder(handle_unknown='ignore', sparse_output=False)))`);
        else if (step.method === 'OrdinalEncoder') code.push(`${ind(2)}self.transforms.push(('encoder_${idx}', OrdinalEncoder(handle_unknown='use_encoded_value', unknown_value=-1)))`);
        else code.push(`${ind(2)}self.transforms.push(('encoder_${idx}', LabelEncoder()))`);
      } else if (step.type === 'selection') {
        if (step.method === 'PCA') code.push(`${ind(2)}self.transforms.push(('pca_${idx}', PCA(n_components=${step.params?.n_components ?? 10})))`);
        else if (step.method === 'SelectKBest') code.push(`${ind(2)}self.transforms.push(('k_best_${idx}', SelectKBest(k=10)))`);
        else code.push(`${ind(2)}self.transforms.push(('variance_${idx}', VarianceThreshold(threshold=0.01)))`);
      } else if (step.type === 'split') {
        const criteria = step.params?.splitCriteria || 'numerical';
        code.push(`${ind(2)}self.transforms.push(('split_${idx}', { 'method': '${step.method}', 'columns': '${step.columns}', 'criteria': '${criteria}' }))`);
      } else {
        // Fallback for new custom types (aggregation, cleaning, transformation, separation, column_edit, row_edit)
        code.push(`${ind(2)}self.transforms.push(('custom_${idx}', { 'method': '${step.method}', 'columns': '${step.columns}', 'params': ${JSON.stringify(step.params || {})} }))`);
      }
    });
  }
  code.push('');

  code.push(`${ind(1)}def fit(self, X, y=None):`);
  code.push(`${ind(2)}X_temp = X.copy() if hasattr(X, 'copy') else np.array(X)`);
  code.push(`${ind(2)}for name, trans in self.transforms:`);
  code.push(`${ind(3)}if 'split' in name or isinstance(trans, dict):`);
  code.push(`${ind(4)}continue`);
  code.push(`${ind(3)}if 'label' in name:`);
  code.push(`${ind(4)}trans.fit(X_temp)`);
  code.push(`${ind(3)}else:`);
  code.push(`${ind(4)}trans.fit(X_temp, y)`);
  code.push(`${ind(2)}return self`);
  code.push('');

  code.push(`${ind(1)}def transform(self, X):`);
  code.push(`${ind(2)}X_temp = X.copy() if hasattr(X, 'copy') else np.array(X)`);
  code.push(`${ind(2)}self.splits = {}`);
  code.push(`${ind(2)}for name, trans in self.transforms:`);
  code.push(`${ind(3)}if 'split' in name:`);
  code.push(`${ind(4)}method = trans['method']`);
  code.push(`${ind(4)}cols = trans['columns']`);
  code.push(`${ind(4)}criteria = trans['criteria']`);
  code.push(`${ind(4)}if method == 'ColumnSplitter':`);
  code.push(`${ind(5)}if isinstance(X_temp, pd.DataFrame):`);
  code.push(`${ind(6)}col_list = [c.strip() for c in cols.split(',') if c.strip()]`);
  code.push(`${ind(6)}valid_cols = [c for c in col_list if c in X_temp.columns]`);
  code.push(`${ind(6)}if valid_cols:`);
  code.push(`${ind(7)}self.splits[f"{name}_selected"] = X_temp[valid_cols]`);
  code.push(`${ind(7)}self.splits[f"{name}_remaining"] = X_temp.drop(columns=valid_cols)`);
  code.push(`${ind(6)}else:`);
  code.push(`${ind(7)}self.splits[f"{name}_selected"] = X_temp`);
  code.push(`${ind(7)}self.splits[f"{name}_remaining"] = pd.DataFrame()`);
  code.push(`${ind(5)}else:`);
  code.push(`${ind(6)}try:`);
  code.push(`${ind(7)}indices = [int(i.strip()) for i in cols.split(',') if i.strip().isdigit()]`);
  code.push(`${ind(7)}if indices:`);
  code.push(`${ind(8)}self.splits[f"{name}_selected"] = X_temp[:, indices]`);
  code.push(`${ind(8)}remaining_idx = [i for i in range(X_temp.shape[1]) if i not in indices]`);
  code.push(`${ind(8)}self.splits[f"{name}_remaining"] = X_temp[:, remaining_idx]`);
  code.push(`${ind(7)}else:`);
  code.push(`${ind(8)}self.splits[f"{name}_selected"] = X_temp`);
  code.push(`${ind(8)}self.splits[f"{name}_remaining"] = np.array([])`);
  code.push(`${ind(6)}except:`);
  code.push(`${ind(7)}self.splits[f"{name}_selected"] = X_temp`);
  code.push(`${ind(7)}self.splits[f"{name}_remaining"] = np.array([])`);
  code.push(`${ind(4)}elif method == 'DataTypeSplitter':`);
  code.push(`${ind(5)}if isinstance(X_temp, pd.DataFrame):`);
  code.push(`${ind(6)}if criteria == 'numerical':`);
  code.push(`${ind(7)}self.splits[f"{name}_numeric"] = X_temp.select_dtypes(include=[np.number])`);
  code.push(`${ind(7)}self.splits[f"{name}_categorical"] = X_temp.select_dtypes(exclude=[np.number])`);
  code.push(`${ind(6)}else:`);
  code.push(`${ind(7)}self.splits[f"{name}_numeric"] = X_temp`);
  code.push(`${ind(7)}self.splits[f"{name}_categorical"] = pd.DataFrame()`);
  code.push(`${ind(5)}else:`);
  code.push(`${ind(6)}self.splits[f"{name}_numeric"] = X_temp`);
  code.push(`${ind(6)}self.splits[f"{name}_categorical"] = np.array([])`);
  code.push(`${ind(4)}continue`);
  code.push(`${ind(3)}elif isinstance(trans, dict):`);
  code.push(`${ind(4)}# Custom logic for dictionary-based steps`);
  code.push(`${ind(4)}method = trans.get('method')`);
  code.push(`${ind(4)}cols = trans.get('columns')`);
  code.push(`${ind(4)}params = trans.get('params', {})`);
  code.push(`${ind(4)}if isinstance(X_temp, pd.DataFrame):`);
  code.push(`${ind(5)}if method == 'GroupBy':`);
  code.push(`${ind(6)}agg_func = params.get('strategy', 'mean')`);
  code.push(`${ind(6)}try: X_temp = X_temp.groupby(cols).agg(agg_func)`);
  code.push(`${ind(6)}except: pass`);
  code.push(`${ind(5)}elif method == 'Drop Null Rows':`);
  code.push(`${ind(6)}X_temp = X_temp.dropna(subset=[cols] if cols != 'all' else None)`);
  code.push(`${ind(5)}elif method == 'Filter Rows':`);
  code.push(`${ind(6)}try: X_temp = X_temp.query(params.get('filterCondition', ''))`);
  code.push(`${ind(6)}except: pass`);
  code.push(`${ind(4)}continue`);
  code.push(`${ind(3)}if 'label' in name:`);
  code.push(`${ind(4)}if X_temp.ndim > 1:`);
  code.push(`${ind(5)}X_temp = trans.transform(X_temp.ravel()).reshape(X_temp.shape)`);
  code.push(`${ind(4)}else:`);
  code.push(`${ind(5)}X_temp = trans.transform(X_temp)`);
  code.push(`${ind(3)}else:`);
  code.push(`${ind(4)}X_temp = trans.transform(X_temp)`);
  code.push(`${ind(2)}return X_temp`);
  code.push('');

  code.push(`${ind(1)}def fit_transform(self, X, y=None):`);
  code.push(`${ind(2)}return self.fit(X, y).transform(X)`);

  return code.join(nl);
}

// ── Compile PyTorch Sub-Module ────────────────────────────────────────────────
function generatePyTorchModelCode(
  pipeline: ArchitecturePipeline,
  allLayers: Record<string, NeuralLayer>
): string {
  const activeLayers = pipeline.layerIds
    .map((id) => allLayers[id])
    .filter((l): l is NeuralLayer => !!l && l.isActive);

  const code: string[] = [];
  const className = sanitizeName(toPascalCase(pipeline.name) || 'NeuralNetwork', 'NeuralNetwork');

  code.push(`class PyTorchNetwork(nn.Module):`);
  code.push(`${ind(1)}def __init__(self, in_features, out_features):`);
  code.push(`${ind(2)}super(PyTorchNetwork, self).__init__()`);
  code.push(`${ind(2)}self.layers = nn.ModuleList()`);
  code.push('');

  activeLayers.forEach((layer, i) => {
    const layerIn  = layer.inputFeatures ?? (i === 0 ? 'in_features' : activeLayers[i - 1].neurons);
    const layerOut = layer.neurons;
    const varBase  = `self.layers.append(`;

    switch (layer.layerType) {
      case 'linear': {
        code.push(`${ind(2)}# Linear Block ${i + 1}`);
        code.push(`${ind(2)}block = nn.Sequential(`);
        code.push(`${ind(3)}nn.Linear(${layerIn}, ${layerOut}),`);
        
        const norm = normLayer(layer.weightBalancing, layerOut);
        if (norm) code.push(`${ind(3)}${norm},`);

        const act = activationModule(layer.activationFunction);
        if (act) code.push(`${ind(3)}${act},`);

        if (layer.dropout > 0) code.push(`${ind(3)}nn.Dropout(p=${layer.dropout}),`);
        code.push(`${ind(2)})`);
        code.push(`${ind(2)}self.layers.append(block)`);
        break;
      }
      case 'conv1d':
      case 'conv2d': {
        code.push(`${ind(2)}# Convolution Block ${i + 1}`);
        const cType = layer.layerType === 'conv1d' ? 'Conv1d' : 'Conv2d';
        code.push(`${ind(2)}block = nn.Sequential(`);
        code.push(`${ind(3)}nn.${cType}(in_channels=${layerIn}, out_channels=${layerOut}, kernel_size=${layer.kernelSize ?? 3}, padding=${layer.padding ?? 1}),`);
        const act = activationModule(layer.activationFunction);
        if (act) code.push(`${ind(3)}${act},`);
        code.push(`${ind(2)})`);
        code.push(`${ind(2)}self.layers.append(block)`);
        break;
      }
      case 'pool2d': {
        code.push(`${ind(2)}# Pooling Layer ${i + 1}`);
        const pType = layer.poolType === 'avg' ? 'AvgPool2d' : 'MaxPool2d';
        code.push(`${ind(2)}self.layers.append(nn.${pType}(kernel_size=${layer.kernelSize ?? 2}, stride=${layer.stride ?? 2}, padding=${layer.padding ?? 0}))`);
        break;
      }
      case 'batchnorm2d': {
        code.push(`${ind(2)}# BatchNorm2d Layer ${i + 1}`);
        code.push(`${ind(2)}self.layers.append(nn.BatchNorm2d(num_features=${layerOut}))`);
        break;
      }
      case 'dropout2d': {
        code.push(`${ind(2)}# Dropout2d Layer ${i + 1}`);
        code.push(`${ind(2)}self.layers.append(nn.Dropout2d(p=${layer.dropout ?? 0.2}))`);
        break;
      }
      case 'flatten': {
        code.push(`${ind(2)}# Flatten Layer ${i + 1}`);
        code.push(`${ind(2)}self.layers.append(nn.Flatten(start_dim=${layer.startDim ?? 1}, end_dim=${layer.endDim ?? -1}))`);
        break;
      }
      case 'lstm':
      case 'gru': {
        const rType = layer.layerType.toUpperCase();
        code.push(`${ind(2)}# Recurrent Block ${i + 1}`);
        code.push(`${ind(2)}self.lstm = nn.${rType}(input_size=${layerIn}, hidden_size=${layerOut}, num_layers=${layer.numLayers ?? 1}, batch_first=True, bidirectional=${layer.bidirectional ? 'True' : 'False'})`);
        break;
      }
      default: {
        code.push(`${ind(2)}self.layers.append(nn.Linear(${layerIn}, ${layerOut}))`);
      }
    }
  });
  code.push('');

  code.push(`${ind(1)}def forward(self, x):`);
  code.push(`${ind(2)}# Check dimension and shape`);
  code.push(`${ind(2)}if x.ndim == 1:`);
  code.push(`${ind(3)}x = x.unsqueeze(0)`);
  code.push(`${ind(2)}for layer in self.layers:`);
  code.push(`${ind(3)}x = layer(x)`);
  code.push(`${ind(2)}return x`);

  return code.join(nl);
}

// ── Compile Modelling class ──────────────────────────────────────────────────
function generateModellingClass(
  pipeline: ArchitecturePipeline,
  allLayers: Record<string, NeuralLayer>
): string {
  const code: string[] = [];
  const modelMode = pipeline.modelMode;

  code.push('class Modelling:');
  code.push(`${ind(1)}"""`);
  code.push(`${ind(1)}Modelling Stage Class. Wraps either the Scikit-learn estimator`);
  code.push(`${ind(1)}or the custom PyTorch Neural Network architecture.`);
  code.push(`${ind(1)}"""`);

  if (modelMode === 'nn') {
    const nnClassName = 'PyTorchNetwork';
    const { batchSize, epochs, learningRate, optimizer, lossFunction, nnTuning } = pipeline.globalParams;
    const activeLayers = pipeline.layerIds.map(id => allLayers[id]).filter(l => l?.isActive);
    const lastLayer = activeLayers[activeLayers.length - 1];
    const outNeurons = lastLayer ? lastLayer.neurons : 1;

    code.push(`${ind(1)}def __init__(self, in_features=20, out_features=${outNeurons}):`);
    code.push(`${ind(2)}self.model_mode = 'nn'`);
    code.push(`${ind(2)}self.in_features = in_features`);
    code.push(`${ind(2)}self.out_features = out_features`);
    code.push(`${ind(2)}self.model = PyTorchNetwork(in_features, out_features)`);
    code.push(`${ind(2)}self.criterion = ${lossCode(lossFunction)}`);
    code.push(`${ind(2)}self.epochs = ${epochs}`);
    code.push(`${ind(2)}self.batch_size = ${batchSize}`);
    code.push(`${ind(2)}self.lr = ${learningRate}`);
    code.push('');

    const tuningEnabled = !!nnTuning?.enabled;
    if (tuningEnabled) {
      const lrSpace = nnTuning.learningRateSearchSpace || '0.0001, 0.001, 0.01';
      const bsSpace = nnTuning.batchSizeSearchSpace || '16, 32, 64';
      const optimizersJson = JSON.stringify(nnTuning.optimizers || ['adam', 'adamw']);

      code.push(`${ind(1)}def fit(self, X, y):`);
      code.push(`${ind(2)}# PyTorch hyperparameter tuning search loop`);
      code.push(`${ind(2)}lrs = [float(x.strip()) for x in "${lrSpace}".split(",") if x.strip()]`);
      code.push(`${ind(2)}batch_sizes = [int(x.strip()) for x in "${bsSpace}".split(",") if x.strip()]`);
      code.push(`${ind(2)}opts = ${optimizersJson}`);
      code.push(`${ind(2)}`);
      code.push(`${ind(2)}print("Starting PyTorch hyperparameter search...")`);
      code.push(`${ind(2)}best_loss = float('inf')`);
      code.push(`${ind(2)}best_config = {}`);
      code.push(`${ind(2)}`);
      code.push(`${ind(2)}X_t = torch.tensor(X, dtype=torch.float32)`);
      code.push(`${ind(2)}y_t = torch.tensor(y, dtype=torch.float32 if self.out_features == 1 else torch.long)`);
      code.push(`${ind(2)}`);
      code.push(`${ind(2)}for lr in lrs:`);
      code.push(`${ind(3)}for bs in batch_sizes:`);
      code.push(`${ind(4)}for opt_name in opts:`);
      code.push(`${ind(5)}print(f"Trial: lr={lr}, batch_size={bs}, optimizer={opt_name}")`);
      code.push(`${ind(5)}trial_model = PyTorchNetwork(self.in_features, self.out_features)`);
      code.push(`${ind(5)}if opt_name == 'adam':`);
      code.push(`${ind(6)}optimizer = torch.optim.Adam(trial_model.parameters(), lr=lr)`);
      code.push(`${ind(5)}elif opt_name == 'adamw':`);
      code.push(`${ind(6)}optimizer = torch.optim.AdamW(trial_model.parameters(), lr=lr, weight_decay=1e-4)`);
      code.push(`${ind(5)}elif opt_name == 'sgd':`);
      code.push(`${ind(6)}optimizer = torch.optim.SGD(trial_model.parameters(), lr=lr, momentum=0.9)`);
      code.push(`${ind(5)}else:`);
      code.push(`${ind(6)}optimizer = torch.optim.Adam(trial_model.parameters(), lr=lr)`);
      code.push(`${ind(5)}`);
      code.push(`${ind(5)}dataset = torch.utils.data.TensorDataset(X_t, y_t)`);
      code.push(`${ind(5)}loader = torch.utils.data.DataLoader(dataset, batch_size=bs, shuffle=True)`);
      code.push(`${ind(5)}`);
      code.push(`${ind(5)}trial_loss = 0.0`);
      code.push(`${ind(5)}for epoch in range(1, min(5, self.epochs + 1)): # subset of epochs for fast search`);
      code.push(`${ind(6)}trial_model.train()`);
      code.push(`${ind(6)}epoch_loss = 0.0`);
      code.push(`${ind(6)}for inputs, targets in loader:`);
      code.push(`${ind(7)}optimizer.zero_grad()`);
      code.push(`${ind(7)}outputs = trial_model(inputs)`);
      code.push(`${ind(7)}loss = self.criterion(outputs, targets)`);
      code.push(`${ind(7)}loss.backward()`);
      code.push(`${ind(7)}optimizer.step()`);
      code.push(`${ind(7)}epoch_loss += loss.item()`);
      code.push(`${ind(6)}trial_loss = epoch_loss / len(loader)`);
      code.push(`${ind(5)}`);
      code.push(`${ind(5)}if trial_loss < best_loss:`);
      code.push(`${ind(6)}best_loss = trial_loss`);
      code.push(`${ind(6)}best_config = {'lr': lr, 'batch_size': bs, 'optimizer': opt_name}`);
      code.push(`${ind(6)}self.model = trial_model`);
      code.push(`${ind(6)}self.lr = lr`);
      code.push(`${ind(6)}self.batch_size = bs`);
      code.push(`${ind(2)}`);
      code.push(`${ind(2)}print(f"Best configuration found: {best_config} with loss {best_loss:.4f}")`);
      code.push(`${ind(2)}return self`);
    } else {
      code.push(`${ind(1)}def fit(self, X, y):`);
      code.push(`${ind(2)}# Fits the PyTorch neural network via training loop`);
      code.push(`${ind(2)}optimizer = ${optimizerCode(optimizer, learningRate).replace('self.parameters()', 'self.model.parameters()')}`);
      code.push(`${ind(2)}X_t = torch.tensor(X, dtype=torch.float32)`);
      code.push(`${ind(2)}y_t = torch.tensor(y, dtype=torch.float32 if self.out_features == 1 else torch.long)`);
      code.push(`${ind(2)}dataset = torch.utils.data.TensorDataset(X_t, y_t)`);
      code.push(`${ind(2)}loader = torch.utils.data.DataLoader(dataset, batch_size=self.batch_size, shuffle=True)`);
      code.push('');
      code.push(`${ind(2)}for epoch in range(1, self.epochs + 1):`);
      code.push(`${ind(3)}self.model.train()`);
      code.push(`${ind(3)}epoch_loss = 0.0`);
      code.push(`${ind(3)}for inputs, targets in loader:`);
      code.push(`${ind(4)}optimizer.zero_grad()`);
      code.push(`${ind(4)}outputs = self.model(inputs)`);
      code.push(`${ind(4)}loss = self.criterion(outputs, targets)`);
      code.push(`${ind(4)}loss.backward()`);
      code.push(`${ind(4)}optimizer.step()`);
      code.push(`${ind(4)}epoch_loss += loss.item()`);
      code.push(`${ind(3)}if epoch % max(1, self.epochs // 5) == 0:`);
      code.push(`${ind(4)}print(f"Epoch [{'{'}epoch}/{self.epochs}{'}'}] - Loss: {'{'}epoch_loss/len(loader):.4f{'}'}")`);
      code.push(`${ind(2)}return self`);
    }
    code.push('');

    code.push(`${ind(1)}def predict(self, X):`);
    code.push(`${ind(2)}self.model.eval()`);
    code.push(`${ind(2)}X_t = torch.tensor(X, dtype=torch.float32)`);
    code.push(`${ind(2)}with torch.no_grad():`);
    code.push(`${ind(3)}outputs = self.model(X_t)`);
    code.push(`${ind(3)}if self.out_features > 1:`);
    code.push(`${ind(4)}return outputs.argmax(dim=1).numpy()`);
    code.push(`${ind(3)}else:`);
    code.push(`${ind(4)}return (outputs > 0.5).float().numpy().flatten() if isinstance(self.criterion, nn.BCEWithLogitsLoss) else outputs.numpy().flatten()`);
  } else {
    // ML scikit-learn
    const mlConfig = pipeline.mlConfig;
    const hp = mlConfig.hyperparams;
    let instStr = '';

    switch (mlConfig.modelType) {
      // Classification
      case 'random_forest':
        instStr = `RandomForestClassifier(n_estimators=${hp.n_estimators ?? 100}, max_depth=${hp.max_depth ?? 6}, min_samples_split=${hp.min_samples_split ?? 2})`;
        break;
      case 'logistic_regression':
        instStr = `LogisticRegression(C=${hp.C ?? 1.0}, penalty='${hp.penalty ?? 'l2'}', solver='${hp.solver ?? 'lbfgs'}')`;
        break;
      case 'svc':
        instStr = `SVC(C=${hp.C ?? 1.0}, kernel='${hp.kernel ?? 'rbf'}', gamma='${hp.gamma ?? 'scale'}')`;
        break;
      case 'gradient_boosting':
        instStr = `GradientBoostingClassifier(n_estimators=${hp.n_estimators ?? 100}, learning_rate=${hp.learning_rate ?? 0.1}, max_depth=${hp.max_depth ?? 3})`;
        break;
      case 'xgboost':
        instStr = `XGBClassifier(n_estimators=${hp.n_estimators ?? 100}, max_depth=${hp.max_depth ?? 6}, learning_rate=${hp.learning_rate ?? 0.3})`;
        break;

      // Regression
      case 'linear_regression':
        instStr = `LinearRegression()`;
        break;
      case 'ridge':
        instStr = `Ridge(alpha=${hp.alpha ?? 1.0})`;
        break;
      case 'decision_tree':
        instStr = `DecisionTreeRegressor(max_depth=${hp.max_depth ?? 6}, min_samples_split=${hp.min_samples_split ?? 2})`;
        break;
      case 'random_forest_reg':
        instStr = `RandomForestRegressor(n_estimators=${hp.n_estimators ?? 100}, max_depth=${hp.max_depth ?? 6})`;
        break;

      // Clustering
      case 'kmeans':
        instStr = `KMeans(n_clusters=${hp.n_clusters ?? 8}, max_iter=${hp.max_iter ?? 300}, random_state=42)`;
        break;
      case 'dbscan':
        instStr = `DBSCAN(eps=${hp.eps ?? 0.5}, min_samples=${hp.min_samples ?? 5})`;
        break;
      case 'agglomerative':
        instStr = `AgglomerativeClustering(n_clusters=${hp.n_clusters ?? 2}, linkage='${hp.linkage ?? 'ward'}')`;
        break;

      // Association
      case 'apriori':
      case 'fpgrowth':
        instStr = `None`;
        break;

      default:
        instStr = `RandomForestClassifier()`;
    }

    const isAssociation = mlConfig.modelType === 'apriori' || mlConfig.modelType === 'fpgrowth';
    const tuningEnabled = !!mlConfig.tuningEnabled && !isAssociation;

    code.push(`${ind(1)}def __init__(self):`);
    code.push(`${ind(2)}self.model_mode = 'ml'`);
    code.push(`${ind(2)}self.model_type = '${mlConfig.modelType}'`);
    if (isAssociation) {
      code.push(`${ind(2)}self.min_support = ${hp.min_support ?? 0.1}`);
      code.push(`${ind(2)}self.min_threshold = ${hp.min_threshold ?? 0.5}`);
      code.push(`${ind(2)}self.rules = None`);
    } else if (tuningEnabled) {
      const searchSpaceMap = mlConfig.tuningSearchSpace ?? {};
      const searchSpaceStr = Object.entries(searchSpaceMap)
        .map(([k, v]) => `'${k}': ${v}`)
        .join(', ');
      const tuningStrategy = mlConfig.tuningStrategy || 'grid';
      code.push(`${ind(2)}self.base_model = ${instStr}`);
      code.push(`${ind(2)}self.param_grid = {${searchSpaceStr}}`);
      code.push(`${ind(2)}if '${tuningStrategy}' == 'grid':`);
      code.push(`${ind(3)}self.model = GridSearchCV(self.base_model, self.param_grid, cv=3, n_jobs=-1)`);
      code.push(`${ind(2)}else:`);
      code.push(`${ind(3)}self.model = RandomizedSearchCV(self.base_model, self.param_grid, n_iter=10, cv=3, n_jobs=-1, random_state=42)`);
    } else {
      code.push(`${ind(2)}self.model = ${instStr}`);
    }
    code.push('');

    code.push(`${ind(1)}def fit(self, X, y=None):`);
    if (isAssociation) {
      code.push(`${ind(2)}df = pd.DataFrame(X)`);
      code.push(`${ind(2)}df = df.astype(bool)`);
      code.push(`${ind(2)}try:`);
      code.push(`${ind(3)}if self.model_type == 'apriori':`);
      code.push(`${ind(4)}frequent_itemsets = apriori(df, min_support=self.min_support, use_colnames=True)`);
      code.push(`${ind(3)}else:`);
      code.push(`${ind(4)}frequent_itemsets = fpgrowth(df, min_support=self.min_support, use_colnames=True)`);
      code.push(`${ind(3)}self.rules = association_rules(frequent_itemsets, metric="confidence", min_threshold=self.min_threshold)`);
      code.push(`${ind(3)}print(f"✔ Association rules generated: {len(self.rules)} rules found")`);
      code.push(`${ind(2)}except Exception as e:`);
      code.push(`${ind(3)}print("Failed to run association rules:", e)`);
      code.push(`${ind(3)}self.rules = pd.DataFrame()`);
      code.push(`${ind(2)}return self`);
    } else {
      code.push(`${ind(2)}if '${mlConfig.task}' == 'clustering':`);
      code.push(`${ind(3)}self.model.fit(X)`);
      code.push(`${ind(2)}else:`);
      code.push(`${ind(3)}self.model.fit(X, y)`);
      code.push(`${ind(2)}if hasattr(self.model, 'best_params_'):`);
      code.push(`${ind(3)}print("✔ Best parameters found during tuning:", self.model.best_params_)`);
      code.push(`${ind(2)}return self`);
    }
    code.push('');

    code.push(`${ind(1)}def predict(self, X):`);
    if (isAssociation) {
      code.push(`${ind(2)}return self.rules if self.rules is not None else pd.DataFrame()`);
    } else {
      code.push(`${ind(2)}if '${mlConfig.task}' == 'clustering':`);
      code.push(`${ind(3)}if hasattr(self.model, 'predict'):`);
      code.push(`${ind(4)}return self.model.predict(X)`);
      code.push(`${ind(3)}elif hasattr(self.model, 'labels_'):`);
      code.push(`${ind(4)}return self.model.labels_`);
      code.push(`${ind(3)}else:`);
      code.push(`${ind(4)}return self.model.fit_predict(X)`);
      code.push(`${ind(2)}return self.model.predict(X)`);
    }
  }

  return code.join(nl);
}

// ── Compile Evaluation class ─────────────────────────────────────────────────
function generateEvaluationClass(pipeline: ArchitecturePipeline): string {
  const evalConfig = pipeline.evaluationConfig;
  const code: string[] = [];

  code.push('class Evaluation:');
  code.push(`${ind(1)}"""`);
  code.push(`${ind(1)}Evaluation Stage Class. Splitting datasets, running metrics,`);
  code.push(`${ind(1)}saving stubs, plotting evaluation charts, and serializing outputs.`);
  code.push(`${ind(1)}"""`);
  code.push(`${ind(1)}def __init__(self):`);
  code.push(`${ind(2)}self.strategy = '${evalConfig.validationStrategy}'`);
  code.push(`${ind(2)}self.test_size = ${evalConfig.testSize}`);
  code.push(`${ind(2)}self.n_splits = ${evalConfig.nSplits}`);
  code.push(`${ind(2)}self.metrics_to_compute = ${JSON.stringify(evalConfig.metrics)}`);
  code.push(`${ind(2)}self.plots_to_generate = ${JSON.stringify(evalConfig.plots)}`);
  code.push(`${ind(2)}self.output_format = '${evalConfig.outputFormat}'`);
  code.push('');

  code.push(`${ind(1)}def evaluate(self, model, X, y):`);
  code.push(`${ind(2)}# Check special model tasks`);
  code.push(`${ind(2)}is_association = hasattr(model, 'model_type') and model.model_type in ['apriori', 'fpgrowth']`);
  code.push(`${ind(2)}is_clustering = not is_association and hasattr(model, 'model_mode') and model.model_mode == 'ml' and getattr(model.model, 'task', '') == 'clustering'`);
  code.push(`${ind(2)}`);
  code.push(`${ind(2)}if is_association:`);
  code.push(`${ind(3)}model.fit(X)`);
  code.push(`${ind(3)}rules = model.predict(X)`);
  code.push(`${ind(3)}self.save_results(rules)`);
  code.push(`${ind(3)}self.save_model(model, X)`);
  code.push(`${ind(3)}return {"rules_found": len(rules) if rules is not None else 0}`);
  code.push(`${ind(2)}`);
  code.push(`${ind(2)}if is_clustering:`);
  code.push(`${ind(3)}model.fit(X)`);
  code.push(`${ind(3)}labels = model.predict(X)`);
  code.push(`${ind(3)}scores = {}`);
  code.push(`${ind(3)}try:`);
  code.push(`${ind(4)}from sklearn.metrics import silhouette_score`);
  code.push(`${ind(4)}scores['silhouette'] = silhouette_score(X, labels)`);
  code.push(`${ind(3)}except:`);
  code.push(`${ind(4)}pass`);
  code.push(`${ind(3)}self.save_results(labels)`);
  code.push(`${ind(3)}self.save_model(model, X)`);
  code.push(`${ind(3)}return scores`);
  code.push(`${ind(2)}`);
  code.push(`${ind(2)}# Splitting & Evaluating for Supervised Tasks`);
  code.push(`${ind(2)}if self.strategy == 'train_test_split':`);
  code.push(`${ind(3)}X_train, X_test, y_train, y_test = train_test_split(`);
  code.push(`${ind(4)}X, y, test_size=self.test_size, random_state=42`);
  code.push(`${ind(3)})`);
  code.push(`${ind(3)}model.fit(X_train, y_train)`);
  code.push(`${ind(3)}y_pred = model.predict(X_test)`);
  code.push(`${ind(3)}scores = self.calculate_metrics(y_test, y_pred)`);
  code.push(`${ind(3)}self.plot_curves(y_test, y_pred)`);
  code.push(`${ind(3)}self.save_results(y_pred)`);
  code.push(`${ind(3)}self.save_model(model, X_train)`);
  code.push(`${ind(3)}return scores`);
  code.push(`${ind(2)}else:`);
  code.push(`${ind(3)}# Cross Validation`);
  code.push(`${ind(3)}kf = KFold(n_splits=self.n_splits, shuffle=True, random_state=42)`);
  code.push(`${ind(3)}fold_scores = []`);
  code.push(`${ind(3)}for fold, (train_idx, val_idx) in enumerate(kf.split(X)):`);
  code.push(`${ind(4)}X_train, X_val = X[train_idx], X[val_idx]`);
  code.push(`${ind(4)}y_train, y_val = y[train_idx], y[val_idx]`);
  code.push(`${ind(4)}model.fit(X_train, y_train)`);
  code.push(`${ind(4)}y_pred = model.predict(X_val)`);
  code.push(`${ind(4)}scores = self.calculate_metrics(y_val, y_pred)`);
  code.push(`${ind(4)}fold_scores.append(scores)`);
  code.push(`${ind(3)}self.save_model(model, X)`);
  code.push(`${ind(3)}return fold_scores`);
  code.push('');

  code.push(`${ind(1)}def calculate_metrics(self, y_true, y_pred):`);
  code.push(`${ind(2)}scores = {}`);
  evalConfig.metrics.forEach((m) => {
    if (m === 'accuracy') {
      code.push(`${ind(2)}try: scores['accuracy'] = accuracy_score(y_true, y_pred)`);
      code.push(`${ind(2)}except: pass`);
    } else if (m === 'precision') {
      code.push(`${ind(2)}try: scores['precision'] = precision_score(y_true, y_pred, average='macro')`);
      code.push(`${ind(2)}except: pass`);
    } else if (m === 'recall') {
      code.push(`${ind(2)}try: scores['recall'] = recall_score(y_true, y_pred, average='macro')`);
      code.push(`${ind(2)}except: pass`);
    } else if (m === 'f1') {
      code.push(`${ind(2)}try: scores['f1'] = f1_score(y_true, y_pred, average='macro')`);
      code.push(`${ind(2)}except: pass`);
    } else if (m === 'mse') {
      code.push(`${ind(2)}try: scores['mse'] = mean_squared_error(y_true, y_pred)`);
      code.push(`${ind(2)}except: pass`);
    } else if (m === 'mae') {
      code.push(`${ind(2)}try: scores['mae'] = mean_absolute_error(y_true, y_pred)`);
      code.push(`${ind(2)}except: pass`);
    } else if (m === 'r2') {
      code.push(`${ind(2)}try: scores['r2'] = r2_score(y_true, y_pred)`);
      code.push(`${ind(2)}except: pass`);
    }
  });
  code.push(`${ind(2)}print("Calculated performance scores:", scores)`);
  code.push(`${ind(2)}# Save Metrics Summary json`);
  code.push(`${ind(2)}try:`);
  code.push(`${ind(3)}import json`);
  code.push(`${ind(3)}with open('metrics.json', 'w') as f:`);
  code.push(`${ind(4)}json.dump(scores, f, indent=4)`);
  code.push(`${ind(3)}print("✔ Saved metrics.json")`);
  code.push(`${ind(2)}except Exception as e:`);
  code.push(`${ind(3)}print("Could not save metrics.json:", e)`);
  code.push(`${ind(2)}return scores`);
  code.push('');

  code.push(`${ind(1)}def plot_curves(self, y_true, y_pred):`);
  evalConfig.plots.forEach((p) => {
    if (p === 'confusion_matrix') {
      code.push(`${ind(2)}if 'confusion_matrix' in self.plots_to_generate:`);
      code.push(`${ind(3)}try:`);
      code.push(`${ind(4)}cm = confusion_matrix(y_true, y_pred)`);
      code.push(`${ind(4)}disp = ConfusionMatrixDisplay(confusion_matrix=cm)`);
      code.push(`${ind(4)}disp.plot()`);
      code.push(`${ind(4)}plt.title("Confusion Matrix")`);
      code.push(`${ind(4)}plt.savefig("confusion_matrix.png", dpi=150)`);
      code.push(`${ind(4)}plt.close()`);
      code.push(`${ind(4)}print("✔ Saved confusion_matrix.png")`);
      code.push(`${ind(3)}except Exception as e:`);
      code.push(`${ind(4)}print("Could not plot confusion matrix:", e)`);
    } else if (p === 'classification_report') {
      code.push(`${ind(2)}if 'classification_report' in self.plots_to_generate:`);
      code.push(`${ind(3)}try:`);
      code.push(`${ind(4)}from sklearn.metrics import classification_report`);
      code.push(`${ind(4)}print("\\n--- Classification Report ---")`);
      code.push(`${ind(4)}print(classification_report(y_true, y_pred))`);
      code.push(`${ind(3)}except Exception as e:`);
      code.push(`${ind(4)}print("Could not print classification report:", e)`);
    }
  });
  code.push(`${ind(2)}pass`);
  code.push('');

  code.push(`${ind(1)}def save_results(self, y_pred):`);
  code.push(`${ind(2)}if isinstance(y_pred, pd.DataFrame):`);
  code.push(`${ind(3)}y_pred.to_csv('association_rules.csv', index=False)`);
  code.push(`${ind(3)}print("✔ Saved association_rules.csv")`);
  code.push(`${ind(3)}return`);
  code.push(`${ind(2)}`);
  code.push(`${ind(2)}# Save predictions in standard files`);
  code.push(`${ind(2)}try:`);
  code.push(`${ind(3)}df = pd.DataFrame(y_pred, columns=['predictions'])`);
  code.push(`${ind(3)}df.to_csv('predictions.csv', index=False)`);
  code.push(`${ind(3)}print("✔ Saved predictions.csv")`);
  code.push(`${ind(3)}df.to_json('predictions.json', orient='records')`);
  code.push(`${ind(3)}print("✔ Saved predictions.json")`);
  code.push(`${ind(3)}with open('predictions.pkl', 'wb') as f:`);
  code.push(`${ind(4)}pickle.dump(y_pred, f)`);
  code.push(`${ind(3)}print("✔ Serialized predictions to predictions.pkl")`);
  code.push(`${ind(2)}except Exception as e:`);
  code.push(`${ind(3)}print("Could not save predictions files:", e)`);
  code.push('');

  code.push(`${ind(1)}def save_model(self, model, X=None):`);
  code.push(`${ind(2)}fmt = self.output_format`);
  code.push(`${ind(2)}is_pytorch = hasattr(model, 'model_mode') and model.model_mode == 'nn'`);
  code.push(`${ind(2)}`);
  code.push(`${ind(2)}if fmt == 'pth' or (is_pytorch and fmt == 'pth'):`);
  code.push(`${ind(3)}try:`);
  code.push(`${ind(4)}torch.save(model.model.state_dict(), "model.pth")`);
  code.push(`${ind(4)}print("✔ Saved PyTorch weights to model.pth")`);
  code.push(`${ind(3)}except Exception as e:`);
  code.push(`${ind(4)}print("Could not save PyTorch model weights:", e)`);
  code.push(`${ind(2)}`);
  code.push(`${ind(2)}elif fmt == 'onnx':`);
  code.push(`${ind(3)}try:`);
  code.push(`${ind(4)}if is_pytorch:`);
  code.push(`${ind(5)}dummy_input = torch.randn(1, model.in_features)`);
  code.push(`${ind(5)}torch.onnx.export(model.model, dummy_input, "model.onnx", input_names=['input'], output_names=['output'])`);
  code.push(`${ind(5)}print("✔ Serialized model to model.onnx")`);
  code.push(`${ind(4)}else:`);
  code.push(`${ind(5)}from skl2onnx import convert_sklearn`);
  code.push(`${ind(5)}from skl2onnx.common.data_types import FloatTensorType`);
  code.push(`${ind(5)}num_features = X.shape[1] if X is not None else 20`);
  code.push(`${ind(5)}initial_type = [('float_input', FloatTensorType([None, num_features]))]`);
  code.push(`${ind(5)}onx = convert_sklearn(model.model, initial_types=initial_type)`);
  code.push(`${ind(5)}with open("model.onnx", "wb") as f:`);
  code.push(`${ind(6)}f.write(onx.SerializeToString())`);
  code.push(`${ind(5)}print("✔ Serialized model to model.onnx")`);
  code.push(`${ind(3)}except Exception as e:`);
  code.push(`${ind(4)}print("Could not save model to ONNX:", e)`);
  code.push(`${ind(2)}`);
  code.push(`${ind(2)}elif fmt == 'joblib':`);
  code.push(`${ind(3)}try:`);
  code.push(`${ind(4)}import joblib`);
  code.push(`${ind(4)}joblib.dump(model.model, "model.joblib")`);
  code.push(`${ind(4)}print("✔ Serialized model to model.joblib")`);
  code.push(`${ind(3)}except Exception as e:`);
  code.push(`${ind(4)}print("Could not save model via joblib:", e)`);
  code.push(`${ind(2)}`);
  code.push(`${ind(2)}elif fmt == 'pickle':`);
  code.push(`${ind(3)}try:`);
  code.push(`${ind(4)}with open("model.pkl", "wb") as f:`);
  code.push(`${ind(5)}pickle.dump(model.model, f)`);
  code.push(`${ind(4)}print("✔ Serialized model to model.pkl")`);
  code.push(`${ind(3)}except Exception as e:`);
  code.push(`${ind(4)}print("Could not save model via pickle:", e)`);
  return code.join(nl);
}

// ── Main Pipeline Generator Entrypoint ───────────────────────────────────────
export function generateFullExport(
  pipelines: ArchitecturePipeline[],
  allLayers: Record<string, NeuralLayer>,
  opts: ExportOptions
): string {
  const timestamp = new Date().toISOString().replace('T', ' ').substring(0, 19);
  const sections: string[] = [];

  const firstPipeline = pipelines[0];
  if (!firstPipeline) return '';

  // 1. Script Title Comments
  sections.push([
    `# ${'═'.repeat(70)}`,
    `# Elysian Modelling — Generated End-to-End Pipeline`,
    `# Date      : ${timestamp}`,
    `# Pipeline  : ${firstPipeline.name}`,
    `# Model Mode: ${firstPipeline.modelMode.toUpperCase()}`,
    `# ${'═'.repeat(70)}`,
  ].join(nl));

  // 2. Imports Block
  const imports = [
    'import numpy as np',
    'import pandas as pd',
    'import pickle',
    'import matplotlib.pyplot as plt',
    'from sklearn.model_selection import train_test_split, KFold, GridSearchCV, RandomizedSearchCV',
    'from sklearn.metrics import accuracy_score, precision_score, recall_score, f1_score, mean_squared_error, mean_absolute_error, r2_score, confusion_matrix, ConfusionMatrixDisplay',
    'from sklearn.preprocessing import StandardScaler, MinMaxScaler, RobustScaler, Normalizer, OneHotEncoder, OrdinalEncoder, LabelEncoder',
    'from sklearn.impute import SimpleImputer, KNNImputer',
    'from sklearn.decomposition import PCA',
    'from sklearn.feature_selection import SelectKBest, VarianceThreshold',
    'from sklearn.cluster import KMeans, DBSCAN, AgglomerativeClustering',
  ];

  if (firstPipeline.modelMode === 'nn') {
    imports.push('import torch');
    imports.push('import torch.nn as nn');
    imports.push('import torch.nn.functional as F');
  } else {
    imports.push('from sklearn.ensemble import RandomForestClassifier, RandomForestRegressor');
    imports.push('from sklearn.linear_model import LogisticRegression, LinearRegression, Ridge');
    imports.push('from sklearn.svm import SVC');
    imports.push('from sklearn.tree import DecisionTreeRegressor');
    imports.push('from sklearn.ensemble import GradientBoostingClassifier');
    imports.push('try:');
    imports.push('    from xgboost import XGBClassifier');
    imports.push('except ImportError:');
    imports.push('    pass');
    imports.push('try:');
    imports.push('    from mlxtend.frequent_patterns import apriori, fpgrowth, association_rules');
    imports.push('except ImportError:');
    imports.push('    pass');
  }
  sections.push(imports.join(nl));

  // 3. Class 1: Feature Engineering
  sections.push(generateFeatureEngineeringClass(firstPipeline.featureSteps));

  // 4. PyTorch network sub-class (if modelMode is nn)
  if (firstPipeline.modelMode === 'nn') {
    sections.push(generatePyTorchModelCode(firstPipeline, allLayers));
  }

  // 5. Class 2: Modelling
  sections.push(generateModellingClass(firstPipeline, allLayers));

  // 6. Class 3: Evaluation
  sections.push(generateEvaluationClass(firstPipeline));

  // 7. __main__ execution block
  const isNN = firstPipeline.modelMode === 'nn';
  const outFeatures = isNN ? firstPipeline.layerIds.map(id => allLayers[id]).filter(l => l?.isActive).pop()?.neurons ?? 1 : 1;

  sections.push([
    `if __name__ == '__main__':`,
    `${ind(1)}print("--- Starting Pipeline Execution ---")`,
    `${ind(1)}# Generate dummy data for illustration`,
    `${ind(1)}num_features = 20`,
    `${ind(1)}X_dummy = np.random.randn(150, num_features)`,
    `${ind(1)}y_dummy = np.random.randint(0, 2, size=150) if ${isNN ? (outFeatures > 1 ? 'True' : 'False') : (firstPipeline.mlConfig.task === 'classification' ? 'True' : 'False')} else np.random.randn(150)`,
    `${ind(1)}`,
    `${ind(1)}# 1. Feature Engineering Stage`,
    `${ind(1)}fe_pipe = Feature_engineering()`,
    `${ind(1)}X_pre = fe_pipe.fit_transform(X_dummy, y_dummy)`,
    `${ind(1)}print("Preprocessed feature shape:", X_pre.shape)`,
    `${ind(1)}`,
    `${ind(1)}# 2. Modelling Stage`,
    `${ind(1)}# Instantiates model: ${isNN ? 'PyTorch Network' : 'sklearn Estimator'}`,
    `${ind(1)}model = ${isNN ? `Modelling(in_features=X_pre.shape[1], out_features=${outFeatures})` : 'Modelling()'}`,
    `${ind(1)}`,
    `${ind(1)}# 3. Evaluation Stage`,
    `${ind(1)}# Fits model internally, computes scores, saves reports & stubs`,
    `${ind(1)}evaluator = Evaluation()`,
    `${ind(1)}scores = evaluator.evaluate(model, X_pre, y_dummy)`,
    `${ind(1)}print("--- Pipeline Execution Completed Successfully ---")`,
  ].join(nl));

  return sections.join(nl + nl) + nl;
}
export function generatePyTorchCode(
  pipelines: ArchitecturePipeline[],
  allLayers: Record<string, NeuralLayer>
): string {
  // Backwards compatibility stub (delegates to generateFullExport)
  return generateFullExport(pipelines, allLayers, {
    filename: 'architecture',
    includeArchitectureCode: true,
    includeTrainingLoop: true,
    includeModelSummary: true,
    includeAnalysisReport: true,
    includeMetricsStubs: true,
    includeInlineComments: true,
    format: 'single_py'
  });
}
