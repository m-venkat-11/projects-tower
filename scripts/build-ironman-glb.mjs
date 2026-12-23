/**
 * Compiles & optimizes the LLIypuk CC-BY-4.0 Iron Man Mark 85 PBR model
 * (sourced from `xxjun9527/jarvis-holographic` MIT repo -> Sketchfab `8da781aa74024366844b36444c650d69`)
 * into a high-detail, web-ready Meshopt-compressed GLB at `public/models/hero/ironman-mark85.glb`.
 *
 * Preserves authentic `TEXCOORD_0` UVs, embedded `metallicRoughnessTexture` maps (x3),
 * `KHR_materials_clearcoat` + tiled clearcoat micro-roughness (`KHR_texture_transform`),
 * removes infinity-gem particle clutter, calibrates metallic crimson/titanium-gold F0 factors,
 * and bakes smooth crevice/seam Ambient Occlusion (`COLOR_0`) directly onto vertices.
 */
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import * as THREE from 'three';
import { Document, NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS, KHRMaterialsClearcoat, KHRTextureTransform } from '@gltf-transform/extensions';
import { dedup, meshopt, prune, quantize, simplify, weld } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer';

await MeshoptDecoder.ready;
await MeshoptEncoder.ready;
await MeshoptSimplifier.ready;

const RAW_FILE = path.resolve('.cache/vendor-glbs/ironman-mark85-raw.glb');
const OUT_FILE = path.resolve('public/models/hero/ironman-mark85.glb');

if (!fs.existsSync(RAW_FILE)) {
  throw new Error('Missing .cache/vendor-glbs/ironman-mark85-raw.glb');
}

// ---------- Compact Pure-Node Indexed PNG 2x Downsampler (preserves exact G=roughness, B=1.0) ----------
const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
    t[n] = c >>> 0;
  }
  return t;
})();

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const out = Buffer.allocUnsafe(12 + data.length);
  out.writeUInt32BE(data.length, 0);
  out.write(type, 4, 4, 'ascii');
  data.copy(out, 8);
  out.writeUInt32BE(crc32(out.subarray(4, 8 + data.length)), 8 + data.length);
  return out;
}

function paeth(a, b, c) {
  const p = a + b - c;
  const pa = Math.abs(p - a);
  const pb = Math.abs(p - b);
  const pc = Math.abs(p - c);
  return pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
}

