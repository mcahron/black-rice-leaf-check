// Research records kept on the phone (IndexedDB), with CSV / JSON export.

const DB_NAME = 'blackrice-research';
const DB_VERSION = 1;
let dbPromise = null;

function db() {
  if (!dbPromise) {
    dbPromise = new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const d = req.result;
        if (!d.objectStoreNames.contains('records')) d.createObjectStore('records', { keyPath: 'id' });
        if (!d.objectStoreNames.contains('inputs')) d.createObjectStore('inputs', { keyPath: 'id' });
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }
  return dbPromise;
}

async function tx(store, mode, fn) {
  const d = await db();
  return new Promise((resolve, reject) => {
    const t = d.transaction(store, mode);
    const s = t.objectStore(store);
    let result;
    Promise.resolve(fn(s)).then(r => { result = r; });
    t.oncomplete = () => resolve(result);
    t.onerror = () => reject(t.error);
    t.onabort = () => reject(t.error);
  });
}

function reqP(r) { return new Promise((res, rej) => { r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); }); }

let counter = 0;
/** Unique, sortable identifier, e.g. T-20261218-061502-123-0007-ab3f */
export function newId(prefix) {
  const d = new Date();
  const p = (v, l = 2) => String(v).padStart(l, '0');
  counter = (counter + 1) % 10000;
  const rnd = Math.random().toString(16).slice(2, 6);
  return `${prefix}-${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}-${p(d.getMilliseconds(), 3)}-${p(counter, 4)}-${rnd}`;
}

export const addRecord = rec => tx('records', 'readwrite', s => s.put(rec));
export const getRecord = id => tx('records', 'readonly', s => reqP(s.get(id)));
export async function updateRecord(id, patch) {
  const rec = await getRecord(id);
  if (!rec) return;
  Object.assign(rec, patch);
  await addRecord(rec);
}
export const allRecords = () => tx('records', 'readonly', s => reqP(s.getAll()))
  .then(list => list.sort((a, b) => (a.timestamp < b.timestamp ? -1 : 1)));
export const countRecords = () => tx('records', 'readonly', s => reqP(s.count()));
export const putInput = (id, blob) => tx('inputs', 'readwrite', s => s.put({ id, blob }));
export const getInput = id => tx('inputs', 'readonly', s => reqP(s.get(id))).then(r => r && r.blob);
export const allInputs = () => tx('inputs', 'readonly', s => reqP(s.getAll()));
export async function clearAll() {
  await tx('records', 'readwrite', s => s.clear());
  await tx('inputs', 'readwrite', s => s.clear());
}

const BASE_COLUMNS = [
  'id', 'type', 'timestamp', 'appVersion', 'deviceLabel', 'tester', 'session', 'online', 'standalone',
  'mode', 'modelId', 'modelCondition', 'modelFormat', 'modelSeed', 'threshold', 'inputId', 'pairedWith',
  'predictedIndex', 'predictedClass', 'topScore', 'status', 'displayedMessage', 'referenceLabel',
  'qualityMean', 'qualityStd', 'qualitySharpness', 'qualityIssue',
  'inferenceMs', 'endToEndMs', 'success', 'error', 'details', 'userAgent',
];

function csvCell(v) {
  if (v === null || v === undefined) return '';
  const s = typeof v === 'object' ? JSON.stringify(v) : String(v);
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function toCSV(records, classOrder) {
  const scoreCols = classOrder.map(c => `score_${c.replace(/\s+/g, '_')}`);
  const lines = [BASE_COLUMNS.concat(scoreCols).join(',')];
  for (const r of records) {
    const row = BASE_COLUMNS.map(c => csvCell(r[c]));
    const sc = Array.isArray(r.scores) ? r.scores : [];
    classOrder.forEach((_, i) => row.push(sc[i] === undefined ? '' : sc[i].toFixed(6)));
    lines.push(row.join(','));
  }
  return '\uFEFF' + lines.join('\r\n');
}

/** Same columns as the CSV, as raw values (numbers stay numbers). */
export function toRows(records, classOrder) {
  const scoreCols = classOrder.map(c => `score_${c.replace(/\s+/g, '_')}`);
  const rows = [BASE_COLUMNS.concat(scoreCols)];
  for (const r of records) {
    const row = BASE_COLUMNS.map(c => (r[c] === undefined ? null : r[c]));
    const sc = Array.isArray(r.scores) ? r.scores : [];
    classOrder.forEach((_, i) => row.push(sc[i] === undefined ? null : Number(sc[i].toFixed(6))));
    rows.push(row);
  }
  return rows;
}

function blobToDataURL(blob) {
  return new Promise((res, rej) => { const fr = new FileReader(); fr.onload = () => res(fr.result); fr.onerror = rej; fr.readAsDataURL(blob); });
}

export async function toJSON(records, meta) {
  const inputs = await allInputs();
  const images = {};
  for (const i of inputs) images[i.id] = await blobToDataURL(i.blob);
  return JSON.stringify({ meta, records, images }, null, 1);
}

/**
 * Save a file: share sheet on phones when available, otherwise a download.
 * iPhones refuse the share sheet (NotAllowedError) when building the file took
 * too long after the tap; then onBlocked(file) is called so the app can ask
 * for one more tap.
 */
export async function saveFile(name, mime, content, onBlocked) {
  const blob = content instanceof Blob ? content : new Blob([content], { type: mime });
  const file = new File([blob], name, { type: mime });
  const touch = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
  if (touch && navigator.canShare && navigator.canShare({ files: [file] })) {
    try { await navigator.share({ files: [file], title: name }); return 'shared'; }
    catch (e) {
      if (e.name === 'AbortError') return 'cancelled';
      if (e.name === 'NotAllowedError' && onBlocked) return onBlocked(file);
    }
  }
  download(blob, name);
  return 'downloaded';
}

export function download(blob, name) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}
