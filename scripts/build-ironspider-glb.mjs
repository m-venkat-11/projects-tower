/**
 * Compiles & optimizes the verified CC-BY-4.0 Iron Spider 3D Suit & 4 Mechanical Waldoes
 * (`"Iron Spiderman(Textured)(Rigged)"` by 3D MODELS / https://sketchfab.com/CAPTAAINR)
 * into a crisp, web-ready Meshopt-compressed GLB at `public/models/hero/ironspider-suit.glb`.
 *
 * Strips hidden off-axis rig sticks (`Object_8..10`), bakes the clean museum A-pose
 * skeleton + vertex normals into static high-detail geometry (`IS_Suit_PBR` + `IS_Eyes_Glow`),
 * preserves the full 1024x1024 WebP suit texture & CC-BY-4.0 attribution extras,
 * and computes smooth Voxel Hemisphere Crevice Ambient Occlusion (`COLOR_0`).
 */
import fs from 'node:fs';
import path from 'node:path';
import * as THREE from 'three';
import { Document, NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS, EXTTextureWebP } from '@gltf-transform/extensions';
import { dedup, dequantize, meshopt, prune, quantize } from '@gltf-transform/functions';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';

await MeshoptDecoder.ready;
await MeshoptEncoder.ready;

const RAW_FILE = path.resolve('.cache/vendor-glbs/iron-spider-raw.glb');
const OUT_FILE = path.resolve('public/models/hero/ironspider-suit.glb');

if (!fs.existsSync(RAW_FILE)) {
  throw new Error('Missing .cache/vendor-glbs/iron-spider-raw.glb');
}

const io = new NodeIO()
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({
    'meshopt.decoder': MeshoptDecoder,
    'meshopt.encoder': MeshoptEncoder,
  });

const srcDoc = await io.read(RAW_FILE);
const srcRoot = srcDoc.getRoot();
const rawTex = srcRoot.listTextures()[0];
const webpBytes = rawTex ? new Uint8Array(rawTex.getImage()) : null;
if (!webpBytes) {
  throw new Error('Missing embedded suit WebP texture in iron-spider-raw.glb');
}

// Strip extensions & textures so Three.js GLTFLoader evaluates SkinnedMesh pose cleanly in Node
await srcDoc.transform(dequantize());
srcRoot.listTextures().forEach((t) => t.dispose());
srcRoot.listExtensionsUsed().forEach((e) => {
  if (e.extensionName.includes('meshopt') || e.extensionName.includes('webp')) e.dispose();
});
const unskinnedBin = await io.writeBinary(srcDoc);

globalThis.self = globalThis;
const gltfLoader = new GLTFLoader();
const gltf = await gltfLoader.parseAsync(
  unskinnedBin.buffer.slice(unskinnedBin.byteOffset, unskinnedBin.byteOffset + unskinnedBin.byteLength),
  ''
);
gltf.scene.updateMatrixWorld(true);

const suitObj = gltf.scene.getObjectByName('Object_6');
const eyesObj = gltf.scene.getObjectByName('Object_7');

if (!suitObj || !suitObj.isSkinnedMesh) {
  throw new Error('Missing skinned suit Object_6 in iron-spider-raw.glb');
}

