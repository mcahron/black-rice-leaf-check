// Rear camera access and mapping of the on-screen square guide to camera pixels.

export class Camera {
  constructor(video) {
    this.video = video;
    this.stream = null;
  }

  async start() {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      const err = new Error('This browser cannot open the camera here. The app must be opened over HTTPS (or localhost).');
      err.name = 'NoMediaDevices';
      throw err;
    }
    this.stop();
    this.stream = await navigator.mediaDevices.getUserMedia({
      audio: false,
      video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } },
    });
    this.video.srcObject = this.stream;
    await this.video.play();
    if (!this.video.videoWidth) {
      await new Promise(res => this.video.addEventListener('loadedmetadata', res, { once: true }));
    }
  }

  stop() {
    if (this.stream) this.stream.getTracks().forEach(t => t.stop());
    this.stream = null;
    this.video.srcObject = null;
  }

  get ready() {
    return !!this.stream && this.video.readyState >= 2 && this.video.videoWidth > 0;
  }

  /** True when a stream was started but its track has ended (e.g. after the phone locked). */
  get ended() {
    const tr = this.stream && this.stream.getVideoTracks()[0];
    return !!tr && tr.readyState === 'ended';
  }

  settings() {
    const track = this.stream && this.stream.getVideoTracks()[0];
    const s = track && track.getSettings ? track.getSettings() : {};
    return { width: s.width || this.video.videoWidth, height: s.height || this.video.videoHeight, frameRate: s.frameRate || null, facingMode: s.facingMode || null };
  }

  /**
   * The guide's square in camera-image pixel coordinates. The preview uses
   * object-fit: cover, so we undo that scaling and centring here. The browser
   * already delivers frames in display orientation.
   */
  guideRect(guideEl) {
    const v = this.video;
    const vr = v.getBoundingClientRect();
    const gr = guideEl.getBoundingClientRect();
    const vw = v.videoWidth, vh = v.videoHeight;
    const scale = Math.max(vr.width / vw, vr.height / vh);
    const ox = vr.left + (vr.width - vw * scale) / 2;
    const oy = vr.top + (vr.height - vh * scale) / 2;
    // Guide border is drawn inside the box; use the inner area.
    const border = parseFloat(getComputedStyle(guideEl).borderLeftWidth) || 0;
    let s = (gr.width - 2 * border) / scale;
    let sx = (gr.left + border - ox) / scale;
    let sy = (gr.top + border - oy) / scale;
    s = Math.min(s, vw, vh);
    sx = Math.max(0, Math.min(vw - s, sx));
    sy = Math.max(0, Math.min(vh - s, sy));
    return { sx, sy, s };
  }

  /** Draw the guided region into the square canvas and return its pixels. */
  grab(guideEl, canvas) {
    const { sx, sy, s } = this.guideRect(guideEl);
    return drawSquare(this.video, sx, sy, s, canvas);
  }
}

// Largest side read at full detail before the exact area resize. Bigger
// crops are first scaled down by the browser (keeps memory low on phones).
const MAX_READ = 2048;
let work = null;

export function drawSquare(source, sx, sy, s, canvas) {
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  const out = canvas.width;
  const n = Math.max(out, Math.min(MAX_READ, Math.round(s)));
  try {
    if (!work) work = document.createElement('canvas');
    if (work.width !== n) { work.width = n; work.height = n; }
    const wctx = work.getContext('2d', { willReadFrequently: true });
    wctx.imageSmoothingEnabled = true;
    wctx.imageSmoothingQuality = 'high';
    wctx.drawImage(source, sx, sy, s, s, 0, 0, n, n);
    const src = wctx.getImageData(0, 0, n, n);
    const img = ctx.createImageData(out, out);
    areaResize(src.data, n, img.data, out);
    ctx.putImageData(img, 0, 0);
  } catch (e) {
    // Fallback: plain browser resize.
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(source, sx, sy, s, s, 0, 0, out, out);
  }
  return { imageData: ctx.getImageData(0, 0, out, out), rect: { sx, sy, s } };
}

/**
 * Exact area-average resize of a square RGBA image (n x n -> m x m), the same
 * as tf.image.resize(method="area") used to make the training crops.
 */
function areaResize(src, n, dst, m) {
  const scale = n / m;
  // Per output index: list of [sourceIndex, weight].
  const taps = [];
  for (let o = 0; o < m; o++) {
    const a = o * scale, b = a + scale, list = [];
    for (let i = Math.floor(a); i < Math.min(n, Math.ceil(b)); i++) {
      const w = Math.min(b, i + 1) - Math.max(a, i);
      if (w > 1e-9) list.push(i, w / scale);
    }
    taps.push(list);
  }
  const tmp = new Float32Array(n * m * 3);          // horizontal pass: n rows x m cols
  for (let y = 0; y < n; y++) {
    const row = y * n * 4;
    for (let o = 0; o < m; o++) {
      const t = taps[o]; let r = 0, g = 0, bl = 0;
      for (let k = 0; k < t.length; k += 2) {
        const p = row + t[k] * 4, w = t[k + 1];
        r += src[p] * w; g += src[p + 1] * w; bl += src[p + 2] * w;
      }
      const q = (y * m + o) * 3;
      tmp[q] = r; tmp[q + 1] = g; tmp[q + 2] = bl;
    }
  }
  for (let o = 0; o < m; o++) {                      // vertical pass
    const t = taps[o];
    for (let x = 0; x < m; x++) {
      let r = 0, g = 0, bl = 0;
      for (let k = 0; k < t.length; k += 2) {
        const q = (t[k] * m + x) * 3, w = t[k + 1];
        r += tmp[q] * w; g += tmp[q + 1] * w; bl += tmp[q + 2] * w;
      }
      const d = (o * m + x) * 4;
      dst[d] = Math.round(r); dst[d + 1] = Math.round(g); dst[d + 2] = Math.round(bl); dst[d + 3] = 255;
    }
  }
}

/** Saved image (gallery): largest centred square. */
export async function grabFromFile(file, canvas) {
  const bmp = await decodeImage(file);
  const s = Math.min(bmp.width, bmp.height);
  // Whole-pixel offsets, as in the training crop.
  const out = drawSquare(bmp.drawSource || bmp, Math.floor((bmp.width - s) / 2), Math.floor((bmp.height - s) / 2), s, canvas);
  out.sourceSize = { width: bmp.width, height: bmp.height };
  bmp.close && bmp.close();
  return out;
}

/**
 * Decode a picture file upright (EXIF applied). Older Safari rejects the
 * imageOrientation option; there the <img> path is used, because <img> always
 * turns phone photos upright, while a plain createImageBitmap may not.
 */
async function decodeImage(file) {
  if (typeof createImageBitmap === 'function') {
    try { return await createImageBitmap(file, { imageOrientation: 'from-image' }); } catch { /* try next */ }
  }
  try {
    return await decodeWithImg(file);
  } catch {
    if (typeof createImageBitmap === 'function') {
      try { return await createImageBitmap(file); } catch { /* fall through */ }
    }
    const e = new Error('This picture could not be opened.');
    e.name = 'BadImage';
    throw e;
  }
}

async function decodeWithImg(file) {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.decoding = 'async';
    img.src = url;
    await img.decode();
    if (!img.naturalWidth) throw new Error('empty');
    return { width: img.naturalWidth, height: img.naturalHeight, drawSource: img, close: null };
  } finally {
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}
