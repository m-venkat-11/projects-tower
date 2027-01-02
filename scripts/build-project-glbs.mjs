import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import * as THREE from 'three';
import { Document, NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dedup, meshopt, prune } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';

const OUT_DIR = path.resolve('public/models/projects');
const BASE_H = 0.1;

await MeshoptDecoder.ready;
await MeshoptEncoder.ready;

const io = new NodeIO()
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({
    'meshopt.decoder': MeshoptDecoder,
    'meshopt.encoder': MeshoptEncoder,
  });

// ============================================================================
// Zero-dependency RGBA PNG Encoder + Crisp 2D Raster Drawing Primitives
// ============================================================================
const CRC_TABLE = new Uint32Array(256);
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  CRC_TABLE[n] = c >>> 0;
}

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function makeChunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([len, typeBuf, data, crcBuf]);
}

function encodePng(width, height, rgba) {
  const raw = Buffer.alloc((width * 4 + 1) * height);
  for (let y = 0; y < height; y++) {
    const rowStart = y * (width * 4 + 1);
    raw[rowStart] = 0; // None filter
    rgba.copy(raw, rowStart + 1, y * width * 4, (y + 1) * width * 4);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  const compressed = zlib.deflateSync(raw, { level: 6 });
  return new Uint8Array(
    Buffer.concat([
      Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
      makeChunk('IHDR', ihdr),
      makeChunk('IDAT', compressed),
      makeChunk('IEND', Buffer.alloc(0)),
    ])
  );
}

class PixelCanvas {
  constructor(w, h, bg = [14, 20, 32, 255]) {
    this.w = w;
    this.h = h;
    this.buf = Buffer.alloc(w * h * 4);
    for (let i = 0; i < w * h; i++) {
      const p = i * 4;
      this.buf[p] = bg[0];
      this.buf[p + 1] = bg[1];
      this.buf[p + 2] = bg[2];
      this.buf[p + 3] = bg[3];
    }
  }
  setPx(x, y, rgba) {
    const xi = x | 0;
    const yi = y | 0;
    if (xi < 0 || xi >= this.w || yi < 0 || yi >= this.h) return;
    const p = (yi * this.w + xi) * 4;
    const a = (rgba[3] ?? 255) / 255;
    if (a >= 0.999) {
      this.buf[p] = rgba[0];
      this.buf[p + 1] = rgba[1];
      this.buf[p + 2] = rgba[2];
      this.buf[p + 3] = 255;
    } else if (a > 0) {
      const inv = 1 - a;
      this.buf[p] = Math.round(this.buf[p] * inv + rgba[0] * a);
      this.buf[p + 1] = Math.round(this.buf[p + 1] * inv + rgba[1] * a);
      this.buf[p + 2] = Math.round(this.buf[p + 2] * inv + rgba[2] * a);
      this.buf[p + 3] = 255;
    }
  }
  rect(x, y, w, h, rgba) {
    const x0 = Math.max(0, Math.floor(x));
    const y0 = Math.max(0, Math.floor(y));
    const x1 = Math.min(this.w, Math.ceil(x + w));
    const y1 = Math.min(this.h, Math.ceil(y + h));
    for (let py = y0; py < y1; py++) {
      for (let px = x0; px < x1; px++) this.setPx(px, py, rgba);
    }
  }
  roundRect(x, y, w, h, r, rgba) {
    const x0 = Math.max(0, Math.floor(x));
    const y0 = Math.max(0, Math.floor(y));
    const x1 = Math.min(this.w, Math.ceil(x + w));
    const y1 = Math.min(this.h, Math.ceil(y + h));
    for (let py = y0; py < y1; py++) {
      for (let px = x0; px < x1; px++) {
        const dx = Math.max(x + r - px, 0, px - (x + w - r));
        const dy = Math.max(y + r - py, 0, py - (y + h - r));
        if (dx * dx + dy * dy <= r * r) this.setPx(px, py, rgba);
      }
    }
  }
  circle(cx, cy, r, rgba) {
    const r2 = r * r;
    const y0 = Math.max(0, Math.floor(cy - r));
    const y1 = Math.min(this.h - 1, Math.ceil(cy + r));
    const x0 = Math.max(0, Math.floor(cx - r));
    const x1 = Math.min(this.w - 1, Math.ceil(cx + r));
    for (let py = y0; py <= y1; py++) {
      for (let px = x0; px <= x1; px++) {
        const d2 = (px - cx) ** 2 + (py - cy) ** 2;
        if (d2 <= r2) this.setPx(px, py, rgba);
      }
    }
  }
  line(x0, y0, x1, y1, thick, rgba) {
    const steps = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
    const r = thick * 0.5;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const cx = x0 + (x1 - x0) * t;
      const cy = y0 + (y1 - y0) * t;
      if (r <= 0.75) this.setPx(cx, cy, rgba);
      else this.circle(cx, cy, r, rgba);
    }
  }
  gradientV(topRgba, botRgba) {
    for (let y = 0; y < this.h; y++) {
      const t = y / Math.max(1, this.h - 1);
      const col = [
        Math.round(topRgba[0] * (1 - t) + botRgba[0] * t),
        Math.round(topRgba[1] * (1 - t) + botRgba[1] * t),
        Math.round(topRgba[2] * (1 - t) + botRgba[2] * t),
        255,
      ];
      for (let x = 0; x < this.w; x++) this.setPx(x, y, col);
    }
  }
  toPng() {
    return encodePng(this.w, this.h, this.buf);
  }
}

function makeScreenMaterial(doc, name, pngBytes, emissiveScale = 0.72) {
  const tex = doc.createTexture(name).setMimeType('image/png').setImage(pngBytes);
  return doc
    .createMaterial(name)
    .setBaseColorFactor([1, 1, 1, 1])
    .setBaseColorTexture(tex)
    .setEmissiveTexture(tex)
    .setEmissiveFactor([emissiveScale, emissiveScale, emissiveScale])
    .setRoughnessFactor(0.18)
    .setMetallicFactor(0.08);
}

function makeTexturedSurfaceMaterial(doc, name, pngBytes, rough = 0.55, metal = 0.12) {
  const tex = doc.createTexture(name).setMimeType('image/png').setImage(pngBytes);
  return doc
    .createMaterial(name)
    .setBaseColorFactor([1, 1, 1, 1])
    .setBaseColorTexture(tex)
    .setRoughnessFactor(rough)
    .setMetallicFactor(metal);
}

