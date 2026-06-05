// ─────────────────────────────────────────────────────────────────────────────
// Zeal Neural — PyTorch Code Generator
// Takes the canvas state and compiles a clean, executable nn.Module Python file
// ─────────────────────────────────────────────────────────────────────────────

import {
  NeuralLayer,
  ArchitecturePipeline,
  ActivationFunction,
  WeightInitialization,
  WeightBalancing,
  LayerType,
  GlobalParams,
  ExportOptions,
  AnalysisConfig,
} from '@/types/neural';

// ── Helpers ───────────────────────────────────────────────────────────────────

const ind = (n: number) => '    '.repeat(n);     // 4-space indent
const nl  = '\n';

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

// ── Normalization layer after the main layer ──────────────────────────────────

function normLayer(varName: string, balancing: WeightBalancing, outFeatures: number): string {
  switch (balancing) {
    case 'batch_norm':  return `nn.BatchNorm1d(${outFeatures})`;
    case 'layer_norm':  return `nn.LayerNorm(${outFeatures})`;
    case 'group_norm':  return `nn.GroupNorm(min(32, ${outFeatures}), ${outFeatures})`;
    default:            return '';
  }
}

// ── Optimizer → Python instantiation ─────────────────────────────────────────

function optimizerCode(opt: GlobalParams['optimizer'], lr: number): string {
  switch (opt) {
    case 'adam':    return `torch.optim.Adam(model.parameters(), lr=${lr})`;
    case 'adamw':   return `torch.optim.AdamW(model.parameters(), lr=${lr}, weight_decay=1e-4)`;
    case 'sgd':     return `torch.optim.SGD(model.parameters(), lr=${lr}, momentum=0.9)`;
    case 'rmsprop': return `torch.optim.RMSprop(model.parameters(), lr=${lr})`;
    case 'adagrad': return `torch.optim.Adagrad(model.parameters(), lr=${lr})`;
    default:        return `torch.optim.Adam(model.parameters(), lr=${lr})`;
  }
}

// ── Loss function → Python expression ────────────────────────────────────────

function lossCode(fn: GlobalParams['lossFunction']): string {
  switch (fn) {
    case 'cross_entropy': return 'nn.CrossEntropyLoss()';
    case 'mse':           return 'nn.MSELoss()';
    case 'bce':           return 'nn.BCEWithLogitsLoss()';
    case 'nll':           return 'nn.NLLLoss()';
    case 'huber':         return 'nn.HuberLoss()';
    case 'custom':        return '# TODO: define your custom loss function here';
    default:              return 'nn.CrossEntropyLoss()';
  }
}

// ── L1/L2 regularisation comment ─────────────────────────────────────────────

function regularisationComment(layers: NeuralLayer[]): string {
  const hasL1 = layers.some((l) => l.weightBalancing === 'l1' || l.weightBalancing === 'elastic_net');
  const hasL2 = layers.some((l) => l.weightBalancing === 'l2' || l.weightBalancing === 'elastic_net');
  const lines: string[] = [];
  if (hasL1) lines.push(`${ind(1)}# L1 regularisation — add to your loss:`);
  if (hasL1) lines.push(`${ind(1)}# l1_lambda = 1e-5`);
  if (hasL1) lines.push(`${ind(1)}# l1_norm = sum(p.abs().sum() for p in model.parameters())`);
  if (hasL1) lines.push(`${ind(1)}# loss = loss + l1_lambda * l1_norm`);
  if (hasL2) lines.push(`${ind(1)}# L2 regularisation is handled via optimizer weight_decay parameter`);
  return lines.join(nl);
}

// ── Single pipeline → nn.Module class ────────────────────────────────────────

