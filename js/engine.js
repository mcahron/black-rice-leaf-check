// Model engines. Only one model is loaded at a time.
//  - "placeholder": fake scores for building and testing the app before training.
//  - "float32" / "int8": a .tflite file run on the phone by LiteRT.js.
//    LiteRT.js accepts only float32 or int32 model inputs and outputs, so the
//    int8 model must be exported with float32 input/output tensors.

import { LITERT_MODULE_URL, LITERT_WASM_URL, INPUT_SIZE } from './config.js';
import { softmax } from './preprocess.js';

let litertPromise = null;
function getLiteRt() {
  if (!litertPromise) {
    litertPromise = (async () => {
      const m = await import(LITERT_MODULE_URL);
      await m.loadLiteRt(LITERT_WASM_URL);
      return m;
    })();
    litertPromise.catch(() => { litertPromise = null; });
  }
  return litertPromise;
}

export async function loadEngine(modelCfg, numClasses) {
  const engine = modelCfg.format === 'placeholder'
    ? new PlaceholderEngine(modelCfg, numClasses)
    : new LiteRtEngine(modelCfg, numClasses);
  await engine.load();
  return engine;
}

class PlaceholderEngine {
  constructor(cfg, k) { this.cfg = cfg; this.k = k; this.layout = 'NHWC'; this.runtime = 'placeholder (no real model)'; }
  async load() { await new Promise(r => setTimeout(r, 120)); }

  // Deterministic fake scores derived from coarse image statistics, so the same
  // crop always gives the same output. NOT a classifier.
  async predict(input) {
    const t0 = performance.now();
    const n = input.length / 3;
    const f = [0, 0, 0, 0];
    for (let i = 0; i < n; i += 7) {
      const r = input[i * 3], g = input[i * 3 + 1], b = input[i * 3 + 2];
      f[0] += r; f[1] += g; f[2] += b; f[3] += Math.abs(g - r);
    }
    const m = Math.ceil(n / 7);
    for (let j = 0; j < 4; j++) f[j] /= m;
    const seed = this.cfg.placeholderSeed || 1;
    const logits = [];
    for (let c = 0; c < this.k; c++) {
      const w = [Math.sin(c * 1.7 + seed), Math.cos(c * 2.3 + seed), Math.sin(c * 0.9 + 2 * seed), Math.cos(c * 1.1 + 3 * seed)];
      const z = w[0] * f[0] + w[1] * f[1] + w[2] * f[2] + 3 * w[3] * f[3];
      logits.push(6 * Math.sin(9 * z + c));
    }
    const scores = softmax(logits);
    await new Promise(r => setTimeout(r, 15));
    return { scores, inferenceMs: performance.now() - t0 };
  }
  release() {}
}

class LiteRtEngine {
  constructor(cfg, k) {
    this.cfg = cfg; this.k = k; this.model = null; this.lrt = null;
    this.inputShape = [1, INPUT_SIZE, INPUT_SIZE, 3]; this.layout = 'NHWC';
    this.runtime = `LiteRT.js, ${cfg.accelerator || 'wasm'}`;
  }

  async load() {
    if (!this.cfg.file) throw new Error(`Model "${this.cfg.id}" has no file.`);
    this.lrt = await getLiteRt();
    // Fetch the bytes ourselves so a missing file gives a readable error
    // instead of LiteRT's "Failed to load model from buffer".
    let res;
    try { res = await fetch(this.cfg.file); }
    catch (e) { throw new Error(`Model file could not be downloaded (${e.message}). Reload the app while online.`); }
    if (!res.ok) throw new Error(`Model file not found (HTTP ${res.status}). Reload the app while online.`);
    const bytes = new Uint8Array(await res.arrayBuffer());
    this.model = await this.lrt.loadAndCompile(bytes, { accelerator: this.cfg.accelerator || 'wasm' });
    const details = typeof this.model.getInputDetails === 'function' ? this.model.getInputDetails() : null;
    const d = details && details[0];
    // A dynamic batch dimension (-1) is fixed to 1: one image per call.
    if (d && d.shape) this.inputShape = Array.from(d.shape, v => (v < 0 ? 1 : v));
    if (d && d.dtype && !/float32/i.test(String(d.dtype))) {
      throw new Error(`Model input type is ${d.dtype}. LiteRT.js needs float32 input; export the int8 model with float32 input/output.`);
    }
    this.layout = (this.inputShape[1] === 3 && this.inputShape[3] !== 3) ? 'NCHW' : 'NHWC';
  }

  async predict(input) {
    const t0 = performance.now();
    const tensor = new this.lrt.Tensor(input, this.inputShape);
    let outputs;
    try {
      outputs = await this.model.run(tensor);
    } finally {
      if (tensor.delete) tensor.delete();
    }
    const list = Array.isArray(outputs) ? outputs : Object.values(outputs);
    const data = await list[0].data();
    list.forEach(o => o && o.delete && o.delete());
    const inferenceMs = performance.now() - t0;
    let scores = Array.from(data).slice(0, this.k);
    const sum = scores.reduce((a, b) => a + b, 0);
    // The trained model ends in softmax; this only guards against a logits export.
    if (scores.some(v => v < 0) || Math.abs(sum - 1) > 0.01) scores = softmax(scores);
    return { scores, inferenceMs };
  }

  release() {
    if (this.model && this.model.delete) this.model.delete();
    this.model = null;
  }
}