// Procedural texture builders tailored to each domain
function buildDashboardScreenPng(accent, variant) {
  const c = new PixelCanvas(256, 160, [11, 17, 29, 255]);
  c.gradientV([12, 20, 36], [8, 13, 24]);
  // Top window chrome
  c.rect(0, 0, 256, 22, [20, 31, 50, 255]);
  c.circle(14, 11, 3.5, [244, 92, 92, 255]);
  c.circle(26, 11, 3.5, [250, 189, 47, 255]);
  c.circle(38, 11, 3.5, [56, 211, 153, 255]);
  c.roundRect(64, 6, 140, 10, 4, [38, 56, 84, 255]);

  if (variant === 'touchpad') {
    c.roundRect(14, 30, 228, 86, 10, [19, 34, 58, 255]);
    for (let x = 26; x < 236; x += 22) c.line(x, 36, x, 110, 1, [34, 66, 105, 160]);
    for (let y = 40; y < 108; y += 22) c.line(20, y, 236, y, 1, [34, 66, 105, 160]);
    c.circle(140, 68, 18, [accent[0], accent[1], accent[2], 95]);
    c.circle(140, 68, 6, [...accent, 255]);
    c.roundRect(14, 122, 108, 26, 6, [30, 52, 88, 255]);
    c.roundRect(134, 122, 108, 26, 6, [accent[0], accent[1], accent[2], 210]);
  } else if (variant === 'code') {
    // Code editor left + memory diagram right
    c.roundRect(10, 28, 116, 122, 6, [17, 24, 39, 255]);
    const cols = [
      [168, 85, 247],
      [56, 189, 248],
      [52, 211, 153],
      [251, 191, 36],
      [56, 189, 248],
      [148, 163, 184],
    ];
    for (let r = 0; r < 9; r++) {
      const indent = (r % 3) * 10;
      const w = 44 + ((r * 29) % 52);
      c.roundRect(18 + indent, 38 + r * 12, w, 6, 2, [...cols[r % cols.length], 255]);
    }
    c.roundRect(134, 28, 112, 122, 6, [18, 29, 48, 255]);
    for (let b = 0; b < 4; b++) {
      c.roundRect(144, 38 + b * 26, 92, 18, 4, b === 1 ? [accent[0], accent[1], accent[2], 220] : [45, 65, 98, 255]);
      if (b < 3) c.line(190, 56 + b * 26, 190, 64 + b * 26, 2, [250, 204, 21, 255]);
    }
  } else if (variant === 'javadesk') {
    // Multi-file .java tabs + OpenJDK 25 code editor + terminal test judge
    c.roundRect(10, 26, 56, 12, 4, [249, 115, 22, 235]);
    c.roundRect(70, 26, 54, 12, 4, [42, 34, 52, 255]);
    c.roundRect(190, 26, 54, 12, 5, [16, 185, 129, 235]);
    c.roundRect(10, 42, 126, 108, 6, [20, 17, 29, 255]);
    const jCols = [
      [251, 146, 60],
      [232, 121, 249],
      [250, 204, 21],
      [52, 211, 153],
      [244, 114, 182],
    ];
    for (let r = 0; r < 8; r++) {
      const indent = (r % 3) * 10;
      const w = 42 + ((r * 31) % 58);
      c.roundRect(18 + indent, 52 + r * 12, w, 6, 2, [...jCols[r % jCols.length], 255]);
    }
    c.roundRect(142, 42, 104, 108, 6, [16, 22, 28, 255]);
    for (let t = 0; t < 4; t++) {
      const okCol = t < 3 ? [16, 185, 129, 230] : [251, 191, 36, 230];
      c.roundRect(150, 52 + t * 23, 24, 15, 3, okCol);
      c.roundRect(180, 55 + t * 23, 56, 8, 2, [148, 163, 184, 210]);
    }
  } else if (variant === 'ecg') {
    c.roundRect(12, 28, 138, 80, 6, [10, 24, 36, 255]);
    const pts = [68, 68, 68, 62, 68, 72, 38, 92, 54, 68, 68, 60, 68, 68];
    for (let x = 18; x < 142; x += 6) {
      const i0 = Math.floor((x - 18) / 6) % pts.length;
      const i1 = (i0 + 1) % pts.length;
      c.line(x, pts[i0], x + 6, pts[i1], 2.2, [52, 211, 153, 255]);
    }
    c.roundRect(158, 28, 86, 36, 6, [239, 68, 68, 230]);
    c.roundRect(158, 72, 86, 36, 6, [30, 58, 92, 255]);
    c.roundRect(12, 114, 232, 34, 6, [20, 36, 58, 255]);
    c.roundRect(22, 124, 140, 12, 4, [...accent, 255]);
  } else if (variant === 'waveform') {
    for (let i = 0; i < 24; i++) {
      const bh = 18 + Math.round(Math.abs(Math.sin(i * 0.45)) * 78);
      c.roundRect(14 + i * 9.6, 132 - bh, 6.5, bh, 2, i % 3 === 0 ? [244, 114, 182, 255] : [...accent, 255]);
    }
    c.line(12, 136, 244, 136, 2, [226, 232, 240, 180]);
  } else if (variant === 'charts') {
    for (let x = 20; x < 240; x += 28) c.line(x, 34, x, 136, 1, [30, 48, 74, 180]);
    const vals = [34, 52, 44, 72, 65, 92, 84, 108];
    for (let i = 0; i < vals.length; i++) {
      const h = vals[i] * 0.88;
      c.roundRect(24 + i * 27, 136 - h, 16, h, 3, i === 7 ? [52, 211, 153, 255] : [...accent, 220]);
      if (i > 0) c.line(32 + (i - 1) * 27, 136 - vals[i - 1] * 0.88, 32 + i * 27, 136 - h, 2.4, [251, 191, 36, 255]);
    }
  } else if (variant === 'news') {
    c.roundRect(12, 28, 232, 26, 4, [234, 88, 12, 230]);
    c.roundRect(12, 60, 146, 86, 6, [24, 38, 62, 255]);
    c.circle(85, 102, 28, [37, 99, 235, 220]);
    c.circle(92, 96, 14, [52, 211, 153, 210]);
    for (let r = 0; r < 4; r++) {
      c.roundRect(166, 60 + r * 22, 78, 16, 4, r === 0 ? [...accent, 240] : [34, 50, 76, 255]);
    }
  } else if (variant === 'vault') {
    const cardCols = [
      [56, 189, 248],
      [168, 85, 247],
      [251, 191, 36],
      [52, 211, 153],
    ];
    for (let row = 0; row < 2; row++) {
      for (let col = 0; col < 2; col++) {
        const cx = 14 + col * 116;
        const cy = 30 + row * 60;
        const cc = cardCols[row * 2 + col];
        c.roundRect(cx, cy, 110, 52, 7, [24, 35, 58, 255]);
        c.roundRect(cx + 8, cy + 8, 28, 10, 3, [...cc, 255]);
        c.roundRect(cx + 8, cy + 26, 86, 6, 2, [148, 163, 184, 210]);
        c.roundRect(cx + 8, cy + 37, 64, 6, 2, [100, 116, 139, 190]);
      }
    }
  } else if (variant === 'fx') {
    c.roundRect(14, 30, 108, 46, 6, [24, 42, 68, 255]);
    c.roundRect(134, 30, 108, 46, 6, [24, 54, 46, 255]);
    c.roundRect(24, 42, 42, 16, 4, [251, 191, 36, 255]);
    c.roundRect(144, 42, 42, 16, 4, [52, 211, 153, 255]);
    c.roundRect(14, 86, 228, 60, 6, [18, 28, 46, 255]);
    for (let i = 0; i < 6; i++) {
      c.line(22 + i * 38, 130 - (i % 2) * 16 - i * 4, 60 + i * 38, 118 - ((i + 1) % 3) * 12, 2.5, [52, 211, 153, 255]);
    }
  }
  return c.toPng();
}

function buildEarthGlobePng() {
  const c = new PixelCanvas(256, 128, [16, 52, 98, 255]);
  // Realistic stylized continents + subtle polar ice
  c.gradientV([20, 68, 122], [14, 48, 92]);
  c.rect(0, 0, 256, 8, [225, 238, 248, 255]);
  c.rect(0, 120, 256, 8, [225, 238, 248, 255]);
  const land = [68, 146, 88, 255];
  const landHigh = [96, 168, 108, 255];
  for (const [cx, cy, r] of [
    [54, 42, 18], [62, 54, 14], [74, 80, 14], [78, 94, 10], // Americas
    [130, 38, 14], [148, 42, 16], [176, 40, 22], [194, 52, 16], // Eurasia
    [136, 68, 15], [144, 82, 11], // Africa
    [206, 88, 12], // Australia
  ]) {
    c.circle(cx, cy, r, land);
    c.circle(cx - 2, cy - 2, r * 0.55, landHigh);
  }
  // Subtle lat/lon graticule
  for (let x = 0; x < 256; x += 32) c.line(x, 0, x, 128, 1, [148, 197, 255, 55]);
  for (let y = 16; y < 128; y += 24) c.line(0, y, 256, y, 1, [148, 197, 255, 55]);
  return c.toPng();
}

function buildCityMapPng() {
  const c = new PixelCanvas(256, 256, [34, 42, 54, 255]);
  // Realistic urban city grid + parks + river + GPS route overlay
  c.rect(0, 0, 42, 256, [21, 56, 88, 255]); // Hudson River
  c.rect(214, 0, 42, 256, [21, 56, 88, 255]); // East River
  c.rect(92, 64, 72, 56, [44, 88, 52, 255]); // Central Park
  for (let x = 52; x < 204; x += 22) c.rect(x, 4, 5, 248, [72, 82, 98, 255]);
  for (let y = 12; y < 248; y += 24) c.rect(44, y, 168, 4, [72, 82, 98, 255]);
  // Active emerald GPS highlight corridor
  c.line(64, 210, 118, 150, 5, [52, 211, 153, 255]);
  c.line(118, 150, 178, 92, 5, [52, 211, 153, 255]);
  c.line(178, 92, 188, 44, 5, [56, 189, 248, 255]);
  return c.toPng();
}

