import { APP_VERSION, DEFAULT_LIVE_INTERVAL_MS, STALL_MS, UNCERTAIN_MESSAGE, INPUT_SIZE, LITERT_VERSION } from './config.js';
import { Camera, grabFromFile } from './camera.js';
import { prepareInput, qualityIssue, decide } from './preprocess.js';
import { loadEngine } from './engine.js';
import { RECOMMENDATIONS, RECOMMENDATIONS_TL, RECOMMENDATIONS_STATUS, SCORE_NOTE } from './recommendations.js';
import { UI, SIMPLE } from './simple_text.js';
import { lang, setLang, t, tIssue } from './i18n.js';
import * as store from './store.js';
import { makeZip } from './zip.js';
import { makeXlsx } from './xlsx.js';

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
  catch (e) { console.error('log failed', e); toast(t('recSaveFailed') + e.message); }
  return rec;
}

async function refreshLogCount() {
  try { els.logCount.textContent = `${t('log')} (${await store.countRecords()})`; } catch { /* ignore */ }
}

// ---------- UI helpers ----------
let toastTimer = null;
function toast(msg, ms = 2600) {
  els.toast.textContent = msg; els.toast.hidden = false;
  clearTimeout(toastTimer); toastTimer = setTimeout(() => { els.toast.hidden = true; }, ms);
}
// iPhone: the share sheet needs a fresh tap when the file took long to build.
let saveTapTimer = null;
function askTapToSave(file) {
  let b = $('saveTapBtn');
  if (!b) {
    b = document.createElement('button');
    b.type = 'button'; b.id = 'saveTapBtn'; b.className = 'btn big save-tap';
    document.body.appendChild(b);
  }
  b.textContent = '\u2B07\uFE0F ' + t('tapToSave') + ': ' + file.name;
  b.hidden = false;
  els.toast.hidden = true;
  b.onclick = async () => {
    b.hidden = true; clearTimeout(saveTapTimer);
    try { await navigator.share({ files: [file], title: file.name }); }
    catch (e) { if (e.name !== 'AbortError') store.download(file, file.name); }
  };
  clearTimeout(saveTapTimer); saveTapTimer = setTimeout(() => { b.hidden = true; }, 30000);
  return 'pending';
}
const saveOut = (name, mime, content) => store.saveFile(name, mime, content, askTapToSave);
function afterExport(how, format, details) {
  if (how === 'cancelled') return;
  log(baseRecord('export', { success: true, details: { format, ...details, delivery: how } }));
  if (how !== 'pending') toast(t('exported'));
}

// A sheet opened from the Menu goes back to the Menu when the user closes it
// (X, "< Menu", tapping outside, Esc or the phone's Back button). Sheets opened
// elsewhere close to the camera screen.
const anySheetOpen = () => [...document.querySelectorAll('.sheet')].some(s => !s.hidden);
let histPushed = false, ignorePop = false;
function openSheet(id, fromMenu = false) {
  const s = $(id);
  s.dataset.back = fromMenu ? 'menu' : '';
  const card = s.querySelector('.sheet-card');
  let bb = card.querySelector('.sheet-back');
  if (fromMenu && !bb) {
    bb = document.createElement('button');
    bb.type = 'button'; bb.className = 'sheet-back'; bb.dataset.close = '';
    card.prepend(bb);
  }
  if (bb) { bb.hidden = !fromMenu; bb.textContent = '\u2039 ' + t('menu'); }
  s.hidden = false;
  if (!histPushed) { history.pushState({ brlSheet: true }, ''); histPushed = true; }
}
function closeSheet(id) {
  $(id).hidden = true;
  // Drop our history entry once no sheet is open (deferred: userClose may reopen the Menu).
  setTimeout(() => { if (histPushed && !anySheetOpen()) { histPushed = false; ignorePop = true; history.back(); } }, 0);
}
function userClose(id) {
  const back = $(id).dataset.back === 'menu';
  closeSheet(id);
  if (back) { $(id).dataset.back = ''; renderMenu(); openSheet('menuSheet'); }
}
const topSheet = () => [...document.querySelectorAll('.sheet')].filter(s => !s.hidden).pop();
document.addEventListener('keydown', e => { if (e.key === 'Escape' && topSheet()) userClose(topSheet().id); });
window.addEventListener('popstate', () => {
  if (ignorePop) { ignorePop = false; return; }
  histPushed = false;
  const s = topSheet();
  if (s) userClose(s.id);
});document.addEventListener('click', e => {
  const close = e.target.closest('[data-close]');
  if (close) userClose(close.closest('.sheet').id);
  else if (e.target.classList.contains('sheet')) userClose(e.target.id);
  const open = e.target.closest('[data-open]');
  if (open) { const fromMenu = !!open.closest('#menuSheet'); closeSheet('menuSheet'); onOpen(open.dataset.open); openSheet(open.dataset.open, fromMenu); }
});
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pct = v => (v * 100).toFixed(1) + '%';
const nextFrame = () => new Promise(r => requestAnimationFrame(() => r()));

// ---------- camera ----------
function camErrorText(e) {
  let msg;
  if (e.name === 'NotAllowedError' || e.name === 'SecurityError') msg = isIOS() ? t('camBlockedIOS') : t('camBlocked');
  else if (e.name === 'NotFoundError' || e.name === 'OverconstrainedError') msg = t('camNone');
  else msg = e.message || t('camFail');
  return msg + ' ' + t('camStill');
}

