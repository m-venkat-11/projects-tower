import fs from 'node:fs';
import path from 'node:path';
import * as THREE from 'three';
import { Document, NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dedup, meshopt, prune, quantize } from '@gltf-transform/functions';
import { MeshoptEncoder } from 'meshoptimizer';

const OUT_DIR = path.resolve('public/models/projects');

function makeMatrix(x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) {
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz));
  m.compose(new THREE.Vector3(x, y, z), q, new THREE.Vector3(sx, sy, sz));
  return m;
}

function appendGeo(doc, buffer, mesh, geo, material, matrix = null) {
  const working = geo.clone();
  if (matrix) working.applyMatrix4(matrix);
  if (!working.getAttribute('normal')) working.computeVertexNormals();
  if (!working.getAttribute('uv')) {
    const posAttr = working.getAttribute('position');
    const uvArr = new Float32Array(posAttr.count * 2);
    for (let i = 0; i < posAttr.count; i++) {
      uvArr[i * 2] = (posAttr.getX(i) + posAttr.getZ(i)) * 0.4;
      uvArr[i * 2 + 1] = posAttr.getY(i) * 0.4;
    }
    working.setAttribute('uv', new THREE.BufferAttribute(uvArr, 2));
  }

  const posData = new Float32Array(working.getAttribute('position').array);
  const normData = new Float32Array(working.getAttribute('normal').array);
  const uvData = new Float32Array(working.getAttribute('uv').array);

  const prim = doc
    .createPrimitive()
    .setAttribute('POSITION', doc.createAccessor().setType('VEC3').setArray(posData).setBuffer(buffer))
    .setAttribute('NORMAL', doc.createAccessor().setType('VEC3').setArray(normData).setBuffer(buffer))
    .setAttribute('TEXCOORD_0', doc.createAccessor().setType('VEC2').setArray(uvData).setBuffer(buffer))
    .setMaterial(material);

  const idxAttr = working.getIndex();
  if (idxAttr) {
    const arr = idxAttr.array;
    const typed = posData.length / 3 > 65535 ? new Uint32Array(arr) : new Uint16Array(arr);
    prim.setIndices(doc.createAccessor().setType('SCALAR').setArray(typed).setBuffer(buffer));
  }

  mesh.addPrimitive(prim);
  working.dispose();
  geo.dispose();
}

/**
 * Generates a cleanly beveled, rounded-corner architectural body so hardware, screens,
 * billboards, and podiums read like finished industrial design instead of sharp boxes.
 */
function createRoundedBoxGeo(width, height, depth, cornerRadius = 0.08, bevel = 0.02) {
  const hw = Math.max(0.04, width * 0.5 - bevel);
  const hh = Math.max(0.04, height * 0.5 - bevel);
  const r = Math.min(cornerRadius, hw * 0.48, hh * 0.48);
  const shape = new THREE.Shape();
  shape.moveTo(-hw + r, -hh);
  shape.lineTo(hw - r, -hh);
  shape.quadraticCurveTo(hw, -hh, hw, -hh + r);
  shape.lineTo(hw, hh - r);
  shape.quadraticCurveTo(hw, hh, hw - r, hh);
  shape.lineTo(-hw + r, hh);
  shape.quadraticCurveTo(-hw, hh, -hw, hh - r);
  shape.lineTo(-hw, -hh + r);
  shape.quadraticCurveTo(-hw, -hh, -hw + r, -hh);

  const d = Math.max(0.02, depth - bevel * 2);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: d,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 2,
    curveSegments: 8,
  });
  geo.translate(0, 0, -d * 0.5);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Generates a smooth continuous 3D tube along spline points (GPS paths, wireless arcs, UI curves).
 */
function createCurveTubeGeo(points, radius = 0.036, tubularSegments = 28) {
  const curve = new THREE.CatmullRomCurve3(points.map(([x, y, z]) => new THREE.Vector3(x, y, z)));
  return new THREE.TubeGeometry(curve, tubularSegments, radius, 10, false);
}

/**
 * Appends a shared beveled Showcase Tray podium base seated cleanly at y=0..0.28.
 */
function appendShowcaseTray(doc, buffer, mesh, mats, width = 2.6, depth = 1.9, accentMat = mats.iceGlow) {
  appendGeo(
    doc,
    buffer,
    mesh,
    createRoundedBoxGeo(width, depth, 0.16, 0.24, 0.025),
    mats.titanium,
    makeMatrix(0, 0.08, 0, Math.PI / 2, 0, 0)
  );
  appendGeo(
    doc,
    buffer,
    mesh,
    createRoundedBoxGeo(width - 0.18, depth - 0.18, 0.08, 0.18, 0.015),
    mats.ivory,
    makeMatrix(0, 0.19, 0, Math.PI / 2, 0, 0)
  );
  appendGeo(
    doc,
    buffer,
    mesh,
    createRoundedBoxGeo(width - 0.28, depth - 0.28, 0.03, 0.14, 0.008),
    accentMat,
    makeMatrix(0, 0.24, 0, Math.PI / 2, 0, 0)
  );
}

/**
 * Appends a crisp beveled glass monitor frame facing +Z.
 */
function appendDisplayFrame(doc, buffer, mesh, mats, x, y, z, w, h, rx = -0.14, ry = 0, headerMat = mats.iceGlow) {
  appendGeo(doc, buffer, mesh, createRoundedBoxGeo(w, h, 0.06, 0.06, 0.014), mats.titanium, makeMatrix(x, y, z, rx, ry, 0));
  appendGeo(doc, buffer, mesh, createRoundedBoxGeo(w - 0.08, h - 0.08, 0.04, 0.04, 0.008), mats.darkSteel, makeMatrix(x, y, z + 0.02, rx, ry, 0));
  appendGeo(doc, buffer, mesh, createRoundedBoxGeo(w - 0.14, h * 0.14, 0.03, 0.02, 0.005), headerMat, makeMatrix(x, y + h * 0.28, z + 0.04, rx, ry, 0));
}

