import { PDFDocument, PDFName, PDFNumber } from 'pdf-lib';

import { LIMIT_BYTES } from './sizes.mjs';
export const LIMIT_PAGES = 2000;
function activeBox(page, choice) {
  const crop = choice !== 'media' && page.node.CropBox();
  const trim = choice === 'trim' && page.node.TrimBox();
  if (trim) return [trim, 'TrimBox'];
  if (crop) return [crop, 'CropBox'];
  return [page.node.MediaBox(), 'MediaBox'];
}

export function measurePage(page, choice) {
  if (!['media', 'crop', 'trim'].includes(choice)) throw new Error('Unknown page box.');
  const [box, source] = activeBox(page, choice);
  const coordinates = box?.asArray().map((_, i) => box.lookup(i, PDFNumber).asNumber());
  if (coordinates?.length !== 4 || !coordinates.every(Number.isFinite)) throw new Error('Invalid page box.');
  const directUserUnit = page.node.lookupMaybe(PDFName.of('UserUnit'), PDFNumber)?.asNumber() ?? 1;
  const degrees = page.getRotation().angle;
  if (!(directUserUnit > 0) || !Number.isFinite(directUserUnit) || !Number.isInteger(degrees / 90)) {
    throw new Error('Invalid page scale or rotation.');
  }
  const [x1, y1, x2, y2] = coordinates;
  const width = Math.abs(x2 - x1) * directUserUnit;
  const height = Math.abs(y2 - y1) * directUserUnit;
  if (![width, height].every(n => Number.isFinite(n) && n > 0)) throw new Error('Invalid page size.');
  const swap = Math.abs(degrees % 180) === 90;
  return { width: swap ? height : width, height: swap ? width : height, source };
}

export async function inspectPdf(bytes, choice) {
  if (!bytes.byteLength || bytes.byteLength > LIMIT_BYTES) throw new Error('Choose a PDF up to 40 MB.');
  const prefix = new TextDecoder('ascii').decode(bytes.subarray(0, 1024));
  if (!/%PDF-\d\.\d/.test(prefix)) throw new Error('That file does not have a PDF header. Choose a PDF.');
  let pages;
  try {
    const pdf = await PDFDocument.load(bytes, { throwOnInvalidObject: true, updateMetadata: false });
    pages = pdf.getPages();
  } catch (error) {
    if (error?.name === 'EncryptedPDFError' || error?.constructor?.name === 'EncryptedPDFError' || /encrypted/.test(error?.message ?? '')) {
      throw new Error('This PDF is encrypted. Choose a copy that opens without a password.');
    }
    throw new Error('This PDF could not be read. Try opening and re-exporting it from your PDF app.');
  }
  const count = pages.length;
  if (!count || count > LIMIT_PAGES) throw new Error('Choose a PDF with 1 to 2,000 pages.');
  return pages.map((page, index) => {
    try {
      return { page: index + 1, ...measurePage(page, choice) };
    } catch {
      return { page: index + 1, invalid: true };
    }
  });
}

