import * as THREE from 'three';

export interface InteriorMappedMaterialOptions {
  facadeStyle: 'limestone' | 'silver_glass' | 'bronze_curtain' | 'brick';
  roomAtlas: THREE.Texture;
  roofTexture: THREE.Texture;
  masonryTexture?: THREE.Texture;
  instanced: boolean;
  nightGlow: number;
  isCrown?: boolean;
}

const STYLE_COLORS: Record<
  InteriorMappedMaterialOptions['facadeStyle'],
  {
    frame: string;
    spandrelDark: string;
    glassTint: string;
    frameMetalness: number;
    frameRoughness: number;
    glassMetalness: number;
    windowWidth: number;
    floorHeight: number;
    mullionThick: number;
    storefrontHeight: number;
  }
> = {
  limestone: {
    frame: '#b0a89b',
    spandrelDark: '#6b6358',
    glassTint: '#3e5e7d',
    frameMetalness: 0.08,
    frameRoughness: 0.78,
    glassMetalness: 0.68,
    windowWidth: 1.85,
    floorHeight: 3.1,
    mullionThick: 0.16,
    storefrontHeight: 4.6,
  },
  silver_glass: {
    frame: '#6c839c',
    spandrelDark: '#2f465c',
    glassTint: '#4876a1',
    frameMetalness: 0.86,
    frameRoughness: 0.22,
    glassMetalness: 0.92,
    windowWidth: 1.6,
    floorHeight: 3.05,
    mullionThick: 0.032,
    storefrontHeight: 5.0,
  },
  bronze_curtain: {
    frame: '#666b75',
    spandrelDark: '#3c414a',
    glassTint: '#495a6e',
    frameMetalness: 0.82,
    frameRoughness: 0.26,
    glassMetalness: 0.9,
    windowWidth: 1.65,
    floorHeight: 3.05,
    mullionThick: 0.038,
    storefrontHeight: 5.0,
  },
  brick: {
    frame: '#875c4f',
    spandrelDark: '#4f352d',
    glassTint: '#384b61',
    frameMetalness: 0.04,
    frameRoughness: 0.86,
    glassMetalness: 0.6,
    windowWidth: 1.95,
    floorHeight: 3.15,
    mullionThick: 0.19,
    storefrontHeight: 4.4,
  },
};

/**
 * Patches Three.js MeshStandardMaterial with:
 * - Exact world-metric UV tiling (zero stretching between tall/short buildings)
 * - Dual-material masking (matte masonry/brushed metal frames vs crisp reflective glass)
 * - Ground-floor retail storefront bands with taller windows & warm lobby glow
 * - Subtle vertical canyon ambient occlusion near street level (0..12m)
 * - Ray-cast 3D interior room parallax atlas with ceiling troffers & venetian blinds
 * - Clean roof ballast mapping on top faces (never painting windows on roofs)
 */