function createMaterialLibrary(doc) {
  return {
    glassBlue: doc
      .createMaterial('Proj_GlassBlue')
      .setBaseColorFactor([0.24, 0.62, 0.92, 0.74])
      .setMetallicFactor(0.2)
      .setRoughnessFactor(0.08)
      .setAlphaMode('BLEND')
      .setDoubleSided(true),
    titanium: doc
      .createMaterial('Proj_Titanium')
      .setBaseColorFactor([0.84, 0.88, 0.93, 1.0])
      .setMetallicFactor(0.72)
      .setRoughnessFactor(0.22),
    darkSteel: doc
      .createMaterial('Proj_DarkSteel')
      .setBaseColorFactor([0.24, 0.3, 0.39, 1.0])
      .setMetallicFactor(0.65)
      .setRoughnessFactor(0.32),
    limestone: doc
      .createMaterial('Proj_Limestone')
      .setBaseColorFactor([0.9, 0.87, 0.82, 1.0])
      .setMetallicFactor(0.04)
      .setRoughnessFactor(0.5),
    oakWood: doc
      .createMaterial('Proj_OakWood')
      .setBaseColorFactor([0.62, 0.44, 0.28, 1.0])
      .setMetallicFactor(0.04)
      .setRoughnessFactor(0.5),
    iceGlow: doc
      .createMaterial('Proj_IceGlow')
      .setBaseColorFactor([0.62, 0.93, 1.0, 1.0])
      .setEmissiveFactor([0.38, 0.8, 0.98])
      .setMetallicFactor(0.14)
      .setRoughnessFactor(0.2),
    medBeacon: doc
      .createMaterial('Proj_MedBeacon')
      .setBaseColorFactor([0.98, 0.36, 0.45, 1.0])
      .setEmissiveFactor([0.82, 0.24, 0.34])
      .setRoughnessFactor(0.24),
    ivory: doc
      .createMaterial('Proj_Ivory')
      .setBaseColorFactor([0.96, 0.97, 0.99, 1.0])
      .setRoughnessFactor(0.28),
    emeraldGreenery: doc
      .createMaterial('Proj_Greenery')
      .setBaseColorFactor([0.28, 0.62, 0.4, 1.0])
      .setRoughnessFactor(0.68),
    goldAccent: doc
      .createMaterial('Proj_GoldAccent')
      .setBaseColorFactor([0.98, 0.8, 0.34, 1.0])
      .setEmissiveFactor([0.34, 0.22, 0.04])
      .setMetallicFactor(0.84)
      .setRoughnessFactor(0.2),
    violetGlow: doc
      .createMaterial('Proj_VioletGlow')
      .setBaseColorFactor([0.74, 0.58, 0.99, 1.0])
      .setEmissiveFactor([0.46, 0.28, 0.86])
      .setMetallicFactor(0.16)
      .setRoughnessFactor(0.22),
    emeraldGlow: doc
      .createMaterial('Proj_EmeraldGlow')
      .setBaseColorFactor([0.2, 0.9, 0.6, 1.0])
      .setEmissiveFactor([0.08, 0.6, 0.36])
      .setMetallicFactor(0.14)
      .setRoughnessFactor(0.22),
  };
}

async function writeOptimizedGLB(doc, filename) {
  await doc.transform(
    dedup(),
    prune(),
    quantize({ quantizePosition: 14, quantizeNormal: 10, quantizeTexcoord: 12 }),
    meshopt({ encoder: MeshoptEncoder, level: 'medium' })
  );
  const io = new NodeIO()
    .registerExtensions(ALL_EXTENSIONS)
    .registerDependencies({ 'meshopt.encoder': MeshoptEncoder });
  const bytes = await io.writeBinary(doc);
  const fullPath = path.join(OUT_DIR, filename);
  fs.writeFileSync(fullPath, bytes);
  console.log(`Generated ${fullPath} (${(bytes.byteLength / 1024).toFixed(1)} KB)`);
}

function createProjectDoc() {
  const doc = new Document();
  const buffer = doc.createBuffer('ProjectBuffer');
  const scene = doc.createScene('ProjectScene');
  const mats = createMaterialLibrary(doc);
  const addGroup = (name) => {
    const node = doc.createNode(name);
    const mesh = doc.createMesh(name);
    node.setMesh(mesh);
    scene.addChild(node);
    return mesh;
  };
  return { doc, buffer, mats, addGroup };
}

// =========================================================================
// 1. hospital.glb — SWASTHYA CONNECT (Rural Healthcare, Ambulance & Voice)
// =========================================================================
async function buildHospitalGLB() {
  const { doc, buffer, mats, addGroup } = createProjectDoc();

  {
    const m = addGroup('Comp_AdminBase');
    appendShowcaseTray(doc, buffer, m, mats, 2.9, 2.0, mats.emeraldGlow);
    appendGeo(doc, buffer, m, createRoundedBoxGeo(2.5, 1.65, 0.14, 0.14, 0.02), mats.limestone, makeMatrix(0, 0.31, 0, Math.PI / 2, 0, 0));
  }
  {
    const m = addGroup('Comp_EmergencyWing');
    // Sleek sculpted Ambulance Coach + Windshield + Siren + Red Cross
    appendGeo(doc, buffer, m, createRoundedBoxGeo(0.84, 0.42, 0.46, 0.08, 0.02), mats.ivory, makeMatrix(-0.04, 0.25, 0));
    appendGeo(doc, buffer, m, createRoundedBoxGeo(0.28, 0.26, 0.42, 0.06, 0.015), mats.glassBlue, makeMatrix(0.42, 0.17, 0));
    appendGeo(doc, buffer, m, createRoundedBoxGeo(0.14, 0.07, 0.28, 0.03, 0.01), mats.medBeacon, makeMatrix(0.18, 0.49, 0));
    appendGeo(doc, buffer, m, createRoundedBoxGeo(0.24, 0.07, 0.04, 0.02, 0.008), mats.medBeacon, makeMatrix(-0.08, 0.26, 0.24));
    appendGeo(doc, buffer, m, createRoundedBoxGeo(0.07, 0.24, 0.04, 0.02, 0.008), mats.medBeacon, makeMatrix(-0.08, 0.26, 0.24));
    for (const wx of [-0.26, 0.3]) {
      for (const wz of [-0.22, 0.22]) {
        appendGeo(doc, buffer, m, new THREE.CylinderGeometry(0.085, 0.085, 0.06, 18), mats.darkSteel, makeMatrix(wx, 0.085, wz, Math.PI / 2, 0, 0));
      }
    }
  }
  {
    const m = addGroup('Comp_MainAtrium');
    // Circular Care Discovery Rotunda crowned by Red Healthcare Pin
    appendGeo(doc, buffer, m, new THREE.CylinderGeometry(0.56, 0.62, 0.56, 28), mats.glassBlue, makeMatrix(0, 0.28, 0));
    appendGeo(doc, buffer, m, new THREE.TorusGeometry(0.57, 0.035, 10, 28), mats.titanium, makeMatrix(0, 0.56, 0, Math.PI / 2, 0, 0));
    appendGeo(doc, buffer, m, new THREE.ConeGeometry(0.2, 0.38, 20), mats.medBeacon, makeMatrix(0, 0.88, 0, Math.PI, 0, 0));
    appendGeo(doc, buffer, m, new THREE.SphereGeometry(0.2, 20, 16), mats.medBeacon, makeMatrix(0, 1.08, 0));
  }
  {
    const m = addGroup('Comp_PatientTower');
    for (let lvl = 0; lvl < 3; lvl++) {
      const y = lvl * 0.48;
      appendGeo(doc, buffer, m, createRoundedBoxGeo(0.96, 0.1, 0.82, 0.08, 0.015), mats.ivory, makeMatrix(0, y + 0.05, 0));
      appendGeo(doc, buffer, m, createRoundedBoxGeo(0.86, 0.34, 0.72, 0.06, 0.015), mats.glassBlue, makeMatrix(0, y + 0.27, 0));
    }
    appendGeo(doc, buffer, m, createRoundedBoxGeo(0.98, 0.12, 0.84, 0.08, 0.015), mats.titanium, makeMatrix(0, 1.48, 0));
    appendGeo(doc, buffer, m, createRoundedBoxGeo(0.38, 0.11, 0.06, 0.03, 0.01), mats.medBeacon, makeMatrix(0, 0.78, 0.39));
    appendGeo(doc, buffer, m, createRoundedBoxGeo(0.11, 0.38, 0.06, 0.03, 0.01), mats.medBeacon, makeMatrix(0, 0.78, 0.39));
  }
  {
    const m = addGroup('Comp_HelipadRoof');
    appendGeo(doc, buffer, m, new THREE.CylinderGeometry(0.46, 0.54, 0.08, 24), mats.titanium, makeMatrix(0, 0, 0));
    appendGeo(doc, buffer, m, new THREE.CylinderGeometry(0.08, 0.13, 0.42, 16), mats.ivory, makeMatrix(0, 0.22, 0));
    for (const [ry, r] of [[0.2, 0.26], [0.34, 0.38], [0.48, 0.5]]) {
      appendGeo(doc, buffer, m, new THREE.TorusGeometry(r, 0.025, 10, 28), mats.iceGlow, makeMatrix(0, ry, 0, Math.PI / 2, 0, 0));
    }
  }

  await writeOptimizedGLB(doc, 'hospital.glb');
}

