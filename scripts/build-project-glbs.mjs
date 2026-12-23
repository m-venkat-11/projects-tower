import fs from 'node:fs';
import path from 'node:path';
import * as THREE from 'three';
import { Document, NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dedup, meshopt, prune, quantize } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';

const VENDOR_DIR = path.resolve('.cache/vendor-glbs');
const OUT_DIR = path.resolve('public/models/projects');

await MeshoptDecoder.ready;
await MeshoptEncoder.ready;

const io = new NodeIO()
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({
    'meshopt.decoder': MeshoptDecoder,
    'meshopt.encoder': MeshoptEncoder,
  });

const srcDocCache = new Map();

async function loadVendorDoc(key) {
  if (srcDocCache.has(key)) return srcDocCache.get(key);
  const fullPath = path.join(VENDOR_DIR, `${key}.glb`);
  if (!fs.existsSync(fullPath)) {
    throw new Error(`Missing cached vendor GLB "${fullPath}". Run "node scripts/fetch-vendor-glbs.mjs" first.`);
  }
  const doc = await io.read(fullPath);
  srcDocCache.set(key, doc);
  return doc;
}

function collectWorldMeshes(scene) {
  const list = [];
  const visit = (node, parentMat) => {
    const t = node.getTranslation();
    const r = node.getRotation();
    const s = node.getScale();
    const localMat = new THREE.Matrix4().compose(
      new THREE.Vector3(t[0], t[1], t[2]),
      new THREE.Quaternion(r[0], r[1], r[2], r[3]),
      new THREE.Vector3(s[0], s[1], s[2])
    );
    const worldMat = parentMat.clone().multiply(localMat);
    const mesh = node.getMesh();
    if (mesh) list.push({ mesh, worldMat });
    for (const child of node.listChildren()) visit(child, worldMat);
  };
  for (const rootChild of scene.listChildren()) {
    visit(rootChild, new THREE.Matrix4());
  }
  return list;
}

function measureWorldBounds(worldMeshes) {
  const box = new THREE.Box3();
  const v = new THREE.Vector3();
  const tmp = [0, 0, 0];
  for (const { mesh, worldMat } of worldMeshes) {
    for (const prim of mesh.listPrimitives()) {
      const pos = prim.getAttribute('POSITION');
      if (!pos) continue;
      for (let i = 0; i < pos.getCount(); i++) {
        pos.getElement(i, tmp);
        v.set(tmp[0], tmp[1], tmp[2]).applyMatrix4(worldMat);
        box.expandByPoint(v);
      }
    }
  }
  return box;
}

function copyMaterial(outDoc, srcMat, hasVertexColors, matCache, texCache) {
  const key = srcMat ? `${srcMat.getName()}_${JSON.stringify(srcMat.getBaseColorFactor())}_${!!srcMat.getBaseColorTexture()}_${hasVertexColors}` : `default_${hasVertexColors}`;
  if (matCache.has(key)) return matCache.get(key);

  const mat = outDoc.createMaterial(srcMat?.getName() || 'VendorMat');
  if (srcMat) {
    mat
      .setBaseColorFactor(srcMat.getBaseColorFactor())
      .setRoughnessFactor(Math.min(0.84, Math.max(0.22, srcMat.getRoughnessFactor())))
      .setMetallicFactor(hasVertexColors ? Math.min(0.32, srcMat.getMetallicFactor()) : srcMat.getMetallicFactor())
      .setEmissiveFactor(srcMat.getEmissiveFactor())
      .setDoubleSided(srcMat.getDoubleSided());

    const alphaMode = srcMat.getAlphaMode();
    if (alphaMode) mat.setAlphaMode(alphaMode);

    const srcTex = srcMat.getBaseColorTexture();
    if (srcTex) {
      let outTex = texCache.get(srcTex);
      if (!outTex) {
        outTex = outDoc
          .createTexture(srcTex.getName() || 'Colormap')
          .setMimeType(srcTex.getMimeType())
          .setImage(srcTex.getImage().slice());
        texCache.set(srcTex, outTex);
      }
      mat.setBaseColorTexture(outTex);
    }
  } else {
    mat.setBaseColorFactor([0.85, 0.88, 0.92, 1]).setRoughnessFactor(0.45).setMetallicFactor(0.2);
  }

  matCache.set(key, mat);
  return mat;
}