function pipelineToClass(
  pipeline: ArchitecturePipeline,
  allLayers: Record<string, NeuralLayer>,
  classIndex: number,
): string {
  const activeLayers = pipeline.layerIds
    .map((id) => allLayers[id])
    .filter((l): l is NeuralLayer => !!l && l.isActive);

  if (activeLayers.length === 0) return '';

  const className = sanitizeName(
    toPascalCase(pipeline.name) || `Architecture${classIndex + 1}`,
    `Architecture${classIndex + 1}`,
  );

  const lines: string[] = [];

  // ── Class header ───────────────────────────────────────────────────────────
  lines.push(`class ${className}(nn.Module):`);
  lines.push(`${ind(1)}"""`);
  lines.push(`${ind(1)}Generated by Zeal Neural`);
  lines.push(`${ind(1)}Pipeline : ${pipeline.name}`);
  lines.push(`${ind(1)}Layers   : ${activeLayers.length}`);
  lines.push(`${ind(1)}"""`);
  lines.push('');

  // ── __init__ ───────────────────────────────────────────────────────────────
  lines.push(`${ind(1)}def __init__(self):`);
  lines.push(`${ind(2)}super(${className}, self).__init__()`);
  lines.push('');

  const layerVars: string[] = []; // track variable names in order for forward()

  activeLayers.forEach((layer, i) => {
    const inFeatures  = layer.inputFeatures ?? (i === 0 ? layer.neurons : activeLayers[i - 1].neurons);
    const outFeatures = layer.neurons;
    const varBase     = layer.label ? sanitizeName(layer.label.toLowerCase().replace(/\s+/g, '_'), `layer_${i + 1}`) : `layer_${i + 1}`;

    switch (layer.layerType) {
      case 'linear': {
        const mainVar  = varBase;
        lines.push(`${ind(2)}# Layer ${i + 1}: Linear (${inFeatures} → ${outFeatures})`);
        if (layer.label) lines.push(`${ind(2)}# "${layer.label}"`);
        lines.push(`${ind(2)}self.${mainVar} = nn.Linear(${inFeatures}, ${outFeatures})`);

        // Weight init
        const initLine = weightInitCode(`self.${mainVar}`, layer.weightInitialization);
        if (initLine) lines.push(`${ind(2)}${initLine}`);

        // Normalisation
        const normVar  = `${varBase}_norm`;
        const norm     = normLayer(mainVar, layer.weightBalancing, outFeatures);
        if (norm) {
          lines.push(`${ind(2)}self.${normVar} = ${norm}`);
          layerVars.push(`(self.${mainVar}, self.${normVar})`);
        } else {
          layerVars.push(`self.${mainVar}`);
        }

        // Activation
        const actStr  = activationModule(layer.activationFunction);
        const actVar  = `${varBase}_act`;
        if (actStr) {
          lines.push(`${ind(2)}self.${actVar} = ${actStr}`);
          layerVars.push(`self.${actVar}`);
        }

        // Dropout
        if (layer.dropout > 0) {
          const dropVar = `${varBase}_drop`;
          lines.push(`${ind(2)}self.${dropVar} = nn.Dropout(p=${layer.dropout})`);
          layerVars.push(`self.${dropVar}`);
        }
        break;
      }

      case 'conv1d': {
        lines.push(`${ind(2)}# Layer ${i + 1}: Conv1D`);
        lines.push(`${ind(2)}self.${varBase} = nn.Conv1d(`);
        lines.push(`${ind(3)}in_channels=${inFeatures},`);
        lines.push(`${ind(3)}out_channels=${outFeatures},`);
        lines.push(`${ind(3)}kernel_size=${layer.kernelSize ?? 3},`);
        lines.push(`${ind(3)}stride=${layer.stride ?? 1},`);
        lines.push(`${ind(3)}padding=${layer.padding ?? 1}`);
        lines.push(`${ind(2)})`);
        const initLine = weightInitCode(`self.${varBase}`, layer.weightInitialization);
        if (initLine) lines.push(`${ind(2)}${initLine}`);
        const actStr = activationModule(layer.activationFunction);
        if (actStr) { lines.push(`${ind(2)}self.${varBase}_act = ${actStr}`); layerVars.push(`self.${varBase}_act`); }
        if (layer.dropout > 0) { lines.push(`${ind(2)}self.${varBase}_drop = nn.Dropout(p=${layer.dropout})`); layerVars.push(`self.${varBase}_drop`); }
        layerVars.push(`self.${varBase}`);
        break;
      }

      case 'conv2d': {
        lines.push(`${ind(2)}# Layer ${i + 1}: Conv2D`);
        lines.push(`${ind(2)}self.${varBase} = nn.Conv2d(`);
        lines.push(`${ind(3)}in_channels=${inFeatures},`);
        lines.push(`${ind(3)}out_channels=${outFeatures},`);
        lines.push(`${ind(3)}kernel_size=${layer.kernelSize ?? 3},`);
        lines.push(`${ind(3)}stride=${layer.stride ?? 1},`);
        lines.push(`${ind(3)}padding=${layer.padding ?? 1}`);
        lines.push(`${ind(2)})`);
        const initLine = weightInitCode(`self.${varBase}`, layer.weightInitialization);
        if (initLine) lines.push(`${ind(2)}${initLine}`);
        const norm2d = layer.weightBalancing === 'batch_norm'
          ? `nn.BatchNorm2d(${outFeatures})`
          : layer.weightBalancing === 'group_norm'
            ? `nn.GroupNorm(min(32, ${outFeatures}), ${outFeatures})`
            : '';
        if (norm2d) { lines.push(`${ind(2)}self.${varBase}_norm = ${norm2d}`); layerVars.push(`self.${varBase}_norm`); }
        const actStr = activationModule(layer.activationFunction);
        if (actStr) { lines.push(`${ind(2)}self.${varBase}_act = ${actStr}`); layerVars.push(`self.${varBase}_act`); }
        if (layer.dropout > 0) { lines.push(`${ind(2)}self.${varBase}_drop = nn.Dropout2d(p=${layer.dropout})`); layerVars.push(`self.${varBase}_drop`); }
        layerVars.push(`self.${varBase}`);
        break;
      }

      case 'lstm': {
        lines.push(`${ind(2)}# Layer ${i + 1}: LSTM`);
        lines.push(`${ind(2)}self.${varBase} = nn.LSTM(`);
        lines.push(`${ind(3)}input_size=${inFeatures},`);
        lines.push(`${ind(3)}hidden_size=${outFeatures},`);
        lines.push(`${ind(3)}num_layers=${layer.numLayers ?? 1},`);
        lines.push(`${ind(3)}batch_first=True,`);
        lines.push(`${ind(3)}bidirectional=${layer.bidirectional ? 'True' : 'False'},`);
        lines.push(`${ind(3)}dropout=${layer.dropout > 0 && (layer.numLayers ?? 1) > 1 ? layer.dropout : 0}`);
        lines.push(`${ind(2)})`);
        layerVars.push(`self.${varBase}`);
        break;
      }

      case 'gru': {
        lines.push(`${ind(2)}# Layer ${i + 1}: GRU`);
        lines.push(`${ind(2)}self.${varBase} = nn.GRU(`);
        lines.push(`${ind(3)}input_size=${inFeatures},`);
        lines.push(`${ind(3)}hidden_size=${outFeatures},`);
        lines.push(`${ind(3)}num_layers=${layer.numLayers ?? 1},`);
        lines.push(`${ind(3)}batch_first=True,`);
        lines.push(`${ind(3)}bidirectional=${layer.bidirectional ? 'True' : 'False'},`);
        lines.push(`${ind(3)}dropout=${layer.dropout > 0 && (layer.numLayers ?? 1) > 1 ? layer.dropout : 0}`);
        lines.push(`${ind(2)})`);
        layerVars.push(`self.${varBase}`);
        break;
      }

      case 'transformer': {
        lines.push(`${ind(2)}# Layer ${i + 1}: Transformer Encoder Layer`);
        lines.push(`${ind(2)}self.${varBase} = nn.TransformerEncoderLayer(`);
        lines.push(`${ind(3)}d_model=${inFeatures},`);
        lines.push(`${ind(3)}nhead=${layer.numHeads ?? 8},`);
        lines.push(`${ind(3)}dim_feedforward=${outFeatures},`);
        lines.push(`${ind(3)}dropout=${layer.dropout},`);
        lines.push(`${ind(3)}activation='${layer.activationFunction === 'relu' ? 'relu' : 'gelu'}',`);
        lines.push(`${ind(3)}batch_first=True`);
        lines.push(`${ind(2)})`);
        layerVars.push(`self.${varBase}`);
        break;
      }

      case 'embedding': {
        lines.push(`${ind(2)}# Layer ${i + 1}: Embedding`);
        lines.push(`${ind(2)}self.${varBase} = nn.Embedding(`);
        lines.push(`${ind(3)}num_embeddings=${inFeatures},`);
        lines.push(`${ind(3)}embedding_dim=${outFeatures}`);
        lines.push(`${ind(2)})`);
        layerVars.push(`self.${varBase}`);
        break;
      }

      case 'attention': {
        lines.push(`${ind(2)}# Layer ${i + 1}: Multi-Head Attention`);
        lines.push(`${ind(2)}self.${varBase} = nn.MultiheadAttention(`);
        lines.push(`${ind(3)}embed_dim=${inFeatures},`);
        lines.push(`${ind(3)}num_heads=${layer.numHeads ?? 8},`);
        lines.push(`${ind(3)}dropout=${layer.dropout},`);
        lines.push(`${ind(3)}batch_first=True`);
        lines.push(`${ind(2)})`);
        layerVars.push(`self.${varBase}`);
        break;
      }
    }

    lines.push('');
  });

  // ── forward() ─────────────────────────────────────────────────────────────
  lines.push(`${ind(1)}def forward(self, x: torch.Tensor) -> torch.Tensor:`);

  activeLayers.forEach((layer, i) => {
    const varBase = layer.label
      ? sanitizeName(layer.label.toLowerCase().replace(/\s+/g, '_'), `layer_${i + 1}`)
      : `layer_${i + 1}`;

    lines.push(`${ind(2)}# Layer ${i + 1}: ${layer.label || layer.layerType}`);

    switch (layer.layerType) {
      case 'linear': {
        lines.push(`${ind(2)}x = self.${varBase}(x)`);
        const norm = normLayer(varBase, layer.weightBalancing, layer.neurons);
        if (norm) lines.push(`${ind(2)}x = self.${varBase}_norm(x)`);
        if (layer.activationFunction !== 'none') lines.push(`${ind(2)}x = self.${varBase}_act(x)`);
        if (layer.dropout > 0) lines.push(`${ind(2)}x = self.${varBase}_drop(x)`);
        break;
      }
      case 'conv1d':
      case 'conv2d': {
        lines.push(`${ind(2)}x = self.${varBase}(x)`);
        const norm = layer.weightBalancing !== 'none' && layer.weightBalancing !== 'l1' && layer.weightBalancing !== 'l2' && layer.weightBalancing !== 'elastic_net';
        if (norm) lines.push(`${ind(2)}x = self.${varBase}_norm(x)`);
        if (layer.activationFunction !== 'none') lines.push(`${ind(2)}x = self.${varBase}_act(x)`);
        if (layer.dropout > 0) lines.push(`${ind(2)}x = self.${varBase}_drop(x)`);
        break;
      }
      case 'lstm':
      case 'gru': {
        lines.push(`${ind(2)}x, _ = self.${varBase}(x)  # output: (batch, seq, hidden_size${layer.bidirectional ? ' * 2' : ''})`);
        lines.push(`${ind(2)}x = x[:, -1, :]  # take last timestep`);
        break;
      }
      case 'transformer': {
        lines.push(`${ind(2)}x = self.${varBase}(x)  # (batch, seq, d_model)`);
        break;
      }
      case 'embedding': {
        lines.push(`${ind(2)}x = self.${varBase}(x)  # (batch, seq, embedding_dim)`);
        break;
      }
      case 'attention': {
        lines.push(`${ind(2)}x, _ = self.${varBase}(x, x, x)  # self-attention`);
        break;
      }
    }
  });

  lines.push(`${ind(2)}return x`);

  return lines.join(nl);
}

