import { APP_VERSION, DEFAULT_LIVE_INTERVAL_MS, STALL_MS, UNCERTAIN_MESSAGE, INPUT_SIZE, LITERT_VERSION } from './config.js';
import { Camera, grabFromFile } from './camera.js';
import { prepareInput, qualityIssue, decide } from './preprocess.js';
import { loadEngine } from './engine.js';
import { RECOMMENDATIONS, RECOMMENDATIONS_STATUS, UNCERTAIN_EXPLANATION, SCORE_NOTE } from './recommendations.js';
import * as store from './store.js';

const $ = id => document.getElementById(id);
const els = {
  video: $('video'), guide: $('guide'), mainBtn: $('mainBtn'), modelName: $('modelName'),
  liveResult: $('liveResult'), liveStats: $('liveStats'), camMsg: $('camMsg'), camMsgText: $('camMsgText'),
  canvas: $('workCanvas'), fileInput: $('fileInput'), toast: $('toast'), logCount: $('logCount'),
};

const state = {
  cfg: null,
  model: null,          // selected model config
  engine: null,
  mode: 'capture',
  busy: false,
  live: null,           // live session info while running
  lastLive: null,       // last completed live result (for pause -> view guidance)
  current: null,        // result shown on the result sheet
  installPrompt: null,
};

const camera = new Camera(els.video);

// ---------- settings ----------
const SETTINGS_KEY = 'brl-settings';
const settings = Object.assign({ deviceLabel: '', tester: '', session: '', liveIntervalMs: DEFAULT_LIVE_INTERVAL_MS, logLiveFrames: false, modelId: null },
  JSON.parse(localStorage.getItem(SETTINGS_KEY) || '{}'));
const saveSettings = () => localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));

const isStandalone = () => window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
const isIOS = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

// ---------- records ----------
function baseRecord(type, extra = {}) {
  const m = state.model || {};
  return Object.assign({
    id: store.newId(type === 'capture' || type === 'paired' || type === 'file' || type === 'live_frame' ? 'T' : 'E'),
    type, timestamp: new Date().toISOString(), appVersion: APP_VERSION,
    deviceLabel: settings.deviceLabel, tester: settings.tester, session: settings.session,
    online: navigator.onLine, standalone: isStandalone(), mode: state.mode,
    modelId: m.id || null, modelCondition: m.condition || null, modelFormat: m.format || null, modelSeed: m.seed ?? null,
    threshold: m.threshold ?? null, userAgent: navigator.userAgent,
  }, extra);
}

async function log(rec) {
  try { await store.addRecord(rec); refreshLogCount(); }
  catch (e) { console.error('log failed', e); toast('Could not save research record: ' + e.message); }
  return rec;
}

async function refreshLogCount() {
  try { els.logCount.textContent = `Log (${await store.countRecords()})`; } catch { /* ignore */ }
}

// ---------- UI helpers ----------
let toastTimer = null;
function toast(msg, ms = 2600) {
  els.toast.textContent = msg; els.toast.hidden = false;
  clearTimeout(toastTimer); toastTimer = setTimeout(() => { els.toast.hidden = true; }, ms);
}
function openSheet(id) { $(id).hidden = false; }
function closeSheet(id) { $(id).hidden = true; }
document.addEventListener('click', e => {
  const close = e.target.closest('[data-close]');
  if (close) closeSheet(close.closest('.sheet').id);
  else if (e.target.classList.contains('sheet')) closeSheet(e.target.id);
  const open = e.target.closest('[data-open]');
  if (open) { closeSheet('menuSheet'); onOpen(open.dataset.open); openSheet(open.dataset.open); }
});
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pct = v => (v * 100).toFixed(1) + '%';
const nextFrame = () => new Promise(r => requestAnimationFrame(() => r()));