/**
 * Imports an entire cached CC0/CC-BY-4.0 GLB model, centers & grounds it (`y >= 0`), scales
 * it to `size`, rotates by `[rx, ry, rz]`, translates by `offset`, and bakes every mesh,
 * material, embedded texture, UV, and COLOR_0 vertex color cleanly into `outGroupMesh`.
 */
async function appendVendorModel(outDoc, buffer, outGroupMesh, vendorKey, opts = {}, caches) {
  const {
    size = 1.0,
    offset = [0, 0, 0],
    rot = [0, 0, 0],
  } = opts;

  const srcDoc = await loadVendorDoc(vendorKey);
  const scene = srcDoc.getRoot().listScenes()[0];
  if (!scene) return;

  const worldMeshes = collectWorldMeshes(scene);
  if (worldMeshes.length === 0) return;

  const box = measureWorldBounds(worldMeshes);
  const rawSize = new THREE.Vector3();
  const rawCenter = new THREE.Vector3();
  box.getSize(rawSize);
  box.getCenter(rawCenter);
  const maxDim = Math.max(rawSize.x, rawSize.y, rawSize.z, 0.001);
  const scaleFactor = size / maxDim;

  const centerShift = new THREE.Matrix4().makeTranslation(-rawCenter.x, -box.min.y, -rawCenter.z);
  const scaleMat = new THREE.Matrix4().makeScale(scaleFactor, scaleFactor, scaleFactor);
  const rotMat = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rot[0], rot[1], rot[2]));
  const offsetMat = new THREE.Matrix4().makeTranslation(offset[0], offset[1], offset[2]);
  const placementMat = offsetMat.multiply(rotMat).multiply(scaleMat).multiply(centerShift);

  const vecPos = new THREE.Vector3();
  const vecNorm = new THREE.Vector3();
  const normMatrix = new THREE.Matrix3();
  const tmp3 = [0, 0, 0];
  const tmp4 = [0, 0, 0, 1];
  const tmp2 = [0, 0];

  for (const { mesh, worldMat } of worldMeshes) {
    const totalMat = placementMat.clone().multiply(worldMat);
    normMatrix.getNormalMatrix(totalMat);

    for (const srcPrim of mesh.listPrimitives()) {
      const posAttr = srcPrim.getAttribute('POSITION');
      if (!posAttr) continue;

      const count = posAttr.getCount();
      const posArr = new Float32Array(count * 3);
      for (let i = 0; i < count; i++) {
        posAttr.getElement(i, tmp3);
        vecPos.set(tmp3[0], tmp3[1], tmp3[2]).applyMatrix4(totalMat);
        posArr[i * 3] = vecPos.x;
        posArr[i * 3 + 1] = vecPos.y;
        posArr[i * 3 + 2] = vecPos.z;
      }

      const normAttr = srcPrim.getAttribute('NORMAL');
      const normArr = new Float32Array(count * 3);
      if (normAttr) {
        for (let i = 0; i < count; i++) {
          normAttr.getElement(i, tmp3);
          vecNorm.set(tmp3[0], tmp3[1], tmp3[2]).applyMatrix3(normMatrix).normalize();
          normArr[i * 3] = vecNorm.x;
          normArr[i * 3 + 1] = vecNorm.y;
          normArr[i * 3 + 2] = vecNorm.z;
        }
      } else {
        for (let i = 0; i < count; i++) normArr[i * 3 + 1] = 1;
      }

      const colorAttr = srcPrim.getAttribute('COLOR_0');
      const uvAttr = srcPrim.getAttribute('TEXCOORD_0');

      const outPrim = outDoc
        .createPrimitive()
        .setAttribute('POSITION', outDoc.createAccessor().setType('VEC3').setArray(posArr).setBuffer(buffer))
        .setAttribute('NORMAL', outDoc.createAccessor().setType('VEC3').setArray(normArr).setBuffer(buffer))
        .setMaterial(copyMaterial(outDoc, srcPrim.getMaterial(), !!colorAttr, caches.mats, caches.texs));

      if (uvAttr) {
        const uvArr = new Float32Array(count * 2);
        for (let i = 0; i < count; i++) {
          uvAttr.getElement(i, tmp2);
          uvArr[i * 2] = tmp2[0];
          uvArr[i * 2 + 1] = tmp2[1];
        }
        outPrim.setAttribute('TEXCOORD_0', outDoc.createAccessor().setType('VEC2').setArray(uvArr).setBuffer(buffer));
      }

      if (colorAttr) {
        const cSize = colorAttr.getElementSize();
        const cArr = new Float32Array(count * cSize);
        for (let i = 0; i < count; i++) {
          colorAttr.getElement(i, tmp4);
          for (let k = 0; k < cSize; k++) cArr[i * cSize + k] = tmp4[k];
        }
        outPrim.setAttribute(
          'COLOR_0',
          outDoc.createAccessor().setType(cSize === 4 ? 'VEC4' : 'VEC3').setArray(cArr).setBuffer(buffer)
        );
      }

      const idxAttr = srcPrim.getIndices();
      if (idxAttr) {
        const idxCount = idxAttr.getCount();
        const typed = count > 65535 ? new Uint32Array(idxCount) : new Uint16Array(idxCount);
        for (let i = 0; i < idxCount; i++) typed[i] = idxAttr.getScalar(i);
        outPrim.setIndices(outDoc.createAccessor().setType('SCALAR').setArray(typed).setBuffer(buffer));
      }

      outGroupMesh.addPrimitive(outPrim);
    }
  }
}