// ── Training loop stub ────────────────────────────────────────────────────────

function trainingLoop(
  pipeline: ArchitecturePipeline,
  className: string,
): string {
  const { batchSize, epochs, learningRate, optimizer, lossFunction, metrics } = pipeline.globalParams;
  const lines: string[] = [];

  lines.push(`def train_${sanitizeName(className.toLowerCase(), 'model')}(train_loader, val_loader=None):`);
  lines.push(`${ind(1)}"""Training loop for ${className}."""`);
  lines.push(`${ind(1)}model     = ${className}()`);
  lines.push(`${ind(1)}criterion = ${lossCode(lossFunction)}`);
  lines.push(`${ind(1)}optimizer = ${optimizerCode(optimizer, learningRate)}`);
  lines.push(`${ind(1)}scheduler = torch.optim.lr_scheduler.ReduceLROnPlateau(optimizer, patience=5)`);
  lines.push('');
  lines.push(`${ind(1)}for epoch in range(1, ${epochs} + 1):`);
  lines.push(`${ind(2)}model.train()`);
  lines.push(`${ind(2)}total_loss = 0.0`);
  lines.push(`${ind(2)}for batch_idx, (inputs, targets) in enumerate(train_loader):`);
  lines.push(`${ind(3)}optimizer.zero_grad()`);
  lines.push(`${ind(3)}outputs = model(inputs)`);
  lines.push(`${ind(3)}loss    = criterion(outputs, targets)`);

  const regLayers = (pipeline as any)._activeLayers as NeuralLayer[] | undefined;
  lines.push(`${ind(3)}loss.backward()`);
  lines.push(`${ind(3)}torch.nn.utils.clip_grad_norm_(model.parameters(), max_norm=1.0)`);
  lines.push(`${ind(3)}optimizer.step()`);
  lines.push(`${ind(3)}total_loss += loss.item()`);
  lines.push('');
  lines.push(`${ind(2)}avg_loss = total_loss / len(train_loader)`);
  if (metrics.includes('accuracy')) {
    lines.push(`${ind(2)}# Compute accuracy here: correct / total`);
  }
  lines.push(`${ind(2)}print(f"Epoch [{'{'}epoch}/{epochs}{'}'}]  Loss: {'{'}avg_loss:.4f{'}'}")`);
  lines.push('');
  lines.push(`${ind(2)}if val_loader:`);
  lines.push(`${ind(3)}val_loss = validate(model, val_loader, criterion)`);
  lines.push(`${ind(3)}scheduler.step(val_loss)`);
  lines.push('');
  lines.push(`${ind(1)}return model`);

  return lines.join(nl);
}