async function startCamera() {
  els.camMsg.hidden = true;
  const t0 = performance.now();
  try {
    await camera.start();
    return { ok: true, ms: performance.now() - t0 };
  } catch (e) {
    state.camErr = e;
    els.camMsgText.textContent = camErrorText(e);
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
  showModelChip(target, t('loading'));
  if (state.engine) { state.engine.release(); state.engine = null; }
  state.model = target;
  try {
    state.engine = await loadEngine(target, state.cfg.classOrder.length);
    const ms = performance.now() - t0;
    showModelChip(target);
    settings.modelId = target.id; saveSettings();
    keepRuntimeOffline();
    if (reason === 'switch') log(baseRecord('model_switch', { success: true, details: { from, to: target.id, loadMs: Math.round(ms) } }));
    return { ok: true, ms };
  } catch (e) {
    console.error(e);
    showModelChip(target, t('loadFailed'));
    toast(t('modelLoadFailed') + e.message, 5000);
    log(baseRecord(reason === 'switch' ? 'model_switch' : 'model_load', { success: false, error: e.message, details: { from, to: target.id } }));
    state.engine = null;
    return { ok: false, ms: performance.now() - t0, error: e };
  } finally {
    els.mainBtn.disabled = false;
  }
}

/**
 * Ask the service worker to keep the LiteRT.js runtime files this phone used
 * (on the first visit they download before the worker is in control, so the
 * model would not load later without internet).
 */
async function keepRuntimeOffline() {
  try {
    if (!navigator.serviceWorker) return;
    const reg = await navigator.serviceWorker.ready;
    const urls = [...new Set(performance.getEntriesByType('resource').map(e => e.name)
      .filter(u => { try { return new URL(u).hostname === 'cdn.jsdelivr.net'; } catch { return false; } }))];
    if (urls.length && reg.active) reg.active.postMessage({ type: 'cache-runtime', urls });
  } catch { /* offline copy is best effort */ }
}

const isFineTuned = m => /fine/i.test(m.condition || '');
const modelName = m => (m ? t(isFineTuned(m) ? 'ftName' : 'baseName') : '');
const modelIcon = m => (m && isFineTuned(m) ? '\u2B50' : '\uD83E\uDDCA');
function showModelChip(m, suffix = '') {
  els.modelName.textContent = `${modelIcon(m)} ${t(isFineTuned(m) ? 'ftShort' : 'baseShort')}${suffix ? ' (' + suffix + ')' : ''}`;
}

function renderModelList() {
  const list = $('modelList');
  list.innerHTML = '';
  for (const m of state.cfg.models) {
    const ft = isFineTuned(m);
    const on = !!(state.model && m.id === state.model.id);
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'model-card' + (on ? ' selected' : '');
    b.setAttribute('role', 'radio');
    b.setAttribute('aria-checked', String(on));
    const size = (m.label.match(/\(([^)]+MB)\)/) || [])[1] || '';
    b.innerHTML = `
      <span class="mc-radio" aria-hidden="true">${on ? '\u2714' : ''}</span>
      <span class="mc-body">
        <span class="mc-title"><span aria-hidden="true">${modelIcon(m)}</span> ${esc(modelName(m))}
          <span class="pill${ft ? '' : ' grey'}">${esc(t(ft ? 'recommended' : 'forResearch'))}</span></span>
        <span class="mc-desc">${esc(t(ft ? 'ftDesc' : 'baseDesc'))}</span>
        <span class="mc-meta">${esc(size)} \u00b7 threshold ${m.threshold ?? '-'}</span>
      </span>`;
    b.addEventListener('click', async () => {
      closeSheet('modelSheet');
      if (on) return;
      const r = await selectModel(m.id, 'switch');
      if (r.ok) toast(t('nowUsing') + modelName(m));
    });
    list.appendChild(b);
  }
  $('modelSheetTitle').textContent = t('chooseModel');
  $('modelSheetNote').textContent = t('modelNote');
}$('modelBtn').addEventListener('click', () => { renderModelList(); openSheet('modelSheet'); });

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
  if (!state.engine) { toast(t('noModel')); return; }
  state.busy = true;
  const tAccept = performance.now();
  const type = source === 'file' ? 'file' : 'capture';
  try {
    let grabbed;
    if (source === 'file') grabbed = await grabFromFile(file, els.canvas);
    else {
      if (!camera.ready) throw new Error(t('camNotReady'));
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
    toast(e.name === 'BadImage' ? t('badImage') : t('checkFailed') + e.message, 5000);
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
  if (!partner) { toast(t('noPartner')); return; }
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
    // Go back to the model the user chose, so the next check uses it again.
    const back = await selectModel(m.id, 'switch');
    if (!back.ok) toast(t('nowUsing') + modelName(state.model));
  } catch (e) {
    toast(t('pairedFailed') + e.message, 4500);
    log(baseRecord('paired', { success: false, error: e.message, inputId: cur.inputId }));
  } finally {
    state.busy = false;
  }
}

/** What the farmer sees: icon, title, one line, level colour and steps. */
function verdict(r) {
  const ui = UI[lang];
  if (r.status === 'accepted') {
    const s = SIMPLE[r.className];
    const txt = (s && s[lang]) || { name: r.className, short: '', steps: [] };
    return { accepted: true, icon: s ? s.icon : '\u2705', level: s ? s.level : 'warn', title: txt.name, short: txt.short, steps: txt.steps,
      word: r.top >= 0.85 ? ui.sure : ui.fairlySure };
  }
  if (r.status === 'unusable') {
    return { accepted: false, icon: '\uD83D\uDCF7', level: 'warn', title: ui.unusableTitle, short: tIssue(r.issue), steps: ui.uncertainSteps, word: ui.notSure };
  }
  return { accepted: false, icon: '\u2753', level: 'warn', title: ui.uncertainTitle, short: '', steps: ui.uncertainSteps, word: ui.notSure };
}