// ---------- camera ----------
async function startCamera() {
  els.camMsg.hidden = true;
  const t0 = performance.now();
  try {
    await camera.start();
    return { ok: true, ms: performance.now() - t0 };
  } catch (e) {
    let msg;
    if (e.name === 'NotAllowedError' || e.name === 'SecurityError') {
      msg = isIOS()
        ? 'Camera access was blocked. On iPhone open Settings > Safari > Camera (or the app\u2019s site settings) and choose Allow, then tap Try again.'
        : 'Camera access was blocked. Tap the lock or settings icon next to the address, allow Camera, then tap Try again.';
    } else if (e.name === 'NotFoundError' || e.name === 'OverconstrainedError') {
      msg = 'No usable camera was found on this device.';
    } else {
      msg = e.message || 'The camera could not be started.';
    }
    els.camMsgText.textContent = msg + ' You can still analyse a saved image with the Image button.';
    els.camMsg.hidden = false;
    log(baseRecord('camera_error', { success: false, error: `${e.name}: ${e.message}` }));
    return { ok: false, ms: performance.now() - t0, error: e };
  }
}
$('camRetryBtn').addEventListener('click', async () => {
  const r = await startCamera();
  log(baseRecord('permission_recovery', { success: r.ok, details: { ms: Math.round(r.ms) } }));
});

// ---------- models ----------
async function selectModel(id, reason) {
  const target = state.cfg.models.find(m => m.id === id) || state.cfg.models[0];
  const from = state.model ? state.model.id : null;
  if (state.live) await stopLive('model switch');
  const t0 = performance.now();
  els.mainBtn.disabled = true;
  els.modelName.textContent = `${target.label} (loading…)`;
  if (state.engine) { state.engine.release(); state.engine = null; }
  state.model = target;
  try {
    state.engine = await loadEngine(target, state.cfg.classOrder.length);
    const ms = performance.now() - t0;
    els.modelName.textContent = target.label;
    settings.modelId = target.id; saveSettings();
    if (reason === 'switch') log(baseRecord('model_switch', { success: true, details: { from, to: target.id, loadMs: Math.round(ms) } }));
    return { ok: true, ms };
  } catch (e) {
    console.error(e);
    els.modelName.textContent = `${target.label} (failed to load)`;
    toast('Model could not be loaded: ' + e.message, 5000);
    log(baseRecord(reason === 'switch' ? 'model_switch' : 'model_load', { success: false, error: e.message, details: { from, to: target.id } }));
    state.engine = null;
    return { ok: false, ms: performance.now() - t0, error: e };
  } finally {
    els.mainBtn.disabled = false;
  }
}

function renderModelList() {
  const list = $('modelList');
  list.innerHTML = '';
  for (const m of state.cfg.models) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'list-item' + (state.model && m.id === state.model.id ? ' selected' : '');
    const thr = m.threshold === null || m.threshold === undefined ? 'no validated threshold' : `threshold ${m.threshold}`;
    b.innerHTML = `${esc(m.label)}<small>${esc(thr)}</small>`;
    b.addEventListener('click', async () => {
      closeSheet('modelSheet');
      if (state.model && m.id === state.model.id) return;
      const r = await selectModel(m.id, 'switch');
      if (r.ok) toast(`Now using ${m.label}`);
    });
    list.appendChild(b);
  }
}
$('modelBtn').addEventListener('click', () => { renderModelList(); openSheet('modelSheet'); });

// ---------- classification ----------
/** Run the selected model on a prepared 224x224 crop. */
async function classify(imageData) {
  if (!state.engine) throw new Error('No model is loaded.');
  const { input, quality } = prepareInput(imageData, state.engine.layout);
  const issue = qualityIssue(quality);
  let scores = null, inferenceMs = null;
  // The model still runs on an unusable frame so the research log keeps its
  // top prediction; the display shows only the uncertain message.
  const out = await state.engine.predict(input);
  scores = out.scores; inferenceMs = out.inferenceMs;
  const d = decide(scores, state.model.threshold, issue);
  return { scores, inferenceMs, quality, issue, ...d, className: state.cfg.classOrder[d.idx] };
}