function validateFn(): string {
  return [
    `def validate(model, loader, criterion):`,
    `${ind(1)}model.eval()`,
    `${ind(1)}total = 0.0`,
    `${ind(1)}with torch.no_grad():`,
    `${ind(2)}for inputs, targets in loader:`,
    `${ind(3)}outputs = model(inputs)`,
    `${ind(3)}total += criterion(outputs, targets).item()`,
    `${ind(1)}return total / len(loader)`,
  ].join(nl);
}

// ── Top-level entry point ─────────────────────────────────────────────────────

export function generatePyTorchCode(
  pipelines: ArchitecturePipeline[],
  allLayers: Record<string, NeuralLayer>,
): string {
  const timestamp = new Date().toISOString().split('T')[0];
  const sections: string[] = [];

  // ── File header ───────────────────────────────────────────────────────────
  sections.push([
    `# ═══════════════════════════════════════════════════════════════`,
    `# Generated by Zeal Neural  •  ${timestamp}`,
    `# https://github.com/zeal-neural`,
    `# ═══════════════════════════════════════════════════════════════`,
    `#`,
    `# Architectures: ${pipelines.map((p) => p.name).join(', ')}`,
    `# ═══════════════════════════════════════════════════════════════`,
  ].join(nl));

  // ── Imports ───────────────────────────────────────────────────────────────
  sections.push([
    `import torch`,
    `import torch.nn as nn`,
    `import torch.nn.functional as F`,
    `from torch.utils.data import DataLoader`,
  ].join(nl));

  // ── Per-pipeline classes ──────────────────────────────────────────────────
  pipelines.forEach((pipeline, idx) => {
    const classBody = pipelineToClass(pipeline, allLayers, idx);
    if (!classBody) return;
    sections.push(classBody);

    // Reg comments
    const activeLayers = pipeline.layerIds
      .map((id) => allLayers[id])
      .filter((l): l is NeuralLayer => !!l && l.isActive);
    const regCmt = regularisationComment(activeLayers);
    if (regCmt) sections.push(regCmt);

    // Training loop
    const className = sanitizeName(
      toPascalCase(pipeline.name) || `Architecture${idx + 1}`,
      `Architecture${idx + 1}`,
    );
    sections.push(trainingLoop(pipeline, className));
  });

  // ── Validate helper ───────────────────────────────────────────────────────
  sections.push(validateFn());

  // ── __main__ block ────────────────────────────────────────────────────────
  const firstPipeline = pipelines[0];
  if (firstPipeline) {
    const firstName = sanitizeName(
      toPascalCase(firstPipeline.name) || 'Architecture1',
      'Architecture1',
    );
    sections.push([
      `if __name__ == '__main__':`,
      `${ind(1)}# Quick sanity check — replace with your real DataLoader`,
      `${ind(1)}model = ${firstName}()`,
      `${ind(1)}print(model)`,
      `${ind(1)}total_params = sum(p.numel() for p in model.parameters() if p.requires_grad)`,
      `${ind(1)}print(f"Trainable parameters: {'{'}total_params:,{'}'}")`,
      `${ind(1)}`,
      `${ind(1)}# Example forward pass`,
      `${ind(1)}batch_size = ${firstPipeline.globalParams.batchSize}`,
      `${ind(1)}first_layer_in = ${firstPipeline.layerIds.map((id) => allLayers[id]).find((l): l is NeuralLayer => !!l?.isActive)?.inputFeatures ?? firstPipeline.layerIds.map((id) => allLayers[id]).find((l): l is NeuralLayer => !!l?.isActive)?.neurons ?? 128}`,
      `${ind(1)}x = torch.randn(batch_size, first_layer_in)`,
      `${ind(1)}out = model(x)`,
      `${ind(1)}print(f"Input : {'{'}x.shape{'}'}")`,
      `${ind(1)}print(f"Output: {'{'}out.shape{'}'}")`,
    ].join(nl));
  }

  return sections.join(nl + nl) + nl;
}