/** Class name and icon in the current language. */
function classLabel(cls) {
  const s = SIMPLE[cls];
  return { icon: s ? s.icon : '\u2022', name: s ? s[lang].name : cls, level: s ? s.level : 'warn' };
}

function scoreRow(i, x, top) {
  const c = classLabel(state.cfg.classOrder[i]);
  const w = Math.max(x * 100, 1).toFixed(1);
  return `<div class="score lvl-bar-${c.level}${top ? ' top' : ''}"><span class="s-ico" aria-hidden="true">${c.icon}</span>
    <span class="s-name">${esc(c.name)}${top ? ` <span class="pill">${esc(t('topPill'))}</span>` : ''}</span><span class="s-pct">${pct(x)}</span>
    <span class="s-track"><span style="width:${w}%"></span></span></div>`;
}

function resultBlock(entry, heading) {
  const { r, model } = entry;
  const ui = UI[lang];
  const v = verdict(r);
  const en = RECOMMENDATIONS[r.className];
  const rec = en && lang === 'tl' && RECOMMENDATIONS_TL[r.className] ? { ...en, ...RECOMMENDATIONS_TL[r.className] } : en;
  const ranked = r.scores.map((x, i) => [i, x]).sort((a, b) => b[1] - a[1]);
  const thr = model.threshold === null || model.threshold === undefined ? 'none validated yet' : model.threshold;
  const pctTop = Math.round(r.top * 100);
  return `
    ${heading ? `<h3 class="pair-h">${esc(heading)}</h3>` : ''}
    <div class="verdict lvl-${v.level}">
      <div class="v-icon" aria-hidden="true">${v.icon}</div>
      <div class="v-text"><div class="v-name">${esc(v.title)}</div>${v.short ? `<div class="v-short">${esc(v.short)}</div>` : ''}</div>
    </div>
    ${v.accepted ? `
      <div class="conf"><span class="conf-word">${esc(v.word)}</span>
        <span class="conf-track"><span style="width:${pctTop}%"></span></span><span class="conf-pct">${pctTop}%</span></div>` : ''}
    <h3 class="todo-h">${esc(ui.whatToDo)}</h3>
    <ol class="steps">${v.steps.map(s => `<li>${esc(s)}</li>`).join('')}</ol>
    <p class="rec-note">${esc(ui.note)}</p>
    <details class="more"><summary>${esc(ui.more)}</summary>
      ${v.accepted && rec ? `
        ${t('detailsEnOnly') ? `<p class="muted tiny">${esc(t('detailsEnOnly'))}</p>` : ''}
        <dl>
          <dt>${esc(ui.cause)}</dt><dd>${esc(rec.pathogen)}</dd>
          <dt>${esc(ui.signs)}</dt><dd>${esc(rec.symptoms)}</dd>
          <dt>${esc(ui.favors)}</dt><dd>${esc(rec.conditions)}</dd>
          <dt>${esc(lang === 'tl' ? 'Buong payo' : 'Full advice')}</dt><dd>${esc(rec.management)}</dd>
        </dl>
        ${rec.source ? `<p class="rec-source">${esc(ui.source)}: ${esc(rec.source)}</p>` : ''}` : `
        <p>${esc(lang === 'tl' ? 'Pinakamalapit na hula (hindi tiyak)' : 'Closest guess (not reliable)')}: <b>${esc(r.className)}</b> ${pct(r.top)}</p>`}
      <p class="muted">Model: ${esc(model.label)} (<code>${esc(model.id)}</code>)<br>
        Threshold: ${esc(thr)} \u00b7 Inference ${r.inferenceMs.toFixed(1)} ms<br>${esc(t('scoreNote'))}</p>
      <h4 class="scores-h">${esc(t('scoresTitle'))}</h4>
      <div class="scores">${ranked.slice(0, 3).map(([i, x], k) => scoreRow(i, x, k === 0)).join('')}</div>
      <details class="all-scores"><summary>${esc(t('showAll'))}</summary>
        <div class="scores">${ranked.slice(3).map(([i, x]) => scoreRow(i, x, false)).join('')}</div>
      </details>
      <p class="muted tiny">${esc(t('qualityLine').replace('{b}', r.quality.mean.toFixed(0)).replace('{c}', r.quality.std.toFixed(1)).replace('{s}', r.quality.sharpness.toFixed(0)))} \u00b7
      Record <code>${esc(entry.rec.id)}</code></p>
    </details>`;
}

