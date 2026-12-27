import { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { Environment, Lightformer } from '@react-three/drei';
import * as THREE from 'three';
import { LIGHTING_THEMES, QUALITY_CONFIGS } from '../../themes/tokens';
import { useWorldStore } from '../../store/useWorldStore';
import { updateFoliageSSSAtmosphere } from '../rendering/FoliageSubsurface';

const SKY_VERTEX_SHADER = `
  varying vec3 vWorldPos;
  void main() {
    vec4 worldPosition = modelMatrix * vec4(position, 1.0);
    vWorldPos = worldPosition.xyz;
    gl_Position = projectionMatrix * viewMatrix * worldPosition;
  }
`;

const SKY_FRAGMENT_SHADER = `
  precision highp float;
  uniform vec3 uZenithColor;
  uniform vec3 uMidColor;
  uniform vec3 uHorizonColor;
  uniform vec3 uSunDir;
  uniform vec3 uSunColor;
  uniform float uCloudOpacity;
  uniform float uCloudBrightness;
  varying vec3 vWorldPos;

  // Artifact-free polynomial hash (zero sin() precision seam/diamond glitches on ANGLE/D3D/mobile GPUs)
  float hash21(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * 0.1031);
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.x + p3.y) * p3.z);
  }

  float valueNoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    // C2 quintic interpolation eliminates cell boundary creases completely
    vec2 u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
    float a = hash21(i);
    float b = hash21(i + vec2(1.0, 0.0));
    float c = hash21(i + vec2(0.0, 1.0));
    float d = hash21(i + vec2(1.0, 1.0));
    return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
  }

  float fbm(vec2 p) {
    float v = 0.0;
    float amp = 0.52;
    mat2 rot = mat2(0.80, 0.60, -0.60, 0.80);
    for (int i = 0; i < 5; i++) {
      v += amp * valueNoise(p);
      p = rot * p * 2.02 + vec2(11.3, 7.1);
      amp *= 0.48;
    }
    return v;
  }

  void main() {
    vec3 dir = normalize(vWorldPos);
    float y = dir.y;
    float h = max(y, 0.0);

    vec3 lowerBand = mix(uHorizonColor, uMidColor, smoothstep(0.0, 0.24, h));
    vec3 sky = mix(lowerBand, uZenithColor, smoothstep(0.18, 0.78, h));

    if (y < 0.0) {
      sky = mix(uHorizonColor, uMidColor * 0.72, clamp(-y * 2.2, 0.0, 1.0));
    }

    float sunDot = max(dot(dir, normalize(uSunDir)), 0.0001);
    sky += uSunColor * (pow(sunDot, 10.0) * 0.30 + pow(sunDot, 180.0) * 0.90);

    if (y > 0.025) {
      vec2 cloudUv = dir.xz / (y + 0.24) * 0.95;
      float n1 = fbm(cloudUv * 1.15 + vec2(3.7, -2.1));
      float n2 = fbm(cloudUv * 2.55 - vec2(1.9, 4.3));
      float wisps = fbm(cloudUv * 0.65 + vec2(n1 * 0.55, n2 * 0.45));
      float rawCloud = n1 * 0.54 + n2 * 0.24 + wisps * 0.26;
      float density = smoothstep(0.50, 0.88, rawCloud);
      float horizonFade = smoothstep(0.025, 0.18, y) * (1.0 - smoothstep(0.62, 0.96, y));

      vec3 cloudShadow = mix(uMidColor * 0.88, vec3(0.46, 0.52, 0.62), 0.48) * uCloudBrightness;
      vec3 cloudLit = mix(vec3(0.98, 0.95, 0.91), uSunColor * 1.18, pow(sunDot, 3.0) * 0.72 + 0.22) * uCloudBrightness;
      vec3 cloudColor = mix(cloudShadow, cloudLit, smoothstep(0.28, 0.82, n2 + pow(sunDot, 4.0) * 0.42));

      sky = mix(sky, cloudColor, density * horizonFade * uCloudOpacity);
    }

    gl_FragColor = vec4(sky, 1.0);
  }
`;

export function ProceduralSkyEnv() {
  const settings = useWorldStore((s) => s.settings);
  const theme = LIGHTING_THEMES[settings.timeOfDay];
  const quality = QUALITY_CONFIGS[settings.qualityPreset];

  const skyMaterial = useMemo(() => {
    return new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        uZenithColor: { value: new THREE.Color(theme.skyZenith) },
        uMidColor: { value: new THREE.Color(theme.skyMid) },
        uHorizonColor: { value: new THREE.Color(theme.skyHorizon) },
        uSunDir: { value: new THREE.Vector3(...theme.sunPosition).normalize() },
        uSunColor: { value: new THREE.Color(theme.sunColor) },
        uCloudOpacity: { value: 0.74 },
        uCloudBrightness: { value: 1.0 },
      },
      vertexShader: SKY_VERTEX_SHADER,
      fragmentShader: SKY_FRAGMENT_SHADER,
    });
  }, []);

  useLayoutEffect(() => {
    const isNight = settings.timeOfDay === 'twilight';
    const isBlueHour = settings.timeOfDay === 'blue_hour';
    skyMaterial.uniforms.uZenithColor.value.set(theme.skyZenith);
    skyMaterial.uniforms.uMidColor.value.set(theme.skyMid);
    skyMaterial.uniforms.uHorizonColor.value.set(theme.skyHorizon);
    skyMaterial.uniforms.uSunDir.value.set(...theme.sunPosition).normalize();
    skyMaterial.uniforms.uSunColor.value.set(theme.sunColor);
    skyMaterial.uniforms.uCloudOpacity.value = isNight ? 0.22 : isBlueHour ? 0.36 : 0.52;
    skyMaterial.uniforms.uCloudBrightness.value = isNight ? 0.32 : isBlueHour ? 0.62 : 0.98;

    updateFoliageSSSAtmosphere(
      theme.sunPosition,
      theme.sunColor,
      theme.sunIntensity,
      quality.enableSubsurfaceScattering
    );
  }, [quality.enableSubsurfaceScattering, settings.timeOfDay, skyMaterial, theme]);

  useEffect(() => {
    return () => {
      skyMaterial.dispose();
    };
  }, [skyMaterial]);

  const sunTargetRef = useRef<THREE.Object3D>(null!);
  const sunDirNorm = useMemo(
    () => new THREE.Vector3(...theme.sunPosition).normalize(),
    [theme.sunPosition]
  );
  const envBoost =
    settings.timeOfDay === 'twilight'
      ? 0.44
      : settings.timeOfDay === 'blue_hour'
        ? 0.68
        : settings.timeOfDay === 'golden_hour'
          ? 0.84
          : 1.0;

  return (
    <group name="Zone_E_Atmosphere">
      <SkyUniformSync
        material={skyMaterial}
        theme={theme}
        timeOfDay={settings.timeOfDay}
      />
      <fogExp2 attach="fog" args={[theme.fogColor, theme.fogDensity]} />
      <ambientLight color={theme.ambientColor} intensity={theme.ambientIntensity} />
      <hemisphereLight
        args={[theme.hemisphereSky, theme.hemisphereGround, theme.hemisphereIntensity]}
      />
      <object3D ref={sunTargetRef} position={[0, 45, 0]} />
      <directionalLight
        position={theme.sunPosition}
        color={theme.sunColor}
        intensity={theme.sunIntensity}
        castShadow={quality.shadows}
        shadow-mapSize-width={quality.shadowMapSize}
        shadow-mapSize-height={quality.shadowMapSize}
        shadow-camera-near={20}
        shadow-camera-far={720}
        shadow-camera-left={-190}
        shadow-camera-right={190}
        shadow-camera-top={220}
        shadow-camera-bottom={-140}
        shadow-bias={-0.0004}
      />
      <directionalLight
        position={[-theme.sunPosition[0] * 0.85, 160, -theme.sunPosition[2] * 0.85]}
        color={theme.fillLightColor}
        intensity={theme.fillLightIntensity}
      />

      {/* Time-of-day & quality-matched HDR Environment */}
      <Environment
        key={`env_${settings.timeOfDay}_${quality.envMapResolution}`}
        resolution={quality.envMapResolution}
        frames={1}
        environmentIntensity={theme.envMapIntensity}
      >
        <color attach="background" args={[theme.skyMid]} />
        <mesh material={skyMaterial} scale={40}>
          <sphereGeometry args={[1, 24, 16]} />
        </mesh>
        {/* High-luminance Solar Key Highlight (attenuated at Night so facades stay dark moody!) */}
        <Lightformer
          form="circle"
          intensity={10 * envBoost}
          color={theme.sunColor}
          scale={10}
          position={[sunDirNorm.x * 26, sunDirNorm.y * 26, sunDirNorm.z * 26]}
          target={[0, 0, 0]}
        />
        {/* Golden Sunset Horizon Architectural Reflection Ribbon */}
        <Lightformer
          form="rect"
          intensity={3.5 * envBoost}
          color={theme.skyHorizon}
          scale={[38, 4.5, 1]}
          position={[18, 2, 16]}
          target={[0, 2, 0]}
        />
        {/* Cool Sky Zenith Softbox */}
        <Lightformer
          form="rect"
          intensity={2.6 * envBoost}
          color={theme.hemisphereSky}
          scale={[24, 24, 1]}
          position={[0, 24, 0]}
          rotation={[Math.PI / 2, 0, 0]}
        />
        {/* Opposite Cool Fill Strip */}
        <Lightformer
          form="rect"
          intensity={2.8 * envBoost}
          color={theme.fillLightColor}
          scale={[26, 8, 1]}
          position={[-20, 6, -14]}
          target={[0, 4, 0]}
        />
      </Environment>

      <mesh material={skyMaterial} renderOrder={-10} frustumCulled={false}>
        <sphereGeometry args={[2650, 48, 32]} />
      </mesh>
    </group>
  );
}