function resultFields(r) {
  return {
    predictedIndex: r.idx, predictedClass: r.className, topScore: Number(r.top.toFixed(6)), scores: r.scores.map(v => Number(v.toFixed(6))),
    status: r.status, displayedMessage: r.status === 'accepted' ? r.className : UNCERTAIN_MESSAGE,
    qualityMean: Number(r.quality.mean.toFixed(2)), qualityStd: Number(r.quality.std.toFixed(2)),
    qualitySharpness: Number(r.quality.sharpness.toFixed(2)), qualityIssue: r.issue,
    inferenceMs: Number(r.inferenceMs.toFixed(2)),
  };
}

const canvasBlob = (canvas) => new Promise(res => canvas.toBlob(res, 'image/png'));

async function captureAndClassify(source, file) {
  if (state.busy) return;
  if (!state.engine) { toast('No model loaded.'); return; }
  state.busy = true;
  const tAccept = performance.now();
  const type = source === 'file' ? 'file' : 'capture';
  try {
    let grabbed;
    if (source === 'file') grabbed = await grabFromFile(file, els.canvas);
    else {
      if (!camera.ready) throw new Error('Camera is not ready.');
      grabbed = camera.grab(els.guide, els.canvas);
    }
    const imageData = grabbed.imageData;
    const blob = await canvasBlob(els.canvas);
    const inputId = store.newId('IMG');
    await store.putInput(inputId, blob);
    const r = await classify(imageData);
    const rec = baseRecord(type, { inputId, ...resultFields(r), success: true,
      details: { crop: roundRect(grabbed.rect), camera: source === 'file' ? grabbed.sourceSize : camera.settings(), runtime: state.engine.runtime } });
    state.current = { inputId, imageData, blob, primary: { rec, r, model: state.model }, paired: null };
    renderResult();
    openSheet('resultSheet');
    await nextFrame();
    rec.endToEndMs = Number((performance.now() - tAccept).toFixed(2));
    await log(rec);
  } catch (e) {
    console.error(e);
    toast('Classification failed: ' + e.message, 4500);
    log(baseRecord(type, { success: false, error: e.message }));
  } finally {
    state.busy = false;
  }
}

const roundRect = r => r && ({ sx: Math.round(r.sx), sy: Math.round(r.sy), s: Math.round(r.s) });

/** Run the other model of the pair on exactly the same saved crop. */
async function runPaired() {
  const cur = state.current;
  if (!cur || state.busy) return;
  const m = state.model;
  const partner = state.cfg.models.find(x => x.id !== m.id && x.condition !== m.condition && x.format === m.format && x.seed === m.seed)
    || state.cfg.models.find(x => x.id !== m.id && x.condition !== m.condition);
  if (!partner) { toast('No paired model is configured.'); return; }
  state.busy = true;
  try {
    const sw = await selectModel(partner.id, 'switch');
    if (!sw.ok) return;
    const tAccept = performance.now();
    const r = await classify(cur.imageData);
    const rec = baseRecord('paired', { inputId: cur.inputId, pairedWith: cur.primary.rec.id, ...resultFields(r), success: true,
      details: { runtime: state.engine.runtime } });
    cur.paired = { rec, r, model: state.model };
    renderResult();
    await nextFrame();
    rec.endToEndMs = Number((performance.now() - tAccept).toFixed(2));
    await log(rec);
  } catch (e) {
    toast('Paired run failed: ' + e.message, 4500);
    log(baseRecord('paired', { success: false, error: e.message, inputId: cur.inputId }));
  } finally {
    state.busy = false;
  }
}