// =========================================================================
// 2. ai-core.glb — Clean Quantum Compute Assembly
// =========================================================================
async function buildAICoreGLB() {
  const { doc, buffer, mats, addGroup } = createProjectDoc();

  {
    const m = addGroup('Comp_ConsolePedestal');
    appendShowcaseTray(doc, buffer, m, mats, 2.5, 2.2, mats.iceGlow);
  }
  {
    const m = addGroup('Comp_DataRing');
    appendGeo(doc, buffer, m, new THREE.TorusGeometry(0.88, 0.06, 14, 36), mats.titanium, makeMatrix(0, 0, 0, Math.PI / 2, 0, 0));
    appendGeo(doc, buffer, m, new THREE.TorusGeometry(0.74, 0.03, 10, 32), mats.iceGlow, makeMatrix(0, 0.05, 0, Math.PI / 2 + 0.15, 0, 0));
  }
  {
    const m = addGroup('Comp_QuantumCore');
    appendGeo(doc, buffer, m, new THREE.OctahedronGeometry(0.48, 0), mats.glassBlue);
    appendGeo(doc, buffer, m, new THREE.OctahedronGeometry(0.26, 0), mats.iceGlow);
  }
  for (const name of ['Comp_AnalyticsFinL', 'Comp_AnalyticsFinR']) {
    const m = addGroup(name);
    appendGeo(doc, buffer, m, createRoundedBoxGeo(0.22, 1.25, 0.78, 0.05, 0.015), mats.titanium);
    appendGeo(doc, buffer, m, createRoundedBoxGeo(0.06, 1.0, 0.1, 0.02, 0.008), mats.iceGlow, makeMatrix(0, 0, 0.39));
  }

  await writeOptimizedGLB(doc, 'ai-core.glb');
}

// =========================================================================
// 3. music-studio.glb — PIXEL AUDIO DECK (Avengers HUD Futuristic Player)
// =========================================================================
async function buildMusicStudioGLB() {
  const { doc, buffer, mats, addGroup } = createProjectDoc();

  {
    const m = addGroup('Comp_MixerConsole');
    appendShowcaseTray(doc, buffer, m, mats, 2.7, 2.0, mats.medBeacon);
    // Raised center bridge supporting turntable & HUD controls seamlessly at y=0.42
    appendGeo(doc, buffer, m, createRoundedBoxGeo(2.05, 1.28, 0.16, 0.16, 0.02), mats.darkSteel, makeMatrix(0, 0.33, 0.1, Math.PI / 2, 0, 0));
    appendGeo(doc, buffer, m, new THREE.CylinderGeometry(0.16, 0.16, 0.06, 3), mats.iceGlow, makeMatrix(0, 0.44, 0.62, 0, Math.PI / 2, 0));
  }
  {
    const m = addGroup('Comp_SynthDeck');
    // Vinyl HUD platter + crisp glowing audio equalizer spectrum columns
    appendGeo(doc, buffer, m, new THREE.CylinderGeometry(0.52, 0.54, 0.08, 32), mats.darkSteel, makeMatrix(-0.44, 0.04, -0.04));
    appendGeo(doc, buffer, m, new THREE.TorusGeometry(0.38, 0.025, 10, 32), mats.iceGlow, makeMatrix(-0.44, 0.09, -0.04, Math.PI / 2, 0, 0));
    appendGeo(doc, buffer, m, new THREE.CylinderGeometry(0.11, 0.11, 0.1, 20), mats.goldAccent, makeMatrix(-0.44, 0.06, -0.04));

    const heights = [0.24, 0.46, 0.72, 0.52, 0.84, 0.6, 0.36, 0.64, 0.3];
    heights.forEach((h, i) => {
      const mat = i % 3 === 0 ? mats.medBeacon : mats.iceGlow;
      appendGeo(doc, buffer, m, createRoundedBoxGeo(0.08, h, 0.12, 0.025, 0.008), mat, makeMatrix(0.08 + i * 0.105, h * 0.5, -0.04));
    });
  }
  {
    const m = addGroup('Comp_SpeakerArray');
    for (const [sx, ry] of [[-0.86, 0.32], [0.86, -0.32]]) {
      appendGeo(doc, buffer, m, createRoundedBoxGeo(0.46, 0.88, 0.34, 0.08, 0.02), mats.titanium, makeMatrix(sx, 0, 0, 0, ry, 0));
      appendGeo(doc, buffer, m, new THREE.TorusGeometry(0.15, 0.028, 12, 24), mats.iceGlow, makeMatrix(sx, -0.08, 0.17, 0, ry, 0));
      appendGeo(doc, buffer, m, new THREE.TorusGeometry(0.08, 0.02, 10, 20), mats.medBeacon, makeMatrix(sx, 0.24, 0.17, 0, ry, 0));
    }
    appendDisplayFrame(doc, buffer, m, mats, 0, 0.44, 0, 0.96, 0.36, -0.08, 0, mats.medBeacon);
  }

  await writeOptimizedGLB(doc, 'music-studio.glb');
}

// =========================================================================
// 4. commerce-hub.glb — BRACO OMNIPULSE (Pricing Analytics & Localized Ads)
// =========================================================================
async function buildCommerceHubGLB() {
  const { doc, buffer, mats, addGroup } = createProjectDoc();

  {
    const m = addGroup('Comp_FulfillmentHub');
    appendShowcaseTray(doc, buffer, m, mats, 2.75, 2.0, mats.goldAccent);
    appendGeo(doc, buffer, m, createRoundedBoxGeo(2.35, 1.55, 0.08, 0.14, 0.015), mats.limestone, makeMatrix(0, 0.29, 0, Math.PI / 2, 0, 0));
  }
  {
    const m = addGroup('Comp_CatalogDome');
    // Ascending 3D Price Analytics Bars seated flush on tray + orbital deal ring
    appendGeo(doc, buffer, m, createRoundedBoxGeo(1.06, 0.08, 0.8, 0.06, 0.012), mats.darkSteel, makeMatrix(0, 0.04, 0));
    const bars = [
      [-0.36, 0.34, mats.iceGlow],
      [-0.12, 0.56, mats.emeraldGlow],
      [0.12, 0.82, mats.goldAccent],
      [0.36, 0.64, mats.iceGlow],
    ];
    bars.forEach(([bx, h, mat]) => {
      appendGeo(doc, buffer, m, createRoundedBoxGeo(0.18, h, 0.24, 0.04, 0.01), mat, makeMatrix(bx, 0.08 + h * 0.5, 0));
    });
    appendGeo(doc, buffer, m, createCurveTubeGeo([[-0.42, 0.44, 0.2], [-0.14, 0.66, 0.2], [0.14, 0.92, 0.2], [0.42, 0.72, 0.2]], 0.024, 24), mats.ivory);
  }
  {
    const m = addGroup('Comp_StorefrontPavilion');
    appendDisplayFrame(doc, buffer, m, mats, 0, 0.56, -0.14, 0.96, 0.88, -0.12, 0, mats.goldAccent);
    // Clean sculpted shopping bag motif in front of ad monitor
    appendGeo(doc, buffer, m, createRoundedBoxGeo(0.36, 0.36, 0.24, 0.05, 0.012), mats.emeraldGlow, makeMatrix(0, 0.2, 0.22));
    appendGeo(doc, buffer, m, new THREE.TorusGeometry(0.1, 0.022, 10, 20, Math.PI), mats.titanium, makeMatrix(0, 0.38, 0.22));
  }
  {
    const m = addGroup('Comp_CheckoutAtrium');
    appendGeo(doc, buffer, m, new THREE.TorusGeometry(0.46, 0.035, 12, 28), mats.goldAccent, makeMatrix(0, 0.14, 0, Math.PI / 2, 0, 0));
    appendGeo(doc, buffer, m, new THREE.OctahedronGeometry(0.24, 0), mats.iceGlow, makeMatrix(0, 0.28, 0));
  }

  await writeOptimizedGLB(doc, 'commerce-hub.glb');
}

