import fs from 'node:fs';
import path from 'node:path';
import * as THREE from 'three';
import { Document, NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dedup, meshopt, prune, quantize } from '@gltf-transform/functions';
import { MeshoptEncoder } from 'meshoptimizer';

const OUTPUT_PATH = path.resolve('public/models/avengers-tower.glb');

function evalSlicePoint(slice, theta, inset = 0) {
  const centerX = (slice.xLeft + slice.xRight) * 0.5;
  const rx = Math.max(0.4, (slice.xRight - slice.xLeft) * 0.5 - inset);
  const rz = Math.max(0.4, slice.zHalf - inset);
  const exp = slice.superEllipsePower ?? 1.95;

  const cosT = Math.cos(theta);
  const sinT = Math.sin(theta);
  const signX = Math.sign(cosT);
  const signZ = Math.sin(theta) >= 0 ? 1 : -1;

  const px = centerX + signX * Math.pow(Math.abs(cosT), 2 / exp) * rx;
  const prowTaper = cosT > 0 ? 1 - 0.14 * cosT : 1 + 0.04 * Math.abs(cosT);
  const pz = signZ * Math.pow(Math.abs(sinT), 2 / exp) * rz * prowTaper;
  return [px, slice.y, pz];
}

/**
 * Evaluates true outward unit normal on the 2D super-ellipse perimeter so mullions
 * hug the curved glass skin flush with ZERO floating gaps!
 */
function evalSliceNormalXZ(slice, theta) {
  const eps = 0.015;
  const [ax, , az] = evalSlicePoint(slice, theta - eps);
  const [bx, , bz] = evalSlicePoint(slice, theta + eps);
  // Tangent vector along increasing theta
  const tx = bx - ax;
  const tz = bz - az;
  // Wait: theta runs CCW in (X, Z) from +X (theta=0) toward +Z (theta=PI/2).
  // So outward normal is ( -tz, tx )? Check at theta=0: t = (0, +1), (-tz, tx) = (-1, 0) INWARD.
  // Therefore outward normal is ( +tz, -tx ).
  const len = Math.hypot(tz, -tx) || 1;
  return [tz / len, -tx / len];
}