function resultBlock(entry, heading) {
  const { r, model } = entry;
  const accepted = r.status === 'accepted';
  const top3 = r.scores.map((v, i) => [i, v]).sort((a, b) => b[1] - a[1]).slice(0, 3);
  const rec = RECOMMENDATIONS[r.className];
  const thr = model.threshold === null || model.threshold === undefined ? 'none validated yet' : model.threshold;
  return `
    ${heading ? `<h3>${esc(heading)}</h3>` : ''}
    <p class="result-class ${accepted ? '' : 'uncertain'}">${esc(accepted ? r.className : UNCERTAIN_MESSAGE)}</p>
    <div class="result-meta">
      ${accepted ? `Model score: <b>${pct(r.top)}</b><br>` : ''}
      Model: ${esc(model.label)} (<code>${esc(model.id)}</code>)<br>
      Threshold: ${esc(thr)} \u00b7 Inference ${r.inferenceMs.toFixed(1)} ms
    </div>
    ${accepted ? `
      <div class="rec">
        <dl>
          <dt>Cause</dt><dd>${esc(rec.pathogen)}</dd>
          <dt>Visible symptoms</dt><dd>${esc(rec.symptoms)}</dd>
          <dt>Favourable conditions</dt><dd>${esc(rec.conditions)}</dd>
          <dt>Management guidance</dt><dd>${esc(rec.management)}</dd>
        </dl>
        ${rec.source ? `<p class="rec-source">Source: ${esc(rec.source)}</p>` : ''}
        <p class="rec-note">${esc(RECOMMENDATIONS_STATUS)}</p>
      </div>
      <p class="muted">${esc(SCORE_NOTE)}</p>`
    : `<div class="note">${r.issue ? `<b>${esc(r.issue)}.</b> ` : ''}${esc(UNCERTAIN_EXPLANATION)}</div>`}
    <details class="research"><summary>Research view (all scores)</summary>
      <div class="bars">${r.scores.map((v, i) => `
        <div class="bar"><span>${esc(state.cfg.classOrder[i])}${i === r.idx ? ' \u2190 top' : ''}</span><span class="val">${pct(v)}</span>
        <div class="track"><div class="fill" style="width:${(v * 100).toFixed(1)}%"></div></div></div>`).join('')}
      </div>
      <p>Top 3: ${top3.map(([i, v]) => `${esc(state.cfg.classOrder[i])} ${pct(v)}`).join(', ')}<br>
      Quality: brightness ${r.quality.mean.toFixed(0)}, contrast ${r.quality.std.toFixed(1)}, sharpness ${r.quality.sharpness.toFixed(0)}<br>
      Record: <code>${esc(entry.rec.id)}</code></p>
    </details>`;
}

function renderResult() {
  const cur = state.current;
  if (!cur) return;
  const url = URL.createObjectURL(cur.blob);
  const opts = ['<option value="">Not recorded</option>'].concat(state.cfg.classOrder.map(c => `<option>${esc(c)}</option>`)).join('');
  $('resultBody').innerHTML = `
    <div class="result-head">
      <img src="${url}" alt="Analysed leaf area">
      <div><div class="muted">Analysed area (224 \u00d7 224)</div><div class="muted"><code>${esc(cur.inputId)}</code></div></div>
    </div>
    ${resultBlock(cur.primary, cur.paired ? 'First model' : '')}
    ${cur.paired ? `<div class="pair">${resultBlock(cur.paired, 'Other model, same image')}</div>` : ''}
    <label class="field">Reference label (researcher, optional)
      <select id="refLabel">${opts}</select></label>
    <div class="btn-row">
      <button type="button" class="btn" id="closeResultBtn">${state.mode === 'live' ? 'Back to live' : 'Retake'}</button>
      ${cur.paired ? '' : '<button type="button" class="btn secondary" id="pairBtn">Run the other model on this image</button>'}
      <button type="button" class="btn secondary" id="saveImgBtn">Save image</button>
    </div>`;
  const ref = $('refLabel');
  ref.value = cur.referenceLabel || '';
  ref.addEventListener('change', async () => {
    cur.referenceLabel = ref.value;
    const ids = [cur.primary.rec.id].concat(cur.paired ? [cur.paired.rec.id] : []);
    for (const id of ids) await store.updateRecord(id, { referenceLabel: ref.value || null });
    toast('Reference label saved');
  });
  $('closeResultBtn').addEventListener('click', () => closeSheet('resultSheet'));
  const pb = $('pairBtn'); if (pb) pb.addEventListener('click', runPaired);
  $('saveImgBtn').addEventListener('click', () => store.saveFile(`${cur.inputId}.png`, 'image/png', cur.blob));
}