function downsamplePngHalf(pngUint8) {
  const buf = Buffer.from(pngUint8);
  let off = 8;
  let w = 0, h = 0, bitDepth = 8, colorType = 0;
  let plte = null;
  const idats = [];
  while (off < buf.length) {
    const len = buf.readUInt32BE(off);
    const type = buf.toString('ascii', off + 4, off + 8);
    const payload = buf.subarray(off + 8, off + 8 + len);
    if (type === 'IHDR') {
      w = payload.readUInt32BE(0);
      h = payload.readUInt32BE(4);
      bitDepth = payload[8];
      colorType = payload[9];
    } else if (type === 'PLTE') {
      plte = payload;
    } else if (type === 'IDAT') {
      idats.push(payload);
    } else if (type === 'IEND') {
      break;
    }
    off += 12 + len;
  }
  if (bitDepth !== 8 || colorType !== 3 || !plte || w < 4 || h < 4) return pngUint8;

  const raw = zlib.inflateSync(Buffer.concat(idats));
  const stride = w + 1;
  const pixG = new Uint8Array(w * h);
  const line = new Uint8Array(w);
  const prev = new Uint8Array(w);

  for (let y = 0; y < h; y++) {
    const rowOff = y * stride;
    const filter = raw[rowOff];
    for (let x = 0; x < w; x++) {
      const f = raw[rowOff + 1 + x];
      const a = x > 0 ? line[x - 1] : 0;
      const b = prev[x];
      const c = x > 0 ? prev[x - 1] : 0;
      let val;
      if (filter === 0) val = f;
      else if (filter === 1) val = (f + a) & 0xff;
      else if (filter === 2) val = (f + b) & 0xff;
      else if (filter === 3) val = (f + ((a + b) >> 1)) & 0xff;
      else val = (f + paeth(a, b, c)) & 0xff;
      line[x] = val;
      pixG[y * w + x] = plte[val * 3 + 1]; // extract Green (roughness) channel cleanly
    }
    prev.set(line);
  }

  const nw = w >> 1;
  const nh = h >> 1;
  // Quantize downsampled Green channel to 256-entry PLTE [255, g, 255] (glTF MR: B=1.0 metal, G=roughness)
  const newPlte = Buffer.allocUnsafe(256 * 3);
  for (let i = 0; i < 256; i++) {
    newPlte[i * 3] = 255;
    newPlte[i * 3 + 1] = i;
    newPlte[i * 3 + 2] = 255;
  }

  const newRaw = Buffer.allocUnsafe(nh * (nw + 1));
  for (let y = 0; y < nh; y++) {
    const outRow = y * (nw + 1);
    newRaw[outRow] = 1; // Sub filter compresses smoothly
    const r0 = (y * 2) * w;
    const r1 = (y * 2 + 1) * w;
    let prevG = 0;
    for (let x = 0; x < nw; x++) {
      const g = (pixG[r0 + x * 2] + pixG[r0 + x * 2 + 1] + pixG[r1 + x * 2] + pixG[r1 + x * 2 + 1] + 2) >> 2;
      newRaw[outRow + 1 + x] = (g - prevG) & 0xff;
      prevG = g;
    }
  }

  const ihdr = Buffer.allocUnsafe(13);
  ihdr.writeUInt32BE(nw, 0);
  ihdr.writeUInt32BE(nh, 4);
  ihdr[8] = 8;
  ihdr[9] = 3; // indexed color
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const compressed = zlib.deflateSync(newRaw, { level: 9 });
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  return new Uint8Array(
    Buffer.concat([sig, pngChunk('IHDR', ihdr), pngChunk('PLTE', newPlte), pngChunk('IDAT', compressed), pngChunk('IEND', Buffer.alloc(0))])
  );
}

// ---------- Read Source Mark 85 Raw GLB ----------
const io = new NodeIO()
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({
    'meshopt.decoder': MeshoptDecoder,
    'meshopt.encoder': MeshoptEncoder,
  });

const srcDoc = await io.read(RAW_FILE);
const srcRoot = srcDoc.getRoot();
const srcScene = srcRoot.listScenes()[0];

const worldMeshes = [];
const walk = (node, parentMat) => {
  const matArr = node.getMatrix();
  let localMat;
  if (matArr) {
    localMat = new THREE.Matrix4().fromArray(matArr);
  } else {
    const t = node.getTranslation();
    const r = node.getRotation();
    const s = node.getScale();
    localMat = new THREE.Matrix4().compose(
      new THREE.Vector3(t[0], t[1], t[2]),
      new THREE.Quaternion(r[0], r[1], r[2], r[3]),
      new THREE.Vector3(s[0], s[1], s[2])
    );
  }
  const worldMat = parentMat.clone().multiply(localMat);
  const mesh = node.getMesh();
  if (mesh) worldMeshes.push({ mesh, worldMat });
  for (const child of node.listChildren()) walk(child, worldMat);
};
for (const child of srcScene.listChildren()) walk(child, new THREE.Matrix4());

// Compute bounds across main armor meshes (excluding glove infinity-gem particle dust)
const box = new THREE.Box3();
const v = new THREE.Vector3();
const tmp3 = [0, 0, 0];
for (const { mesh, worldMat } of worldMeshes) {
  for (const prim of mesh.listPrimitives()) {
    const mn = prim.getMaterial()?.getName() || '';
    if (mn !== 'Mat.1' && mn !== 'Mat.2' && mn !== 'material') continue;
    const pos = prim.getAttribute('POSITION');
    if (!pos) continue;
    for (let i = 0; i < pos.getCount(); i++) {
      pos.getElement(i, tmp3);
      v.set(tmp3[0], tmp3[1], tmp3[2]).applyMatrix4(worldMat);
      box.expandByPoint(v);
    }
  }
}

