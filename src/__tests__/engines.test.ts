import { describe, expect, it } from 'vitest';
import { TOWER_FLOORS } from '../data/defaultPortfolio';
import { AssetManager } from '../engines/AssetManager';
import { CameraController, TOWER_EXTERIOR_COLLISION } from '../engines/CameraController';
import { ExplodedViewEngine } from '../engines/ExplodedViewEngine';
import { NavigationController } from '../engines/NavigationController';
import { TowerEngine } from '../engines/TowerEngine';
import { URLManager } from '../engines/URLManager';

describe('WORLDPORT Phase 1 Core Engines', () => {
  it('URLManager validates safe http/https URLs and blocks unsafe schemes or private hosts', () => {
    expect(URLManager.validateExternalUrl('https://threejs.org/docs').valid).toBe(true);
    expect(URLManager.validateExternalUrl('javascript:alert(1)').valid).toBe(false);
    expect(URLManager.validateExternalUrl('http://127.0.0.1:8080').valid).toBe(false);
    expect(URLManager.validateExternalUrl('http://169.254.169.254/latest').valid).toBe(false);
    expect(URLManager.validateExternalUrl('').valid).toBe(false);
  });

  it('ExplodedViewEngine executes deterministic non-overlapping transitions and exact collapse', () => {
    const engine = new ExplodedViewEngine();
    engine.registerParts('project', 'proj-test', [
      {
        id: 'part-a',
        meshName: 'Mesh_A',
        originalTransform: { position: [1, 2, 3], rotation: [0, 0, 0] },
        expandedTransform: { position: [5, 10, -3], rotation: [0.2, 0.4, 0] },
        delaySec: 0,
        durationSec: 0.8,
      },
    ]);

    expect(engine.getState()).toBe('idle');
    expect(engine.beginExpand()).toBe(true);
    // Reject overlapping expand while expanding
    expect(engine.beginExpand()).toBe(false);

    engine.setProgress(0.5);
    expect(engine.getSnapshot().parts[0].currentTransform.position).toEqual([3, 6, 0]);

    engine.completeExpand();
    expect(engine.getState()).toBe('expanded');
    expect(engine.focusPart('part-a')).toBe(true);
    expect(engine.getState()).toBe('focusing_component');

    expect(engine.beginCollapse()).toBe(true);
    engine.completeCollapse();
    expect(engine.getState()).toBe('idle');
    expect(engine.getSnapshot().parts[0].currentTransform.position).toEqual([1, 2, 3]);
    expect(engine.getSnapshot().parts[0].currentTransform.rotation).toEqual([0, 0, 0]);
  });

  it('ExplodedViewEngine staggers multi-part movement by delaySec and durationSec', () => {
    const engine = new ExplodedViewEngine();
    engine.registerParts('project', 'proj-stagger', [
      {
        id: 'top-lid',
        meshName: 'Mesh_Top',
        originalTransform: { position: [0, 0, 0], rotation: [0, 0, 0] },
        expandedTransform: { position: [0, 10, 0], rotation: [0, 0, 0] },
        delaySec: 0,
        durationSec: 0.5,
      },
      {
        id: 'base-unit',
        meshName: 'Mesh_Base',
        originalTransform: { position: [0, 0, 0], rotation: [0, 0, 0] },
        expandedTransform: { position: [0, -2, -6], rotation: [0, 0, 0] },
        delaySec: 0.5,
        durationSec: 0.5,
      },
    ]);

    engine.beginExpand();
    // At 30% of 1.0s schedule (tSec = 0.3): top-lid is moving strongly while base-unit has not started yet
    engine.setProgress(0.3);
    const snapEarly = engine.getSnapshot();
    expect(snapEarly.parts[0].currentTransform.position[1]).toBeGreaterThan(5);
    expect(snapEarly.parts[1].currentTransform.position).toEqual([0, 0, 0]);

    engine.setProgress(1);
    const snapEnd = engine.getSnapshot();
    expect(snapEnd.parts[0].currentTransform.position).toEqual([0, 10, 0]);
    expect(snapEnd.parts[1].currentTransform.position).toEqual([0, -2, -6]);
  });

  it('CameraController clamps exterior camera outside tower envelope and relaxes inside interior mode', () => {
    const cam = new CameraController();
    cam.setMode('orbit');
    const clamped = cam.clampCameraPosition([4, 30, 3]);
    const dist = Math.hypot(clamped[0], clamped[2]);
    expect(dist).toBeGreaterThanOrEqual(TOWER_EXTERIOR_COLLISION.radius - 0.01);

    cam.setMode('interior_navigation');
    const inside = cam.clampCameraPosition([4, 30, 3]);
    expect(inside).toEqual([4, 30, 3]);
  });

  it('NavigationController accumulates keyboard and joystick vectors cleanly', () => {
    const nav = new NavigationController();
    nav.handleKeyChange('KeyW', true);
    nav.handleKeyChange('KeyD', true);
    nav.handleKeyChange('ShiftLeft', true);
    const vec = nav.getMovementVector();
    expect(vec.forward).toBe(1);
    expect(vec.strafe).toBe(1);
    expect(vec.speedMultiplier).toBeGreaterThan(2);

    nav.resetInput();
    expect(nav.getMovementVector()).toEqual({
      forward: 0,
      strafe: 0,
      vertical: 0,
      speedMultiplier: 1,
    });
  });

  it('TowerEngine resolves semantic mesh names and all 6 portfolio floors', () => {
    const tower = new TowerEngine();
    expect(TOWER_FLOORS).toHaveLength(6);
    const floor1 = tower.resolvePartByMeshName('Tower_Floor_1_Projects');
    expect(floor1?.floorIndex).toBe(1);
    const childMatch = tower.resolvePartByMeshName('Tower_Cantilever_UpperDeck_GlassRail');
    expect(childMatch?.id).toBe('tower-cantilever-upper');
  });

  it('AssetManager validates model/image upload types and byte limits', () => {
    expect(AssetManager.validateUploadFile({ name: 'tower.glb', size: 1024 * 1024 }).valid).toBe(true);
    expect(AssetManager.validateUploadFile({ name: 'huge.glb', size: 60 * 1024 * 1024 }).valid).toBe(false);
    expect(AssetManager.validateUploadFile({ name: 'script.exe', size: 500 }).valid).toBe(false);
  });
});
