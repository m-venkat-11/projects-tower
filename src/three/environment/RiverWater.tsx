import { useEffect, useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { Water } from 'three/examples/jsm/objects/Water.js';
import { LIGHTING_THEMES, QUALITY_CONFIGS } from '../../themes/tokens';
import { useWorldStore } from '../../store/useWorldStore';
import { isMobileViewportOrTouch } from '../../utils/mobileViewport';
import { createWaterNormalsTexture } from '../../utils/proceduralTextures';

export function RiverWater() {
  const settings = useWorldStore((s) => s.settings);
  const experienceState = useWorldStore((s) => s.experienceState);
  const theme = LIGHTING_THEMES[settings.timeOfDay];
  const quality = QUALITY_CONFIGS[settings.qualityPreset];
  const isMobile = isMobileViewportOrTouch();

  const normalsTex = useMemo(() => createWaterNormalsTexture(), []);
  useEffect(() => () => normalsTex.dispose(), [normalsTex]);

  const waterObj = useMemo(() => {
    if (!quality.enablePlanarReflections) return null;
    const res = settings.qualityPreset === 'ULTRA' ? 384 : 256;
    const geo = new THREE.CircleGeometry(2150, 72);
    const water = new Water(geo, {
      textureWidth: res,
      textureHeight: res,
      waterNormals: normalsTex,
      sunDirection: new THREE.Vector3(...theme.sunPosition).normalize(),
      sunColor: new THREE.Color(theme.sunColor).getHex(),
      waterColor: new THREE.Color(theme.waterColor).getHex(),
      distortionScale: 0.72,
      clipBias: 0.004,
      fog: true,
    });
    water.rotation.x = -Math.PI / 2;
    water.position.y = -1.5;
    water.material.uniforms.size.value = 6.8;
    return water;
  }, [normalsTex, quality.enablePlanarReflections, settings.qualityPreset]);

  useEffect(() => {
    if (!waterObj) return;
    const isNightLike = settings.timeOfDay === 'twilight' || settings.timeOfDay === 'blue_hour';
    waterObj.material.uniforms.sunDirection.value.set(...theme.sunPosition).normalize();
    waterObj.material.uniforms.sunColor.value.set(theme.sunColor);
    waterObj.material.uniforms.waterColor.value.set(theme.waterColor);
    waterObj.material.uniforms.distortionScale.value = isNightLike ? 0.45 : 0.72;
  }, [settings.timeOfDay, theme, waterObj]);

  useEffect(() => {
    return () => {
      if (waterObj) {
        waterObj.geometry.dispose();
        waterObj.material.dispose();
      }
    };
  }, [waterObj]);

  // Skip duplicate full-scene planar mirror render on mobile GPUs or during close interior object inspection
  const usePlanarMirror =
    Boolean(waterObj) &&
    !isMobile &&
    experienceState !== 'project_inspect' &&
    experienceState !== 'fallback_2d';

  useFrame((_, delta) => {
    if (waterObj && usePlanarMirror) {
      waterObj.material.uniforms.time.value += Math.min(delta, 0.05) * 0.45;
    }
  });

  return (
    <group name="Zone_D_Waterways">
      {waterObj && (
        <primitive
          object={waterObj}
          visible={usePlanarMirror}
          name="Zone_D_Waterways_Reflective"
        />
      )}
      <mesh
        visible={!usePlanarMirror}
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, -1.5, 0]}
        name="Zone_D_Waterways_Lite"
      >
        <circleGeometry args={[2150, 72]} />
        <meshStandardMaterial
          color={theme.waterColor}
          normalMap={normalsTex}
          normalScale={new THREE.Vector2(0.35, 0.35)}
          metalness={0.82}
          roughness={0.2}
          envMapIntensity={1.25}
        />
      </mesh>
    </group>
  );
}