// ---------- live mode ----------
function renderLiveResult(r) {
  const accepted = r.status === 'accepted';
  els.liveResult.hidden = false;
  els.liveResult.className = 'live-result' + (accepted ? '' : ' uncertain');
  els.liveResult.innerHTML = accepted
    ? `<div class="cls">${esc(r.className)}</div><div class="sub">Model score ${pct(r.top)} \u00b7 pause to read guidance</div>`
    : `<div class="cls">${esc(UNCERTAIN_MESSAGE)}</div>${r.issue ? `<div class="sub">${esc(r.issue)}</div>` : ''}`;
}

function renderLiveStats() {
  const L = state.live;
  if (!L) { els.liveStats.hidden = true; return; }
  const secs = (performance.now() - L.t0) / 1000;
  const fps = L.completed / Math.max(secs, 0.001);
  els.liveStats.hidden = false;
  els.liveStats.textContent = `${L.completed} done \u00b7 ${fps.toFixed(2)}/s \u00b7 last ${L.lastE2E ? L.lastE2E.toFixed(0) : '-'} ms`;
}

async function liveTick() {
  const L = state.live;
  if (!L || L.stopped) return;
  const started = performance.now();
  if (!state.busy && camera.ready && state.engine) {
    state.busy = true;
    try {
      const g = camera.grab(els.guide, els.canvas);
      const r = await classify(g.imageData);
      renderLiveResult(r);
      await nextFrame();
      const now = performance.now();
      const e2e = now - started;
      const gap = now - (L.lastDone || L.t0);
      L.maxGap = Math.max(L.maxGap, gap);
      if (gap > STALL_MS) L.stalls++;
      L.lastDone = now; L.lastE2E = e2e; L.completed++; L.e2eSum += e2e; L.infSum += r.inferenceMs;
      L[r.status] = (L[r.status] || 0) + 1;
      state.lastLive = { r, imageData: g.imageData, rect: g.rect };
      if (settings.logLiveFrames) {
        log(baseRecord('live_frame', { ...resultFields(r), endToEndMs: Number(e2e.toFixed(2)), success: true, details: { liveSession: L.id } }));
      }
    } catch (e) {
      L.errors++; L.lastError = e.message;
    } finally {
      state.busy = false;
    }
    renderLiveStats();
  }
  const wait = Math.max(0, settings.liveIntervalMs - (performance.now() - started));
  L.timer = setTimeout(liveTick, wait);
}

function startLive() {
  if (!state.engine) { toast('No model loaded.'); return; }
  if (!camera.ready) { toast('Camera is not ready.'); return; }
  state.live = { id: store.newId('LIVE'), t0: performance.now(), startedAt: new Date().toISOString(), completed: 0, e2eSum: 0, infSum: 0,
    maxGap: 0, stalls: 0, errors: 0, lastDone: 0, stopped: false };
  els.guide.classList.add('live');
  updateMainBtn();
  liveTick();
}

