import assert from 'node:assert/strict';
import { test } from 'node:test';
import { PDFDocument, PDFName, PDFNumber, degrees } from 'pdf-lib';
import { inspectPdf } from '../src/measure.mjs';
import { PRESETS, LIMIT_BYTES, comparePages, toPoints } from '../src/sizes.mjs';

async function makePDF(setup) {
  const doc = await PDFDocument.create();
  setup(doc);
  return doc.save();
}
const inspect = async (setup, box = 'media') => inspectPdf(await makePDF(setup), box);
const letter = [612, 792];

test('US Letter and 6 × 9 convert exactly; A4 matches metric conversion', () => {
  assert.deepEqual(toPoints(...PRESETS.letter), letter);
  assert.deepEqual(toPoints(...PRESETS.book), [432, 648]);
  const a4 = toPoints(...PRESETS.a4);
  assert.ok(Math.abs(a4[0] - 595.2756) < .0001 && Math.abs(a4[1] - 841.8898) < .0001);
});

test('invalid custom dimensions and units do not pass', () => {
  for (const input of [[0, 1, 'in'], ['', 1, 'in'], [2, 'no', 'in'], [Infinity, 1, 'in'], [1, 1, 'pt'], [9000, 50, 'in']]) assert.throws(() => toPoints(...input));
});

test('checks each page and identifies mismatches', async () => {
  const result = await inspect(doc => {
    doc.addPage(letter);
    doc.addPage([612, 780]);
    doc.addPage(letter);
  });
  assert.deepEqual(result.map(p => p.page), [1, 2, 3]);
  assert.deepEqual(comparePages(result, letter).map(p => p.status), ['matches', 'different', 'matches']);
});

test('landscape rotation swaps dimensions; 180 degrees does not', async () => {
  const pages = await inspect(doc => {
    doc.addPage(letter).setRotation(degrees(-90));
    doc.addPage(letter).setRotation(degrees(180));
  });
  assert.deepEqual(pages.map(p => [p.width,p.height]), [[792, 612], letter]);
});

test('UserUnit scales both dimensions and nonzero origins do not inflate size', async () => {
  const page = (await inspect(doc => {
    const p = doc.addPage([306, 396]);
    p.setMediaBox(-5, 30, 306, 396);
    p.node.set(PDFName.of('UserUnit'), PDFNumber.of(2));
  }))[0];
  assert.deepEqual([page.width, page.height], letter);
});

test('CropBox can be inherited from the parent page tree', async () => {
  const page = (await inspect(doc => {
    const p = doc.addPage([620, 800]);
    p.node.Parent().set(PDFName.of('CropBox'), doc.context.obj([4, 4, 616, 796]));
    p.node.Parent().set(PDFName.of('Rotate'), PDFNumber.of(90));
  }, 'crop'))[0];
  assert.deepEqual(page, { page: 1, width: 792, height: 612, source: 'CropBox' });
});

test('trim, crop and media fallback is reported for each page', async () => {
  const pages = await inspect(doc => {
    const explicit = doc.addPage([620, 800]);
    explicit.setCropBox(0, 0, 618, 798);
    explicit.setTrimBox(4, 4, ...letter);
    doc.addPage([620, 800]).setCropBox(4, 4, ...letter);
    doc.addPage(letter);
  }, 'trim');
  assert.deepEqual(pages.map(p => p.source), ['TrimBox', 'CropBox', 'MediaBox']);
  assert.ok(comparePages(pages, letter).every(p => p.status === 'matches'));
});

test('slight PDF rounding is accepted; exactly 0.5 pt passes; beyond it does not', () => {
  const rows = [0.01, .5, .501].map(delta => ({ width: 612 + delta, height: 792 - delta }));
  assert.deepEqual(comparePages(rows, letter).map(p => p.status), ['matches', 'matches', 'different']);
});

test('malformed page metadata cannot be counted as a match', async () => {
  const pages = await inspect(doc => {
    doc.addPage(letter).setMediaBox(0, 0, 0, 792);
    doc.addPage(letter).node.set(PDFName.of('UserUnit'), PDFNumber.of(-2));
    doc.addPage(letter).node.set(PDFName.of('Rotate'), PDFNumber.of(45));
    doc.addPage(letter);
  });
  assert.deepEqual(comparePages(pages, letter).map(p => p.status), ['unreadable', 'unreadable', 'unreadable', 'matches']);
});

test('non-PDF, broken PDF, oversized file and invalid box are detected', async () => {
  const bytes = s => new TextEncoder().encode(s);
  await assert.rejects(inspectPdf(bytes('not a pdf'), 'media'), /PDF header/);
  await assert.rejects(inspectPdf(bytes('%PDF-1.7\nbad'), 'media'), /could not be read/);
  await assert.rejects(inspectPdf(new Uint8Array(LIMIT_BYTES + 1), 'media'), /40 MB/);
  const checked = await inspect(doc => doc.addPage(letter), 'bad');
  assert.equal(checked[0].invalid, true);
});

test('large PDFs are rejected at the page limit', async () => {
  const bytes = await makePDF(doc => { for (let i = 0; i < 2001; i++) doc.addPage(letter); });
  await assert.rejects(inspectPdf(bytes, 'media'), /2,000 pages/);
});
