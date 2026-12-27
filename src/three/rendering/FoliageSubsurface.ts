import * as THREE from 'three';

export interface FoliageSSSOptions {
  subsurfaceColor?: string;
  intensity?: number;
  power?: number;
  distortion?: number;
  enabled?: boolean;
}

export const sharedFoliageSSSUniforms = {
  uSunDirWorld: { value: new THREE.Vector3(0.68, 0.44, 0.58).normalize() },
  uSunColor: { value: new THREE.Color('#ffe0b8') },
  uSSSMasterScale: { value: 1.0 },
};

export function updateFoliageSSSAtmosphere(
  sunPosition: [number, number, number],
  sunColor: string,
  sunIntensity: number,
  enabled: boolean
): void {
  sharedFoliageSSSUniforms.uSunDirWorld.value.set(sunPosition[0], sunPosition[1], sunPosition[2]).normalize();
  sharedFoliageSSSUniforms.uSunColor.value.set(sunColor);
  // Subtle physical scaling with daylight/golden-hour intensity; night moonlight stays very restrained
  sharedFoliageSSSUniforms.uSSSMasterScale.value = enabled ? THREE.MathUtils.clamp(sunIntensity / 3.0, 0.14, 1.15) : 0;
}

/**
 * Applies physically based Foliage Subsurface Scattering (wrap diffuse + view-dependent
 * forward light transmission) selectively to botanical leaves, shrubs, and indoor plants.
 * Never apply to glass, concrete, or metal surfaces.
 */
export function applyFoliageSubsurfaceScattering(
  material: THREE.MeshStandardMaterial,
  options: FoliageSSSOptions = {}
): THREE.MeshStandardMaterial {
  const sssColor = new THREE.Color(options.subsurfaceColor ?? '#74a846');
  const sssIntensity = options.intensity ?? 0.52;
  const sssPower = options.power ?? 2.6;
  const sssDistortion = options.distortion ?? 0.42;
  const enabled = options.enabled ?? true;

  if (!enabled) {
    return material;
  }

  material.userData.wpFoliageSSS = true;
  material.customProgramCacheKey = () => 'wp_foliage_sss_v1';

  const prevCompile = material.onBeforeCompile;
  material.onBeforeCompile = (shader, renderer) => {
    if (prevCompile) prevCompile(shader, renderer);

    shader.uniforms.uSunDirWorld = sharedFoliageSSSUniforms.uSunDirWorld;
    shader.uniforms.uSunColor = sharedFoliageSSSUniforms.uSunColor;
    shader.uniforms.uSSSMasterScale = sharedFoliageSSSUniforms.uSSSMasterScale;
    shader.uniforms.uSubsurfaceColor = { value: sssColor };
    shader.uniforms.uSubsurfaceIntensity = { value: sssIntensity };
    shader.uniforms.uSubsurfacePower = { value: sssPower };
    shader.uniforms.uSubsurfaceDistortion = { value: sssDistortion };

    shader.fragmentShader =
      `
      uniform vec3 uSunDirWorld;
      uniform vec3 uSunColor;
      uniform float uSSSMasterScale;
      uniform vec3 uSubsurfaceColor;
      uniform float uSubsurfaceIntensity;
      uniform float uSubsurfacePower;
      uniform float uSubsurfaceDistortion;
      ` + shader.fragmentShader;

    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <lights_fragment_end>',
      `
      #include <lights_fragment_end>
      if (uSSSMasterScale > 0.001) {
        vec3 sssSunView = normalize((viewMatrix * vec4(uSunDirWorld, 0.0)).xyz);
        vec3 sssRawHalf = sssSunView + geometryNormal * uSubsurfaceDistortion;
        vec3 sssHalf = length(sssRawHalf) > 0.001 ? normalize(sssRawHalf) : sssSunView;
        float sssForward = pow(max(0.0001, saturate(dot(geometryViewDir, -sssHalf))), uSubsurfacePower);
        float sssWrap = clamp((-dot(geometryNormal, sssSunView) + 0.35) / 1.35, 0.0, 1.0);
        vec3 sssRadiance = diffuseColor.rgb * uSubsurfaceColor * uSunColor *
          (sssForward * 0.85 + sssWrap * 0.28) * uSubsurfaceIntensity * uSSSMasterScale;
        reflectedLight.directDiffuse += clamp(sssRadiance, vec3(0.0), vec3(2.5));
      }
      `
    );
  };

  material.needsUpdate = true;
  return material;
}