function createLoftedArchitectureGeometry(slices, radialSegments = 48, closedCaps = false, inset = 0) {
  const positions = [];
  const uvs = [];
  const indices = [];

  for (let s = 0; s < slices.length; s++) {
    const slice = slices[s];
    const v = s / (slices.length - 1);
    for (let i = 0; i <= radialSegments; i++) {
      const u = i / radialSegments;
      const theta = u * Math.PI * 2;
      const [px, py, pz] = evalSlicePoint(slice, theta, inset);
      positions.push(px, py, pz);
      uvs.push(u * 2.5, v * 5.0);
    }
  }

  const stride = radialSegments + 1;
  for (let s = 0; s < slices.length - 1; s++) {
    for (let i = 0; i < radialSegments; i++) {
      const a = s * stride + i;
      const b = a + 1;
      const c = (s + 1) * stride + i;
      const d = c + 1;
      indices.push(a, d, b, a, c, d);
    }
  }

  if (closedCaps) {
    const topSlice = slices[slices.length - 1];
    const centerIdx = positions.length / 3;
    positions.push((topSlice.xLeft + topSlice.xRight) * 0.5, topSlice.y, 0);
    uvs.push(0.5, 0.5);
    const topRowStart = (slices.length - 1) * stride;
    for (let i = 0; i < radialSegments; i++) {
      indices.push(topRowStart + i, centerIdx, topRowStart + i + 1);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Generates ultra-slim, flush, dark-anodized curtain-wall mullions aligned precisely along
 * the TRUE surface normal of the curved tower skin (zero floating white jail bars!).
 */
function createFlushMullionGridGeometry(slices, mullionCount = 32, spandrelStep = 3.5) {
  const positions = [];
  const uvs = [];
  const indices = [];

  const pushQuad = (p1, p2, p3, p4) => {
    const base = positions.length / 3;
    positions.push(...p1, ...p2, ...p3, ...p4);
    uvs.push(0, 0, 1, 0, 1, 1, 0, 1);
    // Outward CCW winding matching evalSliceNormalXZ
    indices.push(base, base + 2, base + 1, base, base + 3, base + 2);
  };

  const halfThick = 0.065; // Sleek 13cm architectural mullion cap
  const proud = 0.07; // Flush 7cm projection off glass surface

  for (let m = 0; m < mullionCount; m++) {
    const theta = (m / mullionCount) * Math.PI * 2;
    for (let s = 0; s < slices.length - 1; s++) {
      const [ax, ay, az] = evalSlicePoint(slices[s], theta);
      const [bx, by, bz] = evalSlicePoint(slices[s + 1], theta);
      const [anx, anz] = evalSliceNormalXZ(slices[s], theta);
      const [bnx, bnz] = evalSliceNormalXZ(slices[s + 1], theta);

      const atx = -anz * halfThick;
      const atz = anx * halfThick;
      const btx = -bnz * halfThick;
      const btz = bnx * halfThick;

      pushQuad(
        [ax + anx * proud - atx, ay, az + anz * proud - atz],
        [ax + anx * proud + atx, ay, az + anz * proud + atz],
        [bx + bnx * proud + btx, by, bz + bnz * proud + btz],
        [bx + bnx * proud - btx, by, bz + bnz * proud - btz]
      );
      pushQuad(
        [ax - atx, ay, az - atz],
        [ax + anx * proud - atx, ay, az + anz * proud - atz],
        [bx + bnx * proud - btx, by, bz + bnz * proud - btz],
        [bx - btx, by, bz - btz]
      );
      pushQuad(
        [ax + anx * proud + atx, ay, az + anz * proud + atz],
        [ax + atx, ay, az + atz],
        [bx + btx, by, bz + btz],
        [bx + bnx * proud + btx, by, bz + bnz * proud + btz]
      );
    }
  }

  const yMin = slices[0].y;
  const yMax = slices[slices.length - 1].y;
  const sampleSliceAtY = (y) => {
    for (let s = 0; s < slices.length - 1; s++) {
      if (y >= slices[s].y && y <= slices[s + 1].y) {
        const t = (y - slices[s].y) / Math.max(0.001, slices[s + 1].y - slices[s].y);
        return {
          y,
          xLeft: slices[s].xLeft + (slices[s + 1].xLeft - slices[s].xLeft) * t,
          xRight: slices[s].xRight + (slices[s + 1].xRight - slices[s].xRight) * t,
          zHalf: slices[s].zHalf + (slices[s + 1].zHalf - slices[s].zHalf) * t,
          superEllipsePower: slices[s].superEllipsePower ?? 1.95,
        };
      }
    }
    return slices[slices.length - 1];
  };

  for (let y = yMin; y <= yMax; y += spandrelStep) {
    const slice = sampleSliceAtY(y);
    const segs = 44;
    for (let i = 0; i < segs; i++) {
      const t0 = (i / segs) * Math.PI * 2;
      const t1 = ((i + 1) / segs) * Math.PI * 2;
      const [x0, y0, z0] = evalSlicePoint(slice, t0);
      const [x1, y1, z1] = evalSlicePoint(slice, t1);
      const [n0x, n0z] = evalSliceNormalXZ(slice, t0);
      const [n1x, n1z] = evalSliceNormalXZ(slice, t1);

      pushQuad(
        [x0 + n0x * 0.06, y0 - 0.12, z0 + n0z * 0.06],
        [x1 + n1x * 0.06, y1 - 0.12, z1 + n1z * 0.06],
        [x1 + n1x * 0.06, y1 + 0.12, z1 + n1z * 0.06],
        [x0 + n0x * 0.06, y0 + 0.12, z0 + n0z * 0.06]
      );
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function createSweepingArchBladeGeometry(curve, segments = 76, width = 2.4, thickness = 0.85) {
  const frames = curve.computeFrenetFrames(segments, false);
  const pts = curve.getSpacedPoints(segments);

  const positions = [];
  const uvs = [];
  const indices = [];

  const profile = [
    [-width * 0.5, -thickness * 0.5],
    [width * 0.5, -thickness * 0.5],
    [width * 0.42, thickness * 0.5],
    [-width * 0.42, thickness * 0.5],
  ];

  for (let i = 0; i <= segments; i++) {
    const p = pts[i];
    const t = i / segments;
    const widthScale = 1.14 - 0.22 * Math.sin(t * Math.PI);
    const tangent = frames.tangents[i];
    const side = new THREE.Vector3(0, 0, Math.sign(p.z) || 1);
    const binormal = new THREE.Vector3().crossVectors(tangent, side).normalize();

    for (let k = 0; k < 4; k++) {
      const u = profile[k][0] * widthScale;
      const v = profile[k][1];
      positions.push(
        p.x + binormal.x * u + side.x * v,
        p.y + binormal.y * u + side.y * v,
        p.z + binormal.z * u + side.z * v
      );
      uvs.push(t * 6, k / 4);
    }
  }

  for (let i = 0; i < segments; i++) {
    for (let k = 0; k < 4; k++) {
      const kn = (k + 1) % 4;
      const a = i * 4 + k;
      const b = i * 4 + kn;
      const c = (i + 1) * 4 + k;
      const d = (i + 1) * 4 + kn;
      indices.push(a, b, d, a, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function sampleEnvelopeSliceAtY(slices, y) {
  if (y <= slices[0].y) return slices[0];
  for (let s = 0; s < slices.length - 1; s++) {
    if (y >= slices[s].y && y <= slices[s + 1].y) {
      const t = (y - slices[s].y) / Math.max(0.001, slices[s + 1].y - slices[s].y);
      return {
        y,
        xLeft: slices[s].xLeft + (slices[s + 1].xLeft - slices[s].xLeft) * t,
        xRight: slices[s].xRight + (slices[s + 1].xRight - slices[s].xRight) * t,
        zHalf: slices[s].zHalf + (slices[s + 1].zHalf - slices[s].zHalf) * t,
        superEllipsePower: slices[s].superEllipsePower ?? 1.95,
      };
    }
  }
  return slices[slices.length - 1];
}

/**
 * Evaluates a point and true outward unit normal on the super-ellipse tower skin at height y
 * and horizontal position xTarget, ensuring structural arch ribs hug the curved glass flush.
 */
function sampleSkinAtXY(slices, xTarget, yTarget, zSign) {
  const slice = sampleEnvelopeSliceAtY(slices, yTarget);
  const centerX = (slice.xLeft + slice.xRight) * 0.5;
  const rx = Math.max(0.5, (slice.xRight - slice.xLeft) * 0.5);
  const exp = slice.superEllipsePower ?? 1.95;

  // Outside horizontal envelope (e.g. under outer cantilever tip): sweep smoothly onto cant soffit edge
  if (xTarget > slice.xRight - 0.6) {
    const overhangT = Math.min(1, Math.max(0, (xTarget - (slice.xRight - 0.6)) / 10.5));
    const zEdge = slice.zHalf * (0.45 + 0.35 * (1 - overhangT));
    return {
      pos: new THREE.Vector3(xTarget, yTarget, zSign * Math.max(4.5, zEdge)),
      normal: new THREE.Vector3(0.18, 0, zSign * 0.98).normalize(),
    };
  }

  const nxNorm = Math.max(-0.92, Math.min(0.92, (xTarget - centerX) / rx));
  const absCos = Math.pow(Math.abs(nxNorm), exp * 0.5);
  const cosT = nxNorm < 0 ? -absCos : absCos;
  const theta = zSign * Math.acos(Math.max(-1, Math.min(1, cosT)));
  const [px, py, pz] = evalSlicePoint(slice, theta);
  const [nx, nz] = evalSliceNormalXZ(slice, theta);
  return {
    pos: new THREE.Vector3(px, py, pz),
    normal: new THREE.Vector3(nx, 0, nz).normalize(),
  };
}

/**
 * Generates a closed, chamfered solid structural girder rib aligned strictly perpendicular
 * to the curved hull surface normal (zero twisting, zero U-bend self-intersection, capped ends).
 */
function createHullAlignedArchGeometry(
  pointsXY,
  slices,
  zSign,
  segments = 84,
  width = 1.65,
  proud = 0.52,
  embed = 0.35
) {
  const curveXY = new THREE.CatmullRomCurve3(
    pointsXY.map(([x, y]) => new THREE.Vector3(x, y, 0)),
    false,
    'centripetal',
    0.5
  );

  const sampledPos = [];
  const sampledNorm = [];
  for (let i = 0; i <= segments; i++) {
    const p2 = curveXY.getPointAt(i / segments);
    const { pos, normal } = sampleSkinAtXY(slices, p2.x, p2.y, zSign);
    sampledPos.push(pos);
    sampledNorm.push(normal);
  }

  // Smooth normals gently along arc length so seam transitions stay mirror-clean
  const smoothNorms = sampledNorm.map((n, i) => {
    const prev = sampledNorm[Math.max(0, i - 2)];
    const next = sampledNorm[Math.min(segments, i + 2)];
    return new THREE.Vector3().add(prev).add(n).add(next).normalize();
  });

  const positions = [];
  const uvs = [];
  const indices = [];
  const ringVerts = 6;
  const hw = width * 0.5;

  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const p = sampledPos[i];
    const pPrev = sampledPos[Math.max(0, i - 1)];
    const pNext = sampledPos[Math.min(segments, i + 1)];
    const tangent = new THREE.Vector3().subVectors(pNext, pPrev).normalize();
    const normal = smoothNorms[i];
    const lateral = new THREE.Vector3().crossVectors(tangent, normal);
    if (lateral.lengthSq() < 0.001) {
      lateral.set(0, 1, 0);
    }
    lateral.normalize();
    const outNormal = new THREE.Vector3().crossVectors(lateral, tangent).normalize();

    const widthScale = 1.06 - 0.14 * Math.sin(t * Math.PI);
    const w = hw * widthScale;

    // 6-point chamfered girder profile: [-embed .. +proud] along outNormal
    const profile = [
      [-w, -embed],
      [w, -embed],
      [w, proud * 0.62],
      [w * 0.68, proud],
      [-w * 0.68, proud],
      [-w, proud * 0.62],
    ];

    for (let k = 0; k < ringVerts; k++) {
      const [u, v] = profile[k];
      positions.push(
        p.x + lateral.x * u + outNormal.x * v,
        p.y + lateral.y * u + outNormal.y * v,
        p.z + lateral.z * u + outNormal.z * v
      );
      uvs.push(t * 8, k / ringVerts);
    }
  }

  for (let i = 0; i < segments; i++) {
    for (let k = 0; k < ringVerts; k++) {
      const kn = (k + 1) % ringVerts;
      const a = i * ringVerts + k;
      const b = i * ringVerts + kn;
      const c = (i + 1) * ringVerts + k;
      const d = (i + 1) * ringVerts + kn;
      indices.push(a, b, d, a, d, c);
    }
  }

  // Clean closed end-caps so no hollow tube ends ever show
  for (const capStart of [0, segments * ringVerts]) {
    const flip = capStart !== 0;
    for (let k = 1; k < ringVerts - 1; k++) {
      if (flip) {
        indices.push(capStart, capStart + k, capStart + k + 1);
      } else {
        indices.push(capStart, capStart + k + 1, capStart + k);
      }
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function createCantileverDeckGeometry(xBack, xFront, zHalf, thickness, bevel = 0.2) {
  const shape = new THREE.Shape();
  const len = xFront - xBack;
  const prowStart = xBack + len * 0.48;

  shape.moveTo(xBack, -zHalf * 0.78);
  shape.lineTo(prowStart, -zHalf);
  shape.bezierCurveTo(xFront - len * 0.05, -zHalf * 0.92, xFront, -zHalf * 0.42, xFront, 0);
  shape.bezierCurveTo(xFront, zHalf * 0.42, xFront - len * 0.05, zHalf * 0.92, prowStart, zHalf);
  shape.lineTo(xBack, zHalf * 0.78);
  shape.quadraticCurveTo(xBack - 2.4, 0, xBack, -zHalf * 0.78);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: thickness,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 2,
    curveSegments: 32,
  });
  geo.rotateX(-Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

function createCantileverRailingGeometry(xBack, xFront, zHalf, height = 1.15) {
  const steps = 46;
  const len = xFront - xBack;
  const prowStart = xBack + len * 0.48;

  const curve = new THREE.CurvePath();
  curve.add(
    new THREE.LineCurve3(
      new THREE.Vector3(xBack, 0, -zHalf * 0.74),
      new THREE.Vector3(prowStart, 0, -zHalf * 0.95)
    )
  );
  curve.add(
    new THREE.CubicBezierCurve3(
      new THREE.Vector3(prowStart, 0, -zHalf * 0.95),
      new THREE.Vector3(xFront - 2.2, 0, -zHalf * 0.85),
      new THREE.Vector3(xFront - 0.5, 0, -zHalf * 0.35),
      new THREE.Vector3(xFront - 0.5, 0, 0)
    )
  );
  curve.add(
    new THREE.CubicBezierCurve3(
      new THREE.Vector3(xFront - 0.5, 0, 0),
      new THREE.Vector3(xFront - 0.5, 0, zHalf * 0.35),
      new THREE.Vector3(xFront - 2.2, 0, zHalf * 0.85),
      new THREE.Vector3(prowStart, 0, zHalf * 0.95)
    )
  );
  curve.add(
    new THREE.LineCurve3(
      new THREE.Vector3(prowStart, 0, zHalf * 0.95),
      new THREE.Vector3(xBack, 0, zHalf * 0.74)
    )
  );

  const sampled = curve.getPoints(steps);
  const positions = [];
  const uvs = [];
  const indices = [];

  for (let i = 0; i < sampled.length; i++) {
    const p = sampled[i];
    const u = i / (sampled.length - 1);
    positions.push(p.x, 0, p.z, p.x, height, p.z);
    uvs.push(u, 0, u, 1);
  }
  for (let i = 0; i < sampled.length - 1; i++) {
    const a = i * 2;
    const b = a + 1;
    const c = a + 2;
    const d = a + 3;
    // Double-walled winding so glass safety railings stay crisp from both deck and exterior
    indices.push(a, c, d, a, d, b, a, d, c, a, b, d);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Generates a sleek glowing exterior accent trim hugging the cantilever deck prow perimeter.
 */
function createCantileverPerimeterStripGeometry(xBack, xFront, zHalf, stripHeight = 0.12) {
  const steps = 46;
  const len = xFront - xBack;
  const prowStart = xBack + len * 0.48;
  const offset = 0.18;

  const curve = new THREE.CurvePath();
  curve.add(
    new THREE.LineCurve3(
      new THREE.Vector3(xBack, 0, -(zHalf * 0.78 + offset)),
      new THREE.Vector3(prowStart, 0, -(zHalf + offset))
    )
  );
  curve.add(
    new THREE.CubicBezierCurve3(
      new THREE.Vector3(prowStart, 0, -(zHalf + offset)),
      new THREE.Vector3(xFront - len * 0.05 + offset, 0, -(zHalf * 0.92 + offset)),
      new THREE.Vector3(xFront + offset, 0, -(zHalf * 0.42)),
      new THREE.Vector3(xFront + offset, 0, 0)
    )
  );
  curve.add(
    new THREE.CubicBezierCurve3(
      new THREE.Vector3(xFront + offset, 0, 0),
      new THREE.Vector3(xFront + offset, 0, zHalf * 0.42),
      new THREE.Vector3(xFront - len * 0.05 + offset, 0, zHalf * 0.92 + offset),
      new THREE.Vector3(prowStart, 0, zHalf + offset)
    )
  );
  curve.add(
    new THREE.LineCurve3(
      new THREE.Vector3(prowStart, 0, zHalf + offset),
      new THREE.Vector3(xBack, 0, zHalf * 0.78 + offset)
    )
  );

  const sampled = curve.getPoints(steps);
  const positions = [];
  const uvs = [];
  const indices = [];
  for (let i = 0; i < sampled.length; i++) {
    const p = sampled[i];
    const u = i / (sampled.length - 1);
    positions.push(p.x, 0, p.z, p.x, stripHeight, p.z);
    uvs.push(u, 0, u, 1);
  }
  for (let i = 0; i < sampled.length - 1; i++) {
    const a = i * 2;
    const b = a + 1;
    const c = a + 2;
    const d = a + 3;
    indices.push(a, c, d, a, d, b, a, d, c, a, b, d);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Generates an extruded beveled shape for the iconic V-with-Arrow emblem (Avengers-style boldness).
 */
function createExtrudedShapeGeo(shape, depth = 0.42, bevelSize = 0.08) {
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: bevelSize,
    bevelSize,
    bevelSegments: 2,
    curveSegments: 32,
  });
  geo.translate(0, 0, -depth / 2);
  geo.computeVertexNormals();
  return geo;
}

function appendThreeGeometry(doc, rootBuffer, mesh, geo, material, transformMatrix = null) {
  const working = geo.clone();
  if (transformMatrix) working.applyMatrix4(transformMatrix);
  if (!working.getAttribute('normal')) working.computeVertexNormals();
  if (!working.getAttribute('uv')) {
    const posAttr = working.getAttribute('position');
    const uvArr = new Float32Array(posAttr.count * 2);
    for (let i = 0; i < posAttr.count; i++) {
      uvArr[i * 2] = (posAttr.getX(i) + posAttr.getZ(i)) * 0.05;
      uvArr[i * 2 + 1] = posAttr.getY(i) * 0.04;
    }
    working.setAttribute('uv', new THREE.BufferAttribute(uvArr, 2));
  }

  const posData = new Float32Array(working.getAttribute('position').array);
  const normData = new Float32Array(working.getAttribute('normal').array);
  const uvData = new Float32Array(working.getAttribute('uv').array);

  const prim = doc
    .createPrimitive()
    .setAttribute('POSITION', doc.createAccessor().setType('VEC3').setArray(posData).setBuffer(rootBuffer))
    .setAttribute('NORMAL', doc.createAccessor().setType('VEC3').setArray(normData).setBuffer(rootBuffer))
    .setAttribute('TEXCOORD_0', doc.createAccessor().setType('VEC2').setArray(uvData).setBuffer(rootBuffer))
    .setMaterial(material);

  const idxAttr = working.getIndex();
  if (idxAttr) {
    const arr = idxAttr.array;
    const typed = posData.length / 3 > 65535 ? new Uint32Array(arr) : new Uint16Array(arr);
    prim.setIndices(doc.createAccessor().setType('SCALAR').setArray(typed).setBuffer(rootBuffer));
  }

  mesh.addPrimitive(prim);
  working.dispose();
  geo.dispose();
}

function makeMatrix(x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) {
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz));
  m.compose(new THREE.Vector3(x, y, z), q, new THREE.Vector3(sx, sy, sz));
  return m;
}

async function buildAvengersTowerGLB() {
  await MeshoptEncoder.ready;

  const doc = new Document();
  const buffer = doc.createBuffer('TowerBuffer');
  const scene = doc.createScene('AvengersTowerScene');

  const matCobaltGlass = doc
    .createMaterial('Mat_CobaltGlass')
    .setBaseColorFactor([0.08, 0.22, 0.39, 0.85])
    .setMetallicFactor(0.24)
    .setRoughnessFactor(0.05)
    .setAlphaMode('BLEND')
    .setDoubleSided(true);

  const matCantileverGlass = doc
    .createMaterial('Mat_CantileverGlass')
    .setBaseColorFactor([0.1, 0.26, 0.44, 0.72])
    .setMetallicFactor(0.22)
    .setRoughnessFactor(0.05)
    .setAlphaMode('BLEND')
    .setDoubleSided(true);

  const matTitanium = doc
    .createMaterial('Mat_TitaniumBrushed')
    .setBaseColorFactor([0.62, 0.67, 0.73, 1.0])
    .setMetallicFactor(0.88)
    .setRoughnessFactor(0.26);

  // Refined architectural slate-gunmetal (NOT crushed pitch black!)
  const matDarkSteel = doc
    .createMaterial('Mat_DarkSteel')
    .setBaseColorFactor([0.24, 0.29, 0.36, 1.0])
    .setMetallicFactor(0.82)
    .setRoughnessFactor(0.32);

  // Thin curtain-wall mullion frame material
  const matMullion = doc
    .createMaterial('Mat_MullionFrame')
    .setBaseColorFactor([0.22, 0.27, 0.34, 1.0])
    .setMetallicFactor(0.85)
    .setRoughnessFactor(0.3);

  const matFloorSlab = doc
    .createMaterial('Mat_FloorSlab')
    .setBaseColorFactor([0.26, 0.31, 0.38, 1.0])
    .setMetallicFactor(0.35)
    .setRoughnessFactor(0.5);

  const matWarmInterior = doc
    .createMaterial('Mat_WarmInteriorGlow')
    .setBaseColorFactor([0.98, 0.84, 0.62, 1.0])
    .setEmissiveFactor([0.85, 0.6, 0.28])
    .setMetallicFactor(0.05)
    .setRoughnessFactor(0.45);

  const matIceBlueBeacon = doc
    .createMaterial('Mat_IceBlueBeacon')
    .setBaseColorFactor([0.84, 0.95, 1.0, 1.0])
    .setEmissiveFactor([0.62, 0.86, 1.0])
    .setMetallicFactor(0.2)
    .setRoughnessFactor(0.18);

  const matGranitePlaza = doc
    .createMaterial('Mat_GranitePlaza')
    .setBaseColorFactor([0.22, 0.26, 0.32, 1.0])
    .setMetallicFactor(0.18)
    .setRoughnessFactor(0.62);

  const createGroupNode = (name) => {
    const node = doc.createNode(name);
    const mesh = doc.createMesh(name);
    node.setMesh(mesh);
    scene.addChild(node);
    return { node, mesh };
  };

  // 1. Tower_Foundation_Plaza
  {
    const { mesh } = createGroupNode('Tower_Foundation_Plaza');
    appendThreeGeometry(doc, buffer, mesh, new THREE.CylinderGeometry(24.5, 26.2, 1.4, 52), matGranitePlaza, makeMatrix(0, 0.7, 0));
    appendThreeGeometry(doc, buffer, mesh, new THREE.CylinderGeometry(20.2, 21.4, 0.8, 52), matDarkSteel, makeMatrix(0, 1.7, 0));
    appendThreeGeometry(doc, buffer, mesh, new THREE.TorusGeometry(24.6, 0.12, 8, 64), matIceBlueBeacon, makeMatrix(0, 1.42, 0, Math.PI / 2, 0, 0));
  }

  // 2. Tower_Entrance_Lobby
  {
    const { mesh } = createGroupNode('Tower_Entrance_Lobby');
    appendThreeGeometry(doc, buffer, mesh, createCantileverDeckGeometry(-7.5, 7.5, 5.2, 0.52, 0.14), matTitanium, makeMatrix(0, 10.4, 16.5, 0, Math.PI / 2, 0));
    appendThreeGeometry(doc, buffer, mesh, new THREE.CylinderGeometry(9.6, 10.4, 9.8, 24, 1, false, -Math.PI * 0.35, Math.PI * 0.7), matCantileverGlass, makeMatrix(0, 5.3, 12.2));
    for (const ax of [-5.8, -2.1, 2.1, 5.8]) {
      appendThreeGeometry(doc, buffer, mesh, new THREE.BoxGeometry(0.38, 9.8, 2.1), matDarkSteel, makeMatrix(ax, 5.3, 18.8));
    }
    // Portal doorway side beacons & recessed warm under-canopy ceiling illumination
    for (const bx of [-2.1, 2.1]) {
      appendThreeGeometry(doc, buffer, mesh, new THREE.BoxGeometry(0.12, 8.6, 0.12), matIceBlueBeacon, makeMatrix(bx, 5.1, 19.9));
    }
    appendThreeGeometry(doc, buffer, mesh, new THREE.BoxGeometry(7.6, 0.1, 3.8), matWarmInterior, makeMatrix(0, 10.0, 17.5));
    appendThreeGeometry(doc, buffer, mesh, new THREE.TorusGeometry(5.2, 0.14, 8, 28), matWarmInterior, makeMatrix(0, 9.0, 12.2, Math.PI / 2, 0, 0));
  }

  // 3. Tower_Elevator_Core (Positioned toward rear-west so ALL floors open panoramically to the city!)
  {
    const { mesh } = createGroupNode('Tower_Elevator_Core');
    // Architectural ribbed gunmetal core wall
    appendThreeGeometry(doc, buffer, mesh, new THREE.CylinderGeometry(3.1, 3.4, 90, 20), matDarkSteel, makeMatrix(-6.4, 45, 0));
    // Vertical brushed titanium trim ribs around core
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      appendThreeGeometry(doc, buffer, mesh, new THREE.BoxGeometry(0.24, 88, 0.24), matTitanium, makeMatrix(-6.4 + Math.cos(a) * 3.22, 44, Math.sin(a) * 3.22));
    }
    // Subtle vertical shaft strip lights (ONLY on rear side + front door reveal)
    for (const angle of [0.3, -0.3]) {
      appendThreeGeometry(doc, buffer, mesh, new THREE.BoxGeometry(0.14, 85, 0.14), matIceBlueBeacon, makeMatrix(-6.4 + Math.cos(angle) * 3.3, 44, Math.sin(angle) * 3.3));
    }
  }

  // 4. Tower_MainSpine_Cladding (Sleek curved glass + brushed titanium vertical flank rising to 136m)
  {
    const { mesh } = createGroupNode('Tower_MainSpine_Cladding');
    const spineSlices = [
      { y: 0, xLeft: -18.5, xRight: -9.5, zHalf: 13.4, superEllipsePower: 2.2 },
      { y: 24, xLeft: -17.9, xRight: -9.0, zHalf: 12.4, superEllipsePower: 2.2 },
      { y: 52, xLeft: -17.1, xRight: -8.4, zHalf: 11.2, superEllipsePower: 2.2 },
      { y: 76, xLeft: -16.2, xRight: -7.8, zHalf: 10.4, superEllipsePower: 2.2 },
      { y: 90, xLeft: -15.4, xRight: -6.2, zHalf: 9.2, superEllipsePower: 2.2 },
      { y: 104, xLeft: -14.8, xRight: -7.0, zHalf: 7.4, superEllipsePower: 2.1 },
      { y: 118, xLeft: -14.2, xRight: -8.4, zHalf: 5.8, superEllipsePower: 2.05 },
      { y: 135, xLeft: -13.6, xRight: -10.2, zHalf: 4.0, superEllipsePower: 2.0 },
    ];
    // Sleek ice-blue beacon accents hugging the exact curved taper of the spine from Plaza to Spire
    for (const seamTheta of [Math.PI * 0.44, -Math.PI * 0.44]) {
      const pts = spineSlices.slice(0, 7).map((sl) => {
        const [px, py, pz] = evalSlicePoint(sl, seamTheta);
        const [nx, nz] = evalSliceNormalXZ(sl, seamTheta);
        return new THREE.Vector3(px + nx * 0.08, py, pz + nz * 0.08);
      });
      appendThreeGeometry(doc, buffer, mesh, createSweepingArchBladeGeometry(new THREE.CatmullRomCurve3(pts), 42, 0.16, 0.12), matIceBlueBeacon);
    }
    appendThreeGeometry(doc, buffer, mesh, createLoftedArchitectureGeometry(spineSlices, 42, true), matCobaltGlass);
    appendThreeGeometry(doc, buffer, mesh, createFlushMullionGridGeometry(spineSlices, 24, 4.0), matMullion);
    appendThreeGeometry(doc, buffer, mesh, createLoftedArchitectureGeometry(spineSlices, 32, true, 0.5), matDarkSteel);
  }

  // 5. Tower_LowerArch_Ribs (Skin-aligned swept parabolic titanium exoskeleton C-arch + lower front arch — zero twist or floating gaps!)
  {
    const { mesh } = createGroupNode('Tower_LowerArch_Ribs');
    const fullEnvelopeSlices = [
      { y: 0.4, xLeft: -16.4, xRight: 17.2, zHalf: 13.8, superEllipsePower: 2.0 },
      { y: 14.0, xLeft: -16.0, xRight: 14.6, zHalf: 12.8, superEllipsePower: 2.0 },
      { y: 28.0, xLeft: -15.6, xRight: 11.4, zHalf: 11.7, superEllipsePower: 2.0 },
      { y: 42.0, xLeft: -15.2, xRight: 10.6, zHalf: 10.8, superEllipsePower: 2.0 },
      { y: 55.0, xLeft: -15.0, xRight: 10.2, zHalf: 10.4, superEllipsePower: 2.0 },
      { y: 63.0, xLeft: -14.6, xRight: 11.8, zHalf: 10.3, superEllipsePower: 2.0 },
      { y: 68.5, xLeft: -14.3, xRight: 15.2, zHalf: 10.6, superEllipsePower: 2.0 },
      { y: 72.8, xLeft: -14.0, xRight: 19.2, zHalf: 11.0, superEllipsePower: 2.0 },
    ];
    const lowerAtriumSkin = [
      { y: 0.4, xLeft: -12.6, xRight: 17.4, zHalf: 13.9, superEllipsePower: 1.95 },
      { y: 14.0, xLeft: -12.3, xRight: 14.6, zHalf: 12.8, superEllipsePower: 1.95 },
      { y: 28.0, xLeft: -12.0, xRight: 11.2, zHalf: 11.6, superEllipsePower: 1.95 },
      { y: 42.0, xLeft: -11.7, xRight: 7.2, zHalf: 10.4, superEllipsePower: 1.95 },
      { y: 56.0, xLeft: -11.4, xRight: 3.2, zHalf: 9.2, superEllipsePower: 1.95 },
    ];

    for (const zSign of [1, -1]) {
      // Iconic sweeping C/S-arch exoskeleton blade hugging hull skin from plaza prow up into cantilever soffit
      const mainCSpineXY = [
        [16.8, 0.5],
        [12.4, 18.0],
        [6.4, 36.0],
        [-0.8, 50.5],
        [-4.2, 57.6],
        [2.6, 65.0],
        [13.8, 69.8],
        [24.6, 72.0],
      ];
      appendThreeGeometry(
        doc,
        buffer,
        mesh,
        createHullAlignedArchGeometry(mainCSpineXY, fullEnvelopeSlices, zSign, 86, 1.75, 0.55, 0.36),
        matTitanium
      );
      appendThreeGeometry(
        doc,
        buffer,
        mesh,
        createHullAlignedArchGeometry(mainCSpineXY, fullEnvelopeSlices, zSign, 72, 0.54, 0.64, 0.12),
        matDarkSteel
      );

      // Symmetrical lower front parabolic atrium arch rising from plaza pier smoothly into the upper spine
      const frontAtriumArchXY = [
        [-7.4, 0.5],
        [-5.2, 20.5],
        [-1.8, 37.5],
        [1.2, 46.2],
      ];
      appendThreeGeometry(
        doc,
        buffer,
        mesh,
        createHullAlignedArchGeometry(frontAtriumArchXY, lowerAtriumSkin, zSign, 44, 1.45, 0.44, 0.32),
        matTitanium
      );
      appendThreeGeometry(
        doc,
        buffer,
        mesh,
        createHullAlignedArchGeometry(frontAtriumArchXY, lowerAtriumSkin, zSign, 36, 0.44, 0.52, 0.1),
        matDarkSteel
      );
    }

    appendThreeGeometry(doc, buffer, mesh, createCantileverDeckGeometry(-8.0, 23.5, 9.6, 1.0, 0.22), matDarkSteel, makeMatrix(0, 71.1, 0));
  }

  // 6. Tower_LowerAtrium_Glass (Clean outer glass + true surface-normal slim dark mullions — NO cutting slabs inside floors!)
  {
    const { mesh } = createGroupNode('Tower_LowerAtrium_Glass');
    const lowerSlices = [
      { y: 1.4, xLeft: -12.6, xRight: 17.2, zHalf: 13.8 },
      { y: 14, xLeft: -12.3, xRight: 14.6, zHalf: 12.8 },
      { y: 28, xLeft: -12.0, xRight: 11.2, zHalf: 11.6 },
      { y: 42, xLeft: -11.7, xRight: 7.2, zHalf: 10.4 },
      { y: 56, xLeft: -11.4, xRight: 3.2, zHalf: 9.2 },
    ];
    appendThreeGeometry(doc, buffer, mesh, createLoftedArchitectureGeometry(lowerSlices, 44), matCobaltGlass);
    appendThreeGeometry(doc, buffer, mesh, createFlushMullionGridGeometry(lowerSlices, 34, 3.8), matMullion);
  }

  // 7. Tower_UpperCurtain_Glass (Clean outer glass + true surface-normal slim dark mullions + under-bay)
  {
    const { mesh } = createGroupNode('Tower_UpperCurtain_Glass');
    const upperSlices = [
      { y: 54.5, xLeft: -15.0, xRight: 10.2, zHalf: 10.4 },
      { y: 62.0, xLeft: -14.6, xRight: 11.4, zHalf: 10.2 },
      { y: 67.5, xLeft: -14.4, xRight: 14.6, zHalf: 10.5 },
      { y: 72.8, xLeft: -14.0, xRight: 19.0, zHalf: 11.0 },
    ];
    appendThreeGeometry(doc, buffer, mesh, createLoftedArchitectureGeometry(upperSlices, 44), matCobaltGlass);
    appendThreeGeometry(doc, buffer, mesh, createFlushMullionGridGeometry(upperSlices, 34, 3.5), matMullion);

    const midFlankSlices = [
      { y: 1.4, xLeft: -16.4, xRight: 11.4, zHalf: 12.1 },
      { y: 18.0, xLeft: -16.0, xRight: 11.1, zHalf: 11.5 },
      { y: 36.0, xLeft: -15.5, xRight: 10.6, zHalf: 10.8 },
      { y: 54.5, xLeft: -15.0, xRight: 10.2, zHalf: 10.4 },
    ];
    appendThreeGeometry(doc, buffer, mesh, createLoftedArchitectureGeometry(midFlankSlices, 42), matCobaltGlass);
    appendThreeGeometry(doc, buffer, mesh, createFlushMullionGridGeometry(midFlankSlices, 30, 3.8), matMullion);

    // Suspended cylindrical observation under-bay below cantilever
    appendThreeGeometry(doc, buffer, mesh, new THREE.CylinderGeometry(5.2, 4.4, 7.2, 28), matCobaltGlass, makeMatrix(8.2, 68.5, 0));
    for (const ry of [66.2, 68.8, 71.2]) {
      appendThreeGeometry(doc, buffer, mesh, new THREE.TorusGeometry(4.9 + (ry - 66) * 0.08, 0.14, 6, 28), matMullion, makeMatrix(8.2, ry, 0, Math.PI / 2, 0, 0));
    }
    appendThreeGeometry(doc, buffer, mesh, new THREE.CylinderGeometry(5.45, 5.45, 0.65, 28), matTitanium, makeMatrix(8.2, 64.9, 0));
  }

  // 8. Six Modular Floor Assemblies (Open panoramic slabs — perimeter edge columns ONLY, ZERO poles blocking room center!)
  const floorConfigs = [
    { name: 'Tower_Floor_0_About', y: 1.8, xLeft: -14.8, xRight: 14.4, zHalf: 11.6, h: 0.9 },
    { name: 'Tower_Floor_1_Projects', y: 16.0, xLeft: -14.4, xRight: 12.0, zHalf: 10.8, h: 0.9 },
    { name: 'Tower_Floor_2_Skills', y: 32.0, xLeft: -13.8, xRight: 9.8, zHalf: 9.7, h: 0.85 },
    { name: 'Tower_Floor_3_Achievements', y: 47.0, xLeft: -13.2, xRight: 8.6, zHalf: 8.8, h: 0.85 },
    { name: 'Tower_Floor_4_Experience', y: 62.0, xLeft: -12.6, xRight: 9.4, zHalf: 8.6, h: 0.85 },
    { name: 'Tower_Floor_5_Contact', y: 74.2, xLeft: -12.2, xRight: 23.0, zHalf: 11.2, h: 0.9 },
  ];

  for (const fc of floorConfigs) {
    const { mesh } = createGroupNode(fc.name);
    appendThreeGeometry(doc, buffer, mesh, createCantileverDeckGeometry(fc.xLeft, fc.xRight, fc.zHalf, fc.h, 0.12), matFloorSlab, makeMatrix(0, fc.y, 0));

    // Only 2 slim back-corner structural piers on rear side (-Z) so front interior views are 100% unobstructed!
    for (const px of [fc.xLeft + 2.8, fc.xRight - 3.6]) {
      appendThreeGeometry(doc, buffer, mesh, new THREE.CylinderGeometry(0.28, 0.28, 12.0, 10), matDarkSteel, makeMatrix(px, fc.y + 6.4, -(fc.zHalf * 0.72)));
    }
    // Subtle warm ceiling light cove tucked flush under each upper floor soffit (zero floating mid-air halo!)
    const coveRadius = Math.max(4.5, fc.zHalf * 0.54);
    const coveCenterX = (fc.xLeft + fc.xRight) * 0.5 + 0.5;
    const coveY = fc.name === 'Tower_Floor_5_Contact' ? 87.35 : fc.y + 13.6;
    appendThreeGeometry(doc, buffer, mesh, new THREE.TorusGeometry(coveRadius, 0.14, 8, 32), matWarmInterior, makeMatrix(coveCenterX, coveY, 0, Math.PI / 2, 0, 0));
  }

  // Penthouse curved curtain wall (SEPARATE group inside Floor 5 so cutaway hides glass cleanly without hiding deck!)
  {
    const f5Node = scene.listChildren().find((n) => n.getName() === 'Tower_Floor_5_Contact');
    const f5Mesh = f5Node.getMesh();
    const penthouseGlassSlices = [
      { y: 74.2, xLeft: -12.4, xRight: 21.8, zHalf: 11.2 },
      { y: 81.0, xLeft: -12.3, xRight: 23.4, zHalf: 11.7 },
      { y: 87.8, xLeft: -12.2, xRight: 25.0, zHalf: 12.0 },
    ];
    appendThreeGeometry(doc, buffer, f5Mesh, createLoftedArchitectureGeometry(penthouseGlassSlices, 42), matCantileverGlass);
    appendThreeGeometry(doc, buffer, f5Mesh, createFlushMullionGridGeometry(penthouseGlassSlices, 30, 3.8), matMullion);

    // Refined perimeter architectural V-truss struts hugging the outer glass line (z = +-10.6)
    for (const zOff of [-10.6, 10.6]) {
      appendThreeGeometry(doc, buffer, f5Mesh, new THREE.BoxGeometry(0.65, 14.5, 0.55), matDarkSteel, makeMatrix(5.6, 81.2, zOff, 0, 0, 0.38));
      appendThreeGeometry(doc, buffer, f5Mesh, new THREE.BoxGeometry(0.65, 14.5, 0.55), matDarkSteel, makeMatrix(10.8, 81.2, zOff, 0, 0, -0.38));
    }
  }

  // 9. Tower_Cantilever_LowerDeck
  {
    const { mesh } = createGroupNode('Tower_Cantilever_LowerDeck');
    appendThreeGeometry(doc, buffer, mesh, createCantileverDeckGeometry(-13.6, 31.8, 13.4, 1.3, 0.25), matTitanium, makeMatrix(0, 72.2, 0));
    appendThreeGeometry(doc, buffer, mesh, createCantileverPerimeterStripGeometry(-13.6, 31.8, 13.4, 0.15), matIceBlueBeacon, makeMatrix(0, 72.82, 0));
    appendThreeGeometry(doc, buffer, mesh, new THREE.RingGeometry(5.2, 5.55, 36), matIceBlueBeacon, makeMatrix(22.0, 73.76, 0, -Math.PI / 2, 0, 0));
    appendThreeGeometry(doc, buffer, mesh, createCantileverRailingGeometry(-11.0, 31.4, 13.1, 1.15), matCantileverGlass, makeMatrix(0, 73.75, 0));
    for (const tz of [-2.2, 2.2]) {
      appendThreeGeometry(doc, buffer, mesh, new THREE.CylinderGeometry(0.08, 0.14, 2.4, 8), matDarkSteel, makeMatrix(30.4, 74.9, tz));
    }
  }

  // 10. Tower_Cantilever_UpperDeck
  {
    const { mesh } = createGroupNode('Tower_Cantilever_UpperDeck');
    appendThreeGeometry(doc, buffer, mesh, createCantileverDeckGeometry(-13.4, 30.8, 13.0, 1.3, 0.25), matTitanium, makeMatrix(0, 87.8, 0));
    appendThreeGeometry(doc, buffer, mesh, createCantileverPerimeterStripGeometry(-13.4, 30.8, 13.0, 0.14), matIceBlueBeacon, makeMatrix(0, 88.42, 0));
    appendThreeGeometry(doc, buffer, mesh, createCantileverDeckGeometry(-9.0, 26.2, 10.2, 0.35, 0.08), matDarkSteel, makeMatrix(0, 89.3, 0));
    // Sculpted ceiling structural ribs underneath upper cantilever for rich interior cutaway shots
    for (const bx of [-4.0, 2.5, 9.0, 15.5, 21.5]) {
      appendThreeGeometry(doc, buffer, mesh, new THREE.BoxGeometry(0.45, 0.38, 18.0), matTitanium, makeMatrix(bx, 87.6, 0));
    }
    appendThreeGeometry(doc, buffer, mesh, createCantileverRailingGeometry(-10.5, 30.4, 12.7, 1.1), matCantileverGlass, makeMatrix(0, 89.4, 0));
  }

  // 11. Tower_Rooftop_Crown
  {
    const { mesh } = createGroupNode('Tower_Rooftop_Crown');
    appendThreeGeometry(doc, buffer, mesh, new THREE.CylinderGeometry(7.6, 8.2, 8.0, 32), matDarkSteel, makeMatrix(-5.8, 93.8, 0));
    for (const ly of [91.5, 93.2, 95.0, 96.8]) {
      appendThreeGeometry(doc, buffer, mesh, new THREE.TorusGeometry(8.05, 0.18, 8, 36), matTitanium, makeMatrix(-5.8, ly, 0, Math.PI / 2, 0, 0));
    }
    appendThreeGeometry(doc, buffer, mesh, new THREE.TorusGeometry(7.72, 0.12, 8, 36), matIceBlueBeacon, makeMatrix(-5.8, 97.7, 0, Math.PI / 2, 0, 0));
    appendThreeGeometry(doc, buffer, mesh, new THREE.CylinderGeometry(5.5, 6.0, 9.5, 28), matTitanium, makeMatrix(-8.4, 102.2, 0));
    for (const ly of [100.2, 102.2, 104.2]) {
      appendThreeGeometry(doc, buffer, mesh, new THREE.TorusGeometry(5.95, 0.16, 6, 28), matDarkSteel, makeMatrix(-8.4, ly, 0, Math.PI / 2, 0, 0));
    }
    appendThreeGeometry(doc, buffer, mesh, new THREE.TorusGeometry(5.6, 0.11, 8, 28), matIceBlueBeacon, makeMatrix(-8.4, 106.9, 0, Math.PI / 2, 0, 0));
    appendThreeGeometry(doc, buffer, mesh, new THREE.CylinderGeometry(3.4, 4.0, 12.0, 24), matDarkSteel, makeMatrix(-10.4, 112.8, 0));
    appendThreeGeometry(doc, buffer, mesh, new THREE.BoxGeometry(11.0, 0.45, 7.6), matDarkSteel, makeMatrix(-1.2, 94.5, 0));
    for (const z of [-3.6, 0, 3.6]) {
      appendThreeGeometry(doc, buffer, mesh, new THREE.BoxGeometry(0.32, 4.8, 0.32), matTitanium, makeMatrix(3.2, 92.0, z, 0, 0, -0.35));
    }
    appendThreeGeometry(doc, buffer, mesh, new THREE.CylinderGeometry(0.14, 0.4, 24, 10), matTitanium, makeMatrix(-11.8, 134, 1.2));
    appendThreeGeometry(doc, buffer, mesh, new THREE.CylinderGeometry(0.11, 0.3, 18, 10), matTitanium, makeMatrix(-11.4, 131, -1.6));
    appendThreeGeometry(doc, buffer, mesh, new THREE.CylinderGeometry(0.09, 0.22, 13, 8), matTitanium, makeMatrix(-7.6, 112, 2.2));
    appendThreeGeometry(doc, buffer, mesh, new THREE.CylinderGeometry(0.08, 0.18, 10, 8), matTitanium, makeMatrix(-6.4, 108, -2.6));
    appendThreeGeometry(doc, buffer, mesh, new THREE.SphereGeometry(0.36, 10, 10), matIceBlueBeacon, makeMatrix(-11.8, 146.2, 1.2));
    appendThreeGeometry(doc, buffer, mesh, new THREE.SphereGeometry(0.26, 8, 8), matIceBlueBeacon, makeMatrix(-11.4, 140.2, -1.6));
  }

  // 12. Tower_Worldport_Crest — Iconic Avengers-Style Sculpted "V" with Breaking Arrowhead (Zero crossbar!)
  {
    const { mesh } = createGroupNode('Tower_Worldport_Crest');
    const crestCenter = new THREE.Vector3(-8.0, 80.5, 11.45);
    const crestRotY = 0.26;
    const parentQ = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, crestRotY, 0));
    const crestTransform = (ox = 0, oy = 0, oz = 0, rz = 0, sx = 1, sy = 1) => {
      const m = new THREE.Matrix4();
      const lp = new THREE.Vector3(ox, oy, oz).applyQuaternion(parentQ);
      const q = parentQ.clone().multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, rz)));
      m.compose(crestCenter.clone().add(lp), q, new THREE.Vector3(sx, sy, 1));
      return m;
    };

    // Outer machined C-ring titanium bezel + crisp ice-blue inner channel
    // (Gap spans [12 deg, 73 deg] so the upper-right V-arrow shoots cleanly through the break!)
    appendThreeGeometry(
      doc,
      buffer,
      mesh,
      new THREE.TorusGeometry(5.05, 0.36, 12, 52, Math.PI * 1.66),
      matTitanium,
      crestTransform(0, 0, -0.18, 1.28)
    );
    appendThreeGeometry(
      doc,
      buffer,
      mesh,
      new THREE.TorusGeometry(4.68, 0.12, 8, 52, Math.PI * 1.65),
      matIceBlueBeacon,
      crestTransform(0, 0, -0.02, 1.29)
    );

    // Bold single-piece symmetric "V" with crisp lower point (NO crossbar!)
    const vBody = new THREE.Shape();
    vBody.moveTo(-4.18, 3.85);
    vBody.lineTo(-0.66, -4.42);
    vBody.lineTo(0.0, -4.92); // Razor-sharp V bottom vertex
    vBody.lineTo(0.66, -4.42);
    vBody.lineTo(3.32, 2.28);  // Clean angled Avengers-style cut neck
    vBody.lineTo(1.94, 2.86);
    vBody.lineTo(0.0, -1.42);  // Sharp open V interior crotch
    vBody.lineTo(-2.35, 4.18);
    vBody.lineTo(-4.02, 4.18);
    vBody.closePath();

    // Soft glowing perimeter backplate peeking subtly around beveled titanium V face
    appendThreeGeometry(doc, buffer, mesh, createExtrudedShapeGeo(vBody, 0.18, 0.04), matIceBlueBeacon, crestTransform(0, 0, 0.05, 0, 1.045, 1.045));
    appendThreeGeometry(doc, buffer, mesh, createExtrudedShapeGeo(vBody, 0.48, 0.09), matTitanium, crestTransform(0, 0, 0.28));

    // Co-linear dynamic Arrowhead launching up-right through the broken C-ring gap (↗)
    const arrowTip = new THREE.Shape();
    arrowTip.moveTo(2.74, 3.04); // Rear chevron notch center (0.28m slash gap above V neck)
    arrowTip.lineTo(1.24, 3.44); // Inner sharp barb
    arrowTip.lineTo(4.06, 6.26); // Piercing arrow apex outside ring radius!
    arrowTip.lineTo(4.86, 1.88); // Outer sharp barb
    arrowTip.closePath();

    appendThreeGeometry(doc, buffer, mesh, createExtrudedShapeGeo(arrowTip, 0.18, 0.04), matIceBlueBeacon, crestTransform(0, 0, 0.06, 0, 1.05, 1.05));
    appendThreeGeometry(doc, buffer, mesh, createExtrudedShapeGeo(arrowTip, 0.5, 0.09), matTitanium, crestTransform(0, 0, 0.3));
  }

  await doc.transform(
    dedup(),
    prune(),
    quantize({
      quantizePosition: 14,
      quantizeNormal: 10,
      quantizeTexcoord: 12,
    }),
    meshopt({ encoder: MeshoptEncoder, level: 'medium' })
  );

  fs.mkdirSync(path.dirname(OUTPUT_PATH), { recursive: true });
  const io = new NodeIO()
    .registerExtensions(ALL_EXTENSIONS)
    .registerDependencies({ 'meshopt.encoder': MeshoptEncoder });
  const glbBytes = await io.writeBinary(doc);
  fs.writeFileSync(OUTPUT_PATH, glbBytes);

  const stats = fs.statSync(OUTPUT_PATH);
  console.log(`Generated ${OUTPUT_PATH} (${(stats.size / 1024).toFixed(1)} KB)`);
}

buildAvengersTowerGLB().catch((err) => {
  console.error('Failed to build Avengers Tower GLB:', err);
  process.exit(1);
});