// ── Comprehensive export (respects ExportOptions) ─────────────────────────────

function modelSummaryComment(
  pipeline: ArchitecturePipeline,
  allLayers: Record<string, NeuralLayer>,
  className: string,
): string {
  const active = pipeline.layerIds
    .map((id) => allLayers[id])
    .filter((l): l is NeuralLayer => !!l && l.isActive);

  const totalParams = active.reduce((acc, l, i) => {
    const inF  = i === 0 ? (l.inputFeatures ?? l.neurons) : active[i - 1]?.neurons ?? l.neurons;
    return acc + inF * l.neurons + l.neurons;
  }, 0);

  const formatNum = (n: number) =>
    n >= 1_000_000 ? `${(n / 1_000_000).toFixed(2)}M`
    : n >= 1_000   ? `${(n / 1_000).toFixed(1)}K`
    : String(n);

  const lines = [
    `# ${'═'.repeat(70)}`,
    `# MODEL SUMMARY: ${className}`,
    `# ${'─'.repeat(70)}`,
    `# Pipeline   : ${pipeline.name}`,
    `# Layers     : ${active.length}`,
    `# ~Params    : ${formatNum(totalParams)}`,
    `# Batch size : ${pipeline.globalParams.batchSize}`,
    `# Optimizer  : ${pipeline.globalParams.optimizer}`,
    `# Loss       : ${pipeline.globalParams.lossFunction}`,
    `# Metrics    : ${pipeline.globalParams.metrics.join(', ')}`,
    `#`,
    `# Layer breakdown:`,
  ];
  active.forEach((l, i) => {
    const inF = i === 0 ? (l.inputFeatures ?? l.neurons) : active[i - 1]?.neurons ?? l.neurons;
    const p   = inF * l.neurons + l.neurons;
    lines.push(`#   ${String(i + 1).padStart(2)}. [${l.layerType.toUpperCase().padEnd(12)}] ${String(inF).padStart(5)} → ${String(l.neurons).padEnd(5)} | act: ${l.activationFunction.padEnd(10)} | ~${formatNum(p)} params`);
  });
  lines.push(`# ${'═'.repeat(70)}`);
  return lines.join(nl);
}