// ============================================================================
// Geometry & Palette Helpers
// ============================================================================
function createPalette(doc) {
  const mk = (name, rgba, metal = 0.15, rough = 0.4, emissive = null, doubleSided = false) => {
    const m = doc
      .createMaterial(name)
      .setBaseColorFactor(rgba)
      .setMetallicFactor(metal)
      .setRoughnessFactor(rough)
      .setDoubleSided(doubleSided);
    if (emissive) m.setEmissiveFactor(emissive);
    if (rgba[3] < 0.99) m.setAlphaMode('BLEND');
    return m;
  };
  return {
    darkAlloy: mk('DarkAlloy', [0.14, 0.17, 0.22, 1], 0.86, 0.24),
    titanium: mk('BrushedTitanium', [0.64, 0.69, 0.76, 1], 0.88, 0.24),
    chrome: mk('PolishedChrome', [0.86, 0.89, 0.93, 1], 0.96, 0.12),
    gold: mk('AnodizedGold', [0.88, 0.68, 0.26, 1], 0.92, 0.2),
    copper: mk('CopperCoil', [0.8, 0.45, 0.28, 1], 0.88, 0.24),
    matteSlate: mk('MatteSlate', [0.11, 0.13, 0.17, 1], 0.1, 0.62),
    ceramic: mk('CeramicIvory', [0.92, 0.91, 0.88, 1], 0.08, 0.28),
    walnut: mk('SatinWalnut', [0.38, 0.24, 0.15, 1], 0.06, 0.52),
    glass: mk('SapphireGlass', [0.58, 0.84, 0.98, 0.34], 0.14, 0.06, null, true),
    glassDark: mk('SmokedGlass', [0.16, 0.28, 0.44, 0.52], 0.18, 0.08, null, true),
    screenDark: mk('OledBlack', [0.05, 0.07, 0.11, 1], 0.15, 0.12),
    cyanGlow: mk('CyanLED', [0.45, 0.86, 1.0, 1], 0.1, 0.2, [0.16, 0.58, 0.88]),
    blueGlow: mk('BlueLED', [0.32, 0.62, 0.98, 1], 0.1, 0.2, [0.12, 0.42, 0.88]),
    emeraldGlow: mk('EmeraldLED', [0.24, 0.88, 0.62, 1], 0.1, 0.22, [0.08, 0.66, 0.42]),
    amberGlow: mk('AmberLED', [0.98, 0.72, 0.24, 1], 0.1, 0.22, [0.8, 0.48, 0.1]),
    coralGlow: mk('CoralLED', [0.96, 0.36, 0.34, 1], 0.1, 0.22, [0.82, 0.2, 0.18]),
    violetGlow: mk('VioletLED', [0.68, 0.5, 0.98, 1], 0.1, 0.22, [0.44, 0.28, 0.85]),
  };
}

function addGeo(doc, buf, mesh, geo, mat, opts = {}) {
  const g = geo.clone();
  if (opts.scale) g.scale(opts.scale[0], opts.scale[1], opts.scale[2]);
  if (opts.rot) {
    const m = new THREE.Matrix4().makeRotationFromEuler(
      new THREE.Euler(opts.rot[0], opts.rot[1], opts.rot[2])
    );
    g.applyMatrix4(m);
  }
  if (opts.pos) g.translate(opts.pos[0], opts.pos[1], opts.pos[2]);
  if (!g.getAttribute('normal')) g.computeVertexNormals();

  const nonIndexed = g.index ? g.toNonIndexed() : g;
  nonIndexed.computeVertexNormals();
  const posAttr = nonIndexed.getAttribute('position');
  const normAttr = nonIndexed.getAttribute('normal');
  const uvAttr = nonIndexed.getAttribute('uv');

  const prim = doc
    .createPrimitive()
    .setAttribute('POSITION', doc.createAccessor().setType('VEC3').setArray(new Float32Array(posAttr.array)).setBuffer(buf))
    .setAttribute('NORMAL', doc.createAccessor().setType('VEC3').setArray(new Float32Array(normAttr.array)).setBuffer(buf))
    .setMaterial(mat);
  if (uvAttr) {
    prim.setAttribute('TEXCOORD_0', doc.createAccessor().setType('VEC2').setArray(new Float32Array(uvAttr.array)).setBuffer(buf));
  }
  mesh.addPrimitive(prim);

  if (nonIndexed !== g) nonIndexed.dispose();
  g.dispose();
  geo.dispose();
}

function addBox(doc, buf, mesh, w, h, d, mat, pos = [0, 0, 0], rot = [0, 0, 0]) {
  addGeo(doc, buf, mesh, new THREE.BoxGeometry(w, h, d), mat, { pos, rot });
}

function addScreenPlane(doc, buf, mesh, w, h, mat, pos = [0, 0, 0], rot = [0, 0, 0]) {
  addGeo(doc, buf, mesh, new THREE.PlaneGeometry(w, h), mat, { pos, rot });
}

function addRoundedSlab(doc, buf, mesh, w, d, h, radius, mat, pos = [0, 0, 0], rot = [0, 0, 0]) {
  const hw = w / 2 - radius;
  const hd = d / 2 - radius;
  const shape = new THREE.Shape();
  shape.moveTo(-hw, -d / 2);
  shape.lineTo(hw, -d / 2);
  shape.quadraticCurveTo(w / 2, -d / 2, w / 2, -hd);
  shape.lineTo(w / 2, hd);
  shape.quadraticCurveTo(w / 2, d / 2, hw, d / 2);
  shape.lineTo(-hw, d / 2);
  shape.quadraticCurveTo(-w / 2, d / 2, -w / 2, hd);
  shape.lineTo(-w / 2, -hd);
  shape.quadraticCurveTo(-w / 2, -d / 2, -hw, -d / 2);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: h,
    bevelEnabled: true,
    bevelSegments: 2,
    steps: 1,
    bevelSize: Math.min(0.014, radius * 0.28),
    bevelThickness: Math.min(0.014, h * 0.22),
  });
  geo.rotateX(-Math.PI / 2);
  geo.computeBoundingBox();
  geo.translate(0, -geo.boundingBox.min.y, 0);
  addGeo(doc, buf, mesh, geo, mat, { pos, rot });
}

function addCyl(doc, buf, mesh, rTop, rBot, h, mat, pos = [0, 0, 0], rot = [0, 0, 0], segs = 28) {
  addGeo(doc, buf, mesh, new THREE.CylinderGeometry(rTop, rBot, h, segs), mat, { pos, rot });
}

function addTorus(doc, buf, mesh, r, tube, mat, pos = [0, 0, 0], rot = [Math.PI / 2, 0, 0]) {
  addGeo(doc, buf, mesh, new THREE.TorusGeometry(r, tube, 12, 48), mat, { pos, rot });
}

function addExhibitionStage(doc, buf, mesh, P, accentMat) {
  // Sleek dark titanium turntable plate seated at y = 0 .. 0.10
  addCyl(doc, buf, mesh, 0.72, 0.76, 0.045, P.darkAlloy, [0, 0.0225, 0], [0, 0, 0], 40);
  addCyl(doc, buf, mesh, 0.68, 0.72, 0.035, P.titanium, [0, 0.0625, 0], [0, 0, 0], 40);
  addCyl(doc, buf, mesh, 0.65, 0.66, 0.02, P.matteSlate, [0, 0.09, 0], [0, 0, 0], 40);
  addTorus(doc, buf, mesh, 0.7, 0.009, accentMat, [0, 0.08, 0]);
}

function addStandStrut(doc, buf, mesh, P, x, z, bottomY, topY) {
  const h = Math.max(0.05, topY - bottomY);
  addCyl(doc, buf, mesh, 0.018, 0.024, h, P.chrome, [x, bottomY + h / 2, z], [0, 0, 0], 14);
  addCyl(doc, buf, mesh, 0.06, 0.075, 0.022, P.titanium, [x, bottomY + 0.011, z], [0, 0, 0], 18);
}

// Shared PNG textures reused across builders
const sharedCityMap = buildCityMapPng();
const sharedEarthPng = buildEarthGlobePng();

