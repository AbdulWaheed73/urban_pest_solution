import { describe, expect, it } from "vitest";
import { decode } from "jpeg-js";
import { makeThumbJpeg } from "../thumb";

const img = (width: number, height: number) => {
  const data = new Uint8Array(width * height * 4);
  for (let i = 0; i < width * height; i++) {
    data[i * 4] = (i % width) % 256; data[i * 4 + 1] = 100; data[i * 4 + 2] = 50; data[i * 4 + 3] = 255;
  }
  return { width, height, data };
};

describe("makeThumbJpeg", () => {
  it("caps long edge at 320 and keeps aspect ratio", () => {
    const out = decode(makeThumbJpeg(img(1200, 800)), { useTArray: true });
    expect(out.width).toBe(320);
    expect(out.height).toBe(213);
  });
  it("handles portrait", () => {
    const out = decode(makeThumbJpeg(img(600, 1200)), { useTArray: true });
    expect(out.height).toBe(320);
    expect(out.width).toBe(160);
  });
  it("does not upscale", () => {
    const out = decode(makeThumbJpeg(img(100, 50)), { useTArray: true });
    expect([out.width, out.height]).toEqual([100, 50]);
  });
});
