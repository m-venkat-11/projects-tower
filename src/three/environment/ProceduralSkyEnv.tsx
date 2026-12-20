import { useEffect, useMemo, useRef } from 'react';
import { Environment, Lightformer } from '@react-three/drei';
import * as THREE from 'three';
import { LIGHTING_THEMES, QUALITY_CONFIGS } from '../../themes/tokens';
import { useWorldStore } from '../../store/useWorldStore';

const SKY_VERTEX_SHADER = `
  varying vec3 vWorldPos;
  void main() {
    vec4 worldPosition = modelMatrix * vec4(position, 1.0);
    vWorldPos = worldPosition.xyz;
    gl_Position = projectionMatrix * viewMatrix * worldPosition;
  }
`;

const SKY_FRAGMENT_SHADER = `
  uniform vec3 uZenithColor;
  uniform vec3 uMidColor;
  uniform vec3 uHorizonColor;
  uniform vec3 uSunDir;
  uniform vec3 uSunColor;
  uniform float uCloudOpacity;
  uniform float uCloudBrightness;
  varying vec3 vWorldPos;

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
  }

  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(hash(i + vec2(0.0, 0.0)), hash(i + vec2(1.0, 0.0)), u.x),
      mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
      u.y
    );
  }

  float fbm(vec2 p) {
    float v = 0.0;
    float a = 0.5;
    mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
    for (int i = 0; i < 5; i++) {
      v += a * noise(p);
      p = rot * p * 2.05;
      a *= 0.5;
    }
    return v;
  }

  void main() {
    vec3 dir = normalize(vWorldPos);
    float y = dir.y;
    float h = max(y, 0.0);

    vec3 lowerBand = mix(uHorizonColor, uMidColor, smoothstep(0.0, 0.22, h));
    vec3 sky = mix(lowerBand, uZenithColor, smoothstep(0.18, 0.78, h));

    if (y < 0.0) {
      sky = mix(uHorizonColor, uMidColor * 0.78, clamp(-y * 2.5, 0.0, 1.0));
    }

    float sunDot = max(dot(dir, normalize(uSunDir)), 0.0);
    sky += uSunColor * (pow(sunDot, 10.0) * 0.34 + pow(sunDot, 180.0) * 0.95);

    if (y > 0.015) {
      vec2 cloudUv = dir.xz / (y + 0.14) * 1.15;
      float n1 = fbm(cloudUv * 1.2 + vec2(2.4, -1.3));
      float n2 = fbm(cloudUv * 2.8 - vec2(0.8, 3.1));
      float density = smoothstep(0.47, 0.82, n1 * 0.72 + n2 * 0.35);
      float horizonFade = smoothstep(0.015, 0.14, y) * (1.0 - smoothstep(0.65, 0.98, y));

      vec3 cloudShadow = mix(uMidColor * 0.85, vec3(0.45, 0.52, 0.64), 0.5) * uCloudBrightness;
      vec3 cloudLit = mix(vec3(1.0, 0.95, 0.9), uSunColor * 1.25, pow(sunDot, 3.0) * 0.75 + 0.25) * uCloudBrightness;
      vec3 cloudColor = mix(cloudShadow, cloudLit, smoothstep(0.3, 0.85, n2 + pow(sunDot, 4.0) * 0.45));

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

  useEffect(() => {
    skyMaterial.uniforms.uZenithColor.value.set(theme.skyZenith);
    skyMaterial.uniforms.uMidColor.value.set(theme.skyMid);
    skyMaterial.uniforms.uHorizonColor.value.set(theme.skyHorizon);
    skyMaterial.uniforms.uSunDir.value.set(...theme.sunPosition).normalize();
    skyMaterial.uniforms.uSunColor.value.set(theme.sunColor);
    skyMaterial.uniforms.uCloudOpacity.value = settings.timeOfDay === 'twilight' ? 0.24 : 0.74;
    skyMaterial.uniforms.uCloudBrightness.value = settings.timeOfDay === 'twilight' ? 0.34 : 1.0;
  }, [settings.timeOfDay, skyMaterial, theme]);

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

  return (
    <group name="Zone_E_Atmosphere">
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

      {/* Drei Studio + Skyline HDR Lightformers for realistic glass & brushed titanium specular streaks */}
      <Environment
        key={`${settings.timeOfDay}-${quality.envMapResolution}`}
        resolution={quality.envMapResolution}
        frames={1}
      >
        <color attach="background" args={[theme.skyMid]} />
        <mesh material={skyMaterial} scale={40}>
          <sphereGeometry args={[1, 24, 16]} />
        </mesh>
        {/* High-luminance Solar Key Highlight */}
        <Lightformer
          form="circle"
          intensity={10}
          color={theme.sunColor}
          scale={10}
          position={[sunDirNorm.x * 26, sunDirNorm.y * 26, sunDirNorm.z * 26]}
          target={[0, 0, 0]}
        />
        {/* Golden Sunset Horizon Architectural Reflection Ribbon */}
        <Lightformer
          form="rect"
          intensity={3.5}
          color={theme.skyHorizon}
          scale={[38, 4.5, 1]}
          position={[18, 2, 16]}
          target={[0, 2, 0]}
        />
        {/* Cool Sky Zenith Softbox */}
        <Lightformer
          form="rect"
          intensity={2.6}
          color={theme.hemisphereSky}
          scale={[24, 24, 1]}
          position={[0, 24, 0]}
          rotation={[Math.PI / 2, 0, 0]}
        />
        {/* Opposite Cool Fill Strip */}
        <Lightformer
          form="rect"
          intensity={2.8}
          color={theme.fillLightColor}
          scale={[26, 8, 1]}
          position={[-20, 6, -14]}
          target={[0, 4, 0]}
        />
      </Environment>

      <mesh material={skyMaterial} renderOrder={-10} frustumCulled={false}>
        <sphereGeometry args={[2800, 48, 32]} />
      </mesh>
    </group>
  );
}