/**
 * Child component mounted strictly ahead of <Environment> so its useLayoutEffect updates
 * skyMaterial uniforms BEFORE Drei's EnvironmentPortal renders its 1-frame cubemap.
 */
function SkyUniformSync({
  material,
  theme,
  timeOfDay,
}: {
  material: THREE.ShaderMaterial;
  theme: (typeof LIGHTING_THEMES)[keyof typeof LIGHTING_THEMES];
  timeOfDay: string;
}) {
  useLayoutEffect(() => {
    material.uniforms.uZenithColor.value.set(theme.skyZenith);
    material.uniforms.uMidColor.value.set(theme.skyMid);
    material.uniforms.uHorizonColor.value.set(theme.skyHorizon);
    material.uniforms.uSunDir.value.set(...theme.sunPosition).normalize();
    material.uniforms.uSunColor.value.set(theme.sunColor);
    material.uniforms.uCloudOpacity.value =
      timeOfDay === 'twilight' ? 0.34 : timeOfDay === 'blue_hour' ? 0.42 : 0.52;
    material.uniforms.uCloudBrightness.value =
      timeOfDay === 'twilight' ? 0.58 : timeOfDay === 'blue_hour' ? 0.74 : 0.98;
  }, [material, theme, timeOfDay]);
  return null;
}
