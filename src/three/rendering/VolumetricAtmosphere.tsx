import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { LIGHTING_THEMES, QUALITY_CONFIGS } from '../../themes/tokens';
import { useWorldStore } from '../../store/useWorldStore';

const VOLUMETRIC_VERTEX = /* glsl */ `
varying vec2 vUv;
varying vec3 vViewPos;
varying vec3 vViewNormal;

void main() {
  vUv = uv;
  vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
  vViewPos = -mvPosition.xyz;
  vViewNormal = normalize(normalMatrix * normal);
  gl_Position = projectionMatrix * mvPosition;
}
`;

const VOLUMETRIC_FRAGMENT = /* glsl */ `
uniform vec3 uColor;
uniform float uIntensity;
uniform float uTime;
uniform float uSoftness;

varying vec2 vUv;
varying vec3 vViewPos;
varying vec3 vViewNormal;

void main() {
  vec3 viewDir = length(vViewPos) > 0.0001 ? normalize(vViewPos) : vec3(0.0, 0.0, 1.0);
  vec3 nrmView = length(vViewNormal) > 0.0001 ? normalize(vViewNormal) : vec3(0.0, 1.0, 0.0);
  // Soft cylindrical silhouette attenuation (clamped positive base prevents GLSL pow NaN)
  float edgeFresnel = pow(max(0.0001, abs(dot(nrmView, viewDir))), uSoftness);

  // Axial attenuation: brightest just below source, softly tapering out to zero
  float yClamped = clamp(1.0 - vUv.y, 0.0001, 1.0);
  float axial = smoothstep(0.0, 0.2, clamp(vUv.y, 0.0, 1.0)) * pow(yClamped, 1.45);

  // Subtle atmospheric dust/aerosol shimmer modulation
  float drift = 0.88 + 0.12 * sin(vUv.x * 18.0 + uTime * 0.32 + vUv.y * 5.0);

  float alpha = clamp(edgeFresnel * axial * uIntensity * drift, 0.0, 0.65);
  if (alpha < 0.002) discard;

  gl_FragColor = vec4(uColor * (0.95 + alpha * 0.35), alpha);
}
`;

function createVolumetricMaterial(color: string, intensity: number, softness = 2.0): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color(color) },
      uIntensity: { value: intensity },
      uTime: { value: 0 },
      uSoftness: { value: softness },
    },
    vertexShader: VOLUMETRIC_VERTEX,
    fragmentShader: VOLUMETRIC_FRAGMENT,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.FrontSide,
  });
}

/**
 * Performance-friendly atmospheric volumetric lighting system:
 * 1. Sun-aligned diagonal crepuscular light shafts passing between skyscrapers (Daylight / Golden Hour)
 * 2. Tower Atrium & Cantilever Sky-Deck volumetric skylight / spotlight beams
 * 3. Nighttime & Blue-Hour architectural uplight & observation deck searchlight cones
 */
