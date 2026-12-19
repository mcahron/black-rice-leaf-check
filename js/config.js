// Fixed application settings. Values marked GUESS must be finalized during
// feasibility checks and then held constant for the paired phone tests.

export const APP_VERSION = '0.5.0';

// LiteRT.js (Google's LiteRT runtime for the web). Pinned version.
// Docs: https://developers.google.com/edge/litert/web/get_started
// It is only fetched when a real .tflite model is selected; the service worker
// then keeps a copy so later use works offline.
export const LITERT_VERSION = '2.5.0';
export const LITERT_MODULE_URL = `https://cdn.jsdelivr.net/npm/@litertjs/core@${LITERT_VERSION}/+esm`;
export const LITERT_WASM_URL = `https://cdn.jsdelivr.net/npm/@litertjs/core@${LITERT_VERSION}/wasm/`;

// Model input preparation (Chapter 3): 224 x 224 RGB, pixels mapped to [-1, 1].
export const INPUT_SIZE = 224;

// Live mode: time between the start of one analysis and the next. GUESS.
export const DEFAULT_LIVE_INTERVAL_MS = 500;

// A gap between completed live predictions longer than this counts as a stall. GUESS.
export const STALL_MS = 2000;

// Frame-quality rules applied to the 224 x 224 crop. GUESS, deliberately lenient.
// mean/std are luminance (0-255); sharpness is the variance of the Laplacian.
export const QUALITY_LIMITS = {
  minMean: 20,      // darker than this: "too dark"
  maxMean: 240,     // brighter than this: "too bright"
  minStd: 6,        // flatter than this: "no visible detail"
  minSharpness: 12, // lower than this: "too blurry"
};

// Shown when the score is below the threshold or the image fails the quality
// rules. Chapter 3 will be updated later to match this wording.
export const UNCERTAIN_MESSAGE = 'Uncertain result\u2014retake the photo or ask your local agriculture office.';