/**
 * Adds a sleek beveled showcase platform ring seated at y=0..0.07 so every assembled
 * multi-object diorama has a crisp museum architectural base plate.
 */
function appendProceduralGeo(doc, buffer, mesh, geo, mat) {
  const working = geo.clone();
  if (!working.getAttribute('normal')) working.computeVertexNormals();
  const posAttr = working.getAttribute('position');
  const normAttr = working.getAttribute('normal');
  const posArr = new Float32Array(posAttr.array);
  const normArr = new Float32Array(normAttr.array);
  const prim = doc
    .createPrimitive()
    .setAttribute('POSITION', doc.createAccessor().setType('VEC3').setArray(posArr).setBuffer(buffer))
    .setAttribute('NORMAL', doc.createAccessor().setType('VEC3').setArray(normArr).setBuffer(buffer))
    .setMaterial(mat);
  const idx = working.getIndex();
  if (idx) {
    const arr = idx.array;
    const typed = posArr.length / 3 > 65535 ? new Uint32Array(arr) : new Uint16Array(arr);
    prim.setIndices(doc.createAccessor().setType('SCALAR').setArray(typed).setBuffer(buffer));
  }
  mesh.addPrimitive(prim);
  working.dispose();
  geo.dispose();
}

function appendDioramaStagePlate(doc, buffer, mesh, accentHex = [0.42, 0.78, 0.98, 1]) {
  const deckMat = doc.createMaterial('StageDeck').setBaseColorFactor([0.84, 0.88, 0.93, 1]).setMetallicFactor(0.22).setRoughnessFactor(0.3);
  const rimMat = doc.createMaterial('StageRim').setBaseColorFactor([0.36, 0.42, 0.5, 1]).setMetallicFactor(0.84).setRoughnessFactor(0.24);
  const glowMat = doc.createMaterial('StageGlow').setBaseColorFactor(accentHex).setEmissiveFactor(accentHex.slice(0, 3)).setRoughnessFactor(0.22);

  // Sleek low-profile museum base disc that sits flush inside travertine pedestal top
  const deckGeo = new THREE.CylinderGeometry(1.02, 1.06, 0.036, 40);
  deckGeo.translate(0, 0.018, 0);
  appendProceduralGeo(doc, buffer, mesh, deckGeo, rimMat);

  const topGeo = new THREE.CylinderGeometry(0.95, 0.97, 0.016, 40);
  topGeo.translate(0, 0.04, 0);
  appendProceduralGeo(doc, buffer, mesh, topGeo, deckMat);

  const ringGeo = new THREE.TorusGeometry(0.99, 0.012, 10, 48);
  ringGeo.rotateX(Math.PI / 2);
  ringGeo.translate(0, 0.044, 0);
  appendProceduralGeo(doc, buffer, mesh, ringGeo, glowMat);
}