export function VolumetricAtmosphere() {
  const settings = useWorldStore((s) => s.settings);
  const experienceState = useWorldStore((s) => s.experienceState);
  const theme = LIGHTING_THEMES[settings.timeOfDay];
  const quality = QUALITY_CONFIGS[settings.qualityPreset];

  const isNightLike = settings.timeOfDay === 'twilight' || settings.timeOfDay === 'blue_hour';
  const showAtmosphere = quality.enableVolumetric;

  // Compute unit vector aligned with sun rays (from sun down toward ground)
  const sunShaftQuaternion = useMemo(() => {
    const dir = new THREE.Vector3(
      theme.sunPosition[0],
      Math.max(48, theme.sunPosition[1]),
      theme.sunPosition[2]
    ).normalize();
    return new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
  }, [theme.sunPosition]);

  const skylineShaftMat = useMemo(
    () => createVolumetricMaterial(theme.volumetricColor, theme.volumetricIntensity * 0.14, 2.2),
    []
  );
  const atriumBeamMat = useMemo(
    () => createVolumetricMaterial(theme.volumetricColor, theme.volumetricIntensity * 0.18, 2.0),
    []
  );
  const architecturalSpotMat = useMemo(
    () => createVolumetricMaterial('#9ecaff', isNightLike ? 0.1 : 0.03, 1.9),
    []
  );

  const timeRef = useRef(0);
  useEffect(() => {
    skylineShaftMat.uniforms.uColor.value.set(theme.volumetricColor);
    skylineShaftMat.uniforms.uIntensity.value = isNightLike
      ? theme.volumetricIntensity * 0.06
      : theme.volumetricIntensity * 0.14;

    atriumBeamMat.uniforms.uColor.value.set(
      isNightLike ? '#b9d8ff' : theme.volumetricColor
    );
    atriumBeamMat.uniforms.uIntensity.value =
      experienceState === 'tower_interior' || experienceState === 'floor_focus'
        ? theme.volumetricIntensity * 0.16
        : theme.volumetricIntensity * 0.1;

    architecturalSpotMat.uniforms.uColor.value.set(
      settings.timeOfDay === 'twilight'
        ? '#9ecaff'
        : settings.timeOfDay === 'blue_hour'
          ? '#ffd59c'
          : '#dcebff'
    );
    architecturalSpotMat.uniforms.uIntensity.value =
      settings.timeOfDay === 'twilight'
        ? 0.1
        : settings.timeOfDay === 'blue_hour'
          ? 0.075
          : 0.02;
  }, [
    architecturalSpotMat,
    atriumBeamMat,
    experienceState,
    isNightLike,
    settings.timeOfDay,
    skylineShaftMat,
    theme.volumetricColor,
    theme.volumetricIntensity,
  ]);

  useEffect(() => {
    return () => {
      skylineShaftMat.dispose();
      atriumBeamMat.dispose();
      architecturalSpotMat.dispose();
    };
  }, [architecturalSpotMat, atriumBeamMat, skylineShaftMat]);

  useFrame((_, delta) => {
    if (!showAtmosphere) return;
    timeRef.current += delta;
    skylineShaftMat.uniforms.uTime.value = timeRef.current;
    atriumBeamMat.uniforms.uTime.value = timeRef.current;
    architecturalSpotMat.uniforms.uTime.value = timeRef.current;
  });

  if (!showAtmosphere) return null;

  return (
    <group name="WORLDPORT_VolumetricAtmosphere">
      {/* Diagonal Urban Sunlight Shafts drifting across Midtown Plaza & Tower canyons */}
      <group quaternion={sunShaftQuaternion} position={[0, 74, 0]}>
        <mesh position={[-34, 0, -24]} material={skylineShaftMat} renderOrder={9}>
          <cylinderGeometry args={[12, 34, 190, 20, 1, true]} />
        </mesh>
        <mesh position={[38, 12, 26]} material={skylineShaftMat} renderOrder={9}>
          <cylinderGeometry args={[14, 38, 210, 20, 1, true]} />
        </mesh>
        {quality.preset === 'ULTRA' && (
          <mesh position={[8, 26, -42]} material={skylineShaftMat} renderOrder={9}>
            <cylinderGeometry args={[10, 30, 180, 18, 1, true]} />
          </mesh>
        )}
      </group>

      {/* Tower Ground Lobby (GF) Atrium Soft Daylight/Moonlight Wash */}
      <mesh position={[0, 6.2, 8.5]} rotation={[0.24, 0, 0]} material={atriumBeamMat} renderOrder={9}>
        <cylinderGeometry args={[3.2, 8.8, 14, 18, 1, true]} />
      </mesh>

      {/* Top Cantilevered Observation Deck (TF) Architectural Floodlight Cones */}
      <mesh position={[0, 154, 15]} rotation={[Math.PI - 0.14, 0, 0]} material={architecturalSpotMat} renderOrder={9}>
        <cylinderGeometry args={[2.2, 12.5, 22, 18, 1, true]} />
      </mesh>

      {/* Spire Apex Uplight Beams (subtle hero silhouette during Blue Hour & Night) */}
      <mesh position={[0, 186, -4]} rotation={[Math.PI, 0, 0]} material={architecturalSpotMat} renderOrder={9}>
        <cylinderGeometry args={[1.4, 14, 68, 18, 1, true]} />
      </mesh>
      <mesh position={[-12, 166, 4]} rotation={[Math.PI - 0.18, 0, -0.14]} material={architecturalSpotMat} renderOrder={9}>
        <cylinderGeometry args={[1.1, 8.5, 42, 16, 1, true]} />
      </mesh>
    </group>
  );
}