function renderResult() {
  const cur = state.current;
  if (!cur) return;
  const ui = UI[lang];
  const url = URL.createObjectURL(cur.blob);
  const refVal = cur.referenceLabel || '';
  const chip = (value, icon, name) => `<button type="button" class="chip-btn${value === refVal ? ' on' : ''}" data-ref="${esc(value)}"
      aria-pressed="${value === refVal}"><span aria-hidden="true">${icon}</span><span>${esc(name)}</span></button>`;
  const chips = state.cfg.classOrder.map(c => { const l = classLabel(c); return chip(c, l.icon, l.name); }).join('')
    + chip('', '\u2754', t('notRecorded'));
  $('resultBody').innerHTML = `
    <div class="result-top">
      <img class="result-photo" src="${url}" alt="">
      <div class="seg lang card-lang" role="group" aria-label="Wika / Language">
        <button type="button" data-lang="tl" class="${lang === 'tl' ? 'active' : ''}">FIL</button>
        <button type="button" data-lang="en" class="${lang === 'en' ? 'active' : ''}">EN</button>
      </div>
    </div>
    ${resultBlock(cur.primary, cur.paired ? t('firstModel') : '')}
    ${cur.paired ? `<div class="pair">${resultBlock(cur.paired, t('otherModelSame'))}</div>` : ''}
    <div class="actions">
      <button type="button" class="btn big" id="closeResultBtn">${esc(state.mode === 'live' ? t('backLive') : ui.retake)}</button>
      ${cur.paired ? '' : `<button type="button" class="btn secondary" id="pairBtn">${esc(ui.otherModel)}</button>`}
      <button type="button" class="btn link" id="saveImgBtn">${esc(t('saveImage'))}</button>
    </div>
    <details class="more research-ref"${cur.refOpen ? ' open' : ''}><summary>\uD83D\uDCDD ${esc(t('researchTitle'))}</summary>
      <div class="ref-card">
        <p class="ref-q">${esc(t('refQuestion'))}</p>
        <div class="chip-grid" role="group" aria-label="${esc(t('refQuestion'))}">${chips}</div>
        <p class="ref-saved" id="refSaved"${refVal ? '' : ' hidden'}>\u2714 ${esc(t('saved'))}</p>
      </div>
    </details>
    <p class="photo-id">${esc(t('photoId'))}: ${esc(cur.inputId)}</p>`;
  document.querySelectorAll('.chip-btn').forEach(b => b.addEventListener('click', async () => {
    const value = b.dataset.ref;
    cur.referenceLabel = value;
    document.querySelectorAll('.chip-btn').forEach(x => { const on = x === b; x.classList.toggle('on', on); x.setAttribute('aria-pressed', String(on)); });
    const ids = [cur.primary.rec.id].concat(cur.paired ? [cur.paired.rec.id] : []);
    for (const id of ids) await store.updateRecord(id, { referenceLabel: value || null });
    $('refSaved').hidden = !value;
  }));
  document.querySelector('.research-ref').addEventListener('toggle', e => { cur.refOpen = e.target.open; });
  $('closeResultBtn').addEventListener('click', () => closeSheet('resultSheet'));
  const pb = $('pairBtn'); if (pb) pb.addEventListener('click', runPaired);
  $('saveImgBtn').addEventListener('click', () => saveOut(`${cur.inputId}.png`, 'image/png', cur.blob));
}

// ---------- live mode ----------
function renderLiveResult(r, paused = false) {
  const v = verdict(r);
  els.liveResult.hidden = false;
  els.liveResult.className = `live-result lvl-${v.level}`;
  els.liveResult.innerHTML = `<div class="live-row"><span class="v-icon" aria-hidden="true">${v.icon}</span>
    <span class="live-text"><span class="cls">${esc(v.title)}</span>
    <span class="sub">${esc(v.accepted ? `${v.word} \u00b7 ${Math.round(r.top * 100)}%` : (v.short || v.word))}${paused ? '' : ` \u00b7 ${esc(t('pauseToRead'))}`}</span></span></div>`;
}

function renderLiveStats() {
  const L = state.live;
  if (!L) { els.liveStats.hidden = true; return; }
  const secs = (performance.now() - L.t0) / 1000;
  const fps = L.completed / Math.max(secs, 0.001);
  els.liveStats.hidden = false;
  els.liveStats.textContent = `\u26A1 ${fps.toFixed(1)}/s \u00b7 ${L.lastE2E ? L.lastE2E.toFixed(0) : '-'} ms`;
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
  if (!state.engine) { toast(t('noModel')); return; }
  if (!camera.ready) { toast(t('camNotReady')); return; }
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
  renderLiveResult(state.lastLive.r, true);
  els.liveResult.insertAdjacentHTML('beforeend', `<div class="btn-row"><button type="button" class="btn big" id="liveGuideBtn">${esc(t('openGuide'))}</button></div>`);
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
  if (mode !== 'capture' && mode !== 'live') return;
  if (mode === state.mode) return;
  const from = state.mode;
  if (state.live) await stopLive('mode switch');
  state.mode = mode;
  document.querySelectorAll('[data-mode]').forEach(b => b.classList.toggle('active', b.dataset.mode === mode));
  els.liveResult.hidden = true;
  updateMainBtn();
  log(baseRecord('mode_switch', { success: camera.ready, details: { from, to: mode, previewReady: camera.ready } }));
}
document.querySelectorAll('[data-mode]').forEach(b => b.addEventListener('click', () => setMode(b.dataset.mode)));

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
$('menuBtn').addEventListener('click', () => { renderMenu(); openSheet('menuSheet'); });
$('menuModel').addEventListener('click', () => { closeSheet('menuSheet'); renderModelList(); openSheet('modelSheet', true); });

async function offlineReady() {
  try {
    if (!('caches' in window) || !navigator.serviceWorker || !navigator.serviceWorker.controller) return false;
    const c = await caches.open((await caches.keys()).find(k => k.startsWith('brl-')) || 'none');
    const m = state.model ? await c.match(new URL(state.model.file, location.href).href, { ignoreSearch: true }) : null;
    // The LiteRT.js runtime (from the CDN) is needed too, not only the app files.
    const runtime = (await c.keys()).some(r => r.url.includes('cdn.jsdelivr.net') && r.url.endsWith('.wasm'));
    return !!(await c.match('./index.html', { ignoreSearch: true })) && (!state.model || !!m) && runtime;
  } catch { return false; }
}
async function renderMenu() {
  $('menuVersion').textContent = `v${APP_VERSION}`;
  const ready = await offlineReady();
  $('menuOffline').textContent = ready ? t('offReady') : t('offNot');
  $('menuOffline').classList.toggle('warn', !ready);
}
function renderGuide() {
  $('guideList').innerHTML = t('howSteps').map(([ico, txt], i) =>
    `<li><span class="how-ico" aria-hidden="true">${ico}</span><span class="how-n">${i + 1}</span><span>${esc(txt)}</span></li>`).join('');
}
function renderPests() {
  $('pestList').innerHTML = state.cfg.classOrder.map(cls => {
    const s = SIMPLE[cls]; if (!s) return '';
    const x = s[lang] || s.en;
    return `<details class="pest lvl-bar-${s.level}"><summary><span class="p-ico" aria-hidden="true">${s.icon}</span>
      <span class="p-text"><b>${esc(x.name)}</b><span>${esc(x.short)}</span></span></summary>
      <ol class="p-steps">${x.steps.map(st => `<li>${esc(st)}</li>`).join('')}</ol></details>`;
  }).join('');
}