// =========================================================================
// 5. library-center.glb — STUDY VAULT (Cosmic Glassmorphism Resource Vault)
// =========================================================================
async function buildLibraryCenterGLB() {
  const { doc, buffer, mats, addGroup } = createProjectDoc();

  {
    const m = addGroup('Comp_KnowledgePlaza');
    appendShowcaseTray(doc, buffer, m, mats, 2.75, 2.0, mats.violetGlow);
  }
  {
    const m = addGroup('Comp_LibraryAtrium');
    // Frosted cosmic glassmorphism vault chamber with ringed planet inside
    appendGeo(doc, buffer, m, createRoundedBoxGeo(0.9, 1.0, 0.9, 0.1, 0.02), mats.glassBlue, makeMatrix(0, 0.5, 0));
    appendGeo(doc, buffer, m, new THREE.SphereGeometry(0.24, 24, 20), mats.violetGlow, makeMatrix(0, 0.54, 0));
    appendGeo(doc, buffer, m, new THREE.TorusGeometry(0.4, 0.028, 12, 32), mats.iceGlow, makeMatrix(0, 0.54, 0, 0.55, 0.35, 0));
    appendGeo(doc, buffer, m, new THREE.TorusGeometry(0.44, 0.02, 10, 32), mats.goldAccent, makeMatrix(0, 0.54, 0, -0.42, -0.22, 0));
    appendGeo(doc, buffer, m, createRoundedBoxGeo(0.94, 0.08, 0.94, 0.08, 0.015), mats.titanium, makeMatrix(0, 1.02, 0));
  }
  {
    const m = addGroup('Comp_ArchiveStacks');
    const bookMats = [mats.medBeacon, mats.iceGlow, mats.violetGlow, mats.goldAccent];
    bookMats.forEach((mat, b) => {
      appendGeo(doc, buffer, m, createRoundedBoxGeo(0.68 - b * 0.04, 0.11, 0.52, 0.04, 0.01), mat, makeMatrix(0, 0.06 + b * 0.13, 0, 0, b * 0.14, 0));
    });
    appendDisplayFrame(doc, buffer, m, mats, 0, 0.78, -0.2, 0.66, 0.56, -0.1, 0, mats.violetGlow);
  }
  {
    const m = addGroup('Comp_LectureTheater');
    // Sculpted beveled armored vault dial door facing viewer
    appendGeo(doc, buffer, m, new THREE.CylinderGeometry(0.46, 0.48, 0.18, 28), mats.titanium, makeMatrix(0, 0.48, 0, Math.PI / 2, 0, 0));
    appendGeo(doc, buffer, m, new THREE.TorusGeometry(0.3, 0.036, 10, 24), mats.violetGlow, makeMatrix(0, 0.48, 0.1, 0, 0, 0));
    appendGeo(doc, buffer, m, createRoundedBoxGeo(0.48, 0.06, 0.06, 0.02, 0.008), mats.goldAccent, makeMatrix(0, 0.48, 0.11));
    appendGeo(doc, buffer, m, createRoundedBoxGeo(0.06, 0.48, 0.06, 0.02, 0.008), mats.goldAccent, makeMatrix(0, 0.48, 0.11));
  }

  await writeOptimizedGLB(doc, 'library-center.glb');
}

// =========================================================================
// 6. finance-vault.glb — CURRENCY CONVERTER (Coins, Swap Arrows & Rate Board)
// =========================================================================
async function buildFinanceVaultGLB() {
  const { doc, buffer, mats, addGroup } = createProjectDoc();

  {
    const m = addGroup('Comp_TreasuryBase');
    appendShowcaseTray(doc, buffer, m, mats, 2.75, 2.0, mats.emeraldGlow);
    appendGeo(doc, buffer, m, createRoundedBoxGeo(2.2, 1.48, 0.1, 0.14, 0.015), mats.titanium, makeMatrix(0, 0.3, 0, Math.PI / 2, 0, 0));
    for (let row = 0; row < 2; row++) {
      for (let col = 0; col < 4; col++) {
        appendGeo(doc, buffer, m, createRoundedBoxGeo(0.18, 0.05, 0.14, 0.03, 0.008), mats.glassBlue, makeMatrix(-0.36 + col * 0.24, 0.38, 0.42 + row * 0.22));
      }
    }
  }
  {
    const m = addGroup('Comp_VaultCore');
    appendGeo(doc, buffer, m, new THREE.CylinderGeometry(0.46, 0.5, 0.82, 28), mats.titanium, makeMatrix(0, 0.41, 0));
    appendGeo(doc, buffer, m, new THREE.TorusGeometry(0.48, 0.04, 10, 28), mats.goldAccent, makeMatrix(0, 0.72, 0, Math.PI / 2, 0, 0));
    appendGeo(doc, buffer, m, new THREE.TorusGeometry(0.22, 0.035, 10, 24), mats.emeraldGlow, makeMatrix(0, 0.44, 0.48));
  }
  {
    const m = addGroup('Comp_TradingFloor');
    // Upright Gold & Platinum International Currency Coins + Curved Swap Arrows
    appendGeo(doc, buffer, m, new THREE.CylinderGeometry(0.35, 0.35, 0.09, 32), mats.goldAccent, makeMatrix(-0.38, 0.54, 0, Math.PI / 2, 0, 0));
    appendGeo(doc, buffer, m, new THREE.CylinderGeometry(0.35, 0.35, 0.09, 32), mats.titanium, makeMatrix(0.38, 0.54, 0, Math.PI / 2, 0, 0));
    appendGeo(doc, buffer, m, createCurveTubeGeo([[-0.22, 0.82, 0.12], [0, 0.96, 0.16], [0.24, 0.82, 0.12]], 0.03, 20), mats.iceGlow);
    appendGeo(doc, buffer, m, createCurveTubeGeo([[0.22, 0.24, 0.12], [0, 0.1, 0.16], [-0.24, 0.24, 0.12]], 0.03, 20), mats.emeraldGlow);
  }
  {
    const m = addGroup('Comp_ClearingTower');
    appendDisplayFrame(doc, buffer, m, mats, 0, 0.52, 0, 0.94, 0.92, -0.06, 0, mats.emeraldGlow);
    appendGeo(doc, buffer, m, new THREE.TorusGeometry(0.24, 0.028, 10, 24), mats.goldAccent, makeMatrix(0, 1.16, 0, Math.PI / 4, 0, 0));
  }

  await writeOptimizedGLB(doc, 'finance-vault.glb');
}

