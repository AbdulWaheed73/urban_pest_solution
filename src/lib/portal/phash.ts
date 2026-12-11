/** Perceptual hash helpers (SPEC section 5.2 step 5). Pure, no server imports. */

const HASH_SIZE = 8;

/** Area-average downsample of RGBA pixels to a `size`x`size` luma matrix (row-major). */
export function grayscaleResize(
  rgba: Uint8ClampedArray | Uint8Array,
  width: number,
  height: number,
  size = 32,
): Float64Array {
  const out = new Float64Array(size * size);
  for (let oy = 0; oy < size; oy++) {
    const y0 = Math.floor((oy * height) / size);
    const y1 = Math.max(y0 + 1, Math.floor(((oy + 1) * height) / size));
    for (let ox = 0; ox < size; ox++) {
      const x0 = Math.floor((ox * width) / size);
      const x1 = Math.max(x0 + 1, Math.floor(((ox + 1) * width) / size));
      let sum = 0;
      let n = 0;
      for (let y = y0; y < y1 && y < height; y++) {
        for (let x = x0; x < x1 && x < width; x++) {
          const i = (y * width + x) * 4;
          sum += 0.299 * rgba[i] + 0.587 * rgba[i + 1] + 0.114 * rgba[i + 2];
          n++;
        }
      }
      out[oy * size + ox] = n > 0 ? sum / n : 0;
    }
  }
  return out;
}

/** Naive separable 2D DCT-II of a square matrix (row-major). */
export function dct2d(matrix: Float64Array): Float64Array {
  const n = Math.round(Math.sqrt(matrix.length));
  const cos = new Float64Array(n * n);
  for (let k = 0; k < n; k++) {
    for (let i = 0; i < n; i++) cos[k * n + i] = Math.cos(((2 * i + 1) * k * Math.PI) / (2 * n));
  }
  const tmp = new Float64Array(n * n);
  for (let y = 0; y < n; y++) {
    for (let k = 0; k < n; k++) {
      let s = 0;
      for (let x = 0; x < n; x++) s += matrix[y * n + x] * cos[k * n + x];
      tmp[y * n + k] = s;
    }
  }
  const out = new Float64Array(n * n);
  for (let k = 0; k < n; k++) {
    for (let x = 0; x < n; x++) {
      let s = 0;
      for (let y = 0; y < n; y++) s += tmp[y * n + x] * cos[k * n + y];
      out[k * n + x] = s;
    }
  }
  return out;
}

/** 64-bit pHash as 16 hex chars: top-left 8x8 DCT block minus DC, thresholded at the median. */
export function phashFromGray32(gray32: Float64Array): string {
  const dct = dct2d(gray32);
  const n = Math.round(Math.sqrt(dct.length));
  const vals: number[] = [];
  for (let y = 0; y < HASH_SIZE; y++) for (let x = 0; x < HASH_SIZE; x++) vals.push(dct[y * n + x]);
  // Exclude DC (index 0) from the median; it still occupies bit 0 (always 0).
  const sorted = vals.slice(1).sort((a, b) => a - b);
  const mid = sorted.length >> 1;
  const median = sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
  let hex = "";
  for (let nib = 0; nib < 16; nib++) {
    let v = 0;
    for (let b = 0; b < 4; b++) {
      const idx = nib * 4 + b;
      v = (v << 1) | (idx > 0 && vals[idx] > median ? 1 : 0);
    }
    hex += v.toString(16);
  }
  return hex;
}

const POP = [0, 1, 1, 2, 1, 2, 2, 3, 1, 2, 2, 3, 2, 3, 3, 4];

/** Hamming distance between two equal-length hex strings. */
export function hammingHex(a: string, b: string): number {
  if (a.length !== b.length) throw new Error("hammingHex: length mismatch");
  let d = 0;
  for (let i = 0; i < a.length; i++) {
    d += POP[parseInt(a[i], 16) ^ parseInt(b[i], 16)];
  }
  return d;
}