async function stopLive(reason = 'paused') {
  const L = state.live;
  if (!L) return;
  L.stopped = true; clearTimeout(L.timer);
  while (state.busy) await new Promise(r => setTimeout(r, 20));
  state.live = null;
  els.guide.classList.remove('live');
  els.liveStats.hidden = true;
  updateMainBtn();
  const durationMs = performance.now() - L.t0;
  log(baseRecord('live_session', {
    success: L.errors === 0, error: L.lastError || null,
    details: {
      liveSession: L.id, startedAt: L.startedAt, reason, durationMs: Math.round(durationMs), intervalMs: settings.liveIntervalMs,
      completed: L.completed, accepted: L.accepted || 0, uncertain: L.uncertain || 0, unusable: L.unusable || 0, errors: L.errors,
      processedPerSecond: Number((L.completed / (durationMs / 1000)).toFixed(3)),
      meanEndToEndMs: L.completed ? Number((L.e2eSum / L.completed).toFixed(2)) : null,
      meanInferenceMs: L.completed ? Number((L.infSum / L.completed).toFixed(2)) : null,
      maxGapMs: Math.round(L.maxGap), stalls: L.stalls, camera: camera.settings(),
    },
  }));
  if (reason === 'paused' && state.lastLive) showLiveGuidanceButton();
}

function showLiveGuidanceButton() {
  els.liveResult.insertAdjacentHTML('beforeend', '<div class="btn-row"><button type="button" class="btn" id="liveGuideBtn">Open result and guidance</button></div>');
  $('liveGuideBtn').addEventListener('click', openLastLive);
}

async function openLastLive() {
  const last = state.lastLive;
  if (!last) return;
  const ctx = els.canvas.getContext('2d');
  ctx.putImageData(last.imageData, 0, 0);
  const blob = await canvasBlob(els.canvas);
  const inputId = store.newId('IMG');
  await store.putInput(inputId, blob);
  const rec = baseRecord('capture', { inputId, ...resultFields(last.r), success: true,
    details: { fromLivePause: true, crop: roundRect(last.rect), camera: camera.settings(), runtime: state.engine && state.engine.runtime } });
  await log(rec);
  state.current = { inputId, imageData: last.imageData, blob, primary: { rec, r: last.r, model: state.model }, paired: null };
  renderResult();
  openSheet('resultSheet');
}

// ---------- mode & main button ----------
function updateMainBtn() {
  const b = els.mainBtn;
  if (state.mode === 'capture') {
    b.className = 'shutter'; b.setAttribute('aria-label', 'Capture and classify');
  } else {
    b.className = 'shutter live' + (state.live ? '' : ' paused');
    b.setAttribute('aria-label', state.live ? 'Pause live scanning' : 'Start live scanning');
  }
}

async function setMode(mode) {
  if (mode === state.mode) return;
  const from = state.mode;
  if (state.live) await stopLive('mode switch');
  state.mode = mode;
  document.querySelectorAll('.seg button').forEach(b => b.classList.toggle('active', b.dataset.mode === mode));
  els.liveResult.hidden = true;
  updateMainBtn();
  log(baseRecord('mode_switch', { success: camera.ready, details: { from, to: mode, previewReady: camera.ready } }));
}
document.querySelectorAll('.seg button').forEach(b => b.addEventListener('click', () => setMode(b.dataset.mode)));

els.mainBtn.addEventListener('click', () => {
  if (state.mode === 'capture') captureAndClassify('camera');
  else if (state.live) stopLive('paused');
  else { els.liveResult.hidden = true; startLive(); }
});

$('galleryBtn').addEventListener('click', () => els.fileInput.click());
els.fileInput.addEventListener('change', async () => {
  const f = els.fileInput.files[0];
  els.fileInput.value = '';
  if (!f) return;
  if (state.live) await stopLive('paused');
  captureAndClassify('file', f);
});
$('logBtn').addEventListener('click', () => { onOpen('logSheet'); openSheet('logSheet'); });
$('menuBtn').addEventListener('click', () => openSheet('menuSheet'));

// ---------- sheets content ----------
async function onOpen(id) {
  if (id === 'logSheet') await renderLog();
  if (id === 'settingsSheet') fillSettings();
  if (id === 'installSheet') renderInstall();
  if (id === 'aboutSheet') renderAbout();
}