export function patchInteriorMappedShader(
  vertexShader: string,
  fragmentShader: string,
  instanced: boolean
): { vertexShader: string; fragmentShader: string } {
  const scaleBlock = instanced
    ? `#ifdef USE_INSTANCING
         vec3 boxScale = vec3(
           max(0.001, length(instanceMatrix[0].xyz)),
           max(0.001, length(instanceMatrix[1].xyz)),
           max(0.001, length(instanceMatrix[2].xyz))
         );
         mat4 fullModelMat = modelMatrix * instanceMatrix;
       #else
         vec3 boxScale = vec3(
           max(0.001, length(modelMatrix[0].xyz)),
           max(0.001, length(modelMatrix[1].xyz)),
           max(0.001, length(modelMatrix[2].xyz))
         );
         mat4 fullModelMat = modelMatrix;
       #endif`
    : `vec3 boxScale = vec3(
         max(0.001, length(modelMatrix[0].xyz)),
         max(0.001, length(modelMatrix[1].xyz)),
         max(0.001, length(modelMatrix[2].xyz))
       );
       mat4 fullModelMat = modelMatrix;`;

  const nextVertex = vertexShader
    .replace(
      '#include <common>',
      `#include <common>
       varying vec3 vObjNormalIM;
       varying vec2 vWallMetricUvIM;
       varying vec3 vWorldPosIM;
       varying vec3 vWorldNormIM;
       varying vec3 vTangentUIM;
       varying vec3 vTangentVIM;
       varying float vInstanceSeedIM;
       varying float vBuildHeightIM;`
    )
    .replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
       ${scaleBlock}
       vObjNormalIM = normal;
       vBuildHeightIM = boxScale.y;
       vec3 scaledPosIM = position * boxScale;

       if (abs(normal.x) > 0.5) {
         vWallMetricUvIM = vec2(scaledPosIM.z + boxScale.z * 0.5, scaledPosIM.y + boxScale.y * 0.5);
         vTangentUIM = normalize(mat3(fullModelMat) * vec3(0.0, 0.0, sign(normal.x)));
         vTangentVIM = normalize(mat3(fullModelMat) * vec3(0.0, 1.0, 0.0));
       } else if (abs(normal.z) > 0.5) {
         vWallMetricUvIM = vec2(scaledPosIM.x + boxScale.x * 0.5, scaledPosIM.y + boxScale.y * 0.5);
         vTangentUIM = normalize(mat3(fullModelMat) * vec3(sign(normal.z), 0.0, 0.0));
         vTangentVIM = normalize(mat3(fullModelMat) * vec3(0.0, 1.0, 0.0));
       } else {
         vWallMetricUvIM = vec2(position.x + 0.5, position.z + 0.5);
         vTangentUIM = vec3(1.0, 0.0, 0.0);
         vTangentVIM = vec3(0.0, 0.0, 1.0);
       }

       vec4 wpIM = fullModelMat * vec4(position, 1.0);
       vWorldPosIM = wpIM.xyz;
       vWorldNormIM = normalize(mat3(fullModelMat) * normal);
       vInstanceSeedIM = fract(sin(dot(fullModelMat[3].xz, vec2(12.9898, 78.233))) * 43758.5453);`
    );

  const nextFragment = fragmentShader
    .replace(
      '#include <common>',
      `#include <common>
       uniform sampler2D uRoomAtlas;
       uniform sampler2D uRoofTex;
       uniform sampler2D uMasonryTex;
       uniform vec3 uFrameColor;
       uniform vec3 uSpandrelDark;
       uniform vec3 uGlassTint;
       uniform vec2 uBaySize;
       uniform float uMullionThick;
       uniform float uStorefrontH;
       uniform float uFrameRoughness;
       uniform float uFrameMetalness;
       uniform float uGlassMetalness;
       uniform float uNightGlow;
       uniform float uDayFactor;

       varying vec3 vObjNormalIM;
       varying vec2 vWallMetricUvIM;
       varying vec3 vWorldPosIM;
       varying vec3 vWorldNormIM;
       varying vec3 vTangentUIM;
       varying vec3 vTangentVIM;
       varying float vInstanceSeedIM;
       varying float vBuildHeightIM;

       vec3 sampleInteriorRoom(vec2 cellUv, vec2 roomId, vec3 viewDirWS) {
         vec3 ray = vec3(
           dot(viewDirWS, vTangentUIM),
           dot(viewDirWS, vTangentVIM),
           -max(0.22, abs(dot(viewDirWS, normalize(vWorldNormIM))))
         );
         ray = normalize(ray);

         vec3 safeRay = vec3(
           abs(ray.x) < 0.001 ? (ray.x < 0.0 ? -0.001 : 0.001) : ray.x,
           abs(ray.y) < 0.001 ? (ray.y < 0.0 ? -0.001 : 0.001) : ray.y,
           ray.z
         );

         vec3 pos = vec3(cellUv * 2.0 - 1.0, 0.5);
         vec3 wallTarget = vec3(sign(safeRay.x) * 1.0, sign(safeRay.y) * 1.0, -0.75);
         vec3 tVals = (wallTarget - pos) / safeRay;
         float t = max(0.0, min(min(tVals.x, tVals.y), tVals.z));
         vec3 hit = pos + safeRay * t;

         vec2 atlasCellUv = clamp(hit.xy * 0.46 + 0.5, 0.04, 0.96);
         float seed = fract(sin(dot(roomId + vInstanceSeedIM * 23.0, vec2(12.9898, 78.233))) * 43758.5453);
         float rx = mod(floor(seed * 16.0), 4.0);
         float ry = floor(seed * 4.0);
         vec2 atlasUv = (vec2(rx, ry) + atlasCellUv) * 0.25;
         return texture2D(uRoomAtlas, atlasUv).rgb;
       }`
    )
    .replace(
      '#include <color_fragment>',
      `#include <color_fragment>
       bool isRoofOrBottomIM = abs(vObjNormalIM.y) > 0.5;
       vec3 imRoomLight = vec3(0.0);
       float imIsWindow = 0.0;
       vec2 imCellUv = vec2(0.5);
       float imGrain = 0.8;

       if (isRoofOrBottomIM) {
         vec3 roofSample = texture2D(uRoofTex, vWorldPosIM.xz * 0.045).rgb;
         // Subtle roof parapet rim AO without dirty stains
         float roofEdgeAO = mix(0.86, 1.0, smoothstep(0.0, 0.08, min(min(vWallMetricUvIM.x, 1.0 - vWallMetricUvIM.x), min(vWallMetricUvIM.y, 1.0 - vWallMetricUvIM.y))));
         diffuseColor.rgb *= roofSample * roofEdgeAO;
       } else {
         float wallY = vWallMetricUvIM.y;
         float isStorefront = uStorefrontH > 0.1
           ? (1.0 - smoothstep(uStorefrontH - 0.15, uStorefrontH + 0.15, wallY))
           : 0.0;
         float isCorniceBand = step(vBuildHeightIM - 0.85, wallY);
         float isMechFloor = (1.0 - isStorefront) * (1.0 - isCorniceBand)
           * step(23.0, mod(floor(wallY / uBaySize.y), 24.0))
           * step(4.0, floor(wallY / uBaySize.y));

         // Ground-floor retail uses wider storefront bays
         vec2 activeBay = mix(uBaySize, vec2(uBaySize.x * 1.45, uStorefrontH), isStorefront);
         vec2 bayCoord = vec2(vWallMetricUvIM.x, wallY) / activeBay;
         vec2 roomId = floor(bayCoord);
         vec2 cellUv = fract(bayCoord);
         imCellUv = cellUv;

         // Derivative-aware anti-aliased mullions & spandrels (prevents horizon sub-pixel window shimmer!)
         vec2 pixelFootprint = clamp(fwidth(bayCoord), vec2(0.028), vec2(0.45));
         float aaFade = clamp(1.0 - max(pixelFootprint.x, pixelFootprint.y) * 1.35, 0.12, 1.0);
         float mThick = mix(uMullionThick, uMullionThick * 0.48, isStorefront);
         float frameX = smoothstep(mThick, mThick + pixelFootprint.x, cellUv.x)
                      * smoothstep(mThick, mThick + pixelFootprint.x, 1.0 - cellUv.x);
         float bottomSill = mix(mThick * 0.9, 0.08, isStorefront);
         float topHeader = mix(mThick * 1.15, 0.14, isStorefront);
         float frameY = smoothstep(bottomSill, bottomSill + pixelFootprint.y, cellUv.y)
                      * smoothstep(topHeader, topHeader + pixelFootprint.y, 1.0 - cellUv.y);
         imIsWindow = mix(0.42, frameX * frameY, aaFade) * (1.0 - isMechFloor) * (1.0 - isCorniceBand);

         // Subtle masonry/metal micro-grain so stone & brick have authentic architectural texture
         imGrain = texture2D(uMasonryTex, vWallMetricUvIM * 0.22).r;
         vec3 frameCol = mix(uFrameColor, uSpandrelDark, isStorefront * 0.58) * (0.8 + 0.3 * imGrain);
         float isPilaster = step(0.88, fract(bayCoord.x * 0.333));
         frameCol *= mix(1.0, 1.06, isPilaster);
         float louverStripes = 0.68 + 0.32 * sin(wallY * 14.0) * aaFade;
         frameCol = mix(frameCol, uSpandrelDark * 0.8 * louverStripes, isMechFloor);

         vec3 viewDir = normalize(vWorldPosIM - cameraPosition);
         vec3 nWS = normalize(vWorldNormIM);
         vec3 roomColor = sampleInteriorRoom(cellUv, roomId, viewDir);
         float ndv = max(dot(-viewDir, nWS), 0.0);
         float fresnel = pow(max(0.0001, 1.0 - ndv), 2.4);

         // Photoreal sky-and-sunlight Fresnel reflection scaled across Daylight/Golden/BlueHour/Night
         vec3 reflDir = reflect(viewDir, nWS);
         float skyBand = clamp(reflDir.y * 1.4 + 0.28, 0.0, 1.0);
         vec3 dayReflCol = mix(vec3(0.48, 0.56, 0.67), vec3(0.24, 0.4, 0.6), skyBand);
         vec3 nightReflCol = mix(vec3(0.09, 0.16, 0.28), vec3(0.04, 0.09, 0.19), skyBand);
         vec3 skyReflCol = mix(nightReflCol, dayReflCol, uDayFactor);
         float sunGlint = max(dot(reflDir, normalize(vec3(0.75, 0.35, 0.52))), 0.0001);
         skyReflCol += vec3(0.44, 0.32, 0.2) * pow(sunGlint, 6.0) * uDayFactor;

         // Window reveal & cornice contact AO (subtle depth in corners & lintels)
         float headerShadow = mix(0.78, 1.0, smoothstep(0.0, 0.22, 1.0 - cellUv.y));
         float revealAO = mix(0.84, 1.0, smoothstep(0.0, 0.14, min(cellUv.x, 1.0 - cellUv.x)));
         float parapetAO = mix(0.86, 1.0, smoothstep(0.0, 2.2, vBuildHeightIM - wallY));

         float paneVar = 0.88 + 0.24 * fract(sin(dot(roomId + vInstanceSeedIM * 11.0, vec2(41.2, 17.7))) * 9123.5);
         vec3 glassColor = mix(
           (roomColor * 0.56 + uGlassTint * 0.44 * mix(0.38, 1.0, uDayFactor)) * headerShadow * revealAO,
           (skyReflCol * 0.72 + uGlassTint * 0.28 * mix(0.34, 1.0, uDayFactor)) * paneVar,
           clamp(0.32 + fresnel * 0.64, 0.0, 0.96)
         );

         // Subtle street-level canyon Ambient Occlusion with crisp moonlit legibility at night
         float streetAO = mix(0.6, 1.0, smoothstep(0.0, 12.0, wallY));
         float nightFacadeDim = mix(0.5, 1.0, uDayFactor);
         diffuseColor.rgb *= mix(frameCol * nightFacadeDim * parapetAO, glassColor, imIsWindow) * streetAO;

         float storefrontWarm = isStorefront * 0.95;
         imRoomLight = roomColor * imIsWindow * (uNightGlow * 0.72 + storefrontWarm * uNightGlow * 0.45);
       }`
    )
    .replace(
      '#include <normal_fragment_maps>',
      `#include <normal_fragment_maps>
       if (!isRoofOrBottomIM) {
         // Analytic bevel + masonry micro-bump normal perturbation for physically crisp facade edges
         vec3 tU = normalize((viewMatrix * vec4(vTangentUIM, 0.0)).xyz);
         vec3 tV = normalize((viewMatrix * vec4(vTangentVIM, 0.0)).xyz);
         float bevelX = (1.0 - smoothstep(0.0, 0.16, imCellUv.x)) - (1.0 - smoothstep(0.0, 0.16, 1.0 - imCellUv.x));
         float bevelY = (1.0 - smoothstep(0.0, 0.16, imCellUv.y)) - (1.0 - smoothstep(0.0, 0.16, 1.0 - imCellUv.y));
         float masonryNoiseBump = (imGrain - 0.78) * 0.18 * (1.0 - imIsWindow);
         normal = normalize(normal + (tU * (bevelX * 0.18 + masonryNoiseBump) + tV * (bevelY * 0.18)));
       }`
    )
    .replace(
      '#include <roughnessmap_fragment>',
      `#include <roughnessmap_fragment>
       if (abs(vObjNormalIM.y) > 0.5) {
         roughnessFactor = 0.88;
       } else {
         roughnessFactor = mix(uFrameRoughness, 0.055, imIsWindow);
       }`
    )
    .replace(
      '#include <metalnessmap_fragment>',
      `#include <metalnessmap_fragment>
       if (abs(vObjNormalIM.y) > 0.5) {
         metalnessFactor = 0.08;
       } else {
         metalnessFactor = mix(uFrameMetalness, uGlassMetalness, imIsWindow);
       }`
    )
    .replace(
      '#include <emissivemap_fragment>',
      `#include <emissivemap_fragment>
       totalEmissiveRadiance += imRoomLight;`
    );

  return { vertexShader: nextVertex, fragmentShader: nextFragment };
}

export function createInteriorMappedBuildingMaterial(
  opts: InteriorMappedMaterialOptions
): THREE.MeshStandardMaterial {
  const cfg = STYLE_COLORS[opts.facadeStyle];

  // Fallback white 1x1 grain texture when omitted in isolated tests
  const fallbackGrain =
    opts.masonryTexture ??
    (() => {
      const data = new Uint8Array([204, 204, 204, 255]);
      const t = new THREE.DataTexture(data, 1, 1, THREE.RGBAFormat);
      t.needsUpdate = true;
      return t;
    })();

  const mat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#ffffff'),
    metalness: cfg.frameMetalness,
    roughness: cfg.frameRoughness,
    envMapIntensity: 1.75,
  });

  mat.userData.uNightGlow = { value: opts.nightGlow };
  mat.userData.uDayFactor = { value: opts.nightGlow > 0.95 ? 0.08 : opts.nightGlow > 0.25 ? 0.72 : 1.0 };

  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uRoomAtlas = { value: opts.roomAtlas };
    shader.uniforms.uRoofTex = { value: opts.roofTexture };
    shader.uniforms.uMasonryTex = { value: fallbackGrain };
    shader.uniforms.uFrameColor = { value: new THREE.Color(cfg.frame) };
    shader.uniforms.uSpandrelDark = { value: new THREE.Color(cfg.spandrelDark) };
    shader.uniforms.uGlassTint = { value: new THREE.Color(cfg.glassTint) };
    shader.uniforms.uBaySize = { value: new THREE.Vector2(cfg.windowWidth, cfg.floorHeight) };
    shader.uniforms.uMullionThick = { value: cfg.mullionThick };
    shader.uniforms.uStorefrontH = { value: opts.isCrown ? 0.0 : cfg.storefrontHeight };
    shader.uniforms.uFrameRoughness = { value: cfg.frameRoughness };
    shader.uniforms.uFrameMetalness = { value: cfg.frameMetalness };
    shader.uniforms.uGlassMetalness = { value: cfg.glassMetalness };
    shader.uniforms.uNightGlow = mat.userData.uNightGlow;
    shader.uniforms.uDayFactor = mat.userData.uDayFactor;

    const patched = patchInteriorMappedShader(
      shader.vertexShader,
      shader.fragmentShader,
      opts.instanced
    );
    shader.vertexShader = patched.vertexShader;
    shader.fragmentShader = patched.fragmentShader;
  };

  mat.customProgramCacheKey = () => `wp-interior-mapped-v6-${opts.facadeStyle}-${opts.instanced}-${Boolean(opts.isCrown)}`;
  return mat;
}
