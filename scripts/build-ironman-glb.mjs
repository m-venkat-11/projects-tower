/**
 * Compiles & optimizes the Grant Riley CC-BY-NC-4.0 Iron Man 3D model
 * (source: tekneenes/ironman-3d-animation-website -> Sketchfab 69dde1ad49e94852984e3d83928efd65)
 * into a single web-ready Meshopt-compressed GLB at `public/models/hero/ironman-suit.glb`.
 *
 * Normalizes height = 1.0, minY = 0, centered XZ, facing +Z, attaches all 4 1024px PBR textures
 * (baseColor, metallicRoughness, normal, emissive), simplifies 142k -> ~60k tris via MeshoptSimplifier,
 * quantizes, and compresses cleanly (~1.4 MB total).
 */
import fs from 'node:fs';
import path from 'node:path';
import * as THREE from 'three';
import { Document, NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dedup, meshopt, prune, quantize, simplify, weld } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer';

await MeshoptDecoder.ready;
await MeshoptEncoder.ready;
await MeshoptSimplifier.ready;

const SRC_DIR = path.resolve('.cache/vendor-glbs/ironman-grantriley');
const OPT_TEX_DIR = path.join(SRC_DIR, 'opt');
const OUT_FILE = path.resolve('public/models/hero/ironman-suit.glb');

if (!fs.existsSync(path.join(SRC_DIR, 'scene.gltf'))) {
  throw new Error('Missing cached Grant Riley Iron Man source in .cache/vendor-glbs/ironman-grantriley/');
}

const io = new NodeIO()
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({
    'meshopt.decoder': MeshoptDecoder,
    'meshopt.encoder': MeshoptEncoder,
  });

const srcDoc = await io.read(path.join(SRC_DIR, 'scene.gltf'));
const srcScene = srcDoc.getRoot().listScenes()[0];

// Collect all source primitives with baked Sketchfab root transforms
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

// Measure world bounding box
const box = new THREE.Box3();
const v = new THREE.Vector3();
const tmp3 = [0, 0, 0];
for (const { mesh, worldMat } of worldMeshes) {
  for (const prim of mesh.listPrimitives()) {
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

// Build clean normalized output Document
const doc = new Document();
const buffer = doc.createBuffer('ironman');
const scene = doc.createScene('IronMan_GrantRiley');
const node = doc.createNode('IronMan_Suit');
const outMesh = doc.createMesh('IronMan_Mesh');
node.setMesh(outMesh);
scene.addChild(node);

const baseTex = doc
  .createTexture('baseColor')
  .setMimeType('image/jpeg')
  .setImage(fs.readFileSync(path.join(OPT_TEX_DIR, 'baseColor.jpg')));
const mrTex = doc
  .createTexture('metallicRoughness')
  .setMimeType('image/jpeg')
  .setImage(fs.readFileSync(path.join(OPT_TEX_DIR, 'metallicRoughness.jpg')));
const normTex = doc
  .createTexture('normal')
  .setMimeType('image/jpeg')
  .setImage(fs.readFileSync(path.join(OPT_TEX_DIR, 'normal.jpg')));
const emTex = doc
  .createTexture('emissive')
  .setMimeType('image/png')
  .setImage(fs.readFileSync(path.join(OPT_TEX_DIR, 'emissive.png')));

const mat = doc
  .createMaterial('IronMan_PBR')
  .setBaseColorTexture(baseTex)
  .setBaseColorFactor([1, 1, 1, 1])
  .setMetallicRoughnessTexture(mrTex)
  .setMetallicFactor(0.84)
  .setRoughnessFactor(0.28)
  .setNormalTexture(normTex)
  .setNormalScale(0.95)
  .setEmissiveTexture(emTex)
  .setEmissiveFactor([1, 1, 1]);

const tmp2 = [0, 0];
const vecPos = new THREE.Vector3();
const vecNorm = new THREE.Vector3();
const normMat = new THREE.Matrix3();

for (const { mesh, worldMat } of worldMeshes) {
  const totalMat = shiftMat.clone().multiply(worldMat);
  normMat.getNormalMatrix(totalMat);

  for (const srcPrim of mesh.listPrimitives()) {
    const posAttr = srcPrim.getAttribute('POSITION');
    const normAttr = srcPrim.getAttribute('NORMAL');
    const uvAttr = srcPrim.getAttribute('TEXCOORD_0');
    const idxAttr = srcPrim.getIndices();
    if (!posAttr || !uvAttr) continue;

    const count = posAttr.getCount();
    const posArr = new Float32Array(count * 3);
    const normArr = new Float32Array(count * 3);
    const uvArr = new Float32Array(count * 2);

    for (let i = 0; i < count; i++) {
      posAttr.getElement(i, tmp3);
      vecPos.set(tmp3[0], tmp3[1], tmp3[2]).applyMatrix4(totalMat);
      posArr[i * 3] = vecPos.x;
      posArr[i * 3 + 1] = vecPos.y;
      posArr[i * 3 + 2] = vecPos.z;

      if (normAttr) {
        normAttr.getElement(i, tmp3);
        vecNorm.set(tmp3[0], tmp3[1], tmp3[2]).applyMatrix3(normMat).normalize();
        normArr[i * 3] = vecNorm.x;
        normArr[i * 3 + 1] = vecNorm.y;
        normArr[i * 3 + 2] = vecNorm.z;
      } else {
        normArr[i * 3 + 1] = 1;
      }

      uvAttr.getElement(i, tmp2);
      uvArr[i * 2] = tmp2[0];
      uvArr[i * 2 + 1] = tmp2[1];
    }

    const prim = doc
      .createPrimitive()
      .setAttribute('POSITION', doc.createAccessor().setType('VEC3').setArray(posArr).setBuffer(buffer))
      .setAttribute('NORMAL', doc.createAccessor().setType('VEC3').setArray(normArr).setBuffer(buffer))
      .setAttribute('TEXCOORD_0', doc.createAccessor().setType('VEC2').setArray(uvArr).setBuffer(buffer))
      .setMaterial(mat);

    if (idxAttr) {
      const idxCount = idxAttr.getCount();
      const typed = count > 65535 ? new Uint32Array(idxCount) : new Uint16Array(idxCount);
      for (let i = 0; i < idxCount; i++) typed[i] = idxAttr.getScalar(i);
      prim.setIndices(doc.createAccessor().setType('SCALAR').setArray(typed).setBuffer(buffer));
    }

    outMesh.addPrimitive(prim);
  }
}

await doc.transform(
  weld({ tolerance: 0.0005 }),
  simplify({ simplifier: MeshoptSimplifier, ratio: 0.45, error: 0.002 }),
  prune(),
  dedup(),
  quantize(),
  meshopt({ encoder: MeshoptEncoder, level: 'medium' })
);

let finalTris = 0;
for (const m of doc.getRoot().listMeshes()) {
  for (const p of m.listPrimitives()) finalTris += (p.getIndices()?.getCount() || 0) / 3;
}

fs.mkdirSync(path.dirname(OUT_FILE), { recursive: true });
const bin = await io.writeBinary(doc);
fs.writeFileSync(OUT_FILE, bin);
console.log(`Built ${OUT_FILE}: ${finalTris} tris, ${(bin.byteLength / 1024).toFixed(1)} KB`);