function analysisReportSection(analysis: AnalysisConfig, className: string): string {
  const lines = [
    `# ${'═'.repeat(70)}`,
    `# ANALYSIS REPORT: ${className}`,
    `# ${'─'.repeat(70)}`,
  ];

  if (analysis.modelDescription) {
    lines.push(`#`);
    lines.push(`# DESCRIPTION:`);
    analysis.modelDescription.split('\n').forEach((l) => lines.push(`#   ${l}`));
  }
  if (analysis.datasetDescription) {
    lines.push(`#`);
    lines.push(`# DATASET:`);
    analysis.datasetDescription.split('\n').forEach((l) => lines.push(`#   ${l}`));
  }
  if (analysis.inputShape || analysis.outputDescription) {
    lines.push(`#`);
    lines.push(`# I/O:`);
    if (analysis.inputShape)        lines.push(`#   Input : ${analysis.inputShape}`);
    if (analysis.outputDescription) lines.push(`#   Output: ${analysis.outputDescription}`);
  }
  if (analysis.experimentNotes) {
    lines.push(`#`);
    lines.push(`# EXPERIMENT NOTES / HYPOTHESIS:`);
    analysis.experimentNotes.split('\n').forEach((l) => lines.push(`#   ${l}`));
  }
  for (const sec of analysis.customSections) {
    if (!sec.title) continue;
    lines.push(`#`);
    lines.push(`# ${sec.title.toUpperCase()}:`);
    sec.content.split('\n').forEach((l) => lines.push(`#   ${l}`));
  }
  lines.push(`# ${'═'.repeat(70)}`);
  return lines.join(nl);
}