function appendDisplayStrut(doc, buffer, mesh, x, z, height) {
  const strutMat = doc
    .createMaterial('DisplayStrut')
    .setBaseColorFactor([0.62, 0.68, 0.76, 1])
    .setMetallicFactor(0.88)
    .setRoughnessFactor(0.22);
  const rodGeo = new THREE.CylinderGeometry(0.014, 0.018, height, 10);
  rodGeo.translate(x, 0.048 + height / 2, z);
  appendProceduralGeo(doc, buffer, mesh, rodGeo, strutMat);
  const footGeo = new THREE.CylinderGeometry(0.06, 0.075, 0.024, 12);
  footGeo.translate(x, 0.056, z);
  appendProceduralGeo(doc, buffer, mesh, footGeo, strutMat);
}

/**
 * Declarative specification of all 14 project showcases composed from online CC0 / CC-BY-4.0 GLB models.
 * Every model keeps exact interactive `Comp_*` node groups, clean sightlines, zero floating unintended props,
 * and grounded titanium display struts for aerial/orbital modules.
 */
const DIORAMAS = {
  'worldport-tower.glb': {
    accent: [0.38, 0.78, 0.98, 1],
    groups: {
      Comp_CityPlinth: [
        { model: 'art-deco-setback-tower', size: 0.74, offset: [-0.56, 0.048, 0.14], rot: [0, 0.28, 0] },
        { model: 'art-deco-setback-tower', size: 0.56, offset: [0.56, 0.048, 0.22], rot: [0, -0.34, 0] },
      ],
      Comp_TowerSpine: [
        { model: 'chrysler-spire', size: 1.62, offset: [0, 0.048, -0.06], rot: [0, 0.15, 0] },
      ],
      Comp_SkyDeck: [
        { model: 'elevated-landing-pad', size: 0.62, offset: [0.38, 0.88, 0.18], rot: [0, -0.25, 0], strut: 0.84 },
      ],
      Comp_NavRing: [
        { model: 'comm-satellite', size: 0.48, offset: [-0.4, 1.24, 0.26], rot: [0.22, 0.4, -0.15], strut: 1.2 },
      ],
    },
  },

  'gylphpad-controller.glb': {
    accent: [0.36, 0.76, 0.98, 1],
    groups: {
      Comp_ChargerDock: [
        { model: 'laptop-pf', size: 0.88, offset: [0.06, 0.048, -0.3], rot: [0, 0, 0] },
      ],
      Comp_PhoneBody: [
        { model: 'desk-mouse', size: 0.36, offset: [0.48, 0.048, 0.34], rot: [0, -0.22, 0] },
        { model: 'radar-aerial', size: 0.54, offset: [0.64, 0.048, -0.16], rot: [0, -0.32, 0] },
      ],
      Comp_TouchGlass: [
        { model: 'smartphone', size: 0.78, offset: [-0.26, 0.06, 0.32], rot: [-0.52, 0.18, 0], strut: 0.1 },
      ],
      Comp_GyroGimbal: [
        { model: 'camera-gizmo', size: 0.44, offset: [-0.62, 0.38, 0.0], rot: [0.15, 0.38, 0], strut: 0.34 },
      ],
    },
  },

  'hospital.glb': {
    accent: [0.28, 0.82, 0.78, 1],
    groups: {
      Comp_AdminBase: [
        { model: 'hospital-building', size: 1.18, offset: [-0.14, 0.048, -0.18], rot: [0, 0.12, 0] },
      ],
      Comp_EmergencyWing: [
        { model: 'ambulance', size: 0.7, offset: [-0.28, 0.048, 0.58], rot: [0, 1.15, 0] },
      ],
      Comp_MainAtrium: [
        { model: 'ct-scanner', size: 0.5, offset: [0.64, 0.048, -0.14], rot: [0, -0.5, 0] },
      ],
      Comp_PatientTower: [
        { model: 'vital-signs', size: 0.42, offset: [0.62, 0.048, 0.42], rot: [0, -0.38, 0] },
      ],
      Comp_HelipadRoof: [
        { model: 'air-ambulance', size: 0.72, offset: [-0.14, 0.99, -0.16], rot: [0.02, 0.68, 0] },
      ],
    },
  },

  'duelverse-arena.glb': {
    accent: [0.96, 0.68, 0.24, 1],
    groups: {
      Comp_LobbyHub: [
        { model: 'arena-floor', size: 1.48, offset: [0, 0.048, 0], rot: [0, 0, 0] },
      ],
      Comp_PlayerPods: [
        { model: 'combat-robot', size: 0.84, offset: [-0.4, 0.068, 0.08], rot: [0, 0.72, 0] },
        { model: 'arcade-machine', size: 0.78, offset: [0.46, 0.068, 0.02], rot: [0, -0.62, 0] },
      ],
      Comp_ScoreboardArch: [
        { model: 'heater-shield', size: 0.52, offset: [0, 0.44, -0.46], rot: [-0.14, 0, 0], strut: 0.4 },
        { model: 'sword', size: 0.64, offset: [0.02, 0.46, -0.42], rot: [0, 0, 0.4] },
      ],
      Comp_MiniGameHolo: [
        { model: 'trophy', size: 0.58, offset: [0, 0.068, 0.46], rot: [0, 0, 0] },
      ],
    },
  },

  'music-studio.glb': {
    accent: [0.42, 0.76, 0.98, 1],
    groups: {
      Comp_MixerConsole: [
        { model: 'boombox', size: 0.96, offset: [0, 0.048, 0.08], rot: [0, 0, 0] },
        { model: 'radio', size: 0.44, offset: [-0.36, 0.048, 0.52], rot: [0, 0.22, 0] },
      ],
      Comp_SynthDeck: [
        { model: 'headphones', size: 0.52, offset: [0.4, 0.048, 0.52], rot: [0.3, -0.42, 0] },
        { model: 'curved-panel', size: 0.94, offset: [0, 0.58, -0.28], rot: [0.06, 0, 0], strut: 0.54 },
      ],
      Comp_SpeakerArray: [
        { model: 'party-speaker', size: 0.86, offset: [-0.66, 0.048, -0.06], rot: [0, 0.34, 0] },
        { model: 'party-speaker', size: 0.86, offset: [0.66, 0.048, -0.06], rot: [0, -0.34, 0] },
      ],
    },
  },

  'digital-room.glb': {
    accent: [0.45, 0.82, 0.96, 1],
    groups: {
      Comp_IndexCore: [
        { model: 'bed-single', size: 0.94, offset: [-0.42, 0.048, 0.14], rot: [0, Math.PI / 2, 0] },
        { model: 'potted-plant', size: 0.5, offset: [-0.68, 0.048, -0.46], rot: [0, 0.2, 0] },
      ],
      Comp_RoomDesk: [
        { model: 'desk', size: 0.82, offset: [0.44, 0.048, -0.18], rot: [0, -0.24, 0] },
        { model: 'computer-screen', size: 0.38, offset: [0.44, 0.48, -0.22], rot: [0, -0.24, 0] },
      ],
      Comp_LinkVault: [
        { model: 'chair-desk', size: 0.54, offset: [0.38, 0.048, 0.34], rot: [0, -2.9, 0] },
        { model: 'bookcase-open', size: 0.84, offset: [-0.14, 0.048, -0.58], rot: [0, 0, 0] },
      ],
      Comp_MediaWall: [
        { model: 'tv-modern', size: 0.56, offset: [0.36, 0.88, -0.58], rot: [0, -0.1, 0], strut: 0.84 },
      ],
    },
  },

  'meridian-news.glb': {
    accent: [0.95, 0.62, 0.32, 1],
    groups: {
      Comp_BroadcastDesk: [
        { model: 'newspaper-box', size: 0.58, offset: [-0.58, 0.048, 0.26], rot: [0, 0.38, 0] },
        { model: 'lit-monitors', size: 0.9, offset: [0.24, 0.048, -0.28], rot: [0, -0.18, 0] },
      ],
      Comp_TickerWall: [
        { model: 'flat-screen-tv', size: 0.82, offset: [0.48, 0.16, 0.34], rot: [0, -0.35, 0], strut: 0.12 },
      ],
      Comp_AIRadarTools: [
        { model: 'classroom-globe', size: 0.68, offset: [-0.16, 0.048, 0.32], rot: [0, 0.25, 0] },
      ],
      Comp_RefreshBeacon: [
        { model: 'comm-satellite', size: 0.52, offset: [-0.14, 1.06, -0.06], rot: [0.22, -0.35, 0.15], strut: 1.02 },
      ],
    },
  },

  'aego-emergency.glb': {
    accent: [0.96, 0.35, 0.32, 1],
    groups: {
      Comp_EmergencyBase: [
        { model: 'fire-station', size: 1.1, offset: [-0.18, 0.048, -0.2], rot: [0, 0.15, 0] },
      ],
      Comp_EmergencyBeacon: [
        { model: 'fire-engine', size: 0.82, offset: [0.36, 0.048, 0.44], rot: [0, 0.85, 0] },
      ],
      Comp_ChatGlass: [
        { model: 'fire-alarm-box', size: 0.54, offset: [-0.62, 0.048, 0.34], rot: [0, 0.35, 0] },
        { model: 'landing-beacon', size: 0.42, offset: [-0.62, 0.048, -0.2], rot: [0, 0, 0] },
      ],
      Comp_ThemeFrame: [
        { model: 'companion-drone', size: 0.54, offset: [0.26, 0.98, 0.04], rot: [0.1, -0.4, 0], strut: 0.94 },
      ],
    },
  },

  'library-center.glb': {
    accent: [0.92, 0.74, 0.36, 1],
    groups: {
      Comp_KnowledgePlaza: [
        { model: 'library-building', size: 1.08, offset: [-0.22, 0.048, -0.18], rot: [0, 0.18, 0] },
      ],
      Comp_LibraryAtrium: [
        { model: 'faculty-desk', size: 0.68, offset: [-0.36, 0.048, 0.48], rot: [0, 0.28, 0] },
      ],
      Comp_ArchiveStacks: [
        { model: 'library-shelf', size: 0.76, offset: [0.56, 0.048, -0.26], rot: [0, -0.42, 0] },
        { model: 'book-stack', size: 0.5, offset: [0.54, 0.048, 0.32], rot: [0, -0.2, 0] },
      ],
      Comp_LectureTheater: [
        { model: 'book-trolley', size: 0.48, offset: [0.1, 0.048, 0.52], rot: [0, -0.48, 0] },
      ],
    },
  },

  'commerce-hub.glb': {
    accent: [0.25, 0.85, 0.62, 1],
    groups: {
      Comp_FulfillmentHub: [
        { model: 'department-store', size: 1.12, offset: [-0.22, 0.048, -0.2], rot: [0, 0.18, 0] },
      ],
      Comp_CatalogDome: [
        { model: 'mobile-robot', size: 0.48, offset: [0.56, 0.048, 0.42], rot: [0, -0.55, 0] },
      ],
      Comp_StorefrontPavilion: [
        { model: 'display-wall', size: 0.82, offset: [0.54, 0.048, -0.18], rot: [0, -0.45, 0] },
      ],
      Comp_CheckoutAtrium: [
        { model: 'shopping-cart', size: 0.52, offset: [-0.5, 0.048, 0.48], rot: [0, 0.72, 0] },
        { model: 'cash-register', size: 0.46, offset: [0.06, 0.048, 0.52], rot: [0, 0.05, 0] },
      ],
    },
  },

  'ad-evidence.glb': {
    accent: [0.52, 0.74, 0.98, 1],
    groups: {
      Comp_VerifyBase: [
        { model: 'billboard', size: 1.2, offset: [0, 0.048, -0.32], rot: [0, 0, 0] },
      ],
      Comp_SourcePillars: [
        { model: 'microscope', size: 0.56, offset: [0.52, 0.048, 0.36], rot: [0, -0.45, 0] },
      ],
      Comp_ClaimPrism: [
        { model: 'projector', size: 0.62, offset: [0.06, 0.048, 0.42], rot: [0, 2.8, 0] },
        { model: 'bench-tablet', size: 0.36, offset: [0.5, 0.048, -0.06], rot: [0, -0.4, 0] },
      ],
      Comp_AuditLens: [
        { model: 'reflex-camera', size: 0.78, offset: [-0.46, 0.048, 0.36], rot: [0, 2.55, 0] },
      ],
    },
  },

  'v-vision-engine.glb': {
    accent: [0.42, 0.82, 0.98, 1],
    groups: {
      Comp_TerminalBase: [
        { model: 'server-rack', size: 0.72, offset: [-0.36, 0.048, -0.36], rot: [0, 0.24, 0] },
      ],
      Comp_MemoryStack: [
        { model: 'service-robot', size: 0.88, offset: [0.36, 0.048, 0.2], rot: [0, -0.35, 0] },
      ],
      Comp_PointerGraph: [
        { model: 'studio-camera', size: 0.86, offset: [-0.42, 0.048, 0.24], rot: [0, 0.52, 0] },
        { model: 'radar-head', size: 0.6, offset: [0.44, 0.58, -0.34], rot: [0, -0.38, 0], strut: 0.54 },
      ],
      Comp_ExecutionHalo: [
        { model: 'camera-dome', size: 0.44, offset: [0, 0.048, 0.54], rot: [0, 0, 0] },
        { model: 'companion-drone', size: 0.5, offset: [0, 1.06, -0.02], rot: [0.08, 0.2, 0], strut: 1.02 },
      ],
    },
  },

  'pathwise-gps.glb': {
    accent: [0.22, 0.86, 0.66, 1],
    groups: {
      Comp_TerrainMap: [
        { model: 'hatchback', size: 0.92, offset: [-0.14, 0.048, 0.34], rot: [0, 0.92, 0] },
      ],
      Comp_RoutePath: [
        { model: 'route-sign', size: 0.78, offset: [0.54, 0.048, -0.16], rot: [0, -0.36, 0] },
      ],
      Comp_LandmarkPins: [
        { model: 'compass', size: 0.66, offset: [-0.48, 0.048, -0.1], rot: [-0.35, 0.25, 0] },
      ],
      Comp_GpsTracker: [
        { model: 'radar-mast', size: 1.04, offset: [0.04, 0.048, -0.44], rot: [0, 0.15, 0] },
        { model: 'comm-satellite', size: 0.48, offset: [0.04, 1.08, -0.44], rot: [0.25, -0.25, 0] },
      ],
    },
  },

  'finance-vault.glb': {
    accent: [0.96, 0.76, 0.28, 1],
    groups: {
      Comp_TreasuryBase: [
        { model: 'atm-terminal', size: 1.12, offset: [-0.46, 0.048, -0.1], rot: [0, 0.28, 0] },
      ],
      Comp_VaultCore: [
        { model: 'gold-coin-stack', size: 0.38, offset: [0.0, 0.048, 0.5], rot: [0, 0, 0] },
        { model: 'gold-ingot', size: 0.44, offset: [-0.4, 0.048, 0.5], rot: [0, 0.55, 0] },
        { model: 'cash-bundle', size: 0.34, offset: [0.16, 0.048, 0.2], rot: [0, -0.3, 0] },
      ],
      Comp_TradingFloor: [
        { model: 'cash-counter', size: 0.46, offset: [0.46, 0.048, 0.42], rot: [0, -0.32, 0] },
      ],
      Comp_ClearingTower: [
        { model: 'gold-scale', size: 0.72, offset: [0.46, 0.048, -0.16], rot: [0, -0.32, 0] },
        { model: 'classroom-globe', size: 0.6, offset: [0.02, 0.048, -0.42], rot: [0, 0.15, 0] },
      ],
    },
  },
};