const size = new THREE.Vector3();
const center = new THREE.Vector3();
box.getSize(size);
box.getCenter(center);
const scaleFactor = 1.0 / Math.max(size.y, 0.001);
const shiftMat = new THREE.Matrix4()
  .makeScale(scaleFactor, scaleFactor, scaleFactor)
  .multiply(new THREE.Matrix4().makeTranslation(-center.x, -box.min.y, -center.z));

// ---------- Build Clean Output Document with Preserved Textures & Clearcoat ----------
const outDoc = new Document();
const outCCExt = outDoc.createExtension(KHRMaterialsClearcoat);
const outTTExt = outDoc.createExtension(KHRTextureTransform);
const buffer = outDoc.createBuffer('ironman');
const outScene = outDoc.createScene('IronMan_Mark85');
const rootNode = outDoc.createNode('IronMan_Suit');
outScene.addChild(rootNode);

const srcMatMap = new Map();
for (const m of srcRoot.listMaterials()) srcMatMap.set(m.getName(), m);

const cloneTex = (srcTex, name) => {
  if (!srcTex) return null;
  const img = downsamplePngHalf(srcTex.getImage());
  return outDoc.createTexture(name).setImage(img).setMimeType('image/png');
};

const texGoldMR = cloneTex(srcMatMap.get('Mat.2')?.getMetallicRoughnessTexture(), 'IM_Gold_MR');
const texGunMR = cloneTex(srcMatMap.get('material')?.getMetallicRoughnessTexture(), 'IM_Gunmetal_MR');
const texRedMR = cloneTex(srcMatMap.get('Mat.1')?.getMetallicRoughnessTexture(), 'IM_Red_MR');
const srcRedCC = srcMatMap.get('Mat.1')?.getExtension('KHR_materials_clearcoat');
const texRedCC = cloneTex(srcRedCC?.getClearcoatRoughnessTexture(), 'IM_Red_ClearcoatRough');

// 1. Hot-Rod Candy Crimson Metallic Lacquer + Clearcoat Micro-Flake
const matRed = outDoc
  .createMaterial('IM_Armor_Red')
  .setBaseColorFactor([0.44, 0.015, 0.018, 1])
  .setMetallicFactor(0.94)
  .setRoughnessFactor(0.44)
  .setEmissiveFactor([0, 0, 0]);
if (texRedMR) matRed.setMetallicRoughnessTexture(texRedMR);
const redClearcoat = outCCExt
  .createClearcoat()
  .setClearcoatFactor(1.0)
  .setClearcoatRoughnessFactor(0.18);
if (texRedCC) {
  redClearcoat.setClearcoatRoughnessTexture(texRedCC);
  const srcTT = srcRedCC?.getClearcoatRoughnessTextureInfo()?.getExtension('KHR_texture_transform');
  if (srcTT) {
    const info = redClearcoat.getClearcoatRoughnessTextureInfo();
    const tt = outTTExt.createTransform().setScale(srcTT.getScale()).setOffset(srcTT.getOffset());
    info.setExtension('KHR_texture_transform', tt);
  }
}
matRed.setExtension('KHR_materials_clearcoat', redClearcoat);

// 2. Brushed Champagne Titanium-Gold Alloy + Metallic Clearcoat
const matGold = outDoc
  .createMaterial('IM_Armor_Gold')
  .setBaseColorFactor([0.72, 0.46, 0.074, 1])
  .setMetallicFactor(0.96)
  .setRoughnessFactor(0.32)
  .setEmissiveFactor([0, 0, 0]);
if (texGoldMR) matGold.setMetallicRoughnessTexture(texGoldMR);
const goldClearcoat = outCCExt
  .createClearcoat()
  .setClearcoatFactor(0.84)
  .setClearcoatRoughnessFactor(0.18);
matGold.setExtension('KHR_materials_clearcoat', goldClearcoat);

// 3. Machined Titanium Steel for Arc Reactor Ring & Deep Mechanical Joints ONLY (exterior trim moved to Candy Crimson)
const matGunmetal = outDoc
  .createMaterial('IM_Armor_Gunmetal')
  .setBaseColorFactor([0.095, 0.105, 0.125, 1])
  .setMetallicFactor(0.78)
  .setRoughnessFactor(0.4)
  .setEmissiveFactor([0, 0, 0]);
if (texGunMR) matGunmetal.setMetallicRoughnessTexture(texGunMR);