async function renderLog() {
  const recs = await store.allRecords();
  const byType = recs.reduce((a, r) => { a[r.type] = (a[r.type] || 0) + 1; return a; }, {});
  $('logSummary').textContent = recs.length
    ? `${recs.length} records: ` + Object.entries(byType).map(([k, v]) => `${k} ${v}`).join(', ')
    : 'No records yet.';
  $('logList').innerHTML = recs.slice(-30).reverse().map(r => `
    <div class="log-row"><span>${esc(r.type)} \u00b7 ${esc(r.modelId || '-')}<br><code>${esc(r.id)}</code></span>
    <span>${r.status ? esc(r.status) : (r.success === false ? 'failed' : 'ok')}${r.predictedClass ? '<br>' + esc(r.predictedClass) : ''}</span></div>`).join('');
}

function exportMeta() {
  return { exportedAt: new Date().toISOString(), appVersion: APP_VERSION, litertVersion: LITERT_VERSION, inputSize: INPUT_SIZE,
    classOrder: state.cfg.classOrder, models: state.cfg.models, deviceLabel: settings.deviceLabel, userAgent: navigator.userAgent,
    screen: { w: screen.width, h: screen.height, dpr: devicePixelRatio }, hardwareConcurrency: navigator.hardwareConcurrency || null,
    deviceMemoryGB: navigator.deviceMemory || null };
}
const stamp = () => new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
$('exportCsvBtn').addEventListener('click', async () => {
  const recs = await store.allRecords();
  await store.saveFile(`trial-log-${stamp()}.csv`, 'text/csv', store.toCSV(recs, state.cfg.classOrder));
  log(baseRecord('export', { success: true, details: { format: 'csv', records: recs.length } }));
});
$('exportJsonBtn').addEventListener('click', async () => {
  const recs = await store.allRecords();
  await store.saveFile(`trial-log-${stamp()}.json`, 'application/json', await store.toJSON(recs, exportMeta()));
  log(baseRecord('export', { success: true, details: { format: 'json', records: recs.length } }));
});
$('clearLogBtn').addEventListener('click', async () => {
  if (!confirm('Delete all research records and saved images on this phone? Export first if you need them. This cannot be undone.')) return;
  await store.clearAll(); await renderLog(); refreshLogCount(); toast('Log cleared');
});

function fillSettings() {
  $('setDevice').value = settings.deviceLabel; $('setTester').value = settings.tester; $('setSession').value = settings.session;
  $('setInterval').value = settings.liveIntervalMs; $('setLogFrames').checked = settings.logLiveFrames;
}
[['setDevice', 'deviceLabel'], ['setTester', 'tester'], ['setSession', 'session']].forEach(([id, key]) =>
  $(id).addEventListener('change', e => { settings[key] = e.target.value.trim(); saveSettings(); }));
$('setInterval').addEventListener('change', e => { settings.liveIntervalMs = Math.max(100, Number(e.target.value) || DEFAULT_LIVE_INTERVAL_MS); saveSettings(); });
$('setLogFrames').addEventListener('change', e => { settings.logLiveFrames = e.target.checked; saveSettings(); });

function renderInstall() {
  let html;
  if (isStandalone()) html = '<p>The app is already installed and running from the home screen.</p>';
  else if (state.installPrompt) html = '<p>Install the app so it opens full screen from its own icon and works offline.</p><button type="button" class="btn" id="doInstallBtn">Install app</button>';
  else if (isIOS()) html = `<ol><li>Open this page in <b>Safari</b>.</li><li>Tap the <b>Share</b> button (square with an arrow).</li>
      <li>Choose <b>Add to Home Screen</b>, then <b>Add</b>.</li><li>Open the app once from the new icon while online so everything is saved for offline use.</li></ol>`;
  else html = `<ol><li>Open this page in <b>Chrome</b>.</li><li>Tap the <b>\u22ee</b> menu.</li><li>Choose <b>Install app</b> or <b>Add to Home screen</b>.</li>
      <li>Open the app once from the new icon while online so everything is saved for offline use.</li></ol>`;
  $('installBody').innerHTML = html;
  const b = $('doInstallBtn');
  if (b) b.addEventListener('click', async () => {
    state.installPrompt.prompt();
    const choice = await state.installPrompt.userChoice;
    state.installPrompt = null;
    toast(choice.outcome === 'accepted' ? 'Installing…' : 'Install cancelled');
    closeSheet('installSheet');
  });
}
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); state.installPrompt = e; });

