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

export function drawSquare(source, sx, sy, s, canvas) {
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(source, sx, sy, s, s, 0, 0, canvas.width, canvas.height);
  return { imageData: ctx.getImageData(0, 0, canvas.width, canvas.height), rect: { sx, sy, s } };
}

/** Saved image (gallery): largest centred square. */
export async function grabFromFile(file, canvas) {
  const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' }).catch(() => createImageBitmap(file));
  const s = Math.min(bmp.width, bmp.height);
  const out = drawSquare(bmp, (bmp.width - s) / 2, (bmp.height - s) / 2, s, canvas);
  out.sourceSize = { width: bmp.width, height: bmp.height };
  bmp.close && bmp.close();
  return out;
}
