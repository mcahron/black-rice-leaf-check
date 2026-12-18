// Shared input preparation. Every model gets exactly the same pixels and the
// same transformation, so switching models changes only the model.

import { QUALITY_LIMITS } from './config.js';

/**
 * Convert a 224x224 RGBA ImageData into the model input and simple quality stats.
 * MobileNetV2 preprocessing: x / 127.5 - 1  (range -1..1).
 * @param {ImageData} img
 * @param {'NHWC'|'NCHW'} layout
 */
export function prepareInput(img, layout = 'NHWC') {
  const { data, width: w, height: h } = img;
  const n = w * h;
  const input = new Float32Array(n * 3);
  const gray = new Float32Array(n);
  let sum = 0, sumSq = 0;
  for (let i = 0; i < n; i++) {
    const r = data[i * 4], g = data[i * 4 + 1], b = data[i * 4 + 2];
    if (layout === 'NCHW') {
      input[i] = r / 127.5 - 1;
      input[n + i] = g / 127.5 - 1;
      input[2 * n + i] = b / 127.5 - 1;
    } else {
      input[i * 3] = r / 127.5 - 1;
      input[i * 3 + 1] = g / 127.5 - 1;
      input[i * 3 + 2] = b / 127.5 - 1;
    }
    const y = 0.299 * r + 0.587 * g + 0.114 * b;
    gray[i] = y; sum += y; sumSq += y * y;
  }
  const mean = sum / n;
  const std = Math.sqrt(Math.max(0, sumSq / n - mean * mean));

  // Variance of the 4-neighbour Laplacian as a rough sharpness measure.
  let ls = 0, lsq = 0, c = 0;
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const i = y * w + x;
      const l = 4 * gray[i] - gray[i - 1] - gray[i + 1] - gray[i - w] - gray[i + w];
      ls += l; lsq += l * l; c++;
    }
  }
  const lm = ls / c;
  const sharpness = lsq / c - lm * lm;
  return { input, quality: { mean, std, sharpness } };
}

/** Returns a short reason if the crop breaks a predefined quality rule, else null. */
export function qualityIssue(q, limits = QUALITY_LIMITS) {
  if (q.mean < limits.minMean) return 'Image too dark';
  if (q.mean > limits.maxMean) return 'Image too bright';
  if (q.std < limits.minStd) return 'No visible leaf detail';
  if (q.sharpness < limits.minSharpness) return 'Image too blurry';
  return null;
}

export function argmax(arr) {
  let k = 0;
  for (let i = 1; i < arr.length; i++) if (arr[i] > arr[k]) k = i;
  return k;
}

export function softmax(logits) {
  const m = Math.max(...logits);
  const e = logits.map(v => Math.exp(v - m));
  const s = e.reduce((a, b) => a + b, 0);
  return e.map(v => v / s);
}

/**
 * Display decision rules (identical for every model).
 * threshold === null means no validated threshold exists yet: labels are withheld.
 */
export function decide(scores, threshold, issue) {
  const idx = argmax(scores);
  const top = scores[idx];
  let status;
  if (issue) status = 'unusable';
  else if (threshold === null || threshold === undefined) status = 'uncertain';
  else status = top >= threshold ? 'accepted' : 'uncertain';
  return { idx, top, status };
}
