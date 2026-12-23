import { useEffect, useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { Water } from 'three/examples/jsm/objects/Water.js';
import { LIGHTING_THEMES } from '../../themes/tokens';
import { useWorldStore } from '../../store/useWorldStore';
import { createWaterNormalsTexture } from '../../utils/proceduralTextures';

export function RiverWater() {
  const settings = useWorldStore((s) => s.settings);
  const theme = LIGHTING_THEMES[settings.timeOfDay];

  const normalsTex = useMemo(() => createWaterNormalsTexture(), []);
  useEffect(() => () => normalsTex.dispose(), [normalsTex]);

  const waterObj = useMemo(() => {
    const geo = new THREE.PlaneGeometry(5200, 5200);
    const water = new Water(geo, {
      textureWidth: 384,
      textureHeight: 384,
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
  }, [normalsTex]);

  useEffect(() => {
    if (!waterObj) return;
    const isNight = settings.timeOfDay === 'twilight';
    waterObj.material.uniforms.sunDirection.value.set(...theme.sunPosition).normalize();
    waterObj.material.uniforms.sunColor.value.set(theme.sunColor);
    waterObj.material.uniforms.waterColor.value.set(theme.waterColor);
    waterObj.material.uniforms.distortionScale.value = isNight ? 0.42 : 0.72;
  }, [settings.timeOfDay, theme, waterObj]);

  useEffect(() => {
    return () => {
      if (waterObj) {
        waterObj.geometry.dispose();
        waterObj.material.dispose();
      }
    };
  }, [waterObj]);

  useFrame((_, delta) => {
    if (waterObj) {
      waterObj.material.uniforms.time.value += Math.min(delta, 0.05) * 0.45;
    }
  });

  if (!waterObj) {
    return (
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -1.5, 0]} name="Zone_D_Waterways_Lite">
        <planeGeometry args={[3800, 3800]} />
        <meshStandardMaterial color={theme.waterColor} metalness={0.85} roughness={0.18} />
      </mesh>
    );
  }

  return <primitive object={waterObj} name="Zone_D_Waterways_Reflective" />;
}