const BUILDERS = {
  'worldport-tower.glb': {
    accent: 'cyanGlow',
    groups: {
      Comp_CityPlinth: (doc, buf, m, P) => {
        const mapMat = makeTexturedSurfaceMaterial(doc, 'CityGridTex', sharedCityMap, 0.52, 0.2);
        addRoundedSlab(doc, buf, m, 1.12, 1.12, 0.06, 0.07, P.darkAlloy, [0, BASE_H, 0]);
        addGeo(doc, buf, m, new THREE.PlaneGeometry(1.0, 1.0), mapMat, {
          pos: [0, BASE_H + 0.064, 0],
          rot: [-Math.PI / 2, 0, 0],
        });
        for (const [bx, bz, bw, bh, bd] of [
          [-0.38, -0.32, 0.18, 0.42, 0.18],
          [0.38, -0.3, 0.17, 0.36, 0.2],
          [-0.4, 0.24, 0.16, 0.28, 0.16],
          [0.4, 0.24, 0.18, 0.32, 0.16],
        ]) {
          addBox(doc, buf, m, bw, bh, bd, P.glassDark, [bx, BASE_H + 0.06 + bh / 2, bz]);
          addBox(doc, buf, m, bw + 0.01, 0.02, bd + 0.01, P.titanium, [bx, BASE_H + 0.06 + bh, bz]);
        }
      },
      Comp_TowerSpine: (doc, buf, m, P) => {
        addCyl(doc, buf, m, 0.16, 0.24, 0.98, P.glass, [0, BASE_H + 0.55, -0.02], [0, 0, 0], 24);
        addCyl(doc, buf, m, 0.1, 0.18, 0.96, P.darkAlloy, [0, BASE_H + 0.54, -0.02], [0, 0, 0], 18);
        for (const a of [0.42, -0.42, Math.PI - 0.35]) {
          addBox(doc, buf, m, 0.036, 1.18, 0.17, P.titanium, [Math.sin(a) * 0.19, BASE_H + 0.65, Math.cos(a) * 0.19], [0, a, 0]);
        }
        addCyl(doc, buf, m, 0.01, 0.05, 0.5, P.chrome, [-0.04, BASE_H + 1.26, -0.04], [0, 0, 0], 16);
        addCyl(doc, buf, m, 0.022, 0.022, 0.04, P.cyanGlow, [-0.04, BASE_H + 1.51, -0.04], [0, 0, 0], 12);
      },
      Comp_SkyDeck: (doc, buf, m, P) => {
        addBox(doc, buf, m, 0.5, 0.045, 0.36, P.titanium, [0.16, BASE_H + 0.92, 0.04]);
        addBox(doc, buf, m, 0.48, 0.016, 0.34, P.cyanGlow, [0.16, BASE_H + 0.95, 0.04]);
        addBox(doc, buf, m, 0.42, 0.18, 0.3, P.glass, [0.14, BASE_H + 1.04, 0.04]);
      },
      Comp_NavRing: (doc, buf, m, P) => {
        addTorus(doc, buf, m, 0.58, 0.015, P.gold, [0, BASE_H + 0.84, 0], [1.15, 0.35, 0]);
        addTorus(doc, buf, m, 0.46, 0.012, P.cyanGlow, [0, BASE_H + 0.84, 0], [-1.05, 0.42, 0.2]);
      },
    },
  },

  'gylphpad-controller.glb': {
    accent: 'cyanGlow',
    groups: {
      Comp_ChargerDock: (doc, buf, m, P) => {
        const scrMat = makeScreenMaterial(doc, 'HostScreen', buildDashboardScreenPng([56, 189, 248], 'charts'), 0.65);
        addRoundedSlab(doc, buf, m, 1.04, 0.68, 0.045, 0.05, P.titanium, [0, BASE_H, -0.22]);
        // Keyboard keys grid
        for (let r = 0; r < 4; r++) {
          for (let col = 0; col < 10; col++) {
            addBox(doc, buf, m, 0.068, 0.01, 0.055, P.matteSlate, [-0.36 + col * 0.08, BASE_H + 0.048, -0.34 + r * 0.07]);
          }
        }
        // Hinged lid + glowing desktop target UI
        addBox(doc, buf, m, 1.02, 0.64, 0.032, P.darkAlloy, [0, BASE_H + 0.34, -0.56], [-0.22, 0, 0]);
        addScreenPlane(doc, buf, m, 0.94, 0.56, scrMat, [0, BASE_H + 0.34, -0.54], [-0.22, 0, 0]);
      },
      Comp_PhoneBody: (doc, buf, m, P) => {
        addStandStrut(doc, buf, m, P, 0, 0.32, BASE_H, BASE_H + 0.22);
        addRoundedSlab(doc, buf, m, 0.48, 0.048, 0.84, 0.055, P.darkAlloy, [0, BASE_H + 0.14, 0.32], [-0.46, 0, 0]);
      },
      Comp_TouchGlass: (doc, buf, m, P) => {
        const padMat = makeScreenMaterial(doc, 'GylphTouchUI', buildDashboardScreenPng([56, 189, 248], 'touchpad'), 0.78);
        addScreenPlane(doc, buf, m, 0.42, 0.74, padMat, [0, BASE_H + 0.52, 0.18], [-0.46, 0, 0]);
      },
      Comp_GyroGimbal: (doc, buf, m, P) => {
        const gyY = BASE_H + 0.88;
        addStandStrut(doc, buf, m, P, 0.5, 0.2, BASE_H, gyY - 0.16);
        addTorus(doc, buf, m, 0.2, 0.013, P.gold, [0.5, gyY, 0.2], [0.4, 0.6, 0]);
        addTorus(doc, buf, m, 0.14, 0.011, P.cyanGlow, [0.5, gyY, 0.2], [-0.6, 0.2, 0.4]);
        addGeo(doc, buf, m, new THREE.OctahedronGeometry(0.075, 1), P.chrome, { pos: [0.5, gyY, 0.2] });
      },
    },
  },

  'hospital.glb': {
    accent: 'emeraldGlow',
    groups: {
      Comp_AdminBase: (doc, buf, m, P) => {
        const mapMat = makeTexturedSurfaceMaterial(doc, 'RuralClinicMap', sharedCityMap, 0.58, 0.14);
        addRoundedSlab(doc, buf, m, 1.16, 0.96, 0.07, 0.07, P.ceramic, [0, BASE_H, -0.02]);
        addGeo(doc, buf, m, new THREE.PlaneGeometry(1.04, 0.82), mapMat, {
          pos: [0, BASE_H + 0.074, -0.02],
          rot: [-Math.PI / 2, 0, 0],
        });
      },
      Comp_EmergencyWing: (doc, buf, m, P) => {
        // Sculpted 3D Beveled Medical Aid Cross Hero Beacon
        const cx = 0.0, cz = 0.06, cy = BASE_H + 0.84;
        addStandStrut(doc, buf, m, P, cx, cz, BASE_H + 0.07, cy - 0.22);
        addBox(doc, buf, m, 0.17, 0.52, 0.12, P.coralGlow, [cx, cy, cz]);
        addBox(doc, buf, m, 0.52, 0.17, 0.12, P.coralGlow, [cx, cy, cz]);
        addBox(doc, buf, m, 0.21, 0.56, 0.08, P.ceramic, [cx, cy, cz - 0.03]);
        addBox(doc, buf, m, 0.56, 0.21, 0.08, P.ceramic, [cx, cy, cz - 0.03]);
      },
      Comp_MainAtrium: (doc, buf, m, P) => {
        // Clinic Discovery Location Pin on Front-Left
        addStandStrut(doc, buf, m, P, -0.44, 0.26, BASE_H + 0.07, BASE_H + 0.42);
        addCyl(doc, buf, m, 0.15, 0.015, 0.26, P.emeraldGlow, [-0.44, BASE_H + 0.55, 0.26], [0, 0, 0], 18);
        addGeo(doc, buf, m, new THREE.SphereGeometry(0.15, 20, 14), P.emeraldGlow, { pos: [-0.44, BASE_H + 0.71, 0.26] });
        addGeo(doc, buf, m, new THREE.SphereGeometry(0.07, 16, 12), P.ceramic, { pos: [-0.44, BASE_H + 0.71, 0.34] });
      },
      Comp_PatientTower: (doc, buf, m, P) => {
        // Telemedicine Monitor Screen Stanchion
        const ecgMat = makeScreenMaterial(doc, 'SwasthyaTelemedUI', buildDashboardScreenPng([52, 211, 153], 'ecg'), 0.75);
        addBox(doc, buf, m, 0.52, 0.68, 0.06, P.darkAlloy, [0.36, BASE_H + 0.48, -0.22], [0, -0.25, 0]);
        addScreenPlane(doc, buf, m, 0.46, 0.58, ecgMat, [0.37, BASE_H + 0.48, -0.18], [0, -0.25, 0]);
      },
      Comp_HelipadRoof: (doc, buf, m, P) => {
        // Multilingual Voice Guidance Acoustic Rings
        addTorus(doc, buf, m, 0.42, 0.014, P.cyanGlow, [0, BASE_H + 1.24, 0.02]);
        addTorus(doc, buf, m, 0.28, 0.013, P.emeraldGlow, [0, BASE_H + 1.36, 0.02]);
      },
    },
  },

  'duelverse-arena.glb': {
    accent: 'amberGlow',
    groups: {
      Comp_LobbyHub: (doc, buf, m, P) => {
        addCyl(doc, buf, m, 0.7, 0.74, 0.07, P.darkAlloy, [0, BASE_H + 0.035, 0], [0, 0, 0], 8);
        addCyl(doc, buf, m, 0.62, 0.62, 0.02, P.glassDark, [0, BASE_H + 0.08, 0], [0, 0, 0], 8);
        addTorus(doc, buf, m, 0.64, 0.014, P.amberGlow, [0, BASE_H + 0.08, 0]);
      },
      Comp_PlayerPods: (doc, buf, m, P) => {
        // Sculpted Pro Gaming Controllers mounted at opposing arena wings
        for (const sx of [-1, 1]) {
          const px = sx * 0.42;
          const accent = sx < 0 ? P.cyanGlow : P.coralGlow;
          addStandStrut(doc, buf, m, P, px, 0.16, BASE_H + 0.08, BASE_H + 0.28);
          addRoundedSlab(doc, buf, m, 0.36, 0.05, 0.24, 0.05, P.darkAlloy, [px, BASE_H + 0.34, 0.16], [-0.4, -sx * 0.35, 0]);
          addGeo(doc, buf, m, new THREE.SphereGeometry(0.036, 12, 10), accent, { pos: [px - sx * 0.06, BASE_H + 0.44, 0.18] });
          addGeo(doc, buf, m, new THREE.SphereGeometry(0.036, 12, 10), P.amberGlow, { pos: [px + sx * 0.06, BASE_H + 0.42, 0.22] });
        }
      },
      Comp_ScoreboardArch: (doc, buf, m, P) => {
        const uiMat = makeScreenMaterial(doc, 'DuelScoreUI', buildDashboardScreenPng([251, 191, 36], 'charts'), 0.72);
        for (const sx of [-0.48, 0.48]) {
          addStandStrut(doc, buf, m, P, sx, -0.3, BASE_H + 0.08, BASE_H + 0.98);
        }
        addBox(doc, buf, m, 1.06, 0.42, 0.07, P.darkAlloy, [0, BASE_H + 1.04, -0.3]);
        addScreenPlane(doc, buf, m, 0.98, 0.34, uiMat, [0, BASE_H + 1.04, -0.26]);
      },
      Comp_MiniGameHolo: (doc, buf, m, P) => {
        addCyl(doc, buf, m, 0.11, 0.16, 0.14, P.gold, [0, BASE_H + 0.16, 0.02], [0, 0, 0], 18);
        addGeo(doc, buf, m, new THREE.OctahedronGeometry(0.22, 0), P.amberGlow, { pos: [0, BASE_H + 0.52, 0.02] });
        addTorus(doc, buf, m, 0.3, 0.013, P.gold, [0, BASE_H + 0.52, 0.02], [0.45, 0.2, 0]);
      },
    },
  },

  'music-studio.glb': {
    accent: 'cyanGlow',
    groups: {
      Comp_MixerConsole: (doc, buf, m, P) => {
        addBox(doc, buf, m, 0.94, 0.16, 0.54, P.darkAlloy, [0, BASE_H + 0.08, 0.12], [0.16, 0, 0]);
        for (const x of [-0.26, 0.26]) {
          addCyl(doc, buf, m, 0.13, 0.14, 0.04, P.chrome, [x, BASE_H + 0.2, 0.16], [0.16, 0, 0], 28);
          addTorus(doc, buf, m, 0.135, 0.009, P.cyanGlow, [x, BASE_H + 0.2, 0.16], [Math.PI / 2 + 0.16, 0, 0]);
        }
        for (let i = -3; i <= 3; i++) {
          const fh = 0.06 + Math.abs(Math.sin(i * 0.9)) * 0.14;
          addBox(doc, buf, m, 0.028, fh, 0.028, i % 2 === 0 ? P.cyanGlow : P.coralGlow, [i * 0.052, BASE_H + 0.22 + fh / 2, 0.02]);
        }
      },
      Comp_SynthDeck: (doc, buf, m, P) => {
        const waveMat = makeScreenMaterial(doc, 'PixelAudioHUD', buildDashboardScreenPng([56, 189, 248], 'waveform'), 0.8);
        for (const sx of [-0.4, 0.4]) addStandStrut(doc, buf, m, P, sx, -0.26, BASE_H + 0.04, BASE_H + 0.72);
        addBox(doc, buf, m, 0.96, 0.5, 0.045, P.titanium, [0, BASE_H + 0.86, -0.26], [0.06, 0, 0]);
        addScreenPlane(doc, buf, m, 0.9, 0.44, waveMat, [0, BASE_H + 0.86, -0.23], [0.06, 0, 0]);
      },
      Comp_SpeakerArray: (doc, buf, m, P) => {
        for (const sx of [-1, 1]) {
          const px = sx * 0.62;
          addBox(doc, buf, m, 0.24, 0.74, 0.28, P.darkAlloy, [px, BASE_H + 0.37, -0.04], [0, -sx * 0.28, 0]);
          addTorus(doc, buf, m, 0.08, 0.015, P.copper, [px - sx * 0.02, BASE_H + 0.34, 0.09], [0, -sx * 0.28, 0]);
          addGeo(doc, buf, m, new THREE.SphereGeometry(0.05, 16, 12), P.matteSlate, { pos: [px - sx * 0.02, BASE_H + 0.34, 0.09] });
          addTorus(doc, buf, m, 0.045, 0.01, P.cyanGlow, [px - sx * 0.02, BASE_H + 0.56, 0.09], [0, -sx * 0.28, 0]);
        }
      },
    },
  },

  'digital-room.glb': {
    accent: 'cyanGlow',
    groups: {
      Comp_IndexCore: (doc, buf, m, P) => {
        addRoundedSlab(doc, buf, m, 1.18, 1.02, 0.06, 0.07, P.walnut, [0, BASE_H, 0]);
      },
      Comp_LinkVault: (doc, buf, m, P) => {
        addBox(doc, buf, m, 0.34, 0.94, 0.32, P.darkAlloy, [-0.38, BASE_H + 0.53, -0.2]);
        for (const [ry, mat] of [
          [0.24, P.cyanGlow],
          [0.44, P.emeraldGlow],
          [0.64, P.amberGlow],
          [0.84, P.coralGlow],
        ]) {
          addBox(doc, buf, m, 0.28, 0.09, 0.34, mat, [-0.38, BASE_H + ry, -0.2]);
        }
      },
      Comp_RoomDesk: (doc, buf, m, P) => {
        const uiMat = makeScreenMaterial(doc, 'DigitalRoomDesk', buildDashboardScreenPng([56, 189, 248], 'vault'), 0.72);
        addBox(doc, buf, m, 0.6, 0.045, 0.4, P.walnut, [0.22, BASE_H + 0.42, 0.16]);
        for (const lx of [-0.24, 0.24]) addBox(doc, buf, m, 0.036, 0.36, 0.34, P.titanium, [0.22 + lx, BASE_H + 0.24, 0.16]);
        addBox(doc, buf, m, 0.46, 0.28, 0.03, P.darkAlloy, [0.22, BASE_H + 0.62, 0.04]);
        addScreenPlane(doc, buf, m, 0.42, 0.24, uiMat, [0.22, BASE_H + 0.62, 0.06]);
      },
      Comp_MediaWall: (doc, buf, m, P) => {
        const mediaMat = makeScreenMaterial(doc, 'MediaArchiveWall', buildDashboardScreenPng([244, 92, 92], 'news'), 0.74);
        addStandStrut(doc, buf, m, P, 0.22, -0.32, BASE_H + 0.06, BASE_H + 0.84);
        addBox(doc, buf, m, 0.72, 0.44, 0.04, P.darkAlloy, [0.22, BASE_H + 1.04, -0.32]);
        addScreenPlane(doc, buf, m, 0.66, 0.38, mediaMat, [0.22, BASE_H + 1.04, -0.295]);
      },
    },
  },

  'meridian-news.glb': {
    accent: 'amberGlow',
    groups: {
      Comp_BroadcastDesk: (doc, buf, m, P) => {
        addRoundedSlab(doc, buf, m, 1.08, 0.52, 0.22, 0.12, P.titanium, [0, BASE_H, 0.12]);
        addBox(doc, buf, m, 0.96, 0.04, 0.04, P.amberGlow, [0, BASE_H + 0.18, 0.36]);
      },
      Comp_TickerWall: (doc, buf, m, P) => {
        const newsMat = makeScreenMaterial(doc, 'MeridianNewsUI', buildDashboardScreenPng([251, 146, 60], 'news'), 0.74);
        addBox(doc, buf, m, 1.04, 0.62, 0.05, P.darkAlloy, [0, BASE_H + 0.76, -0.32]);
        addScreenPlane(doc, buf, m, 0.96, 0.54, newsMat, [0, BASE_H + 0.76, -0.29]);
      },
      Comp_AIRadarTools: (doc, buf, m, P) => {
        const globeMat = makeTexturedSurfaceMaterial(doc, 'EarthGlobeTex', sharedEarthPng, 0.4, 0.08);
        addStandStrut(doc, buf, m, P, 0, 0.1, BASE_H + 0.22, BASE_H + 0.56);
        addGeo(doc, buf, m, new THREE.SphereGeometry(0.24, 32, 22), globeMat, { pos: [0, BASE_H + 0.72, 0.1] });
        addTorus(doc, buf, m, 0.28, 0.015, P.gold, [0, BASE_H + 0.72, 0.1], [0.35, 0.4, 0]);
      },
      Comp_RefreshBeacon: (doc, buf, m, P) => {
        addStandStrut(doc, buf, m, P, 0.42, -0.32, BASE_H + 1.04, BASE_H + 1.24);
        addCyl(doc, buf, m, 0.2, 0.03, 0.09, P.chrome, [0.42, BASE_H + 1.32, -0.32], [0.5, -0.4, 0], 20);
        addGeo(doc, buf, m, new THREE.SphereGeometry(0.04, 12, 10), P.amberGlow, { pos: [0.42, BASE_H + 1.44, -0.24] });
      },
    },
  },

  'aego-emergency.glb': {
    accent: 'coralGlow',
    groups: {
      Comp_EmergencyBase: (doc, buf, m, P) => {
        const appMat = makeScreenMaterial(doc, 'AegoMobileUI', buildDashboardScreenPng([52, 211, 153], 'ecg'), 0.8);
        addRoundedSlab(doc, buf, m, 0.9, 0.78, 0.07, 0.07, P.ceramic, [0, BASE_H, 0.02]);
        addStandStrut(doc, buf, m, P, -0.18, 0.12, BASE_H + 0.07, BASE_H + 0.26);
        addRoundedSlab(doc, buf, m, 0.46, 0.05, 0.8, 0.05, P.darkAlloy, [-0.18, BASE_H + 0.18, 0.12], [-0.28, 0.16, 0]);
        addScreenPlane(doc, buf, m, 0.4, 0.7, appMat, [-0.17, BASE_H + 0.54, 0.06], [-0.28, 0.16, 0]);
      },
      Comp_EmergencyBeacon: (doc, buf, m, P) => {
        addStandStrut(doc, buf, m, P, 0.36, -0.08, BASE_H + 0.07, BASE_H + 0.42);
        addBox(doc, buf, m, 0.14, 0.44, 0.12, P.coralGlow, [0.36, BASE_H + 0.72, -0.08]);
        addBox(doc, buf, m, 0.44, 0.14, 0.12, P.coralGlow, [0.36, BASE_H + 0.72, -0.08]);
      },
      Comp_ChatGlass: (doc, buf, m, P) => {
        const chatMat = makeScreenMaterial(doc, 'AegoChatUI', buildDashboardScreenPng([56, 189, 248], 'vault'), 0.74);
        addStandStrut(doc, buf, m, P, 0.24, 0.22, BASE_H + 0.07, BASE_H + 0.46);
        addBox(doc, buf, m, 0.42, 0.26, 0.03, P.glass, [0.24, BASE_H + 0.62, 0.22]);
        addScreenPlane(doc, buf, m, 0.36, 0.2, chatMat, [0.24, BASE_H + 0.62, 0.24]);
      },
      Comp_ThemeFrame: (doc, buf, m, P) => {
        addBox(doc, buf, m, 0.34, 0.04, 0.06, P.ceramic, [-0.17, BASE_H + 1.18, 0]);
        addBox(doc, buf, m, 0.34, 0.04, 0.06, P.darkAlloy, [0.17, BASE_H + 1.18, 0]);
        addTorus(doc, buf, m, 0.54, 0.013, P.coralGlow, [0, BASE_H + 0.74, 0]);
      },
    },
  },

  'library-center.glb': {
    accent: 'violetGlow',
    groups: {
      Comp_KnowledgePlaza: (doc, buf, m, P) => {
        addCyl(doc, buf, m, 0.66, 0.7, 0.08, P.matteSlate, [0, BASE_H + 0.04, 0], [0, 0, 0], 32);
        addTorus(doc, buf, m, 0.68, 0.013, P.violetGlow, [0, BASE_H + 0.08, 0]);
      },
      Comp_ArchiveStacks: (doc, buf, m, P) => {
        const uiMat = makeScreenMaterial(doc, 'StudyVaultCards', buildDashboardScreenPng([168, 85, 247], 'vault'), 0.76);
        for (const sx of [-0.42, 0.42]) {
          addBox(doc, buf, m, 0.32, 0.9, 0.22, P.titanium, [sx, BASE_H + 0.53, -0.18]);
          addScreenPlane(doc, buf, m, 0.26, 0.76, uiMat, [sx, BASE_H + 0.55, -0.06]);
        }
      },
      Comp_LibraryAtrium: (doc, buf, m, P) => {
        addStandStrut(doc, buf, m, P, 0, 0.06, BASE_H + 0.08, BASE_H + 0.42);
        addBox(doc, buf, m, 0.42, 0.56, 0.42, P.glass, [0, BASE_H + 0.7, 0.06], [0, Math.PI / 4, 0]);
        addGeo(doc, buf, m, new THREE.OctahedronGeometry(0.16, 0), P.violetGlow, { pos: [0, BASE_H + 0.7, 0.06] });
      },
      Comp_LectureTheater: (doc, buf, m, P) => {
        addBox(doc, buf, m, 0.7, 0.055, 0.24, P.darkAlloy, [0, BASE_H + 0.16, 0.42], [0.35, 0, 0]);
        for (let i = -2; i <= 2; i++) addBox(doc, buf, m, 0.1, 0.036, 0.14, P.cyanGlow, [i * 0.13, BASE_H + 0.2, 0.42], [0.35, 0, 0]);
      },
    },
  },

  'commerce-hub.glb': {
    accent: 'emeraldGlow',
    groups: {
      Comp_FulfillmentHub: (doc, buf, m, P) => {
        addRoundedSlab(doc, buf, m, 1.12, 0.92, 0.07, 0.07, P.darkAlloy, [0, BASE_H, 0]);
      },
      Comp_CatalogDome: (doc, buf, m, P) => {
        const heights = [0.28, 0.48, 0.72, 0.56, 0.92];
        const mats = [P.titanium, P.blueGlow, P.emeraldGlow, P.amberGlow, P.emeraldGlow];
        heights.forEach((bh, i) => {
          addBox(doc, buf, m, 0.11, bh, 0.14, mats[i], [-0.34 + i * 0.17, BASE_H + 0.07 + bh / 2, -0.22]);
        });
      },
      Comp_StorefrontPavilion: (doc, buf, m, P) => {
        const dashMat = makeScreenMaterial(doc, 'OmniPulseDash', buildDashboardScreenPng([52, 211, 153], 'charts'), 0.76);
        addStandStrut(doc, buf, m, P, 0.28, 0.22, BASE_H + 0.07, BASE_H + 0.48);
        addBox(doc, buf, m, 0.62, 0.42, 0.04, P.darkAlloy, [0.28, BASE_H + 0.7, 0.22], [0, -0.2, 0]);
        addScreenPlane(doc, buf, m, 0.56, 0.36, dashMat, [0.285, BASE_H + 0.7, 0.245], [0, -0.2, 0]);
      },
      Comp_CheckoutAtrium: (doc, buf, m, P) => {
        addStandStrut(doc, buf, m, P, -0.36, 0.22, BASE_H + 0.07, BASE_H + 0.3);
        addCyl(doc, buf, m, 0.22, 0.06, 0.44, P.emeraldGlow, [-0.36, BASE_H + 0.56, 0.22], [0, 0, 0], 22);
        addTorus(doc, buf, m, 0.24, 0.013, P.gold, [-0.36, BASE_H + 0.78, 0.22]);
      },
    },
  },

  'ad-evidence.glb': {
    accent: 'blueGlow',
    groups: {
      Comp_VerifyBase: (doc, buf, m, P) => {
        addCyl(doc, buf, m, 0.66, 0.7, 0.07, P.titanium, [0, BASE_H + 0.035, 0], [0, 0, 0], 32);
      },
      Comp_SourcePillars: (doc, buf, m, P) => {
        for (let i = 0; i < 5; i++) {
          const a = -Math.PI * 0.75 + (i / 4) * Math.PI * 1.5;
          const px = Math.sin(a) * 0.48;
          const pz = Math.cos(a) * 0.48;
          addCyl(doc, buf, m, 0.065, 0.085, 0.66, P.darkAlloy, [px, BASE_H + 0.4, pz], [0, 0, 0], 16);
          addCyl(doc, buf, m, 0.07, 0.07, 0.06, i === 2 ? P.emeraldGlow : P.blueGlow, [px, BASE_H + 0.75, pz], [0, 0, 0], 16);
        }
      },
      Comp_ClaimPrism: (doc, buf, m, P) => {
        const auditMat = makeScreenMaterial(doc, 'AdEvidenceUI', buildDashboardScreenPng([52, 211, 153], 'vault'), 0.76);
        addStandStrut(doc, buf, m, P, 0, 0, BASE_H + 0.07, BASE_H + 0.42);
        addBox(doc, buf, m, 0.48, 0.56, 0.05, P.glass, [0, BASE_H + 0.7, 0]);
        addScreenPlane(doc, buf, m, 0.42, 0.48, auditMat, [0, BASE_H + 0.7, 0.03]);
      },
      Comp_AuditLens: (doc, buf, m, P) => {
        addStandStrut(doc, buf, m, P, 0, 0.28, BASE_H + 0.07, BASE_H + 0.7);
        addTorus(doc, buf, m, 0.23, 0.022, P.chrome, [0, BASE_H + 0.94, 0.28], [0, 0, 0]);
        addCyl(doc, buf, m, 0.21, 0.21, 0.022, P.glass, [0, BASE_H + 0.94, 0.28], [Math.PI / 2, 0, 0], 28);
      },
    },
  },

  'v-vision-engine.glb': {
    accent: 'cyanGlow',
    groups: {
      Comp_TerminalBase: (doc, buf, m, P) => {
        const codeMat = makeScreenMaterial(doc, 'VVisionCodeUI', buildDashboardScreenPng([56, 189, 248], 'code'), 0.78);
        addRoundedSlab(doc, buf, m, 1.12, 0.88, 0.07, 0.07, P.darkAlloy, [0, BASE_H, 0.02]);
        addBox(doc, buf, m, 0.72, 0.76, 0.05, P.matteSlate, [-0.18, BASE_H + 0.48, -0.22], [0, 0.14, 0]);
        addScreenPlane(doc, buf, m, 0.66, 0.68, codeMat, [-0.17, BASE_H + 0.48, -0.19], [0, 0.14, 0]);
      },
      Comp_MemoryStack: (doc, buf, m, P) => {
        for (let i = 0; i < 4; i++) {
          const y = BASE_H + 0.16 + i * 0.21;
          addBox(doc, buf, m, 0.4, 0.14, 0.34, i === 2 ? P.cyanGlow : P.titanium, [0.36, y, -0.14]);
          addBox(doc, buf, m, 0.42, 0.02, 0.36, P.matteSlate, [0.36, y + 0.08, -0.14]);
        }
      },
      Comp_PointerGraph: (doc, buf, m, P) => {
        addStandStrut(doc, buf, m, P, -0.22, 0.28, BASE_H + 0.07, BASE_H + 0.32);
        addStandStrut(doc, buf, m, P, 0.32, 0.26, BASE_H + 0.07, BASE_H + 0.32);
        addGeo(doc, buf, m, new THREE.SphereGeometry(0.13, 20, 14), P.emeraldGlow, { pos: [-0.22, BASE_H + 0.4, 0.28] });
        addGeo(doc, buf, m, new THREE.SphereGeometry(0.13, 20, 14), P.amberGlow, { pos: [0.32, BASE_H + 0.4, 0.26] });
        addCyl(doc, buf, m, 0.022, 0.022, 0.52, P.gold, [0.05, BASE_H + 0.4, 0.27], [0, 0, Math.PI / 2], 14);
      },
      Comp_ExecutionHalo: (doc, buf, m, P) => {
        addTorus(doc, buf, m, 0.54, 0.017, P.cyanGlow, [0, BASE_H + 1.12, -0.02], [Math.PI / 2 - 0.18, 0.14, 0]);
        addGeo(doc, buf, m, new THREE.OctahedronGeometry(0.11, 0), P.gold, { pos: [0.52, BASE_H + 1.22, 0.06] });
      },
    },
  },

  'pathwise-gps.glb': {
    accent: 'emeraldGlow',
    groups: {
      Comp_TerrainMap: (doc, buf, m, P) => {
        const mapMat = makeTexturedSurfaceMaterial(doc, 'PathWiseTerrain', sharedCityMap, 0.52, 0.1);
        addRoundedSlab(doc, buf, m, 1.14, 0.96, 0.08, 0.07, P.darkAlloy, [0, BASE_H, 0]);
        addGeo(doc, buf, m, new THREE.PlaneGeometry(1.02, 0.84), mapMat, {
          pos: [0, BASE_H + 0.084, 0],
          rot: [-Math.PI / 2, 0, 0],
        });
      },
      Comp_RoutePath: (doc, buf, m, P) => {
        const pts = [
          new THREE.Vector3(-0.38, BASE_H + 0.16, 0.3),
          new THREE.Vector3(-0.16, BASE_H + 0.3, 0.08),
          new THREE.Vector3(0.12, BASE_H + 0.3, -0.18),
          new THREE.Vector3(0.38, BASE_H + 0.24, -0.28),
        ];
        const curve = new THREE.CatmullRomCurve3(pts);
        addGeo(doc, buf, m, new THREE.TubeGeometry(curve, 28, 0.026, 10, false), P.emeraldGlow);
      },
      Comp_LandmarkPins: (doc, buf, m, P) => {
        for (const [px, py, pz, mat] of [
          [-0.38, BASE_H + 0.28, 0.3, P.cyanGlow],
          [0.08, BASE_H + 0.42, -0.16, P.amberGlow],
          [0.38, BASE_H + 0.36, -0.28, P.emeraldGlow],
        ]) {
          addCyl(doc, buf, m, 0.075, 0.012, 0.18, mat, [px, py, pz], [0, 0, 0], 16);
          addGeo(doc, buf, m, new THREE.SphereGeometry(0.075, 16, 12), mat, { pos: [px, py + 0.1, pz] });
        }
      },
      Comp_GpsTracker: (doc, buf, m, P) => {
        addStandStrut(doc, buf, m, P, 0, 0.04, BASE_H + 0.08, BASE_H + 0.96);
        addCyl(doc, buf, m, 0.25, 0.27, 0.075, P.gold, [0, BASE_H + 1.0, 0.04], [0, 0, 0], 28);
        addCyl(doc, buf, m, 0.21, 0.21, 0.03, P.ceramic, [0, BASE_H + 1.05, 0.04], [0, 0, 0], 28);
        addCyl(doc, buf, m, 0.01, 0.038, 0.16, P.coralGlow, [0, BASE_H + 1.08, 0.0], [Math.PI / 2, 0, 0], 8);
        addCyl(doc, buf, m, 0.01, 0.038, 0.16, P.darkAlloy, [0, BASE_H + 1.08, 0.08], [-Math.PI / 2, 0, 0], 8);
      },
    },
  },

  'finance-vault.glb': {
    accent: 'gold',
    groups: {
      Comp_TreasuryBase: (doc, buf, m, P) => {
        const fxMat = makeScreenMaterial(doc, 'CurrencyFxScreen', buildDashboardScreenPng([52, 211, 153], 'fx'), 0.78);
        addRoundedSlab(doc, buf, m, 1.12, 0.9, 0.07, 0.07, P.darkAlloy, [0, BASE_H, 0]);
        addBox(doc, buf, m, 0.62, 0.54, 0.24, P.titanium, [-0.22, BASE_H + 0.34, -0.22]);
        addScreenPlane(doc, buf, m, 0.54, 0.4, fxMat, [-0.22, BASE_H + 0.38, -0.095]);
      },
      Comp_VaultCore: (doc, buf, m, P) => {
        addBox(doc, buf, m, 0.36, 0.48, 0.36, P.darkAlloy, [0.34, BASE_H + 0.31, -0.18]);
        addTorus(doc, buf, m, 0.12, 0.017, P.gold, [0.34, BASE_H + 0.31, 0.01], [0, 0, 0]);
        addCyl(doc, buf, m, 0.036, 0.036, 0.04, P.chrome, [0.34, BASE_H + 0.31, 0.02], [Math.PI / 2, 0, 0], 14);
      },
      Comp_TradingFloor: (doc, buf, m, P) => {
        for (const [cx, r, h] of [
          [-0.22, 0.095, 0.18],
          [0.02, 0.105, 0.26],
          [0.24, 0.095, 0.2],
        ]) {
          addCyl(doc, buf, m, r, r, h, P.gold, [cx, BASE_H + 0.07 + h / 2, 0.28], [0, 0, 0], 24);
        }
      },
      Comp_ClearingTower: (doc, buf, m, P) => {
        const globeMat = makeTexturedSurfaceMaterial(doc, 'CurrencyGlobe', sharedEarthPng, 0.4, 0.12);
        addStandStrut(doc, buf, m, P, 0.02, 0.04, BASE_H + 0.07, BASE_H + 0.94);
        addBox(doc, buf, m, 0.84, 0.036, 0.055, P.gold, [0.02, BASE_H + 0.98, 0.04], [0, 0, 0.08]);
        addGeo(doc, buf, m, new THREE.SphereGeometry(0.18, 24, 16), globeMat, { pos: [0.02, BASE_H + 1.04, 0.04] });
        addTorus(doc, buf, m, 0.23, 0.011, P.emeraldGlow, [0.02, BASE_H + 1.04, 0.04], [0.45, 0.3, 0]);
        addCyl(doc, buf, m, 0.11, 0.11, 0.024, P.gold, [-0.36, BASE_H + 0.78, 0.04], [0, 0, 0], 20);
        addCyl(doc, buf, m, 0.11, 0.11, 0.024, P.gold, [0.4, BASE_H + 0.84, 0.04], [0, 0, 0], 20);
      },
    },
  },

  'javadesk-ide.glb': {
    accent: 'amberGlow',
    groups: {
      Comp_IdeWorkstation: (doc, buf, m, P) => {
        const ideMat = makeScreenMaterial(
          doc,
          'JavaDeskIdeUI',
          buildDashboardScreenPng([249, 115, 22], 'javadesk'),
          0.8
        );
        addRoundedSlab(doc, buf, m, 1.14, 0.9, 0.07, 0.07, P.darkAlloy, [0, BASE_H, 0.02]);
        // Sculpted mechanical keydeck rows front
        addBox(doc, buf, m, 0.72, 0.035, 0.28, P.titanium, [-0.08, BASE_H + 0.088, 0.24]);
        for (let r = 0; r < 3; r++) {
          for (let cIdx = 0; cIdx < 8; cIdx++) {
            addBox(
              doc,
              buf,
              m,
              0.068,
              0.022,
              0.065,
              r === 0 && cIdx > 5 ? P.copper : P.matteSlate,
              [-0.36 + cIdx * 0.08, BASE_H + 0.115, 0.15 + r * 0.085]
            );
          }
        }
        // Anodized IDE curved display chassis + OpenJDK screen
        addStandStrut(doc, buf, m, P, -0.06, -0.22, BASE_H + 0.07, BASE_H + 0.36);
        addBox(doc, buf, m, 0.84, 0.56, 0.045, P.titanium, [-0.06, BASE_H + 0.62, -0.18], [-0.08, 0, 0]);
        addScreenPlane(doc, buf, m, 0.76, 0.48, ideMat, [-0.06, BASE_H + 0.62, -0.152], [-0.08, 0, 0]);
      },
      Comp_ArenaBoard: (doc, buf, m, P) => {
        // Left Judge & Sample/Hidden Test Verification Slates
        addStandStrut(doc, buf, m, P, -0.44, 0.06, BASE_H + 0.07, BASE_H + 0.26);
        addBox(doc, buf, m, 0.28, 0.52, 0.05, P.glassDark, [-0.44, BASE_H + 0.52, 0.06], [0, 0.28, 0]);
        for (const [ri, mat] of [
          [0, P.emeraldGlow],
          [1, P.emeraldGlow],
          [2, P.amberGlow],
          [3, P.coralGlow],
        ]) {
          addBox(
            doc,
            buf,
            m,
            0.2,
            0.055,
            0.025,
            mat,
            [-0.435, BASE_H + 0.68 - ri * 0.1, 0.085],
            [0, 0.28, 0]
          );
        }
      },
      Comp_JvmMug: (doc, buf, m, P) => {
        // Copper & brushed chrome Java runtime core cup with curved steam ribbons
        addCyl(doc, buf, m, 0.16, 0.16, 0.032, P.gold, [0.42, BASE_H + 0.086, 0.12], [0, 0, 0], 24);
        addCyl(doc, buf, m, 0.13, 0.105, 0.25, P.copper, [0.42, BASE_H + 0.225, 0.12], [0, 0, 0], 28);
        addCyl(doc, buf, m, 0.12, 0.12, 0.015, P.amberGlow, [0.42, BASE_H + 0.35, 0.12], [0, 0, 0], 24);
        addTorus(doc, buf, m, 0.075, 0.016, P.chrome, [0.54, BASE_H + 0.23, 0.12], [0, 0, 0]);
        for (const sx of [-0.04, 0.04]) {
          const steam = new THREE.CatmullRomCurve3([
            new THREE.Vector3(0.42 + sx, BASE_H + 0.38, 0.12),
            new THREE.Vector3(0.42 + sx * 1.4, BASE_H + 0.48, 0.09),
            new THREE.Vector3(0.42 + sx * 0.6, BASE_H + 0.58, 0.14),
          ]);
          addGeo(doc, buf, m, new THREE.TubeGeometry(steam, 16, 0.012, 8, false), P.amberGlow);
        }
      },
      Comp_CompilerRing: (doc, buf, m, P) => {
        addTorus(doc, buf, m, 0.42, 0.018, P.gold, [0, BASE_H + 1.04, -0.02], [Math.PI / 2 - 0.18, 0.16, 0]);
        addGeo(doc, buf, m, new THREE.OctahedronGeometry(0.11, 0), P.violetGlow, {
          pos: [0, BASE_H + 1.08, 0.02],
        });
      },
    },
  },
};

fs.mkdirSync(OUT_DIR, { recursive: true });

for (const [filename, spec] of Object.entries(BUILDERS)) {
  const doc = new Document();
  const buf = doc.createBuffer('main');
  const scene = doc.createScene(filename.replace('.glb', ''));
  const P = createPalette(doc);

  let isFirstGroup = true;
  for (const [groupName, buildFn] of Object.entries(spec.groups)) {
    const node = doc.createNode(groupName);
    const mesh = doc.createMesh(groupName);
    node.setMesh(mesh);
    scene.addChild(node);

    if (isFirstGroup) {
      addExhibitionStage(doc, buf, mesh, P, P[spec.accent]);
      isFirstGroup = false;
    }

    buildFn(doc, buf, mesh, P);
  }

  await doc.transform(
    prune(),
    dedup(),
    meshopt({ encoder: MeshoptEncoder, level: 'medium' })
  );

  const glbBytes = await io.writeBinary(doc);
  fs.writeFileSync(path.join(OUT_DIR, filename), glbBytes);
  console.log(`Built textured hardware diorama ${filename} (${(glbBytes.byteLength / 1024).toFixed(1)} KB)`);
}
