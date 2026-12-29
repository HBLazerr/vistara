/**
 * Compares ThumbHashes without decoding them to pixels.
 *
 * A ThumbHash is a handful of low-frequency cosine coefficients: one luminance
 * channel (L) and two colour channels (P, Q). Distance between coefficients is
 * therefore a cheap stand-in for distance between heavily blurred images.
 * Format: https://evanw.github.io/thumbhash/
 */
type Channels = { l: number[]; p: number[]; q: number[]; shape: string };

const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

export function base64ToBytes(s: string): number[] {
  const out: number[] = [];
  let buffer = 0;
  let bits = 0;
  for (const c of s) {
    const v = ALPHABET.indexOf(c);
    if (v < 0) continue;
    buffer = ((buffer << 6) | v) & 0xffff;
    bits += 6;
    if (bits >= 8) {
      bits -= 8;
      out.push((buffer >> bits) & 255);
    }
  }
  return out;
}

export function decodeThumbhash(bytes: readonly number[]): Channels | null {
  if (bytes.length < 5) return null;
  const b = (i: number) => bytes[i] ?? 0;
  const h24 = b(0) | (b(1) << 8) | (b(2) << 16);
  const h16 = b(3) | (b(4) << 8);
  const hasAlpha = h24 >> 23 !== 0;
  const landscape = h16 >> 15 !== 0;
  const long = hasAlpha ? 5 : 7;
  const lx = Math.max(3, landscape ? long : h16 & 7);
  const ly = Math.max(3, landscape ? h16 & 7 : long);

  const start = hasAlpha ? 6 : 5;
  let index = 0;
  const ac = (nx: number, ny: number, scale: number) => {
    const out: number[] = [];
    for (let cy = 0; cy < ny; cy++)
      for (let cx = cy ? 0 : 1; cx * ny < nx * (ny - cy); cx++) {
        const nibble = (b(start + (index >> 1)) >> ((index & 1) << 2)) & 15;
        index++;
        out.push((nibble / 7.5 - 1) * scale);
      }
    return out;
  };
  const l = [(h24 & 63) / 63, ...ac(lx, ly, ((h24 >> 18) & 31) / 31)];
  const p = [((h24 >> 6) & 63) / 31.5 - 1, ...ac(3, 3, ((h16 >> 3) & 63) / 63)];
  const q = [((h24 >> 12) & 63) / 31.5 - 1, ...ac(3, 3, ((h16 >> 9) & 63) / 63)];
  return { l, p, q, shape: `${lx}x${ly}${hasAlpha ? 'a' : ''}` };
}

const squares = (a: number[], b: number[]) =>
  a.reduce((n, v, i) => n + (v - (b[i] ?? 0)) ** 2 * (i === 0 ? 1 : 0.5), 0);

/** 0 means identical. Infinity when the two cannot be compared. */
export function hashDistance(a: string, b: string): number {
  const x = decodeThumbhash(base64ToBytes(a));
  const y = decodeThumbhash(base64ToBytes(b));
  if (!x || !y || x.shape !== y.shape) return Infinity;
  return Math.sqrt(squares(x.l, y.l) + 0.5 * (squares(x.p, y.p) + squares(x.q, y.q)));
}
