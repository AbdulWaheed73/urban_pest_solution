import { encode } from "jpeg-js";

export interface DecodedImage {
  width: number;
  height: number;
  data: Uint8Array | Uint8ClampedArray;
}

/** Area-average downscale of RGBA pixels to exactly `ow`x`oh`. */
export function resizeRgba(img: DecodedImage, ow: number, oh: number): DecodedImage {
  const { width, height, data } = img;
  const out = new Uint8Array(ow * oh * 4);
  for (let oy = 0; oy < oh; oy++) {
    const y0 = Math.floor((oy * height) / oh);
    const y1 = Math.max(y0 + 1, Math.floor(((oy + 1) * height) / oh));
    for (let ox = 0; ox < ow; ox++) {
      const x0 = Math.floor((ox * width) / ow);
      const x1 = Math.max(x0 + 1, Math.floor(((ox + 1) * width) / ow));
      let r = 0, g = 0, b = 0, n = 0;
      for (let y = y0; y < y1 && y < height; y++) {
        for (let x = x0; x < x1 && x < width; x++) {
          const i = (y * width + x) * 4;
          r += data[i]; g += data[i + 1]; b += data[i + 2];
          n++;
        }
      }
      const o = (oy * ow + ox) * 4;
      out[o] = n ? r / n : 0;
      out[o + 1] = n ? g / n : 0;
      out[o + 2] = n ? b / n : 0;
      out[o + 3] = 255;
    }
  }
  return { width: ow, height: oh, data: out };
}

/** JPEG thumbnail with the long edge capped at `maxEdge`, aspect ratio preserved, never upscaled. */
export function makeThumbJpeg(decoded: DecodedImage, maxEdge = 320, quality = 72): Uint8Array {
  const scale = Math.min(1, maxEdge / Math.max(decoded.width, decoded.height));
  const ow = Math.max(1, Math.round(decoded.width * scale));
  const oh = Math.max(1, Math.round(decoded.height * scale));
  const small = scale === 1 ? decoded : resizeRgba(decoded, ow, oh);
  const encoded = encode({ width: small.width, height: small.height, data: small.data }, quality);
  return new Uint8Array(encoded.data.buffer, encoded.data.byteOffset, encoded.data.byteLength);
}