function bakeSkinnedGeometry(mesh) {
  mesh.skeleton.update();
  const geom = mesh.geometry;
  const posAttr = geom.getAttribute('position');
  const normAttr = geom.getAttribute('normal');
  const uvAttr = geom.getAttribute('uv');
  const skinIdx = geom.getAttribute('skinIndex');
  const skinWt = geom.getAttribute('skinWeight');
  const idx = geom.getIndex();

  const boneMats = mesh.skeleton.boneMatrices;
  const count = posAttr.count;
  const positions = new Float32Array(count * 3);
  const normals = new Float32Array(count * 3);
  const uvs = new Float32Array(count * 2);

  const skinMat = new THREE.Matrix4();
  const bMat = new THREE.Matrix4();
  const normMat3 = new THREE.Matrix3();
  const v = new THREE.Vector3();
  const n = new THREE.Vector3();
  const nAcc = new THREE.Vector3();

  for (let i = 0; i < count; i++) {
    const sx = posAttr.getX(i), sy = posAttr.getY(i), sz = posAttr.getZ(i);
    const nx = normAttr ? normAttr.getX(i) : 0;
    const ny = normAttr ? normAttr.getY(i) : 1;
    const nz = normAttr ? normAttr.getZ(i) : 0;

    if (skinIdx && skinWt) {
      skinMat.set(0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0);
      nAcc.set(0, 0, 0);
      const bi = [skinIdx.getX(i), skinIdx.getY(i), skinIdx.getZ(i), skinIdx.getW(i)];
      const bw = [skinWt.getX(i), skinWt.getY(i), skinWt.getZ(i), skinWt.getW(i)];
      let sumPos = new THREE.Vector3();
      for (let j = 0; j < 4; j++) {
        const w = bw[j];
        if (w <= 0) continue;
        bMat.fromArray(boneMats, bi[j] * 16);
        v.set(sx, sy, sz).applyMatrix4(bMat).multiplyScalar(w);
        sumPos.add(v);

        normMat3.getNormalMatrix(bMat);
        n.set(nx, ny, nz).applyMatrix3(normMat3).multiplyScalar(w);
        nAcc.add(n);
      }
      sumPos.applyMatrix4(mesh.matrixWorld);
      normMat3.getNormalMatrix(mesh.matrixWorld);
      nAcc.applyMatrix3(normMat3).normalize();
      positions[i * 3] = sumPos.x;
      positions[i * 3 + 1] = sumPos.y;
      positions[i * 3 + 2] = sumPos.z;
      normals[i * 3] = nAcc.x;
      normals[i * 3 + 1] = nAcc.y;
      normals[i * 3 + 2] = nAcc.z;
    } else {
      v.set(sx, sy, sz).applyMatrix4(mesh.matrixWorld);
      normMat3.getNormalMatrix(mesh.matrixWorld);
      n.set(nx, ny, nz).applyMatrix3(normMat3).normalize();
      positions[i * 3] = v.x;
      positions[i * 3 + 1] = v.y;
      positions[i * 3 + 2] = v.z;
      normals[i * 3] = n.x;
      normals[i * 3 + 1] = n.y;
      normals[i * 3 + 2] = n.z;
    }

    if (uvAttr) {
      uvs[i * 2] = uvAttr.getX(i);
      uvs[i * 2 + 1] = uvAttr.getY(i);
    }
  }

  const indices = idx ? Array.from(idx.array) : Array.from({ length: count }, (_, i) => i);
  return { positions, normals, uvs, hasUv: !!uvAttr, indices };
}

const bakedSuit = bakeSkinnedGeometry(suitObj);
const bakedEyes = eyesObj ? bakeSkinnedGeometry(eyesObj) : null;

// Measure suit bounds (body + waldoes) & normalize to height 1.000, feet flush on Y = 0, centered X/Z
const box = new THREE.Box3();
const tv = new THREE.Vector3();
for (let i = 0; i < bakedSuit.positions.length; i += 3) {
  tv.set(bakedSuit.positions[i], bakedSuit.positions[i + 1], bakedSuit.positions[i + 2]);
  box.expandByPoint(tv);
}
const size = new THREE.Vector3();
const center = new THREE.Vector3();
box.getSize(size);
box.getCenter(center);

// Center X by symmetry (0), Z by ankle/torso median, Y flush on soles
const scaleFactor = 1.0 / Math.max(size.y, 0.001);
const shiftX = -center.x;
const shiftY = -box.min.y;
const shiftZ = -center.z;

const applyNormalize = (posArr) => {
  for (let i = 0; i < posArr.length; i += 3) {
    posArr[i] = (posArr[i] + shiftX) * scaleFactor;
    posArr[i + 1] = (posArr[i + 1] + shiftY) * scaleFactor;
    posArr[i + 2] = (posArr[i + 2] + shiftZ) * scaleFactor;
  }
};
applyNormalize(bakedSuit.positions);
if (bakedEyes) applyNormalize(bakedEyes.positions);

// Smooth Voxel Hemisphere Crevice AO on baked suit vertices
const GX = 64, GY = 96, GZ = 48;
const GRID_MIN = [-0.45, -0.01, -0.25];
const GRID_MAX = [0.45, 1.01, 0.25];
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