// ---------- sheets content ----------
async function onOpen(id) {
  if (id === 'logSheet') await renderLog();
  if (id === 'settingsSheet') fillSettings();
  if (id === 'installSheet') renderInstall();
  if (id === 'aboutSheet') renderAbout();
  if (id === 'guideSheet') renderGuide();
  if (id === 'pestsSheet') renderPests();
}

const CHECK_TYPES = new Set(['capture', 'file', 'paired', 'live_frame']);
const timeText = iso => { try { return new Date(iso).toLocaleTimeString(lang === 'tl' ? 'fil-PH' : 'en-US', { hour: 'numeric', minute: '2-digit' }); } catch { return ''; } };
const dayText = iso => { try { return new Date(iso).toLocaleDateString(lang === 'tl' ? 'fil-PH' : 'en-US', { month: 'short', day: 'numeric' }); } catch { return ''; } };
function confWord(r) {
  if (r.status === 'accepted') return (r.topScore ?? 0) >= 0.85 ? UI[lang].sure : UI[lang].fairlySure;
  if (r.status === 'uncertain') return UI[lang].notSure;
  if (r.status === 'unusable') return t('confBlurry');
  return t('failedCheck');
}
function srcLabel(r) {
  if (r.type === 'file') return ['\uD83D\uDDBC\uFE0F', t('srcFile')];
  if (r.type === 'paired') return ['\uD83D\uDD01', t('srcPaired')];
  if (r.type === 'live_frame' || r.mode === 'live') return ['\uD83C\uDFA5', t('srcLive')];
  return ['\uD83D\uDCF7', t('srcCapture')];
}
const EVENT_LABELS = { export: ['\u2B07\uFE0F', 'evExport'], app_start: ['\u25B6\uFE0F', 'evStart'], model_switch: ['\uD83D\uDD04', 'evModel'],
  model_load: ['\uD83D\uDCE6', 'evModelLoad'], mode_switch: ['\uD83D\uDD00', 'evMode'], camera_error: ['\u26A0\uFE0F', 'evCamErr'],
  permission_recovery: ['\uD83D\uDCF7', 'evCamOk'], live_session: ['\uD83C\uDFA5', 'evLiveSession'] };
const thumbUrls = [];

async function renderLog() {
  const recs = await store.allRecords();
  const checks = recs.filter(r => CHECK_TYPES.has(r.type) && r.success !== false && r.type !== 'live_frame');
  const sure = checks.filter(r => r.status === 'accepted').length;
  $('logStats').innerHTML = [['\uD83D\uDCF7', checks.length, 'statChecked'], ['\u2705', sure, 'statSure'], ['\u2753', checks.length - sure, 'statNotSure']]
    .map(([i, n, k]) => `<div class="stat"><span class="st-ico" aria-hidden="true">${i}</span><b>${n}</b><span>${esc(t(k))}</span></div>`).join('');
  thumbUrls.splice(0).forEach(u => URL.revokeObjectURL(u));
  const showEv = $('showEvents').checked;
  const list = recs.filter(r => (CHECK_TYPES.has(r.type) ? true : showEv)).slice(-30).reverse();
  if (!list.length) { $('logList').innerHTML = `<p class="empty">\uD83C\uDF31 ${esc(t(showEv ? 'emptyEvents' : 'emptyLog'))}</p>`; return; }
  $('logList').innerHTML = list.map(r => {
    const when = `${dayText(r.timestamp)} \u00b7 ${timeText(r.timestamp)}`;
    const tech = `<div class="lc-tech"><code>${esc(r.id)}</code><br>${esc(r.type)} \u00b7 ${esc(r.modelId || '-')} \u00b7 ${esc(r.status || (r.success === false ? 'failed' : 'ok'))}${r.error ? '<br>' + esc(r.error) : ''}</div>`;
    if (CHECK_TYPES.has(r.type)) {
      const s = r.predictedClass && SIMPLE[r.predictedClass];
      const ok = r.status === 'accepted' && s;
      const ico = r.success === false ? '\u26A0\uFE0F' : ok ? s.icon : r.status === 'unusable' ? '\uD83D\uDCF7' : '\u2753';
      const name = r.success === false ? t('failedCheck') : ok ? (s[lang] || s.en).name : r.status === 'unusable' ? UI[lang].unusableTitle : UI[lang].uncertainTitle;
      const [sIco, sTxt] = srcLabel(r);
      const m = state.cfg.models.find(x => x.id === r.modelId);
      const lvl = r.success === false ? 'warn' : ok ? s.level : 'unknown';
      return `<details class="log-card lvl-bar-${lvl}"><summary>
        <span class="lc-thumb" data-img="${esc(r.inputId || '')}"><span aria-hidden="true">${ico}</span></span>
        <span class="lc-main"><b>${esc(name)}</b>
          <span class="lc-sub">${esc(confWord(r))} \u00b7 ${esc(when)}</span>
          <span class="lc-tags"><span class="tag">${sIco} ${esc(sTxt)}</span>${m ? `<span class="tag">${modelIcon(m)} ${esc(t(isFineTuned(m) ? 'ftShort' : 'baseShort'))}</span>` : ''}</span>
        </span></summary>${tech}</details>`;
    }
    const [eIco, eKey] = EVENT_LABELS[r.type] || ['\u2139\uFE0F', 'evOther'];
    return `<details class="log-card event"><summary><span class="lc-ev" aria-hidden="true">${eIco}</span>
      <span class="lc-main"><b>${esc(t(eKey))}</b><span class="lc-sub">${esc(when)} \u00b7 ${esc(t(r.success === false ? 'failWord' : 'okWord'))}</span></span></summary>${tech}</details>`;
  }).join('');
  for (const el of $('logList').querySelectorAll('.lc-thumb[data-img]')) {
    const id = el.dataset.img; if (!id) continue;
    store.getInput(id).then(blob => {
      if (!blob) return;
      const u = URL.createObjectURL(blob); thumbUrls.push(u);
      el.insertAdjacentHTML('afterbegin', `<img src="${u}" alt="">`); el.classList.add('has-img');
    }).catch(() => {});
  }
}
$('showEvents').addEventListener('change', renderLog);