// =========================================================================
// 7. worldport-tower.glb — WORLDPORT (City Skyline & Curved Avengers Tower)
// =========================================================================
async function buildWorldportTowerGLB() {
  const { doc, buffer, mats, addGroup } = createProjectDoc();

  {
    const m = addGroup('Comp_CityPlinth');
    appendShowcaseTray(doc, buffer, m, mats, 2.75, 2.1, mats.iceGlow);
    const skyline = [
      [-0.86, 0.44, 0.44], [0.88, 0.46, 0.36], [-0.76, -0.62, 0.52],
      [0.82, -0.58, 0.4], [-0.36, 0.86, 0.34], [0.42, -0.82, 0.48],
    ];
    for (const [bx, bz, h] of skyline) {
      appendGeo(doc, buffer, m, createRoundedBoxGeo(0.26, h, 0.26, 0.04, 0.01), mats.ivory, makeMatrix(bx, 0.24 + h * 0.5, bz));
      appendGeo(doc, buffer, m, createRoundedBoxGeo(0.22, 0.04, 0.22, 0.02, 0.006), mats.iceGlow, makeMatrix(bx, 0.24 + h, bz));
    }
  }
  {
    const m = addGroup('Comp_TowerSpine');
    appendGeo(doc, buffer, m, new THREE.CylinderGeometry(0.3, 0.5, 1.38, 28), mats.glassBlue, makeMatrix(-0.08, 0.7, 0));
    appendGeo(doc, buffer, m, createRoundedBoxGeo(0.18, 1.54, 0.44, 0.06, 0.015), mats.titanium, makeMatrix(-0.32, 0.77, 0));
    appendGeo(doc, buffer, m, createCurveTubeGeo([[0.34, 0.02, 0.22], [0.16, 0.72, 0.22], [-0.04, 1.3, 0.16]], 0.036, 24), mats.titanium);
    appendGeo(doc, buffer, m, new THREE.CylinderGeometry(0.05, 0.14, 0.68, 18), mats.titanium, makeMatrix(-0.22, 1.62, 0));
  }
  {
    const m = addGroup('Comp_SkyDeck');
    appendGeo(doc, buffer, m, createRoundedBoxGeo(0.92, 0.1, 0.58, 0.12, 0.015), mats.titanium, makeMatrix(0.2, 0.08, 0));
    appendGeo(doc, buffer, m, createRoundedBoxGeo(0.84, 0.24, 0.5, 0.1, 0.012), mats.glassBlue, makeMatrix(0.2, 0.25, 0));
    appendGeo(doc, buffer, m, createRoundedBoxGeo(0.92, 0.08, 0.58, 0.12, 0.015), mats.titanium, makeMatrix(0.2, 0.4, 0));
    appendGeo(doc, buffer, m, new THREE.TorusGeometry(0.18, 0.03, 10, 28), mats.iceGlow, makeMatrix(-0.18, 0.24, 0.34));
  }
  {
    const m = addGroup('Comp_NavRing');
    appendGeo(doc, buffer, m, new THREE.TorusGeometry(0.7, 0.03, 10, 36), mats.iceGlow, makeMatrix(0, 0, 0, Math.PI / 2, 0, 0));
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      appendGeo(doc, buffer, m, createRoundedBoxGeo(0.09, 0.07, 0.14, 0.02, 0.008), mats.goldAccent, makeMatrix(Math.cos(a) * 0.7, 0, Math.sin(a) * 0.7, 0, -a, 0));
    }
  }

  await writeOptimizedGLB(doc, 'worldport-tower.glb');
}

// =========================================================================
// 8. gylphpad-controller.glb — GylphPad (Android Phone -> Laptop Touchpad & Air Mouse)
// =========================================================================
async function buildGylphPadGLB() {
  const { doc, buffer, mats, addGroup } = createProjectDoc();

  {
    const m = addGroup('Comp_ChargerDock');
    appendShowcaseTray(doc, buffer, m, mats, 2.65, 2.0, mats.iceGlow);
    // Crisp sculpted laptop at rear-right + pedestal riser supporting phone cleanly at y=0.25
    appendGeo(doc, buffer, m, createRoundedBoxGeo(1.16, 0.06, 0.74, 0.06, 0.01), mats.titanium, makeMatrix(0.32, 0.28, -0.32, 0, -0.25, 0));
    appendDisplayFrame(doc, buffer, m, mats, 0.4, 0.68, -0.64, 1.14, 0.72, -0.18, -0.25, mats.iceGlow);
    appendGeo(doc, buffer, m, new THREE.ConeGeometry(0.07, 0.18, 4), mats.goldAccent, makeMatrix(0.42, 0.62, -0.58, 0, 0, 0.45));
    appendGeo(doc, buffer, m, new THREE.CylinderGeometry(0.28, 0.36, 0.08, 24), mats.titanium, makeMatrix(-0.36, 0.27, 0.36));
  }
  {
    const m = addGroup('Comp_PhoneBody');
    appendGeo(doc, buffer, m, createRoundedBoxGeo(0.7, 1.26, 0.09, 0.12, 0.018), mats.titanium, makeMatrix(-0.38, 0.22, 0.32, Math.PI / 2 - 0.34, 0.25, 0));
  }
  {
    const m = addGroup('Comp_TouchGlass');
    appendGeo(doc, buffer, m, createRoundedBoxGeo(0.62, 1.16, 0.04, 0.1, 0.01), mats.glassBlue, makeMatrix(-0.38, 0.15, 0.31, Math.PI / 2 - 0.34, 0.25, 0));
    appendGeo(doc, buffer, m, new THREE.TorusGeometry(0.16, 0.024, 10, 28), mats.iceGlow, makeMatrix(-0.4, 0.18, 0.26, Math.PI / 2 - 0.34, 0.25, 0));
  }
  {
    const m = addGroup('Comp_GyroGimbal');
    appendGeo(doc, buffer, m, new THREE.TorusGeometry(0.52, 0.028, 10, 32), mats.iceGlow, makeMatrix(-0.36, 0, 0.18, 0.45, 0.2, 0));
    appendGeo(doc, buffer, m, new THREE.TorusGeometry(0.4, 0.024, 10, 28), mats.goldAccent, makeMatrix(-0.36, 0, 0.18, -0.35, 0, 0.5));
    // Smooth curved Bluetooth wireless transmission tube arcing from phone to laptop!
    appendGeo(doc, buffer, m, createCurveTubeGeo([[-0.22, -0.18, 0.16], [0.05, 0.22, -0.12], [0.35, -0.05, -0.38]], 0.03, 24), mats.iceGlow);
  }

  await writeOptimizedGLB(doc, 'gylphpad-controller.glb');
}

