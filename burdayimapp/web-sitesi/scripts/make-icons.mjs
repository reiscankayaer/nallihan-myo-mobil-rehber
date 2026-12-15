// public/icon-192.png ve icon-512.png üretir (harici bağımlılık yok). Kullanım: node scripts/make-icons.mjs
import { deflateSync } from "node:zlib";
import { writeFileSync } from "node:fs";

function crc32(buf) {
  let c, crc = 0xffffffff;
  for (let n = 0; n < buf.length; n++) {
    c = (crc ^ buf[n]) & 0xff;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    crc = (crc >>> 8) ^ c;
  }
  return (crc ^ 0xffffffff) >>> 0;
}
function chunk(type, data) {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type), data]);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}
function png(size, pixel) {
  const raw = Buffer.alloc((size * 4 + 1) * size);
  for (let y = 0; y < size; y++) {
    raw[y * (size * 4 + 1)] = 0;
    for (let x = 0; x < size; x++) {
      const [r, g, b, a] = pixel(x / size, y / size);
      const i = y * (size * 4 + 1) + 1 + x * 4;
      raw[i] = r; raw[i + 1] = g; raw[i + 2] = b; raw[i + 3] = a;
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0); ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; ihdr[9] = 6; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", ihdr), chunk("IDAT", deflateSync(raw)), chunk("IEND", Buffer.alloc(0))]);
}

const BG = [30, 58, 138, 255], W = [255, 255, 255, 255], Y = [251, 191, 36, 255];
// Kenarlarda güvenli alan bırakan (maskable) basit QR benzeri logo
const finder = (u, v, x0, y0) => {
  const s = 0.2, t = 0.045;
  const inOuter = u >= x0 && u <= x0 + s && v >= y0 && v <= y0 + s;
  const inInner = u >= x0 + t && u <= x0 + s - t && v >= y0 + t && v <= y0 + s - t;
  const inDot = u >= x0 + 0.075 && u <= x0 + s - 0.075 && v >= y0 + 0.075 && v <= y0 + s - 0.075;
  return (inOuter && !inInner) || inDot;
};
const distSeg = (px, py, ax, ay, bx, by) => {
  const dx = bx - ax, dy = by - ay;
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy)));
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
};
const pixel = (u, v) => {
  if (finder(u, v, 0.22, 0.22) || finder(u, v, 0.58, 0.22) || finder(u, v, 0.22, 0.58)) return W;
  const d = Math.min(distSeg(u, v, 0.6, 0.7, 0.67, 0.77), distSeg(u, v, 0.67, 0.77, 0.8, 0.6));
  if (d < 0.035) return Y;
  return BG;
};
for (const size of [192, 512]) writeFileSync(new URL(`../public/icon-${size}.png`, import.meta.url), png(size, pixel));
console.log("ikonlar üretildi");