function exportMeta() {
  return { exportedAt: new Date().toISOString(), appVersion: APP_VERSION, litertVersion: LITERT_VERSION, inputSize: INPUT_SIZE,
    classOrder: state.cfg.classOrder, models: state.cfg.models, deviceLabel: settings.deviceLabel, userAgent: navigator.userAgent,
    screen: { w: screen.width, h: screen.height, dpr: devicePixelRatio }, hardwareConcurrency: navigator.hardwareConcurrency || null,
    deviceMemoryGB: navigator.deviceMemory || null };
}
const stamp = () => new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
// ---------- Excel workbook ----------
const XLSX_MIME = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
function manilaTime(iso) {
  try {
    const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: 'Asia/Manila', year: 'numeric', month: '2-digit', day: '2-digit',
      hour: 'numeric', minute: '2-digit', hour12: true }).formatToParts(new Date(iso)).map(x => [x.type, x.value]));
    return `${p.year}-${p.month}-${p.day} ${p.hour}:${p.minute} ${p.dayPeriod}`;
  } catch { return iso; }
}
const XL = {
  tl: { sheet: 'Resulta', all: 'Lahat ng record', help: 'Paliwanag',
    cols: ['Petsa at oras', 'Uri', 'Model', 'Hula', 'Score', 'Status', 'Tamang sagot', 'Tama ba?', 'Phone', 'Tester', 'Session', 'Photo ID', 'Record ID', 'Inference ms'],
    yes: 'Oo', no: 'Hindi', column: 'Column' },
  en: { sheet: 'Results', all: 'All records', help: 'Explanation',
    cols: ['Date and time', 'Source', 'Model', 'Prediction', 'Score', 'Status', 'True label', 'Correct?', 'Phone', 'Tester', 'Session', 'Photo ID', 'Record ID', 'Inference ms'],
    yes: 'Yes', no: 'No', column: 'Column' },
};
const XL_HELP = [
  ['Petsa at oras / Date and time', 'Kailan sinuri, oras sa Pilipinas.', 'When the photo was checked, Philippine time.'],
  ['Uri / Source', 'Kuha (camera), Litrato (gallery), Ibang model (parehong litrato, ibang model), Live.', 'Capture (camera), Photo (gallery), Other model (same photo, other model), Live.'],
  ['Model', 'Fine-tuned (pangunahing model) o Pretrained (frozen; ang pretrained na MobileNetV2 na hindi binago, pinaghahambingan).', 'Fine-tuned (main model) or Pretrained (frozen: the pretrained MobileNetV2 left unchanged, the comparison model).'],
  ['Hula / Prediction', 'Ang class na may pinakamataas na score.', 'The class with the highest score.'],
  ['Score', 'Score ng model para sa hula (0-100%). Hindi ito tindi ng sakit.', 'The model score for the prediction (0-100%). Not disease severity.'],
  ['Status', 'Sigurado = tinanggap; Hindi sigurado = mas mababa sa threshold; Malabo = hindi magamit ang litrato.', 'Sure = accepted; Not sure = below the threshold; Unclear = photo not usable.'],
  ['Tamang sagot / True label', 'Ang tamang class na itinala ninyo (para sa research). Blangko kung hindi itinala.', 'The true class you recorded (for research). Blank if not recorded.'],
  ['Tama ba? / Correct?', 'Oo kung pareho ang Hula at Tamang sagot. Blangko kung walang Tamang sagot.', 'Yes if Prediction equals True label. Blank if no true label.'],
  ['Phone, Tester, Session', 'Mula sa Test settings.', 'From Test settings.'],
  ['Photo ID', 'Pangalan ng litrato sa photos/ ng ZIP export.', 'Name of the photo in the ZIP export photos/ folder.'],
  ['Record ID', 'Natatanging ID ng record (pareho sa CSV at data.json).', 'Unique record ID (same as in the CSV and data.json).'],
  ['Inference ms', 'Ilang millisecond tumakbo ang model sa phone.', 'How many milliseconds the model took on the phone.'],
  ['Lahat ng record / All records', 'Lahat ng record (kasama ang events) na may parehong columns ng CSV.', 'Every record (including events) with the same columns as the CSV.'],
];
function srcWord(r) {
  const tl = lang === 'tl';
  if (r.type === 'file') return tl ? 'Litrato' : 'Photo';
  if (r.type === 'paired') return tl ? 'Ibang model' : 'Other model';
  if (r.type === 'live_frame' || r.mode === 'live') return 'Live';
  return tl ? 'Kuha' : 'Capture';
}
async function buildWorkbook(recs) {
  const L = XL[lang];
  const trials = recs.filter(r => CHECK_TYPES.has(r.type));
  const rows = [L.cols];
  for (const r of trials) {
    const m = state.cfg.models.find(x => x.id === r.modelId);
    const ref = r.referenceLabel || '';
    rows.push([
      manilaTime(r.timestamp), srcWord(r),
      m ? t(isFineTuned(m) ? 'ftShort' : 'baseShort') : (r.modelId || ''),
      r.predictedClass || '', typeof r.topScore === 'number' ? r.topScore : '',
      r.status ? `${confWord(r)} (${r.status})` : t('failedCheck'),
      ref, ref && r.predictedClass ? (ref === r.predictedClass ? L.yes : L.no) : '',
      r.deviceLabel || '', r.tester || '', r.session || '', r.inputId || '', r.id,
      typeof r.inferenceMs === 'number' ? r.inferenceMs : '',
    ]);
  }
  return makeXlsx([
    { name: L.sheet, rows, pct: [4] },
    { name: L.all, rows: store.toRows(recs, state.cfg.classOrder), maxWidth: 40 },
    { name: L.help, rows: [[L.column, 'Filipino', 'English'], ...XL_HELP], wrap: [1, 2], filter: false, maxWidth: 34 },
  ]);
}
$('exportCsvBtn').addEventListener('click', async () => {
  const recs = await store.allRecords();
  afterExport(await saveOut(`trial-log-${stamp()}.xlsx`, XLSX_MIME, await buildWorkbook(recs)), 'xlsx', { records: recs.length });
});
$('exportCsvRaw').addEventListener('click', async () => {
  const recs = await store.allRecords();
  afterExport(await saveOut(`trial-log-${stamp()}.csv`, 'text/csv', store.toCSV(recs, state.cfg.classOrder)), 'csv', { records: recs.length });
});
$('exportJsonBtn').addEventListener('click', async () => {
  const recs = await store.allRecords();
  const inputs = await store.allInputs();
  // Photo file name: <inputId>_<Predicted-Class>.png, from the first (primary) check of that photo.
  const fileFor = {};
  for (const r of recs) {
    if (!r.inputId || fileFor[r.inputId] || r.type === 'paired' || r.success === false) continue;
    const cls = r.status === 'accepted' && r.predictedClass ? r.predictedClass : 'Uncertain';
    fileFor[r.inputId] = `photos/${r.inputId}_${cls.replace(/[^A-Za-z0-9]+/g, '-')}.png`;
  }
  const files = [];
  for (const i of inputs) {
    if (!fileFor[i.id]) fileFor[i.id] = `photos/${i.id}.png`;
    files.push({ name: fileFor[i.id], data: i.blob });
  }
  const data = { meta: exportMeta(), records: recs.map(r => (r.inputId ? { ...r, imageFile: fileFor[r.inputId] || null } : r)) };
  files.push({ name: 'results.csv', data: store.toCSV(recs, state.cfg.classOrder) });
  files.push({ name: 'results.xlsx', data: await buildWorkbook(recs) });
  files.push({ name: 'data.json', data: JSON.stringify(data, null, 1) });
  files.push({ name: 'README.txt', data: [
    'Black Rice Leaf Check - export',
    '',
    'FILIPINO',
    '- photos/      : ang mga litratong sinuri (ang parisukat sa loob ng kahon, 224x224).',
    '                 Pangalan: <Photo ID>_<hula ng model>.png',
    '- results.xlsx : maayos na Excel table (Resulta, Lahat ng record, Paliwanag).',
    '- results.csv  : raw na table ng lahat ng record (pareho ng "CSV (raw)").',
    '- data.json    : buong backup (lahat ng record + info ng app at phone).',
    '                 Ang "imageFile" ng bawat record ay tumuturo sa litrato sa photos/.',
    '',
    'ENGLISH',
    '- photos/      : the checked photos (the square inside the guide box, 224x224).',
    '                 Name: <Photo ID>_<model prediction>.png',
    '- results.xlsx : readable Excel table (Results, All records, Explanation).',
    '- results.csv  : raw table of all records (same as "CSV (raw)").',
    '- data.json    : full backup (all records + app and phone info).',
    '                 Each record\'s "imageFile" points to its photo in photos/.',
    '',
    `Exported ${new Date().toISOString()} - app ${APP_VERSION} - ${recs.length} records, ${inputs.length} photos`,
  ].join('\r\n') });
  const zip = await makeZip(files);
  afterExport(await saveOut(`trial-log-${stamp()}.zip`, 'application/zip', zip), 'zip', { records: recs.length, photos: inputs.length });
});
$('clearLogBtn').addEventListener('click', async () => {
  if (!confirm(t('clearConfirm'))) return;
  await store.clearAll(); await renderLog(); refreshLogCount(); toast(t('cleared'));
});