// =========================================================================
// 9. duelverse-arena.glb — DUELVERSE (Multiplayer Controllers & Scoreboard)
// =========================================================================
async function buildDuelVerseArenaGLB() {
  const { doc, buffer, mats, addGroup } = createProjectDoc();

  {
    const m = addGroup('Comp_LobbyHub');
    appendShowcaseTray(doc, buffer, m, mats, 2.75, 2.0, mats.violetGlow);
    for (let gx = -1; gx <= 1; gx++) {
      for (let gz = -1; gz <= 1; gz++) {
        appendGeo(doc, buffer, m, createRoundedBoxGeo(0.24, 0.05, 0.24, 0.03, 0.008), (gx + gz) % 2 === 0 ? mats.glassBlue : mats.violetGlow, makeMatrix(gx * 0.28, 0.26, gz * 0.28));
      }
    }
  }
  {
    const m = addGroup('Comp_PlayerPods');
    for (const [px, accent] of [[-0.84, mats.iceGlow], [0.84, mats.medBeacon]]) {
      appendGeo(doc, buffer, m, createRoundedBoxGeo(0.42, 0.11, 0.56, 0.08, 0.015), mats.ivory, makeMatrix(px, 0.2, 0));
      appendGeo(doc, buffer, m, new THREE.CylinderGeometry(0.085, 0.11, 0.28, 14), mats.titanium, makeMatrix(px, 0.1, -0.24, 0.42, 0, 0));
      appendGeo(doc, buffer, m, new THREE.CylinderGeometry(0.085, 0.11, 0.28, 14), mats.titanium, makeMatrix(px, 0.1, 0.24, -0.42, 0, 0));
      appendGeo(doc, buffer, m, createRoundedBoxGeo(0.14, 0.06, 0.22, 0.03, 0.008), accent, makeMatrix(px, 0.26, 0));
    }
  }
  {
    const m = addGroup('Comp_ScoreboardArch');
    for (const ax of [-0.94, 0.94]) {
      appendGeo(doc, buffer, m, createRoundedBoxGeo(0.14, 1.12, 0.16, 0.04, 0.012), mats.titanium, makeMatrix(ax, 0.56, -0.18));
    }
    appendGeo(doc, buffer, m, createRoundedBoxGeo(1.94, 0.44, 0.14, 0.06, 0.015), mats.darkSteel, makeMatrix(0, 1.1, -0.18));
    appendGeo(doc, buffer, m, createRoundedBoxGeo(0.74, 0.26, 0.05, 0.04, 0.01), mats.iceGlow, makeMatrix(-0.44, 1.1, -0.1));
    appendGeo(doc, buffer, m, createRoundedBoxGeo(0.74, 0.26, 0.05, 0.04, 0.01), mats.medBeacon, makeMatrix(0.44, 1.1, -0.1));
  }
  {
    const m = addGroup('Comp_MiniGameHolo');
    appendGeo(doc, buffer, m, new THREE.OctahedronGeometry(0.3, 0), mats.goldAccent);
    appendGeo(doc, buffer, m, new THREE.TorusGeometry(0.48, 0.028, 10, 28), mats.violetGlow, makeMatrix(0, 0, 0, Math.PI / 2, 0, 0));
  }

  await writeOptimizedGLB(doc, 'duelverse-arena.glb');
}

// =========================================================================
// 10. digital-room.glb — VENKAT'S DIGITAL ROOM (YouTube, Drive & Vault Desk)
// =========================================================================
async function buildDigitalRoomGLB() {
  const { doc, buffer, mats, addGroup } = createProjectDoc();

  {
    const m = addGroup('Comp_IndexCore');
    appendShowcaseTray(doc, buffer, m, mats, 2.75, 2.0, mats.goldAccent);
    appendGeo(doc, buffer, m, createRoundedBoxGeo(2.35, 1.55, 0.06, 0.14, 0.012), mats.oakWood, makeMatrix(0, 0.26, 0, Math.PI / 2, 0, 0));
  }
  {
    const m = addGroup('Comp_RoomDesk');
    appendGeo(doc, buffer, m, createRoundedBoxGeo(1.88, 0.92, 0.1, 0.1, 0.015), mats.oakWood, makeMatrix(0, 0.56, 0.12, Math.PI / 2, 0, 0));
    for (const lx of [-0.8, 0.8]) {
      appendGeo(doc, buffer, m, createRoundedBoxGeo(0.1, 0.56, 0.78, 0.03, 0.01), mats.titanium, makeMatrix(lx, 0.28, 0.12));
    }
  }
  {
    const m = addGroup('Comp_LinkVault');
    [mats.medBeacon, mats.goldAccent, mats.emeraldGlow].forEach((mat, i) => {
      appendGeo(doc, buffer, m, createRoundedBoxGeo(0.46, 0.3, 0.38, 0.05, 0.012), mats.titanium, makeMatrix(-0.56 + i * 0.56, 0.15, 0.12));
      appendGeo(doc, buffer, m, createRoundedBoxGeo(0.32, 0.08, 0.04, 0.02, 0.006), mat, makeMatrix(-0.56 + i * 0.56, 0.18, 0.32));
    });
  }
  {
    const m = addGroup('Comp_MediaWall');
    appendDisplayFrame(doc, buffer, m, mats, -0.48, 0.36, -0.06, 0.82, 0.6, -0.08, 0.2, mats.medBeacon);
    appendGeo(doc, buffer, m, new THREE.CylinderGeometry(0.14, 0.14, 0.05, 3), mats.ivory, makeMatrix(-0.48, 0.34, 0.01, Math.PI / 2, 0, -Math.PI / 2));
    appendDisplayFrame(doc, buffer, m, mats, 0.48, 0.36, -0.06, 0.82, 0.6, -0.08, -0.2, mats.emeraldGlow);
    appendGeo(doc, buffer, m, new THREE.CylinderGeometry(0.16, 0.2, 0.05, 3), mats.goldAccent, makeMatrix(0.48, 0.38, 0.01, Math.PI / 2, 0, 0));
  }

  await writeOptimizedGLB(doc, 'digital-room.glb');
}

// =========================================================================
// 11. meridian-news.glb — MERIDIAN BRIEF (Globe, Political Dashboards & 6h Refresh)
// =========================================================================
async function buildMeridianNewsGLB() {
  const { doc, buffer, mats, addGroup } = createProjectDoc();

  {
    const m = addGroup('Comp_BroadcastDesk');
    appendShowcaseTray(doc, buffer, m, mats, 2.75, 2.0, mats.iceGlow);
    appendGeo(doc, buffer, m, new THREE.SphereGeometry(0.28, 24, 18), mats.glassBlue, makeMatrix(-0.24, 0.62, 0.22));
    appendGeo(doc, buffer, m, new THREE.TorusGeometry(0.32, 0.022, 10, 28), mats.iceGlow, makeMatrix(-0.24, 0.62, 0.22, 0.45, 0, 0));
    appendGeo(doc, buffer, m, new THREE.CylinderGeometry(0.84, 0.94, 0.28, 24, 1, false, -0.9, 1.8), mats.titanium, makeMatrix(0, 0.36, 0.14));
  }
  {
    const m = addGroup('Comp_TickerWall');
    const feedColors = [mats.iceGlow, mats.goldAccent, mats.emeraldGlow];
    [[-0.68, 0.28], [0, 0], [0.68, -0.28]].forEach(([wx, ry], idx) => {
      appendDisplayFrame(doc, buffer, m, mats, wx, 0.46, -0.06, 0.6, 0.78, -0.08, ry, feedColors[idx]);
    });
  }
  {
    const m = addGroup('Comp_AIRadarTools');
    appendGeo(doc, buffer, m, createRoundedBoxGeo(0.52, 0.46, 0.4, 0.06, 0.015), mats.titanium, makeMatrix(0.36, 0.26, 0.1));
    appendGeo(doc, buffer, m, new THREE.OctahedronGeometry(0.18, 0), mats.violetGlow, makeMatrix(0.36, 0.64, 0.1));
  }
  {
    const m = addGroup('Comp_RefreshBeacon');
    appendGeo(doc, buffer, m, new THREE.CylinderGeometry(0.05, 0.08, 0.46, 12), mats.titanium, makeMatrix(0, 0.23, 0));
    appendGeo(doc, buffer, m, new THREE.TorusGeometry(0.44, 0.03, 10, 32, Math.PI * 1.65), mats.emeraldGlow, makeMatrix(0, 0.54, 0, Math.PI / 2, 0, 0));
    appendGeo(doc, buffer, m, createRoundedBoxGeo(0.06, 0.22, 0.04, 0.02, 0.005), mats.goldAccent, makeMatrix(0, 0.62, 0));
  }

  await writeOptimizedGLB(doc, 'meridian-news.glb');
}