for (let k = 0; k < bakedSuit.indices.length; k += 3) {
  const a = bakedSuit.indices[k] * 3, b = bakedSuit.indices[k + 1] * 3, c = bakedSuit.indices[k + 2] * 3;
  const ax = bakedSuit.positions[a], ay = bakedSuit.positions[a + 1], az = bakedSuit.positions[a + 2];
  const bx = bakedSuit.positions[b], by = bakedSuit.positions[b + 1], bz = bakedSuit.positions[b + 2];
  const cx = bakedSuit.positions[c], cy = bakedSuit.positions[c + 1], cz = bakedSuit.positions[c + 2];
  setVoxel(ax, ay, az);
  setVoxel(bx, by, bz);
  setVoxel(cx, cy, cz);
  setVoxel((ax + bx) * 0.5, (ay + by) * 0.5, (az + bz) * 0.5);
  setVoxel((bx + cx) * 0.5, (by + cy) * 0.5, (bz + cz) * 0.5);
  setVoxel((cx + ax) * 0.5, (cy + ay) * 0.5, (cz + az) * 0.5);
}

const HEMI_RAYS = [];
const N_RAYS = 16;
const goldenAngle = Math.PI * (3 - Math.sqrt(5));
for (let i = 0; i < N_RAYS; i++) {
  const z = 0.22 + 0.72 * ((i + 0.5) / N_RAYS);
  const r = Math.sqrt(Math.max(0, 1 - z * z));
  const th = goldenAngle * i;
  HEMI_RAYS.push([Math.cos(th) * r, Math.sin(th) * r, z]);
}
const STEP_DISTS = [0.02, 0.036, 0.058, 0.088];
const vCount = bakedSuit.positions.length / 3;
const aoVals = new Float32Array(vCount);
const normalV = new THREE.Vector3();
const tangentV = new THREE.Vector3();
const bitanV = new THREE.Vector3();
const upRef = new THREE.Vector3();

for (let i = 0; i < vCount; i++) {
  const px = bakedSuit.positions[i * 3], py = bakedSuit.positions[i * 3 + 1], pz = bakedSuit.positions[i * 3 + 2];
  normalV.set(bakedSuit.normals[i * 3], bakedSuit.normals[i * 3 + 1], bakedSuit.normals[i * 3 + 2]).normalize();
  upRef.set(Math.abs(normalV.y) > 0.85 ? 1 : 0, Math.abs(normalV.y) > 0.85 ? 0 : 1, 0);
  tangentV.crossVectors(upRef, normalV).normalize();
  bitanV.crossVectors(normalV, tangentV);

  const ox = px + normalV.x * 0.01;
  const oy = py + normalV.y * 0.01;
  const oz = pz + normalV.z * 0.01;
  let hits = 0;
  for (let r = 0; r < N_RAYS; r++) {
    const hr = HEMI_RAYS[r];
    const dx = tangentV.x * hr[0] + bitanV.x * hr[1] + normalV.x * hr[2];
    const dy = tangentV.y * hr[0] + bitanV.y * hr[1] + normalV.y * hr[2];
    const dz = tangentV.z * hr[0] + bitanV.z * hr[1] + normalV.z * hr[2];
    for (let s = 0; s < STEP_DISTS.length; s++) {
      const dist = STEP_DISTS[s];
      const ix = Math.floor((ox + dx * dist - GRID_MIN[0]) / DX);
      const iy = Math.floor((oy + dy * dist - GRID_MIN[1]) / DY);
      const iz = Math.floor((oz + dz * dist - GRID_MIN[2]) / DZ);
      if (ix >= 0 && ix < GX && iy >= 0 && iy < GY && iz >= 0 && iz < GZ) {
        if (occGrid[(iy * GZ + iz) * GX + ix]) {
          hits += 1.0 - s * 0.16;
          break;
        }
      }
    }
  }
  aoVals[i] = Math.max(0.46, Math.min(1.0, 1.0 - (hits / N_RAYS) * 0.56));
}

for (let pass = 0; pass < 2; pass++) {
  const accum = new Float32Array(vCount);
  const wts = new Uint16Array(vCount);
  for (let i = 0; i < vCount; i++) {
    accum[i] = aoVals[i] * 2;
    wts[i] = 2;
  }
  for (let k = 0; k < bakedSuit.indices.length; k += 3) {
    const i0 = bakedSuit.indices[k], i1 = bakedSuit.indices[k + 1], i2 = bakedSuit.indices[k + 2];
    accum[i0] += aoVals[i1] + aoVals[i2];
    wts[i0] += 2;
    accum[i1] += aoVals[i0] + aoVals[i2];
    wts[i1] += 2;
    accum[i2] += aoVals[i0] + aoVals[i1];
    wts[i2] += 2;
  }
  for (let i = 0; i < vCount; i++) aoVals[i] = accum[i] / wts[i];
}

