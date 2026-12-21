export const LIMIT_BYTES = 40 * 1024 * 1024;
export const TOLERANCE_PT = 0.5;
export const UNIT_TO_PT = Object.freeze({ in: 72, mm: 72 / 25.4 });
export const PRESETS = Object.freeze({
  a4: [210, 297, 'mm'],
  letter: [8.5, 11, 'in'],
  book: [6, 9, 'in'],
});

export function toPoints(width, height, unit) {
  const scale = Object.hasOwn(UNIT_TO_PT, unit) && UNIT_TO_PT[unit];
  const size = [Number(width) * scale, Number(height) * scale];
  if (!scale || !size.every(n => Number.isFinite(n) && n >= 1 && n <= 14400)) {
    throw new Error('Enter a width and height between 1 and 14,400 PDF points (about 0.35 mm to 5,080 mm).');
  }
  return size;
}

export function comparePages(pages, target) {
  return pages.map(page => ({
    ...page,
    status: page.invalid ? 'unreadable' : (
      Math.abs(page.width - target[0]) <= TOLERANCE_PT && Math.abs(page.height - target[1]) <= TOLERANCE_PT
    ) ? 'matches' : 'different',
  }));
}