function fillSettings() {
  $('setDevice').value = settings.deviceLabel; $('setTester').value = settings.tester; $('setSession').value = settings.session;
  const sel = $('setInterval'), v = String(settings.liveIntervalMs);
  if (![...sel.options].some(o => o.value === v)) sel.add(new Option(`${v} ms`, v));
  sel.value = v;
  $('setLogFrames').checked = settings.logLiveFrames;
  $('sessionChips').innerHTML = t('sessionChips').map(c => `<button type="button" class="chip-btn small" data-chip="${esc(c)}">+ ${esc(c)}</button>`).join('');
}
// Settings save on every edit (debounced) and on change, with a visible "Saved".
let savedTimer, inputTimer;
function settingsSaved() {
  saveSettings();
  const el = $('setSaved'); el.textContent = t('setSavedMsg'); el.hidden = false;
  clearTimeout(savedTimer); savedTimer = setTimeout(() => { el.hidden = true; }, 2000);
}
[['setDevice', 'deviceLabel'], ['setTester', 'tester'], ['setSession', 'session']].forEach(([id, key]) => {
  const save = e => { if (settings[key] === e.target.value.trim()) return; settings[key] = e.target.value.trim(); settingsSaved(); };
  $(id).addEventListener('input', e => { clearTimeout(inputTimer); inputTimer = setTimeout(() => save(e), 400); });
  $(id).addEventListener('change', e => { clearTimeout(inputTimer); save(e); });
});
$('sessionChips').addEventListener('click', e => {
  const b = e.target.closest('[data-chip]'); if (!b) return;
  const inp = $('setSession'), word = b.dataset.chip;
  const cur = inp.value.trim();
  if (cur.toLowerCase().split(/,\s*/).includes(word.toLowerCase())) return;
  inp.value = cur ? `${cur}, ${word}` : word;
  inp.dispatchEvent(new Event('change'));
});
$('setInterval').addEventListener('change', e => {
  settings.liveIntervalMs = Math.max(100, Number(e.target.value) || DEFAULT_LIVE_INTERVAL_MS); settingsSaved();
});
$('setLogFrames').addEventListener('change', e => { settings.logLiveFrames = e.target.checked; settingsSaved(); });