// 4. Emissive Arc Reactor, Eyes & Repulsors
const matGlow = outDoc
  .createMaterial('IM_Core_Glow')
  .setBaseColorFactor([0.92, 0.98, 1.0, 1])
  .setMetallicFactor(0.0)
  .setRoughnessFactor(0.12)
  .setEmissiveFactor([0.85, 0.96, 1.0]);

const buckets = new Map([
  ['IM_Armor_Red', { mat: matRed, pos: [], norm: [], uv: [], idx: [], vertexOffset: 0 }],
  ['IM_Armor_Gold', { mat: matGold, pos: [], norm: [], uv: [], idx: [], vertexOffset: 0 }],
  ['IM_Armor_Gunmetal', { mat: matGunmetal, pos: [], norm: [], uv: [], idx: [], vertexOffset: 0 }],
  ['IM_Core_Glow', { mat: matGlow, pos: [], norm: [], uv: [], idx: [], vertexOffset: 0 }],
]);

const normMat = new THREE.Matrix3();
const pV = new THREE.Vector3();
const nV = new THREE.Vector3();
const uv2 = [0, 0];

for (const { mesh, worldMat } of worldMeshes) {
  const totalMat = shiftMat.clone().multiply(worldMat);
  normMat.getNormalMatrix(totalMat);

  for (const srcPrim of mesh.listPrimitives()) {
    const srcName = srcPrim.getMaterial()?.getName() || '';
    let targetKey = null;
    if (srcName === 'Mat.1') targetKey = 'IM_Armor_Red';
    else if (srcName === 'Mat.2') targetKey = 'IM_Armor_Gold';
    else if (srcName === 'material') targetKey = 'IM_Armor_Gunmetal';
    else if (srcName === 'material_3') targetKey = 'IM_Core_Glow';
    if (!targetKey) continue;

    const posAttr = srcPrim.getAttribute('POSITION');
    if (!posAttr) continue;
    const normAttr = srcPrim.getAttribute('NORMAL');
    const uvAttr = srcPrim.getAttribute('TEXCOORD_0');
    const idxAttr = srcPrim.getIndices();
    const bucket = buckets.get(targetKey);
    const baseOff = bucket.vertexOffset;
    const count = posAttr.getCount();

    for (let i = 0; i < count; i++) {
      posAttr.getElement(i, tmp3);
      pV.set(tmp3[0], tmp3[1], tmp3[2]).applyMatrix4(totalMat);
      bucket.pos.push(pV.x, pV.y, pV.z);

      if (normAttr) {
        normAttr.getElement(i, tmp3);
        nV.set(tmp3[0], tmp3[1], tmp3[2]).applyMatrix3(normMat).normalize();
      } else {
        nV.set(0, 1, 0);
      }
      bucket.norm.push(nV.x, nV.y, nV.z);

      if (uvAttr) {
        uvAttr.getElement(i, uv2);
        bucket.uv.push(uv2[0], uv2[1]);
      } else {
        bucket.uv.push(0.5, 0.5);
      }
    }

    if (idxAttr) {
      for (let k = 0; k < idxAttr.getCount(); k++) {
        bucket.idx.push(baseOff + idxAttr.getScalar(k));
      }
    } else {
      for (let k = 0; k < count; k++) bucket.idx.push(baseOff + k);
    }
    bucket.vertexOffset += count;
  }
}

for (const [key, b] of buckets.entries()) {
  if (b.vertexOffset === 0) continue;
  const mesh = outDoc.createMesh(key);
  const node = outDoc.createNode(key);
  node.setMesh(mesh);
  rootNode.addChild(node);

  const prim = outDoc
    .createPrimitive()
    .setAttribute('POSITION', outDoc.createAccessor().setType('VEC3').setArray(new Float32Array(b.pos)).setBuffer(buffer))
    .setAttribute('NORMAL', outDoc.createAccessor().setType('VEC3').setArray(new Float32Array(b.norm)).setBuffer(buffer))
    .setAttribute('TEXCOORD_0', outDoc.createAccessor().setType('VEC2').setArray(new Float32Array(b.uv)).setBuffer(buffer))
    .setMaterial(b.mat);

  const typedIdx = b.vertexOffset > 65535 ? new Uint32Array(b.idx) : new Uint16Array(b.idx);
  prim.setIndices(outDoc.createAccessor().setType('SCALAR').setArray(typedIdx).setBuffer(buffer));
  mesh.addPrimitive(prim);
}

