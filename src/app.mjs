import { comparePages, LIMIT_BYTES, PRESETS, toPoints, UNIT_TO_PT } from './sizes.mjs';

const $ = id => document.getElementById(id);
const ui = Object.fromEntries([
  'pdf', 'filename', 'preset', 'width', 'height', 'unit', 'dimensions', 'landscape', 'box', 'check', 'demo',
  'status', 'results', 'summary', 'details', 'rows', 'more',
].map(id => [id, $(id)]));
const units = { in: 'in', mm: 'mm' };
let demo = false;
let jobId = 0;
let worker = null;
let expire = null;
const format = (points, unit) => {
  const value = points / UNIT_TO_PT[unit];
  return new Intl.NumberFormat('en', { maximumFractionDigits: 3 }).format(value);
};
const sizeText = (width, height, unit) => `${format(width, unit)} × ${format(height, unit)} ${units[unit]}`;

function cancel() {
  jobId++;
  if (worker) worker.terminate();
  if (expire) clearTimeout(expire);
  worker = null;
  expire = null;
  ui.check.disabled = false;
  ui.check.textContent = 'Check page sizes';
}
function resetResult() {
  cancel();
  ui.results.hidden = true;
  ui.status.textContent = '';
  ui.status.className = 'status';
}
function showError(error) {
  cancel();
  ui.status.className = 'status error';
  ui.status.textContent = error;
}
function syncDimensions() {
  const preset = PRESETS[ui.preset.value];
  ui.dimensions.hidden = !preset;
  ui.width.required = ui.height.required = !preset;
  $('custom').hidden = !!preset;
  if (preset) {
    const [w, h, unit] = preset;
    ui.dimensions.textContent = ui.landscape.checked ? `${h} × ${w} ${unit}` : `${w} × ${h} ${unit}`;
  }
  $('orientation').hidden = !preset;
}
function drawingTarget() {
  const choice = PRESETS[ui.preset.value];
  let [w, h, unit] = choice ?? [ui.width.value, ui.height.value, ui.unit.value];
  if (choice && ui.landscape.checked) [w, h] = [h, w];
  return { target: toPoints(w, h, unit), unit };
}
function showResults(pages, target, unit) {
  const mapped = comparePages(pages, target);
  const different = mapped.filter(p => p.status === 'different').length;
  const unreadable = mapped.filter(p => p.invalid).length;
  const checked = pages.length - unreadable;
  ui.status.textContent = '';
  ui.summary.dataset.tone = different || unreadable ? 'review' : 'match';
  ui.summary.textContent = different ? `${different} ${different === 1 ? 'page differs' : 'pages differ'}`
    : unreadable ? 'Some pages could not be checked' : pages.length === 1 ? 'Page size matches' : `All ${pages.length} pages match`;
  ui.details.textContent = `Expected ${sizeText(...target, unit)}. ${checked} of ${pages.length} checked. Match tolerance: 0.5 pt per side.${unreadable ? ` ${unreadable} unreadable.` : ''}`;
  ui.rows.replaceChildren();
  const ordered = [...mapped.filter(p => p.status !== 'matches'), ...mapped.filter(p => p.status === 'matches')];
  for (const row of ordered.slice(0, 200)) {
    const tr = document.createElement('tr');
    for (const value of [row.page, row.invalid ? 'Unreadable' : sizeText(row.width, row.height, unit), row.source ?? 'N/A', row.status === 'matches' ? 'Match' : row.status === 'different' ? 'Different' : 'Not checked']) {
      const td = document.createElement('td');
      td.textContent = value;
      tr.append(td);
    }
    tr.dataset.status = row.status;
    ui.rows.append(tr);
  }
  ui.more.textContent = pages.length > 200 ? `Showing 200 of ${pages.length} pages, with differences and unreadable pages first. The totals above include every page.` : '';
  ui.results.hidden = false;
}

async function run() {
  resetResult();
  const file = ui.pdf.files?.[0];
  if (!demo && !file) return showError('Choose a PDF first, or try the sample.');
  if (!demo && (file.size > LIMIT_BYTES || !file.size)) return showError('Choose a non-empty PDF up to 40 MB.');
  let expected;
  try { expected = drawingTarget(); }
  catch (e) { return showError(e.message); }
  ui.check.disabled = true;
  ui.check.textContent = 'Checking…';
  ui.status.textContent = 'Reading page sizes…';
  const thisJob = jobId;
  try {
    const buffer = demo ? null : await file.arrayBuffer();
    if (thisJob !== jobId) return;
    const url = URL.createObjectURL(new Blob([__WORKER_SOURCE__], { type: 'text/javascript' }));
    try { worker = new Worker(url); }
    finally { URL.revokeObjectURL(url); }
    worker.onmessage = ({ data }) => {
      if (thisJob !== jobId) return;
      if (data.error) return showError(data.error);
      cancel();
      showResults(data.pages, expected.target, expected.unit);
    };
    worker.onerror = () => {
      if (thisJob === jobId) showError('This browser could not run the checker. Try a current desktop browser.');
    };
    expire = setTimeout(() => {
      if (thisJob === jobId) showError('This PDF took too long to read. Try a smaller PDF or split it into sections.');
    }, 25000);
    worker.postMessage({ buffer, box: ui.box.value, demo }, buffer ? [buffer] : []);
  } catch {
    if (thisJob === jobId) showError('The file or checker could not be opened. Try a current desktop browser.');
  }
}

ui.pdf.addEventListener('change', () => {
  demo = false;
  ui.filename.textContent = ui.pdf.files?.[0]?.name || 'No PDF selected';
  resetResult();
});
for (const elem of [ui.preset, ui.landscape, ui.box, ui.width, ui.height, ui.unit]) {
  elem.addEventListener('input', () => { syncDimensions(); resetResult(); });
}
ui.check.addEventListener('click', run);
ui.demo.addEventListener('click', () => {
  demo = true;
  ui.pdf.value = '';
  ui.filename.textContent = 'Sample PDF (3 pages)';
  ui.preset.value = 'letter';
  ui.landscape.checked = false;
  ui.box.value = 'media';
  syncDimensions();
  run();
});
$('form').addEventListener('submit', (event) => { event.preventDefault(); run(); });
syncDimensions();
