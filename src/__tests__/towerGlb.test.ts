import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder } from 'meshoptimizer';
import {
  DEFAULT_PROJECTS,
  FLOOR_ENVELOPE_BOUNDS,
  PROJECT_OBJECT_SCALE,
  computeProjectInspectCameraPose,
  rotateOffsetByY,
} from '../data/defaultPortfolio';
import { TOWER_PART_MANIFEST } from '../data/towerManifest';
import { URLManager } from '../engines/URLManager';

describe('WORLDPORT Phase 3 Avengers Tower GLB Integrity', () => {
  it('contains all 17 named mesh groups, valid Meshopt geometry, and architectural scale (~145m tall, >30m cantilever)', async () => {
    const glbPath = path.resolve('public/models/avengers-tower.glb');
    expect(fs.existsSync(glbPath)).toBe(true);

    await MeshoptDecoder.ready;
    const io = new NodeIO()
      .registerExtensions(ALL_EXTENSIONS)
      .registerDependencies({ 'meshopt.decoder': MeshoptDecoder });

    const doc = await io.read(glbPath);
    const scene = doc.getRoot().listScenes()[0];
    expect(scene).toBeDefined();

    const nodeNames = new Set(scene.listChildren().map((n) => n.getName()));
    for (const part of TOWER_PART_MANIFEST) {
      expect(nodeNames.has(part.meshName)).toBe(true);
    }

    let maxY = -Infinity;
    let maxCantileverX = -Infinity;
    for (const child of scene.listChildren()) {
      const mesh = child.getMesh();
      expect(mesh).toBeTruthy();
      expect(mesh!.listPrimitives().length).toBeGreaterThan(0);

      for (const prim of mesh!.listPrimitives()) {
        const pos = prim.getAttribute('POSITION');
        expect(pos).toBeTruthy();
        expect(pos!.getCount()).toBeGreaterThan(0);
        const max = pos!.getMax([]);
        if (max[1] > maxY) maxY = max[1];
        if (child.getName() === 'Tower_Cantilever_LowerDeck' && max[0] > maxCantileverX) {
          maxCantileverX = max[0];
        }
      }
    }

    expect(maxY).toBeGreaterThan(140);
    expect(maxCantileverX).toBeGreaterThan(28);
  });

  it('compiles all 15 project GLBs cleanly inside F1–F4 exhibition envelopes with valid URLs and spacing', async () => {
    expect(DEFAULT_PROJECTS).toHaveLength(15);
    expect(new Set(DEFAULT_PROJECTS.map((p) => p.floorIndex))).toEqual(new Set([1, 2, 3, 4]));

    await MeshoptDecoder.ready;
    const io = new NodeIO()
      .registerExtensions(ALL_EXTENSIONS)
      .registerDependencies({ 'meshopt.decoder': MeshoptDecoder });

    for (const proj of DEFAULT_PROJECTS) {
      expect(URLManager.validateExternalUrl(proj.primaryUrl).valid).toBe(true);
      const env = FLOOR_ENVELOPE_BOUNDS[proj.floorIndex];
      expect(env).toBeDefined();

      const relPath = proj.modelUrl.replace(/^\//, '');
      const fullPath = path.resolve('public', relPath);
      expect(fs.existsSync(fullPath)).toBe(true);

      const doc = await io.read(fullPath);
      const scene = doc.getRoot().listScenes()[0];
      expect(scene).toBeDefined();

      const nodeNames = new Set(scene.listChildren().map((n) => n.getName()));
      let glbMinY = Infinity;
      let glbMaxY = -Infinity;
      const tmpV = [0, 0, 0];
      for (const n of scene.listChildren()) {
        const m = n.getMesh();
        if (!m) continue;
        const tr = n.getTranslation();
        const sc = n.getScale();
        for (const p of m.listPrimitives()) {
          const pos = p.getAttribute('POSITION');
          if (!pos) continue;
          for (let vi = 0; vi < pos.getCount(); vi++) {
            pos.getElement(vi, tmpV);
            const wy = tmpV[1] * sc[1] + tr[1];
            if (wy < glbMinY) glbMinY = wy;
            if (wy > glbMaxY) glbMaxY = wy;
          }
        }
      }
      expect(glbMinY).toBeGreaterThanOrEqual(-0.001);
      expect(glbMaxY).toBeGreaterThanOrEqual(1.0);

      for (const comp of proj.components) {
        expect(nodeNames.has(comp.meshGroupName)).toBe(true);
        expect(URLManager.validateExternalUrl(comp.destinationUrl).valid).toBe(true);
        expect(comp.expandedTransform.position[1]).toBeGreaterThanOrEqual(0);

        // Verify exploded component stays strictly inside its assigned floor's outer glass skin & ceiling
        const [rx, ry, rz] = rotateOffsetByY(
          comp.expandedTransform.position,
          proj.anchorRotationY ?? Math.PI / 2
        );
        const wx = proj.anchorPosition[0] + rx * PROJECT_OBJECT_SCALE;
        const wy = proj.anchorPosition[1] + ry * PROJECT_OBJECT_SCALE;
        const wz = proj.anchorPosition[2] + rz * PROJECT_OBJECT_SCALE;
        const glassNorm = ((wx - env.centerX) / env.rx) ** 2 + (wz / env.rz) ** 2;
        expect(glassNorm).toBeLessThan(1.0);
        expect(wy).toBeGreaterThanOrEqual(env.minY);
        expect(wy).toBeLessThanOrEqual(env.maxY);
      }

      // Verify interior camera pose remains inside its assigned floor glass envelope
      const camPose = computeProjectInspectCameraPose(
        proj.anchorPosition,
        [0, 0, 0],
        false,
        proj.floorIndex,
        proj.anchorRotationY ?? Math.PI / 2
      );
      const camGlassNorm = ((camPose.position[0] - env.centerX) / env.rx) ** 2 + (camPose.position[2] / env.rz) ** 2;
      expect(camGlassNorm).toBeLessThan(1.0);
    }

    // Verify zero cramped overlap between any two project bays sharing the same floor
    for (let i = 0; i < DEFAULT_PROJECTS.length; i++) {
      for (let j = i + 1; j < DEFAULT_PROJECTS.length; j++) {
        const a = DEFAULT_PROJECTS[i];
        const b = DEFAULT_PROJECTS[j];
        if (a.floorIndex === b.floorIndex) {
          const dist = Math.hypot(
            a.anchorPosition[0] - b.anchorPosition[0],
            a.anchorPosition[2] - b.anchorPosition[2]
          );
          expect(dist).toBeGreaterThanOrEqual(3.2);
        }
      }
    }
  });
});
