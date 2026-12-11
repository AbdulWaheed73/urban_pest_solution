import { describe, expect, it } from "vitest";
import { dct2d, grayscaleResize, hammingHex, phashFromGray32 } from "../phash";

function make(w: number, h: number, fn: (x: number, y: number) => number): Uint8Array {
  const d = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const v = Math.max(0, Math.min(255, fn(x, y)));
      const i = (y * w + x) * 4;
      d[i] = v; d[i + 1] = v; d[i + 2] = v; d[i + 3] = 255;
    }
  return d;
}
const hashOf = (d: Uint8Array, w: number, h: number) => phashFromGray32(grayscaleResize(d, w, h));
// Smooth scene-like pattern.
const scene = (x: number, y: number) => 128 + 80 * Math.sin(x / 13) * Math.cos(y / 17) + (x > 150 ? 30 : 0);

describe("phash", () => {
  it("resizes to 32x32", () => {
    expect(grayscaleResize(make(100, 80, () => 10), 100, 80)).toHaveLength(1024);
  });
  it("dct of constant has energy only in DC", () => {
    const out = dct2d(new Float64Array(1024).fill(5));
    expect(Math.abs(out[1])).toBeLessThan(1e-6);
    expect(out[0]).toBeGreaterThan(100);
  });
  it("identical images -> distance 0, 16 hex chars", () => {
    const a = hashOf(make(200, 160, scene), 200, 160);
    expect(a).toMatch(/^[0-9a-f]{16}$/);
    expect(hammingHex(a, hashOf(make(200, 160, scene), 200, 160))).toBe(0);
  });
  it("slightly brightened copy -> <= 6", () => {
    const a = hashOf(make(200, 160, scene), 200, 160);
    const b = hashOf(make(200, 160, (x, y) => scene(x, y) + 12), 200, 160);
    expect(hammingHex(a, b)).toBeLessThanOrEqual(6);
  });
  it("checkerboard vs gradient -> >= 20", () => {
    const a = hashOf(make(256, 256, (x, y) => ((x >> 3) + (y >> 3)) % 2 ? 255 : 0), 256, 256);
    const b = hashOf(make(256, 256, (x) => x), 256, 256);
    expect(hammingHex(a, b)).toBeGreaterThanOrEqual(20);
  });
  it("hammingHex basics", () => {
    expect(hammingHex("0000000000000000", "ffffffffffffffff")).toBe(64);
    expect(hammingHex("0000000000000001", "0000000000000000")).toBe(1);
    expect(() => hammingHex("00", "0")).toThrow();
  });
});