function renderInstall() {
  let html;
  const ol = arr => `<ol class="how-plain">${arr.map(s => `<li>${s}</li>`).join('')}</ol>`;
  if (isStandalone()) html = `<p>\u2714 ${esc(t('installed'))}</p>`;
  else if (state.installPrompt) html = `<p>${esc(t('installNow'))}</p><button type="button" class="btn big" id="doInstallBtn">${esc(t('installBtn'))}</button>`;
  else html = ol(t(isIOS() ? 'iosSteps' : 'androidSteps'));
  $('installBody').innerHTML = html;
  const b = $('doInstallBtn');
  if (b) b.addEventListener('click', async () => {
    state.installPrompt.prompt();
    const choice = await state.installPrompt.userChoice;
    state.installPrompt = null;
    toast(t(choice.outcome === 'accepted' ? 'installing' : 'installCancelled'));
    closeSheet('installSheet');
  });
}
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); state.installPrompt = e; });

function renderAbout() {
  const placeholder = state.cfg.models.some(m => m.format === 'placeholder');
  const names = state.cfg.classOrder.map(c => (SIMPLE[c] ? `${SIMPLE[c].icon} ${(SIMPLE[c][lang] || SIMPLE[c].en).name}` : c));
  $('aboutBody').innerHTML = `
    ${placeholder ? '<div class="note"><b>Placeholder models.</b> The current models give fake scores so the app can be tested before training. Do not use their results.</div>' : ''}
    <p>${esc(t('aboutWhat'))}</p>
    <p class="about-classes">${names.map(n => `<span>${esc(n)}</span>`).join('')}</p>
    <p class="muted">${esc(t('aboutLimit'))}</p>
    <p class="muted">${esc(t('aboutSources'))}</p>
    <div class="rec-note">${esc(UI[lang].note)}</div>
    <p class="muted tiny">App ${APP_VERSION} \u00b7 LiteRT.js ${LITERT_VERSION} \u00b7 input ${INPUT_SIZE}\u00d7${INPUT_SIZE} \u00b7 ${navigator.onLine ? 'online' : 'offline'} \u00b7 ${isStandalone() ? 'installed' : 'in browser'}<br>${esc(t('scoreNote'))}</p>`;
}
// ---------- language ----------
function applyLang() {
  document.querySelectorAll('[data-i18n]').forEach(el => { el.textContent = t(el.dataset.i18n); });
  document.querySelectorAll('[data-lang]').forEach(b => b.classList.toggle('active', b.dataset.lang === lang));
  refreshLogCount();
  if (!els.camMsg.hidden && state.camErr) els.camMsgText.textContent = camErrorText(state.camErr);
  if (state.current && !$('resultSheet').hidden) renderResult();
  if (state.lastLive && !els.liveResult.hidden && state.live) renderLiveResult(state.lastLive.r);
  if (state.model && state.engine) showModelChip(state.model);
  if (!$('modelSheet').hidden) renderModelList();
  if (!$('menuSheet').hidden) renderMenu();
  for (const [id, fn] of [['logSheet', renderLog], ['settingsSheet', fillSettings], ['guideSheet', renderGuide], ['pestsSheet', renderPests], ['installSheet', renderInstall], ['aboutSheet', renderAbout]]) if (!$(id).hidden) fn();
}
function changeLang(l) {
  if (l === lang) return;
  setLang(l);
  applyLang();
}
document.addEventListener('click', e => { const b = e.target.closest('[data-lang]'); if (b) changeLang(b.dataset.lang); });

// ---------- startup ----------
async function main() {
  const tStart = performance.now();
  applyLang();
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
    els.modelName.textContent = '\u26A0\uFE0F';
    toast(t('modelsMissing'), 6000); console.error('models.json', e);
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
    setTimeout(() => { if (!anySheetOpen()) toast(t('tipInstall'), 4000); }, 1500);
  }
  // Ask the browser not to clear the research log and offline files when the
  // phone is low on space (Safari may otherwise clear unused site data).
  try { if (navigator.storage && navigator.storage.persist && !(await navigator.storage.persisted())) await navigator.storage.persist(); } catch { /* not supported */ }
}

document.addEventListener('visibilitychange', async () => {
  if (document.hidden) { if (state.live) stopLive('app hidden'); return; }
  // Phones (especially iPhone) may stop the camera while the app is in the
  // background; start it again when the user comes back.
  if (camera.ended || (camera.stream && camera.video.paused)) {
    try { if (camera.ended) await startCamera(); else await camera.video.play(); } catch { await startCamera(); }
  }
});

main();