// Stage 1: Weld & simplify geometry preserving TEXCOORD_0
await outDoc.transform(
  weld({ tolerance: 0.0004 }),
  simplify({ simplifier: MeshoptSimplifier, ratio: 0.045, error: 0.0022 }),
  prune()
);

// Stage 2: Compute Smooth Structural Ambient Occlusion (COLOR_0) over simplified armor vertices
const GX = 64, GY = 128, GZ = 48;
const GRID_MIN = [-0.36, -0.01, -0.26];
const GRID_MAX = [0.36, 1.01, 0.26];
const DX = (GRID_MAX[0] - GRID_MIN[0]) / GX;
const DY = (GRID_MAX[1] - GRID_MIN[1]) / GY;
const DZ = (GRID_MAX[2] - GRID_MIN[2]) / GZ;
const occGrid = new Uint8Array(GX * GY * GZ);

const setVoxel = (x, y, z) => {
  const ix = Math.floor((x - GRID_MIN[0]) / DX);
  const iy = Math.floor((y - GRID_MIN[1]) / DY);
  const iz = Math.floor((z - GRID_MIN[2]) / DZ);
  if (ix >= 0 && ix < GX && iy >= 0 && iy < GY && iz >= 0 && iz < GZ) {
    occGrid[(iy * GZ + iz) * GX + ix] = 1;
  }
};

// Rasterize all triangles densely into 3D voxel occupancy grid
for (const m of outDoc.getRoot().listMeshes()) {
  if (m.getName() === 'IM_Core_Glow') continue;
  for (const p of m.listPrimitives()) {
    const pos = p.getAttribute('POSITION').getArray();
    const idx = p.getIndices().getArray();
    for (let k = 0; k < idx.length; k += 3) {
      const a = idx[k] * 3, b = idx[k + 1] * 3, c = idx[k + 2] * 3;
      const ax = pos[a], ay = pos[a + 1], az = pos[a + 2];
      const bx = pos[b], by = pos[b + 1], bz = pos[b + 2];
      const cx = pos[c], cy = pos[c + 1], cz = pos[c + 2];
      setVoxel(ax, ay, az);
      setVoxel(bx, by, bz);
      setVoxel(cx, cy, cz);
      setVoxel((ax + bx) * 0.5, (ay + by) * 0.5, (az + bz) * 0.5);
      setVoxel((bx + cx) * 0.5, (by + cy) * 0.5, (bz + cz) * 0.5);
      setVoxel((cx + ax) * 0.5, (cy + ay) * 0.5, (cz + az) * 0.5);
      setVoxel((ax + bx + cx) / 3, (ay + by + cy) / 3, (az + bz + cz) / 3);
    }
  }
}

// Fibonacci hemisphere offsets around Z-up (rotated per vertex normal)
const HEMI_RAYS = [];
const N_RAYS = 16;
const goldenAngle = Math.PI * (3 - Math.sqrt(5));
for (let i = 0; i < N_RAYS; i++) {
  const z = 0.22 + 0.72 * ((i + 0.5) / N_RAYS);
  const r = Math.sqrt(Math.max(0, 1 - z * z));
  const th = goldenAngle * i;
  HEMI_RAYS.push([Math.cos(th) * r, Math.sin(th) * r, z]);
}
const STEP_DISTS = [0.018, 0.032, 0.052, 0.078, 0.11];

const rayOrigin = new THREE.Vector3();
const normalV = new THREE.Vector3();
const tangentV = new THREE.Vector3();
const bitanV = new THREE.Vector3();
const upRef = new THREE.Vector3();

