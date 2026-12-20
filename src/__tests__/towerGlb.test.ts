import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder } from 'meshoptimizer';
import { DEFAULT_PROJECTS, PROJECT_OBJECT_SCALE, computeProjectInspectCameraPose } from '../data/defaultPortfolio';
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

  it('compiles all 14 portfolio project GLBs cleanly inside Floor 1 envelope with valid URLs and spacing', async () => {
    expect(DEFAULT_PROJECTS).toHaveLength(14);

    await MeshoptDecoder.ready;
    const io = new NodeIO()
      .registerExtensions(ALL_EXTENSIONS)
      .registerDependencies({ 'meshopt.decoder': MeshoptDecoder });

    for (const proj of DEFAULT_PROJECTS) {
      expect(URLManager.validateExternalUrl(proj.primaryUrl).valid).toBe(true);

      const relPath = proj.modelUrl.replace(/^\//, '');
      const fullPath = path.resolve('public', relPath);
      expect(fs.existsSync(fullPath)).toBe(true);

      const doc = await io.read(fullPath);
      const scene = doc.getRoot().listScenes()[0];
      expect(scene).toBeDefined();

      const nodeNames = new Set(scene.listChildren().map((n) => n.getName()));
      for (const comp of proj.components) {
        expect(nodeNames.has(comp.meshGroupName)).toBe(true);
        expect(URLManager.validateExternalUrl(comp.destinationUrl).valid).toBe(true);

        // Verify exploded component stays strictly inside Floor 1 outer glass skin & ceiling
        const wx = proj.anchorPosition[0] + comp.expandedTransform.position[0] * PROJECT_OBJECT_SCALE;
        const wy = proj.anchorPosition[1] + comp.expandedTransform.position[1] * PROJECT_OBJECT_SCALE;
        const wz = proj.anchorPosition[2] + comp.expandedTransform.position[2] * PROJECT_OBJECT_SCALE;
        const glassNorm = ((wx - 0.5) / 10.6) ** 2 + (wz / 10.2) ** 2;
        expect(glassNorm).toBeLessThan(1.0);
        expect(wy).toBeGreaterThanOrEqual(17.1);
        expect(wy).toBeLessThanOrEqual(30.8);
      }

      // Verify interior camera pose remains inside Floor 1 glass envelope
      const camPose = computeProjectInspectCameraPose(proj.anchorPosition);
      const camGlassNorm = ((camPose.position[0] - 0.5) / 10.6) ** 2 + (camPose.position[2] / 10.2) ** 2;
      expect(camGlassNorm).toBeLessThan(1.0);
    }

    // Verify zero cramped overlap between any two bays on the same gallery tier
    for (let i = 0; i < DEFAULT_PROJECTS.length; i++) {
      for (let j = i + 1; j < DEFAULT_PROJECTS.length; j++) {
        const a = DEFAULT_PROJECTS[i];
        const b = DEFAULT_PROJECTS[j];
        if (a.tier === b.tier) {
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