// =========================================================================
// 12. aego-emergency.glb — AEGO (Light/Dark Mobile UI, Emergency SOS & Chat)
// =========================================================================
async function buildAegoEmergencyGLB() {
  const { doc, buffer, mats, addGroup } = createProjectDoc();

  {
    const m = addGroup('Comp_EmergencyBase');
    appendShowcaseTray(doc, buffer, m, mats, 2.65, 2.0, mats.medBeacon);
  }
  {
    const m = addGroup('Comp_EmergencyBeacon');
    appendGeo(doc, buffer, m, createRoundedBoxGeo(0.68, 1.18, 0.12, 0.12, 0.02), mats.titanium, makeMatrix(0.18, 0.6, 0));
    appendGeo(doc, buffer, m, createRoundedBoxGeo(0.56, 1.0, 0.07, 0.09, 0.01), mats.darkSteel, makeMatrix(0.18, 0.6, 0.05));
    appendGeo(doc, buffer, m, createRoundedBoxGeo(0.36, 0.1, 0.05, 0.03, 0.008), mats.medBeacon, makeMatrix(0.18, 0.84, 0.1));
    appendGeo(doc, buffer, m, createRoundedBoxGeo(0.1, 0.36, 0.05, 0.03, 0.008), mats.medBeacon, makeMatrix(0.18, 0.84, 0.1));
    appendGeo(doc, buffer, m, createRoundedBoxGeo(0.44, 0.16, 0.05, 0.04, 0.008), mats.medBeacon, makeMatrix(0.18, 0.36, 0.1));
  }
  {
    const m = addGroup('Comp_ChatGlass');
    appendGeo(doc, buffer, m, createRoundedBoxGeo(0.76, 0.92, 0.06, 0.08, 0.012), mats.glassBlue, makeMatrix(0, 0.5, 0));
    appendGeo(doc, buffer, m, createRoundedBoxGeo(0.48, 0.16, 0.05, 0.05, 0.01), mats.iceGlow, makeMatrix(-0.08, 0.72, 0.05));
    appendGeo(doc, buffer, m, createRoundedBoxGeo(0.48, 0.16, 0.05, 0.05, 0.01), mats.ivory, makeMatrix(0.08, 0.48, 0.05));
    appendGeo(doc, buffer, m, createRoundedBoxGeo(0.44, 0.16, 0.05, 0.05, 0.01), mats.emeraldGlow, makeMatrix(-0.08, 0.24, 0.05));
  }
  {
    const m = addGroup('Comp_ThemeFrame');
    appendGeo(doc, buffer, m, new THREE.TorusGeometry(0.72, 0.034, 10, 32), mats.titanium, makeMatrix(0, 0, 0, Math.PI / 2, 0, 0));
    appendGeo(doc, buffer, m, new THREE.SphereGeometry(0.14, 18, 16), mats.goldAccent, makeMatrix(-0.54, 0.06, 0));
    appendGeo(doc, buffer, m, new THREE.SphereGeometry(0.14, 18, 16), mats.iceGlow, makeMatrix(0.54, 0.06, 0));
  }

  await writeOptimizedGLB(doc, 'aego-emergency.glb');
}

// =========================================================================
// 13. ad-evidence.glb — AD-EVIDENCE (Ad Claims -> 5 Evidence Sources -> Verdict Lens)
// =========================================================================
async function buildAdEvidenceGLB() {
  const { doc, buffer, mats, addGroup } = createProjectDoc();

  {
    const m = addGroup('Comp_VerifyBase');
    appendShowcaseTray(doc, buffer, m, mats, 2.75, 2.0, mats.emeraldGlow);
    appendDisplayFrame(doc, buffer, m, mats, 0, 0.46, 0.68, 0.88, 0.46, -0.32, 0, mats.goldAccent);
  }
  {
    const m = addGroup('Comp_SourcePillars');
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2 - Math.PI / 2;
      const px = Math.cos(a) * 0.84;
      const pz = Math.sin(a) * 0.84;
      appendGeo(doc, buffer, m, createRoundedBoxGeo(0.22, 0.76, 0.22, 0.04, 0.01), mats.titanium, makeMatrix(px, 0.38, pz, 0, -a, 0));
      appendGeo(doc, buffer, m, createRoundedBoxGeo(0.16, 0.14, 0.16, 0.03, 0.008), mats.emeraldGlow, makeMatrix(px, 0.82, pz, 0, -a, 0));
      appendGeo(doc, buffer, m, createCurveTubeGeo([[px * 0.86, 0.74, pz * 0.86], [0, 0.62, 0]], 0.022, 12), mats.iceGlow);
    }
  }
  {
    const m = addGroup('Comp_ClaimPrism');
    appendGeo(doc, buffer, m, new THREE.OctahedronGeometry(0.4, 0), mats.glassBlue);
    appendGeo(doc, buffer, m, new THREE.OctahedronGeometry(0.2, 0), mats.iceGlow);
  }
  {
    const m = addGroup('Comp_AuditLens');
    appendGeo(doc, buffer, m, new THREE.TorusGeometry(0.44, 0.05, 12, 32), mats.titanium);
    appendGeo(doc, buffer, m, new THREE.CylinderGeometry(0.4, 0.4, 0.04, 28), mats.glassBlue, makeMatrix(0, 0, 0, Math.PI / 2, 0, 0));
    appendGeo(doc, buffer, m, createRoundedBoxGeo(0.18, 0.06, 0.05, 0.02, 0.006), mats.emeraldGlow, makeMatrix(-0.08, -0.04, 0.04, 0, 0, -0.6));
    appendGeo(doc, buffer, m, createRoundedBoxGeo(0.32, 0.06, 0.05, 0.02, 0.006), mats.emeraldGlow, makeMatrix(0.08, 0.04, 0.04, 0, 0, 0.75));
  }

  await writeOptimizedGLB(doc, 'ad-evidence.glb');
}

