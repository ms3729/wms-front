export interface BarSeg {
  x: number;
  w: number;
}

const CODE39: Record<string, string> = {
  '0': 'nnnwwnwnn',
  '1': 'wnnwnnnnw',
  '2': 'nnwwnnnnw',
  '3': 'wnwwnnnnn',
  '4': 'nnnwwnnnw',
  '5': 'wnnwwnnnn',
  '6': 'nnwwwnnnn',
  '7': 'nnnwnnwnw',
  '8': 'wnnwnnwnn',
  '9': 'nnwwnnwnn',
  A: 'wnnnnwnnw',
  B: 'nnwnnwnnw',
  C: 'wnwnnwnnn',
  D: 'nnnnwwnnw',
  E: 'wnnnwwnnn',
  F: 'nnwnwwnnn',
  G: 'nnnnnwwnw',
  H: 'wnnnnwwnn',
  I: 'nnwnnwwnn',
  J: 'nnnnwwwnn',
  K: 'wnnnnnnww',
  L: 'nnwnnnnww',
  M: 'wnwnnnnwn',
  N: 'nnnnwnnww',
  O: 'wnnnwnnwn',
  P: 'nnwnwnnwn',
  Q: 'nnnnnnwww',
  R: 'wnnnnnwwn',
  S: 'nnwnnnwwn',
  T: 'nnnnwnwwn',
  U: 'wwnnnnnnw',
  V: 'nwwnnnnnw',
  W: 'wwwnnnnnn',
  X: 'nwnnwnnnw',
  Y: 'wwnnwnnnn',
  Z: 'nwwnwnnnn',
  '-': 'nwnnnnwnw',
  '.': 'wwnnnnwnn',
  ' ': 'nwwnnnwnn',
  '*': 'nwnnwnwnn',
  $: 'nwnwnwnnn',
  '/': 'nwnwnnnwn',
  '+': 'nwnnnwnwn',
  '%': 'nnnwnwnwn',
};

export function code39Bars(value: string, module = 1.4): BarSeg[] {
  const payload = `*${String(value)
    .toUpperCase()
    .replace(/[^0-9A-Z\-. $/+%]/g, '')}*`;
  const bars: BarSeg[] = [];
  let x = 0;
  for (const ch of payload) {
    const pattern = CODE39[ch];
    if (!pattern) continue;
    for (let i = 0; i < pattern.length; i++) {
      const w = (pattern[i] === 'w' ? 3 : 1) * module;
      if (i % 2 === 0) bars.push({ x, w });
      x += w;
    }
    x += module;
  }
  return bars;
}

export function barcodeWidth(bars: BarSeg[]): number {
  const last = bars[bars.length - 1];
  return last ? last.x + last.w + 2 : 0;
}

/** Unique unit barcode: product code + serial, e.g. 03010101-0001 */
export function uniqueItemBarcode(productCode: string, serial: number): string {
  const code = String(productCode)
    .toUpperCase()
    .replace(/[^0-9A-Z.\-/$+% ]/g, '');
  const seq = String(Math.max(1, Math.floor(Number(serial) || 1))).padStart(4, '0');
  return `${code}-${seq}`;
}

/** Barcode payload for a product physically stored in a specific rack. */
export function productLocationBarcode(productCode: string, rackCode: string): string {
  const product = String(productCode ?? '').trim().toUpperCase();
  const rack = String(rackCode ?? '').trim().toUpperCase();
  return `P-${product}-R-${rack}`.replace(/[^0-9A-Z\-. $/+%]/g, '-');
}