function renderAbout() {
  const placeholder = state.cfg.models.some(m => m.format === 'placeholder');
  $('aboutBody').innerHTML = `
    ${placeholder ? '<div class="note"><b>Placeholder models.</b> The current models give fake scores so the app can be tested before training. Do not use their results.</div>' : ''}
    <p>Classifies one selected leaf or plant area into ${state.cfg.classOrder.length} categories: ${state.cfg.classOrder.map(esc).join(', ')}.</p>
    <p class="muted">The square is a positioning guide only. The app does not find lesions, measure severity or classify mixed infections.
      ${esc(SCORE_NOTE)}</p>
    <p class="muted">Advice is general guidance written from PhilRice, the Rice Research and Development Institute (Sri Lanka), the TNAU Agritech Portal and University of Arkansas Extension. ${esc(RECOMMENDATIONS_STATUS)}</p>
    <p class="muted">App ${APP_VERSION} \u00b7 LiteRT.js ${LITERT_VERSION} \u00b7 input ${INPUT_SIZE}\u00d7${INPUT_SIZE} \u00b7 ${navigator.onLine ? 'online' : 'offline'} \u00b7 ${isStandalone() ? 'installed' : 'in browser'}</p>`;
}

// ---------- startup ----------
async function main() {
  const tStart = performance.now();
  updateMainBtn();
  refreshLogCount();
  if ('serviceWorker' in navigator) {
    // When an updated worker takes over an already-controlled page, reload once
    // so the page uses the new app files and model list together.
    const hadController = !!navigator.serviceWorker.controller;
    let reloading = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (!hadController || reloading) return;
      reloading = true;
      location.reload();
    });
    navigator.serviceWorker.register('./sw.js').catch(e => console.warn('Service worker not registered:', e));
  }
  try {
    const res = await fetch('./models/models.json', { cache: 'no-cache' });
    state.cfg = await res.json();
  } catch (e) {
    els.modelName.textContent = 'Model list missing';
    toast('Could not read models/models.json: ' + e.message, 6000);
    log(baseRecord('app_start', { success: false, error: 'models.json: ' + e.message }));
    return;
  }
  const missingRec = state.cfg.classOrder.filter(c => !RECOMMENDATIONS[c]);
  if (missingRec.length) toast('Missing recommendation text for: ' + missingRec.join(', '), 6000);

  const [cam, mdl] = await Promise.all([startCamera(), selectModel(settings.modelId || state.cfg.defaultModel, 'start')]);
  log(baseRecord('app_start', {
    success: cam.ok && mdl.ok,
    error: [cam.error && `camera: ${cam.error.name}`, mdl.error && `model: ${mdl.error.message}`].filter(Boolean).join('; ') || null,
    details: { totalMs: Math.round(performance.now() - tStart), cameraMs: Math.round(cam.ms), modelLoadMs: Math.round(mdl.ms),
      camera: cam.ok ? camera.settings() : null, runtime: state.engine && state.engine.runtime },
  }));
  if (!isStandalone() && !sessionStorage.getItem('installHint')) {
    sessionStorage.setItem('installHint', '1');
    setTimeout(() => toast('Tip: Menu \u2192 Install on this phone to add the app icon', 4000), 1500);
  }
}

document.addEventListener('visibilitychange', () => {
  if (document.hidden && state.live) stopLive('app hidden');
});

main();