// =========================================================================
// 14. v-vision-engine.glb — V-VISION (C Code Terminal -> Memory Cells & Pointers)
// =========================================================================
async function buildVVisionEngineGLB() {
  const { doc, buffer, mats, addGroup } = createProjectDoc();

  {
    const m = addGroup('Comp_TerminalBase');
    appendShowcaseTray(doc, buffer, m, mats, 2.75, 2.0, mats.iceGlow);
    appendDisplayFrame(doc, buffer, m, mats, -0.56, 0.68, -0.22, 0.96, 0.78, -0.16, 0.22, mats.goldAccent);
    appendGeo(doc, buffer, m, new THREE.CylinderGeometry(0.14, 0.14, 0.07, 3), mats.emeraldGlow, makeMatrix(-0.56, 0.28, 0.42, 0, Math.PI / 2, 0));
  }
  {
    const m = addGroup('Comp_MemoryStack');
    for (let lvl = 0; lvl < 3; lvl++) {
      appendGeo(doc, buffer, m, createRoundedBoxGeo(0.6, 0.22, 0.52, 0.05, 0.012), lvl === 2 ? mats.iceGlow : mats.glassBlue, makeMatrix(0.52, 0.14 + lvl * 0.27, -0.3));
    }
    for (let ai = 0; ai < 4; ai++) {
      appendGeo(doc, buffer, m, createRoundedBoxGeo(0.26, 0.22, 0.26, 0.04, 0.01), ai === 2 ? mats.goldAccent : mats.glassBlue, makeMatrix(-0.08 + ai * 0.3, 0.14, 0.36));
    }
  }
  {
    const m = addGroup('Comp_PointerGraph');
    for (const [px, accent] of [[-0.54, mats.iceGlow], [0.0, mats.violetGlow], [0.54, mats.emeraldGlow]]) {
      appendGeo(doc, buffer, m, new THREE.SphereGeometry(0.17, 20, 18), accent, makeMatrix(px, 0.24, 0));
    }
    appendGeo(doc, buffer, m, createCurveTubeGeo([[-0.4, 0.24, 0], [0, 0.38, 0], [0.4, 0.24, 0]], 0.032, 20), mats.goldAccent);
  }
  {
    const m = addGroup('Comp_ExecutionHalo');
    appendGeo(doc, buffer, m, new THREE.TorusGeometry(0.8, 0.034, 10, 32), mats.iceGlow, makeMatrix(0, 0, 0, Math.PI / 2, 0, 0));
    appendDisplayFrame(doc, buffer, m, mats, 0, 0.14, -0.7, 0.94, 0.28, 0, 0, mats.violetGlow);
  }

  await writeOptimizedGLB(doc, 'v-vision-engine.glb');
}

// =========================================================================
// 15. pathwise-gps.glb — PATHWISE (Road Map + Landmarks + Curved GPS Route Tube)
// =========================================================================
async function buildPathWiseGpsGLB() {
  const { doc, buffer, mats, addGroup } = createProjectDoc();

  {
    const m = addGroup('Comp_TerrainMap');
    appendShowcaseTray(doc, buffer, m, mats, 2.75, 2.0, mats.emeraldGlow);
    appendGeo(doc, buffer, m, createRoundedBoxGeo(2.35, 1.7, 0.08, 0.12, 0.014), mats.limestone, makeMatrix(0, 0.26, 0, Math.PI / 2, 0, 0));
    appendGeo(doc, buffer, m, createRoundedBoxGeo(2.35, 0.04, 0.22, 0.02, 0.006), mats.darkSteel, makeMatrix(0, 0.31, 0));
    appendGeo(doc, buffer, m, createRoundedBoxGeo(0.22, 0.04, 1.7, 0.02, 0.006), mats.darkSteel, makeMatrix(0, 0.31, 0));
    appendGeo(doc, buffer, m, createRoundedBoxGeo(0.72, 0.06, 0.54, 0.06, 0.01), mats.emeraldGreenery, makeMatrix(-0.62, 0.32, -0.45));
    appendGeo(doc, buffer, m, createRoundedBoxGeo(0.26, 0.34, 0.26, 0.04, 0.01), mats.titanium, makeMatrix(0.58, 0.44, -0.48));
    appendGeo(doc, buffer, m, createRoundedBoxGeo(0.24, 0.26, 0.32, 0.04, 0.01), mats.ivory, makeMatrix(-0.68, 0.4, 0.46));
  }
  {
    const m = addGroup('Comp_RoutePath');
    // Smooth continuous curved GPS route ribbon
    appendGeo(
      doc,
      buffer,
      m,
      createCurveTubeGeo([[-0.82, 0.08, 0.52], [-0.42, 0.1, 0.24], [0.02, 0.12, 0.06], [0.46, 0.1, -0.22], [0.82, 0.08, -0.46]], 0.045, 32),
      mats.iceGlow
    );
  }
  {
    const m = addGroup('Comp_LandmarkPins');
    for (const [px, pz, mat] of [[-0.82, 0.52, mats.emeraldGlow], [-0.02, 0.06, mats.goldAccent], [0.82, -0.46, mats.medBeacon]]) {
      appendGeo(doc, buffer, m, new THREE.ConeGeometry(0.14, 0.28, 18), mat, makeMatrix(px, 0.18, pz, Math.PI, 0, 0));
      appendGeo(doc, buffer, m, new THREE.SphereGeometry(0.14, 18, 16), mat, makeMatrix(px, 0.34, pz));
      appendGeo(doc, buffer, m, new THREE.SphereGeometry(0.06, 12, 12), mats.ivory, makeMatrix(px, 0.34, pz + 0.1));
    }
  }
  {
    const m = addGroup('Comp_GpsTracker');
    appendGeo(doc, buffer, m, createRoundedBoxGeo(0.56, 0.92, 0.09, 0.1, 0.015), mats.titanium, makeMatrix(0, 0.46, 0, -0.22, 0, 0));
    appendGeo(doc, buffer, m, createRoundedBoxGeo(0.46, 0.74, 0.05, 0.06, 0.008), mats.glassBlue, makeMatrix(0, 0.47, 0.04, -0.22, 0, 0));
    appendGeo(doc, buffer, m, new THREE.ConeGeometry(0.11, 0.24, 4), mats.iceGlow, makeMatrix(0, 0.48, 0.08, -0.22, 0, 0));
    appendGeo(doc, buffer, m, new THREE.TorusGeometry(0.32, 0.024, 10, 28), mats.emeraldGlow, makeMatrix(0, 1.0, -0.1, Math.PI / 2, 0, 0));
  }

  await writeOptimizedGLB(doc, 'pathwise-gps.glb');
}

async function main() {
  await MeshoptEncoder.ready;
  fs.mkdirSync(OUT_DIR, { recursive: true });
  await buildHospitalGLB();
  await buildAICoreGLB();
  await buildMusicStudioGLB();
  await buildCommerceHubGLB();
  await buildLibraryCenterGLB();
  await buildFinanceVaultGLB();
  await buildWorldportTowerGLB();
  await buildGylphPadGLB();
  await buildDuelVerseArenaGLB();
  await buildDigitalRoomGLB();
  await buildMeridianNewsGLB();
  await buildAegoEmergencyGLB();
  await buildAdEvidenceGLB();
  await buildVVisionEngineGLB();
  await buildPathWiseGpsGLB();
}

main().catch((err) => {
  console.error('Failed building project GLBs:', err);
  process.exit(1);
});