function metricsStubsSection(
  analysis: AnalysisConfig,
  metrics: string[],
  className: string,
): string {
  const fnName = `evaluate_${sanitizeName(className.toLowerCase(), 'model')}`;
  const lines: string[] = [];

  lines.push(`def ${fnName}(model, test_loader, criterion, device='cpu'):`);
  lines.push(`${ind(1)}"""Evaluation stubs for ${className}."""`);
  lines.push(`${ind(1)}model.eval()`);
  lines.push(`${ind(1)}all_preds, all_targets = [], []`);
  lines.push(`${ind(1)}total_loss = 0.0`);
  lines.push('');
  lines.push(`${ind(1)}with torch.no_grad():`);
  lines.push(`${ind(2)}for inputs, targets in test_loader:`);
  lines.push(`${ind(3)}inputs, targets = inputs.to(device), targets.to(device)`);
  lines.push(`${ind(3)}outputs = model(inputs)`);
  lines.push(`${ind(3)}total_loss += criterion(outputs, targets).item()`);
  lines.push(`${ind(3)}preds = outputs.argmax(dim=1) if outputs.dim() > 1 else outputs`);
  lines.push(`${ind(3)}all_preds.extend(preds.cpu().numpy())`);
  lines.push(`${ind(3)}all_targets.extend(targets.cpu().numpy())`);
  lines.push('');
  lines.push(`${ind(1)}import numpy as np`);
  lines.push(`${ind(1)}all_preds   = np.array(all_preds)`);
  lines.push(`${ind(1)}all_targets = np.array(all_targets)`);
  lines.push(`${ind(1)}test_loss   = total_loss / len(test_loader)`);
  lines.push('');

  if (metrics.includes('accuracy')) {
    lines.push(`${ind(1)}# ── Accuracy ─────────────────────────────────────────────────────`);
    lines.push(`${ind(1)}accuracy = (all_preds == all_targets).mean()`);
    lines.push(`${ind(1)}print(f"Test Accuracy: {'{'}accuracy:.4f{'}'}")`);
    lines.push('');
  }

  if (analysis.includeClassificationReport) {
    lines.push(`${ind(1)}# ── Classification Report ────────────────────────────────────────`);
    lines.push(`${ind(1)}try:`);
    lines.push(`${ind(2)}from sklearn.metrics import classification_report`);
    lines.push(`${ind(2)}print(classification_report(all_targets, all_preds))`);
    lines.push(`${ind(1)}except ImportError:`);
    lines.push(`${ind(2)}print("Install scikit-learn: pip install scikit-learn")`);
    lines.push('');
  }

  if (analysis.includeConfusionMatrix) {
    lines.push(`${ind(1)}# ── Confusion Matrix ─────────────────────────────────────────────`);
    lines.push(`${ind(1)}try:`);
    lines.push(`${ind(2)}import matplotlib.pyplot as plt`);
    lines.push(`${ind(2)}from sklearn.metrics import confusion_matrix, ConfusionMatrixDisplay`);
    lines.push(`${ind(2)}cm = confusion_matrix(all_targets, all_preds)`);
    lines.push(`${ind(2)}ConfusionMatrixDisplay(cm).plot()`);
    lines.push(`${ind(2)}plt.title(f"${className} — Confusion Matrix")`);
    lines.push(`${ind(2)}plt.tight_layout()`);
    lines.push(`${ind(2)}plt.savefig("confusion_matrix.png", dpi=150)`);
    lines.push(`${ind(2)}plt.show()`);
    lines.push(`${ind(1)}except ImportError:`);
    lines.push(`${ind(2)}print("Install matplotlib + scikit-learn for confusion matrix")`);
    lines.push('');
  }

  if (analysis.includeROC) {
    lines.push(`${ind(1)}# ── ROC / AUC ────────────────────────────────────────────────────`);
    lines.push(`${ind(1)}try:`);
    lines.push(`${ind(2)}from sklearn.metrics import roc_auc_score`);
    lines.push(`${ind(2)}auc = roc_auc_score(all_targets, all_preds, multi_class='ovr', average='macro')`);
    lines.push(`${ind(2)}print(f"AUC: {'{'}auc:.4f{'}'}")`);
    lines.push(`${ind(1)}except Exception as e:`);
    lines.push(`${ind(2)}print(f"AUC: {'{'}e{'}'}")`);
    lines.push('');
  }

  if (analysis.includeLossCurve) {
    lines.push(`${ind(1)}# ── Loss / Accuracy Curve ────────────────────────────────────────`);
    lines.push(`${ind(1)}# Record train_losses and val_losses during training, then plot:`);
    lines.push(`${ind(1)}# plt.plot(train_losses, label='Train Loss')`);
    lines.push(`${ind(1)}# plt.plot(val_losses,   label='Val Loss')`);
    lines.push(`${ind(1)}# plt.legend(); plt.xlabel('Epoch'); plt.ylabel('Loss')`);
    lines.push(`${ind(1)}# plt.title('${className} — Training Curves')`);
    lines.push(`${ind(1)}# plt.savefig('training_curves.png', dpi=150)`);
    lines.push('');
  }

  lines.push(`${ind(1)}return {'{'}  'loss': test_loss, 'predictions': all_preds  {'}'}`);

  return lines.join(nl);
}