for (const m of outDoc.getRoot().listMeshes()) {
  const isGlow = m.getName() === 'IM_Core_Glow';
  for (const p of m.listPrimitives()) {
    const posAttr = p.getAttribute('POSITION');
    const normAttr = p.getAttribute('NORMAL');
    const idxArr = p.getIndices().getArray();
    const posArr = posAttr.getArray();
    const normArr = normAttr.getArray();
    const vCount = posAttr.getCount();

    const aoVals = new Float32Array(vCount);
    if (isGlow) {
      aoVals.fill(1.0);
    } else {
      for (let i = 0; i < vCount; i++) {
        const px = posArr[i * 3], py = posArr[i * 3 + 1], pz = posArr[i * 3 + 2];
        normalV.set(normArr[i * 3], normArr[i * 3 + 1], normArr[i * 3 + 2]).normalize();
        upRef.set(Math.abs(normalV.y) > 0.85 ? 1 : 0, Math.abs(normalV.y) > 0.85 ? 0 : 1, 0);
        tangentV.crossVectors(upRef, normalV).normalize();
        bitanV.crossVectors(normalV, tangentV);

        rayOrigin.set(px + normalV.x * 0.008, py + normalV.y * 0.008, pz + normalV.z * 0.008);
        let hits = 0;
        for (let r = 0; r < N_RAYS; r++) {
          const hr = HEMI_RAYS[r];
          const dx = tangentV.x * hr[0] + bitanV.x * hr[1] + normalV.x * hr[2];
          const dy = tangentV.y * hr[0] + bitanV.y * hr[1] + normalV.y * hr[2];
          const dz = tangentV.z * hr[0] + bitanV.z * hr[1] + normalV.z * hr[2];
          for (let s = 0; s < STEP_DISTS.length; s++) {
            const dist = STEP_DISTS[s];
            const sx = rayOrigin.x + dx * dist;
            const sy = rayOrigin.y + dy * dist;
            const sz = rayOrigin.z + dz * dist;
            const ix = Math.floor((sx - GRID_MIN[0]) / DX);
            const iy = Math.floor((sy - GRID_MIN[1]) / DY);
            const iz = Math.floor((sz - GRID_MIN[2]) / DZ);
            if (ix >= 0 && ix < GX && iy >= 0 && iy < GY && iz >= 0 && iz < GZ) {
              if (occGrid[(iy * GZ + iz) * GX + ix]) {
                hits += 1.0 - s * 0.14;
                break;
              }
            }
          }
        }
        const rawAo = 1.0 - (hits / N_RAYS) * 0.62;
        aoVals[i] = Math.max(0.42, Math.min(1.0, rawAo));
      }

      // 2 Laplacian neighbor-smoothing passes along mesh triangles for silky crevice gradients
      for (let pass = 0; pass < 2; pass++) {
        const accum = new Float32Array(vCount);
        const wts = new Uint16Array(vCount);
        for (let i = 0; i < vCount; i++) {
          accum[i] = aoVals[i] * 2;
          wts[i] = 2;
        }
        for (let k = 0; k < idxArr.length; k += 3) {
          const i0 = idxArr[k], i1 = idxArr[k + 1], i2 = idxArr[k + 2];
          accum[i0] += aoVals[i1] + aoVals[i2];
          wts[i0] += 2;
          accum[i1] += aoVals[i0] + aoVals[i2];
          wts[i1] += 2;
          accum[i2] += aoVals[i0] + aoVals[i1];
          wts[i2] += 2;
        }
        for (let i = 0; i < vCount; i++) aoVals[i] = accum[i] / wts[i];
      }
    }

    const colArr = new Float32Array(vCount * 3);
    for (let i = 0; i < vCount; i++) {
      const c = aoVals[i];
      colArr[i * 3] = c;
      colArr[i * 3 + 1] = c;
      colArr[i * 3 + 2] = c;
    }
    p.setAttribute('COLOR_0', outDoc.createAccessor().setType('VEC3').setArray(colArr).setBuffer(buffer));
  }
}