const suitColArr = new Float32Array(vCount * 3);
for (let i = 0; i < vCount; i++) {
  const c = aoVals[i];
  suitColArr[i * 3] = c;
  suitColArr[i * 3 + 1] = c;
  suitColArr[i * 3 + 2] = c;
}

// Assemble clean static output Document
const outDoc = new Document();
outDoc.getRoot().getAsset().extras = {
  author: '3D MODELS (https://sketchfab.com/CAPTAAINR)',
  license: 'CC-BY-4.0 (http://creativecommons.org/licenses/by/4.0/)',
  source: 'https://sketchfab.com/3d-models/iron-spidermantexturedrigged-154e767fc6f64c9095a090fabf842692',
  title: 'Iron Spiderman(Textured)(Rigged)',
};
outDoc.createExtension(EXTTextureWebP).setRequired(false);

const buffer = outDoc.createBuffer('ironspider');
const outScene = outDoc.createScene('IronSpider_Suit');
const rootNode = outDoc.createNode('IronSpider_Root');
outScene.addChild(rootNode);

const suitTex = outDoc.createTexture('IS_Suit_BaseColor').setImage(webpBytes).setMimeType('image/webp');
const matSuit = outDoc
  .createMaterial('IS_Suit_PBR')
  .setBaseColorFactor([1, 1, 1, 1])
  .setBaseColorTexture(suitTex)
  .setMetallicFactor(0.76)
  .setRoughnessFactor(0.32);

const suitNode = outDoc.createNode('IS_Suit_And_Waldoes');
const suitMesh = outDoc.createMesh('IS_Suit_And_Waldoes');
const suitPrim = outDoc
  .createPrimitive()
  .setAttribute('POSITION', outDoc.createAccessor().setType('VEC3').setArray(bakedSuit.positions).setBuffer(buffer))
  .setAttribute('NORMAL', outDoc.createAccessor().setType('VEC3').setArray(bakedSuit.normals).setBuffer(buffer))
  .setAttribute('TEXCOORD_0', outDoc.createAccessor().setType('VEC2').setArray(bakedSuit.uvs).setBuffer(buffer))
  .setAttribute('COLOR_0', outDoc.createAccessor().setType('VEC3').setArray(suitColArr).setBuffer(buffer))
  .setIndices(outDoc.createAccessor().setType('SCALAR').setArray(new Uint16Array(bakedSuit.indices)).setBuffer(buffer))
  .setMaterial(matSuit);
suitMesh.addPrimitive(suitPrim);
suitNode.setMesh(suitMesh);
rootNode.addChild(suitNode);

if (bakedEyes) {
  const eCount = bakedEyes.positions.length / 3;
  const eyeColArr = new Float32Array(eCount * 3).fill(1);
  const matEyes = outDoc
    .createMaterial('IS_Eyes_Glow')
    .setBaseColorFactor([0.96, 0.99, 1.0, 1])
    .setMetallicFactor(0.0)
    .setRoughnessFactor(0.12)
    .setEmissiveFactor([0.88, 0.96, 1.0]);

  const eyeNode = outDoc.createNode('IS_Optical_Lenses');
  const eyeMesh = outDoc.createMesh('IS_Optical_Lenses');
  const eyePrim = outDoc
    .createPrimitive()
    .setAttribute('POSITION', outDoc.createAccessor().setType('VEC3').setArray(bakedEyes.positions).setBuffer(buffer))
    .setAttribute('NORMAL', outDoc.createAccessor().setType('VEC3').setArray(bakedEyes.normals).setBuffer(buffer))
    .setAttribute('COLOR_0', outDoc.createAccessor().setType('VEC3').setArray(eyeColArr).setBuffer(buffer))
    .setIndices(outDoc.createAccessor().setType('SCALAR').setArray(new Uint16Array(bakedEyes.indices)).setBuffer(buffer))
    .setMaterial(matEyes);
  eyeMesh.addPrimitive(eyePrim);
  eyeNode.setMesh(eyeMesh);
  rootNode.addChild(eyeNode);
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
console.log(`Built clean PBR+AO Iron Spider ${OUT_FILE}: ${finalTris} tris, ${(bin.byteLength / 1024).toFixed(1)} KB`);