export function generateFullExport(
  pipelines: ArchitecturePipeline[],
  allLayers: Record<string, NeuralLayer>,
  opts: ExportOptions,
): string {
  const timestamp = new Date().toISOString().replace('T', ' ').substring(0, 19);
  const sections: string[] = [];

  // File header
  sections.push([
    `# ${'═'.repeat(70)}`,
    `# Generated by Zeal Neural`,
    `# Date      : ${timestamp}`,
    `# Pipelines : ${pipelines.map((p) => p.name).join(', ')}`,
    `# ${'═'.repeat(70)}`,
  ].join(nl));

  // Imports
  const importLines = [
    'import torch',
    'import torch.nn as nn',
    'import torch.nn.functional as F',
    'from torch.utils.data import DataLoader',
  ];
  if (opts.includeMetricsStubs) {
    importLines.push('import numpy as np');
    importLines.push('# pip install scikit-learn matplotlib  (for metrics stubs)');
  }
  sections.push(importLines.join(nl));

  pipelines.forEach((pipeline, idx) => {
    const activeLayers = pipeline.layerIds
      .map((id) => allLayers[id])
      .filter((l): l is NeuralLayer => !!l && l.isActive);
    if (activeLayers.length === 0) return;

    const className = sanitizeName(
      toPascalCase(pipeline.name) || `Architecture${idx + 1}`,
      `Architecture${idx + 1}`,
    );

    // Model summary comment block
    if (opts.includeModelSummary) {
      sections.push(modelSummaryComment(pipeline, allLayers, className));
    }

    // Analysis report comment block
    if (opts.includeAnalysisReport && pipeline.analysisConfig) {
      sections.push(analysisReportSection(pipeline.analysisConfig, className));
    }

    // Architecture class
    if (opts.includeArchitectureCode) {
      const classBody = pipelineToClass(pipeline, allLayers, idx);
      if (classBody) {
        sections.push(classBody);
        const regCmt = regularisationComment(activeLayers);
        if (regCmt) sections.push(regCmt);
      }
    }

    // Training loop
    if (opts.includeTrainingLoop) {
      sections.push(trainingLoop(pipeline, className));
    }

    // Metrics / evaluation stubs
    if (opts.includeMetricsStubs && pipeline.analysisConfig) {
      sections.push(metricsStubsSection(
        pipeline.analysisConfig,
        pipeline.globalParams.metrics,
        className,
      ));
    }
  });

  // Validate helper
  if (opts.includeTrainingLoop) {
    sections.push(validateFn());
  }

  // __main__ block
  const firstPipeline = pipelines[0];
  if (firstPipeline && opts.includeArchitectureCode) {
    const firstName = sanitizeName(
      toPascalCase(firstPipeline.name) || 'Architecture1',
      'Architecture1',
    );
    const firstActiveLayer = firstPipeline.layerIds
      .map((id) => allLayers[id])
      .find((l): l is NeuralLayer => !!l?.isActive);

    sections.push([
      `if __name__ == '__main__':`,
      `${ind(1)}model = ${firstName}()`,
      `${ind(1)}print(model)`,
      `${ind(1)}total = sum(p.numel() for p in model.parameters() if p.requires_grad)`,
      `${ind(1)}print(f"Trainable parameters: {'{'}total:,{'}'}")`,
      `${ind(1)}`,
      `${ind(1)}batch_size    = ${firstPipeline.globalParams.batchSize}`,
      `${ind(1)}in_features   = ${firstActiveLayer?.inputFeatures ?? firstActiveLayer?.neurons ?? 128}`,
      `${ind(1)}x = torch.randn(batch_size, in_features)`,
      `${ind(1)}out = model(x)`,
      `${ind(1)}print(f"Input : {'{'}x.shape{'}'}")`,
      `${ind(1)}print(f"Output: {'{'}out.shape{'}'}")`,
    ].join(nl));
  }

  return sections.join(nl + nl) + nl;
}