// Stage 2.5: Reclassify exterior Gunmetal armor shells (neck, traps, ribs, thigh borders, forearm plates)
// cleanly to Candy Crimson (IM_Armor_Red) via connected components so Crimson & Gold dominate (>82%)!
const gunMesh = outDoc.getRoot().listMeshes().find((m) => m.getName() === 'IM_Armor_Gunmetal');
const redMesh = outDoc.getRoot().listMeshes().find((m) => m.getName() === 'IM_Armor_Red');
if (gunMesh && redMesh) {
  const gp = gunMesh.listPrimitives()[0];
  const rp = redMesh.listPrimitives()[0];
  const gPos = gp.getAttribute('POSITION').getArray();
  const gNorm = gp.getAttribute('NORMAL').getArray();
  const gUv = gp.getAttribute('TEXCOORD_0').getArray();
  const gCol = gp.getAttribute('COLOR_0').getArray();
  const gIdx = gp.getIndices().getArray();
  const gVc = gp.getAttribute('POSITION').getCount();

  const parent = new Int32Array(gVc);
  for (let i = 0; i < gVc; i++) parent[i] = i;
  const find = (x) => {
    while (parent[x] !== x) {
      parent[x] = parent[parent[x]];
      x = parent[x];
    }
    return x;
  };
  const uni = (a, b) => {
    const ra = find(a);
    const rb = find(b);
    if (ra !== rb) parent[rb] = ra;
  };
  const weldMap = new Map();
  for (let i = 0; i < gVc; i++) {
    const key = `${Math.round(gPos[i * 3] * 1e4)},${Math.round(gPos[i * 3 + 1] * 1e4)},${Math.round(gPos[i * 3 + 2] * 1e4)}`;
    if (weldMap.has(key)) uni(i, weldMap.get(key));
    else weldMap.set(key, i);
  }
  for (let k = 0; k < gIdx.length; k += 3) {
    uni(gIdx[k], gIdx[k + 1]);
    uni(gIdx[k + 1], gIdx[k + 2]);
  }

  const comps = new Map();
  for (let k = 0; k < gIdx.length; k += 3) {
    const r = find(gIdx[k]);
    let c = comps.get(r);
    if (!c) {
      c = { tris: 0, sx: 0, sy: 0, sz: 0, sao: 0, maxY: -9 };
      comps.set(r, c);
    }
    const i0 = gIdx[k];
    const x = gPos[i0 * 3], y = gPos[i0 * 3 + 1], z = gPos[i0 * 3 + 2];
    c.tris++;
    c.sx += x;
    c.sy += y;
    c.sz += z;
    c.sao += gCol[i0 * 3];
    if (y > c.maxY) c.maxY = y;
  }

  const keepComp = new Set();
  for (const [r, c] of comps.entries()) {
    const cx = c.sx / c.tris, cy = c.sy / c.tris, cz = c.sz / c.tris, ao = c.sao / c.tris;
    const isArcBezel = cy > 0.72 && cy < 0.79 && Math.abs(cx) < 0.045 && cz > 0.06;
    const isSole = c.maxY < 0.045;
    const isDeepCrease = ao < 0.69;
    const isKneeJoint = cy > 0.23 && cy < 0.32 && cz < 0.005 && ao < 0.76;
    const isElbowJoint = Math.abs(cx) > 0.14 && Math.abs(cx) < 0.20 && cy > 0.54 && cy < 0.64 && ao < 0.76;
    const isArmpit = Math.abs(cx) > 0.095 && Math.abs(cx) < 0.145 && cy > 0.72 && cy < 0.81 && cz < 0.025 && ao < 0.75;
    if (isArcBezel || isSole || isDeepCrease || isKneeJoint || isElbowJoint || isArmpit) {
      keepComp.add(r);
    }
  }

  const rPosList = Array.from(rp.getAttribute('POSITION').getArray());
  const rNormList = Array.from(rp.getAttribute('NORMAL').getArray());
  const rUvList = Array.from(rp.getAttribute('TEXCOORD_0').getArray());
  const rColList = Array.from(rp.getAttribute('COLOR_0').getArray());
  const rIdxList = Array.from(rp.getIndices().getArray());

  const gNewPos = [], gNewNorm = [], gNewUv = [], gNewCol = [], gNewIdx = [];
  const gunRemap = new Int32Array(gVc).fill(-1);
  const redRemap = new Int32Array(gVc).fill(-1);
  let movedTris = 0;

  for (let k = 0; k < gIdx.length; k += 3) {
    const r = find(gIdx[k]);
    const tri = [gIdx[k], gIdx[k + 1], gIdx[k + 2]];
    if (keepComp.has(r)) {
      for (const vi of tri) {
        let ni = gunRemap[vi];
        if (ni === -1) {
          ni = gNewPos.length / 3;
          gunRemap[vi] = ni;
          gNewPos.push(gPos[vi * 3], gPos[vi * 3 + 1], gPos[vi * 3 + 2]);
          gNewNorm.push(gNorm[vi * 3], gNorm[vi * 3 + 1], gNorm[vi * 3 + 2]);
          gNewUv.push(gUv[vi * 2], gUv[vi * 2 + 1]);
          gNewCol.push(gCol[vi * 3], gCol[vi * 3 + 1], gCol[vi * 3 + 2]);
        }
        gNewIdx.push(ni);
      }
    } else {
      movedTris++;
      for (const vi of tri) {
        let ni = redRemap[vi];
        if (ni === -1) {
          ni = rPosList.length / 3;
          redRemap[vi] = ni;
          rPosList.push(gPos[vi * 3], gPos[vi * 3 + 1], gPos[vi * 3 + 2]);
          rNormList.push(gNorm[vi * 3], gNorm[vi * 3 + 1], gNorm[vi * 3 + 2]);
          rUvList.push(gUv[vi * 2], gUv[vi * 2 + 1]);
          rColList.push(gCol[vi * 3], gCol[vi * 3 + 1], gCol[vi * 3 + 2]);
        }
        rIdxList.push(ni);
      }
    }
  }

  console.log(`Reassigned ${movedTris} exterior trim tris from Gunmetal -> Candy Crimson (kept ${gNewIdx.length / 3} joint/bezel tris)`);

  gp.setAttribute('POSITION', outDoc.createAccessor().setType('VEC3').setArray(new Float32Array(gNewPos)).setBuffer(buffer));
  gp.setAttribute('NORMAL', outDoc.createAccessor().setType('VEC3').setArray(new Float32Array(gNewNorm)).setBuffer(buffer));
  gp.setAttribute('TEXCOORD_0', outDoc.createAccessor().setType('VEC2').setArray(new Float32Array(gNewUv)).setBuffer(buffer));
  gp.setAttribute('COLOR_0', outDoc.createAccessor().setType('VEC3').setArray(new Float32Array(gNewCol)).setBuffer(buffer));
  gp.setIndices(outDoc.createAccessor().setType('SCALAR').setArray(gNewPos.length / 3 > 65535 ? new Uint32Array(gNewIdx) : new Uint16Array(gNewIdx)).setBuffer(buffer));

  rp.setAttribute('POSITION', outDoc.createAccessor().setType('VEC3').setArray(new Float32Array(rPosList)).setBuffer(buffer));
  rp.setAttribute('NORMAL', outDoc.createAccessor().setType('VEC3').setArray(new Float32Array(rNormList)).setBuffer(buffer));
  rp.setAttribute('TEXCOORD_0', outDoc.createAccessor().setType('VEC2').setArray(new Float32Array(rUvList)).setBuffer(buffer));
  rp.setAttribute('COLOR_0', outDoc.createAccessor().setType('VEC3').setArray(new Float32Array(rColList)).setBuffer(buffer));
  rp.setIndices(outDoc.createAccessor().setType('SCALAR').setArray(rPosList.length / 3 > 65535 ? new Uint32Array(rIdxList) : new Uint16Array(rIdxList)).setBuffer(buffer));
}

await outDoc.transform(
  prune(),
  dedup(),
  quantize({ quantizeColor: 8 }),
  meshopt({ encoder: MeshoptEncoder, level: 'medium' })
);

let finalTris = 0;
for (const m of outDoc.getRoot().listMeshes()) {
  for (const p of m.listPrimitives()) finalTris += (p.getIndices()?.getCount() || 0) / 3;
}

fs.mkdirSync(path.dirname(OUT_FILE), { recursive: true });
const bin = await io.writeBinary(outDoc);
fs.writeFileSync(OUT_FILE, bin);
console.log(`Built full PBR+Clearcoat+AO Mark 85 ${OUT_FILE}: ${finalTris} tris, ${(bin.byteLength / 1024).toFixed(1)} KB`);
