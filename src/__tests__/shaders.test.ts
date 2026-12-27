import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { patchInteriorMappedShader } from '../three/environment/InteriorMappedMaterial';

describe('WORLDPORT GLSL Shader Safety Checks', () => {
  it('patches Three.js standard shaders without referencing undefined vMapUv and guards instanceMatrix', () => {
    const instancedPatched = patchInteriorMappedShader(
      THREE.ShaderLib.standard.vertexShader,
      THREE.ShaderLib.standard.fragmentShader,
      true
    );

    expect(instancedPatched.vertexShader).not.toContain('vMapUv');
    expect(instancedPatched.vertexShader).toContain('#ifdef USE_INSTANCING');
    expect(instancedPatched.vertexShader).toContain('vWallMetricUvIM');
    expect(instancedPatched.fragmentShader).toContain('sampleInteriorRoom');
    expect(instancedPatched.fragmentShader).toContain('revealAO');
    expect(instancedPatched.fragmentShader).toContain('parapetAO');
    expect(instancedPatched.fragmentShader).toContain('masonryNoiseBump');
    expect(instancedPatched.fragmentShader).toContain('metalnessFactor = mix(uFrameMetalness, uGlassMetalness, imIsWindow);');
    expect(instancedPatched.fragmentShader).toContain('roughnessFactor = mix(uFrameRoughness, 0.055, imIsWindow);');
    expect(instancedPatched.fragmentShader).toContain('totalEmissiveRadiance += imRoomLight');

    const singlePatched = patchInteriorMappedShader(
      THREE.ShaderLib.standard.vertexShader,
      THREE.ShaderLib.standard.fragmentShader,
      false
    );

    expect(singlePatched.vertexShader).not.toContain('vMapUv');
    expect(singlePatched.vertexShader).not.toContain('instanceMatrix');
  });
});