fs.mkdirSync(OUT_DIR, { recursive: true });

for (const [filename, spec] of Object.entries(DIORAMAS)) {
  const doc = new Document();
  const buffer = doc.createBuffer('main');
  const scene = doc.createScene(filename.replace('.glb', ''));
  const caches = { mats: new Map(), texs: new Map() };

  let isFirstGroup = true;
  for (const [groupName, items] of Object.entries(spec.groups)) {
    const node = doc.createNode(groupName);
    const mesh = doc.createMesh(groupName);
    node.setMesh(mesh);
    scene.addChild(node);

    // Mount sleek architectural diorama stage disc with the base layer
    if (isFirstGroup) {
      appendDioramaStagePlate(doc, buffer, mesh, spec.accent);
      isFirstGroup = false;
    }

    for (const item of items) {
      if (item.strut && item.strut > 0.05) {
        appendDisplayStrut(doc, buffer, mesh, item.offset[0], item.offset[2], item.strut);
      }
      await appendVendorModel(doc, buffer, mesh, item.model, item, caches);
    }
  }

  await doc.transform(
    prune(),
    dedup(),
    quantize(),
    meshopt({ encoder: MeshoptEncoder, level: 'medium' })
  );

  const glbBytes = await io.writeBinary(doc);
  const outPath = path.join(OUT_DIR, filename);
  fs.writeFileSync(outPath, glbBytes);
  console.log(`Assembled ${filename} (${(glbBytes.byteLength / 1024).toFixed(1)} KB)`);
}
