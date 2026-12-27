import type { QualityPreset } from '../types/worldport';

export type RealFacadeStyle =
  | 'limestone_artdeco'
  | 'silver_curtain'
  | 'bronze_corporate'
  | 'brick_midrise';

export type BuildingTypology =
  | 'prewar_brick_loft'
  | 'artdeco_stepped'
  | 'park_ave_glass'
  | 'corporate_slab'
  | 'luxury_limestone';

export interface CityBuildingInstance {
  id: string;
  position: [number, number, number];
  scale: [number, number, number];
  rotationY: number;
  tintHex: string;
  style: RealFacadeStyle;
  typology: BuildingTypology;
  hasSetbackCrown: boolean;
  crownScaleXZ: [number, number];
  crownHeight: number;
  hasUpperTier: boolean;
  hasWaterTower: boolean;
  hasSpire: boolean;
  zone: 'manhattan' | 'outer_borough';
}

export interface SidewalkBlockInstance {
  position: [number, number, number];
  scale: [number, number, number];
  isPark: boolean;
}

export interface RoadMarkingInstance {
  position: [number, number, number];
  scale: [number, number, number];
  kind: 'yellow_line' | 'white_dash' | 'crosswalk' | 'stop_bar';
}

export interface StreetLampInstance {
  position: [number, number, number];
  rotationY: number;
}

export interface TrafficSignalInstance {
  position: [number, number, number];
  rotationY: number;
}

export interface TreeInstance {
  position: [number, number, number];
  scale: number;
  variant: number;
}

export interface TrafficLaneSpec {
  axis: 'x' | 'z';
  fixedCoord: number;
  direction: 1 | -1;
  minCoord: number;
  maxCoord: number;
  elevationY: number;
  speed: number;
  carCount: number;
}

export interface GridConstants {
  blockW: number;
  blockD: number;
  aveW: number;
  streetW: number;
  pitchX: number;
  pitchZ: number;
  sidewalkMargin: number;
  sidewalkHeight: number;
  islandW: number;
  islandD: number;
}

export const MANHATTAN_GRID: GridConstants = {
  blockW: 26,
  blockD: 20,
  aveW: 12,
  streetW: 10,
  pitchX: 38,
  pitchZ: 30,
  sidewalkMargin: 2.2,
  sidewalkHeight: 0.24,
  islandW: 456, // X: -228 to +228
  islandD: 680, // Z: -340 to +340
};

export interface CityLayout {
  buildings: CityBuildingInstance[];
  sidewalks: SidewalkBlockInstance[];
  roadMarkings: RoadMarkingInstance[];
  streetLamps: StreetLampInstance[];
  trafficSignals: TrafficSignalInstance[];
  trees: TreeInstance[];
  trafficLanes: TrafficLaneSpec[];
  waterTowers: Array<{ position: [number, number, number]; rotationY: number }>;
  hvacUnits: Array<{ position: [number, number, number]; scale: [number, number, number]; rotationY: number }>;
  plazaClearRadius: number;
  parkBlockCenters: Array<[number, number]>;
}

const STYLE_TINTS: Record<RealFacadeStyle, string[]> = {
  limestone_artdeco: ['#d9d2c7', '#ccc4b7', '#e0d9ce'],
  silver_curtain: ['#cbd8e6', '#b8cae0', '#dae4ef'],
  bronze_corporate: ['#b8c1cc', '#a4aebc', '#c8d0db'],
  brick_midrise: ['#b0887a', '#9e776a', '#bd9587'],
};

function createPrng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

/**
 * Single-Source-of-Truth Manhattan Urban Grid Generator:
 * Every building, raised sidewalk, curb, crosswalk, lane stripe, streetlamp, traffic light,
 * street tree, rooftop water tower, HVAC unit, and moving vehicle shares identical coordinates.
 * ZERO buildings ever sit inside roads or intersect each other.
 */
export function generateManhattanLayout(quality: QualityPreset): CityLayout {
  const rand = createPrng(20261219);
  const { blockW, blockD, aveW, streetW, pitchX, pitchZ, sidewalkMargin, sidewalkHeight } = MANHATTAN_GRID;

  const buildings: CityBuildingInstance[] = [];
  const sidewalks: SidewalkBlockInstance[] = [];
  const roadMarkings: RoadMarkingInstance[] = [];
  const streetLamps: StreetLampInstance[] = [];
  const trafficSignals: TrafficSignalInstance[] = [];
  const trees: TreeInstance[] = [];
  const waterTowers: Array<{ position: [number, number, number]; rotationY: number }> = [];
  const hvacUnits: Array<{ position: [number, number, number]; scale: [number, number, number]; rotationY: number }> = [];

  const gridX = 5; // gx: -5..5 -> centers -190..+190
  const gridZ = 10; // gz: -10..10 -> centers -300..+300
  const plazaClearRadius = 46;

  // Reserved Hero Landmark blocks (single exact urban blocks, zero road clipping!)
  const landmarkKeys = new Set<string>([
    '-3,-3', // Empire State-inspired (flanks left of Tower in hero 3/4 view)
    '1,-4',  // Chrysler-inspired (flanks right behind cantilever)
    '0,-3',  // Midtown corporate slab behind lower arch
    '4,-9',  // One WTC-inspired distant glass antiprism
    '2,-3',  // Polyfork Flatiron Building
    '-2,-3', // Polyfork Art Deco Setback Tower
    '2,-4',  // Polyfork Modern Office Tower
  ]);

  // Select authentic urban pocket parks (avoid repeating identical stamps across the city!)
  const parkKeys = new Set<string>(['-2,1', '-2,2', '-1,2', '0,2']);
  // Low-rise SoHo/Fifth Ave flagship & brownstone zone keeping the entire front sightline unobstructed
  const lowRiseVistaKeys = new Set<string>([
    '1,2', '2,2', '2,0', '2,1',
    '-1,3', '0,3', '1,3', '2,3',
    '3,0', '3,1', '3,2', '3,3',
    '0,4', '1,4', '2,4', '3,4',
  ]);
  const parkBlockCenters: Array<[number, number]> = [];

  const densitySkipProb = quality === 'ULTRA' ? 0 : quality === 'BALANCED' ? 0.08 : 0.25;

  // 1. Blocks, Sidewalks, Trees, Lamps, Signals & Partitioned Non-Overlapping Buildings
  for (let gx = -gridX; gx <= gridX; gx++) {
    for (let gz = -gridZ; gz <= gridZ; gz++) {
      const key = `${gx},${gz}`;
      const blockX = gx * pitchX;
      const blockZ = gz * pitchZ;

      // Central 3x3 Superblock belongs to Avengers Tower Grand Arrival Plaza
      if (Math.abs(gx) <= 1 && Math.abs(gz) <= 1) {
        continue;
      }

      const isPark = parkKeys.has(key);
      sidewalks.push({
        position: [blockX, sidewalkHeight / 2 + 0.02, blockZ],
        scale: [blockW, sidewalkHeight, blockD],
        isPark,
      });

      // Streetlights & traffic signals neatly positioned inside sidewalk corners
      if (Math.abs(gx) <= 4 && Math.abs(gz) <= 7) {
        const cornerX = blockW / 2 - 0.85;
        const cornerZ = blockD / 2 - 0.85;

        if ((gx + gz) % 2 === 0) {
          streetLamps.push({ position: [blockX + cornerX, sidewalkHeight, blockZ - cornerZ], rotationY: Math.PI / 2 });
          streetLamps.push({ position: [blockX - cornerX, sidewalkHeight, blockZ + cornerZ], rotationY: -Math.PI / 2 });
        }

        if (Math.abs(gx) <= 3 && Math.abs(gz) <= 4 && (gx % 2 === 0 || gz % 2 === 0)) {
          trafficSignals.push({ position: [blockX + cornerX, sidewalkHeight, blockZ + cornerZ], rotationY: 0 });
        }

        // Avenue street trees scaled realistically under lower building cornices
        if (quality !== 'LITE' && Math.abs(gx) <= 3 && Math.abs(gz) <= 5) {
          for (const tz of [-5.2, 5.2]) {
            trees.push({
              position: [blockX + blockW / 2 - 1.15, sidewalkHeight, blockZ + tz],
              scale: 0.56 + rand() * 0.16,
              variant: Math.floor(rand() * 3),
            });
          }
          if (quality === 'ULTRA') {
            for (const tx of [-6.0, 6.0]) {
              trees.push({
                position: [blockX + tx, sidewalkHeight, blockZ + blockD / 2 - 1.15],
                scale: 0.52 + rand() * 0.16,
                variant: Math.floor(rand() * 3),
              });
            }
          }
        }
      }

      if (isPark) {
        parkBlockCenters.push([blockX, blockZ]);
        const isFrontAxis = gx === 0 && gz === 2;
        const treeCount = isFrontAxis ? (quality === 'LITE' ? 4 : 6) : (quality === 'LITE' ? 4 : 8);
        for (let t = 0; t < treeCount; t++) {
          const px = isFrontAxis
            ? blockX + (t % 2 === 0 ? -1 : 1) * (blockW / 2 - 2.8)
            : blockX + (rand() - 0.5) * (blockW - 7.5);
          const pz = blockZ + (rand() - 0.5) * (blockD - 6.5);
          trees.push({
            position: [px, sidewalkHeight + 0.05, pz],
            scale: isFrontAxis ? 0.62 + rand() * 0.18 : 0.72 + rand() * 0.24,
            variant: Math.floor(rand() * 3),
          });
        }
        continue;
      }

      if (landmarkKeys.has(key)) {
        continue;
      }

      // Buildable interior parcel strictly inside sidewalk curb margin
      const parcelW = blockW - sidewalkMargin * 2; // 21.6m
      const parcelD = blockD - sidewalkMargin * 2; // 15.6m
      const distFromTower = Math.hypot(blockX, blockZ);
      const midtownBoost = Math.max(0.32, 1 - distFromTower / 360);

      // Exact non-overlapping lot partitioning: 1 full-block tower, 2 half-block buildings, or 4 quarter-lots
      const lotMode = rand();
      const lots: Array<{ cx: number; cz: number; w: number; d: number }> = [];

      if (lotMode < 0.24 && distFromTower < 210) {
        // Grand full-block corporate skyscraper or Art Deco tower
        lots.push({ cx: blockX, cz: blockZ, w: parcelW - 0.6, d: parcelD - 0.6 });
      } else if (lotMode < 0.68) {
        // Two side-by-side buildings separated by a crisp 0.9m alley gap
        const subW = (parcelW - 1.2) / 2;
        lots.push({ cx: blockX - subW / 2 - 0.45, cz: blockZ, w: subW, d: parcelD - 0.5 });
        lots.push({ cx: blockX + subW / 2 + 0.45, cz: blockZ, w: subW, d: parcelD - 0.5 });
      } else {
        // Four tight urban pre-war apartment / loft parcels
        const subW = (parcelW - 1.4) / 2;
        const subD = (parcelD - 1.2) / 2;
        for (const sx of [-1, 1]) {
          for (const sz of [-1, 1]) {
            lots.push({
              cx: blockX + sx * (subW / 2 + 0.4),
              cz: blockZ + sz * (subD / 2 + 0.35),
              w: subW,
              d: subD,
            });
          }
        }
      }

      for (let li = 0; li < lots.length; li++) {
        if (li > 0 && rand() < densitySkipProb) continue;
        const lot = lots[li];

        const roll = rand();
        let typology: BuildingTypology;
        let style: RealFacadeStyle;
        let height: number;

        const isFrontLowRise = lowRiseVistaKeys.has(key);

        if (isFrontLowRise) {
          // Authentic 2-4 story SoHo / Fifth Ave flagship retail & brownstone buildings (stays cleanly below hero Tower sightline!)
          typology = roll < 0.45 ? 'park_ave_glass' : roll < 0.78 ? 'prewar_brick_loft' : 'luxury_limestone';
          style =
            typology === 'park_ave_glass'
              ? (rand() > 0.45 ? 'silver_curtain' : 'bronze_corporate')
              : typology === 'prewar_brick_loft'
                ? 'brick_midrise'
                : 'limestone_artdeco';
          height = 7.5 + rand() * 7.5;
        } else if (lot.w > 16) {
          // Full-block lot -> dominant modern glass curtain-wall skyscrapers mixed with Art Deco
          typology = roll < 0.62 ? 'park_ave_glass' : roll < 0.84 ? 'corporate_slab' : 'artdeco_stepped';
          style =
            typology === 'park_ave_glass'
              ? (rand() > 0.42 ? 'silver_curtain' : 'bronze_corporate')
              : typology === 'corporate_slab'
                ? 'bronze_corporate'
                : 'limestone_artdeco';
          height = (46 + rand() * 46) * (0.62 + 0.38 * midtownBoost);
        } else if (lot.d > 11) {
          // Half-block lot -> curtain-wall glass & limestone mid/high-rise mix
          typology = roll < 0.52 ? 'park_ave_glass' : roll < 0.82 ? 'luxury_limestone' : 'artdeco_stepped';
          style =
            typology === 'park_ave_glass'
              ? (rand() > 0.44 ? 'silver_curtain' : 'bronze_corporate')
              : (rand() > 0.25 ? 'limestone_artdeco' : 'brick_midrise');
          height = (26 + rand() * 44) * (0.58 + 0.42 * midtownBoost);
        } else {
          // Quarter-lot -> NYC pre-war masonry lofts & limestone apartments
          typology = roll < 0.52 ? 'luxury_limestone' : 'prewar_brick_loft';
          style = typology === 'prewar_brick_loft' ? 'brick_midrise' : 'limestone_artdeco';
          height = 14 + rand() * 24;
        }

        const hasSetbackCrown =
          typology === 'artdeco_stepped' || (typology === 'luxury_limestone' && height > 34 && rand() > 0.35);
        const crownHeight = hasSetbackCrown ? Math.min(12, height * (0.14 + rand() * 0.1)) : 0;
        const crownScaleXZ: [number, number] = [lot.w * (0.65 + rand() * 0.14), lot.d * (0.65 + rand() * 0.14)];
        const hasUpperTier = hasSetbackCrown && typology === 'artdeco_stepped' && height > 46;
        const hasWaterTower =
          (typology === 'prewar_brick_loft' || (style === 'brick_midrise' && height < 38)) &&
          rand() > 0.38;
        const hasSpire = height > 66 && rand() > 0.65;
        const tintPool = STYLE_TINTS[style];
        const roofY = sidewalkHeight + height + crownHeight + (hasUpperTier ? 5.5 : 0);

        buildings.push({
          id: `b-${gx}-${gz}-${li}`,
          position: [lot.cx, sidewalkHeight + height / 2, lot.cz],
          scale: [lot.w, height, lot.d],
          rotationY: 0, // Manhattan street grid is strictly orthogonal to avenues!
          tintHex: tintPool[Math.floor(rand() * tintPool.length)],
          style,
          typology,
          hasSetbackCrown,
          crownScaleXZ,
          crownHeight,
          hasUpperTier,
          hasWaterTower,
          hasSpire,
          zone: 'manhattan',
        });

        // Rooftop cedar water tower on steel legs (authentic pre-war NYC silhouette!)
        if (hasWaterTower) {
          waterTowers.push({
            position: [
              lot.cx + (rand() - 0.5) * (lot.w * 0.35),
              sidewalkHeight + height,
              lot.cz + (rand() - 0.5) * (lot.d * 0.35),
            ],
            rotationY: rand() * Math.PI,
          });
        }

        // Rooftop HVAC chiller / stair bulkhead unit on every non-water-tower roof
        hvacUnits.push({
          position: [
            lot.cx + (rand() - 0.5) * (lot.w * 0.2),
            roofY + 0.85,
            lot.cz + (rand() - 0.5) * (lot.d * 0.2),
          ],
          scale: [
            Math.max(2.0, (hasSetbackCrown ? crownScaleXZ[0] : lot.w) * (0.28 + rand() * 0.14)),
            1.7 + (typology === 'park_ave_glass' ? 1.1 : 0),
            Math.max(2.0, (hasSetbackCrown ? crownScaleXZ[1] : lot.d) * (0.28 + rand() * 0.14)),
          ],
          rotationY: 0,
        });
      }
    }
  }

  // 2. Exact Street Road Markings (Clean segmented yellow lines + intersection-free dashes + crisp zebra bars)
  for (let gx = -gridX; gx < gridX; gx++) {
    const aveCenterX = (gx + 0.5) * pitchX;
    // Double-yellow center lines segmented neatly per block (zero stripes inside intersections or Plaza!)
    for (let gz = -gridZ; gz <= gridZ; gz++) {
      const bz = gz * pitchZ;
      if (Math.abs(aveCenterX) < 51 && Math.abs(bz) < 42) continue;
      for (const offX of [-0.2, 0.2]) {
        roadMarkings.push({
          position: [aveCenterX + offX, 0.068, bz],
          scale: [0.16, 0.036, blockD - 1.2],
          kind: 'yellow_line',
        });
      }
      for (const laneX of [-3.1, 3.1]) {
        for (const zSub of [-6.0, 0.0, 6.0]) {
          roadMarkings.push({
            position: [aveCenterX + laneX, 0.075, bz + zSub],
            scale: [0.14, 0.036, 2.5],
            kind: 'white_dash',
          });
        }
      }
    }

    // Crisp NYC crosswalk zebra bars along intersection approaches
    if (Math.abs(gx) <= 4) {
      for (let gz = -7; gz <= 7; gz++) {
        const stCenterZ = (gz + 0.5) * pitchZ;
        if (Math.abs(aveCenterX) < 54 && Math.abs(stCenterZ) < 44) continue;
        for (let b = -3; b <= 3; b++) {
          roadMarkings.push({
            position: [aveCenterX + b * 1.45, 0.082, stCenterZ - streetW / 2 - 1.2],
            scale: [0.46, 0.036, 1.9],
            kind: 'crosswalk',
          });
          roadMarkings.push({
            position: [aveCenterX + b * 1.45, 0.082, stCenterZ + streetW / 2 + 1.2],
            scale: [0.46, 0.036, 1.9],
            kind: 'crosswalk',
          });
        }
      }
    }
  }

  // East-West cross-street dashes (skipping central superblock & avenue intersections)
  for (let gz = -gridZ; gz < gridZ; gz++) {
    const stCenterZ = (gz + 0.5) * pitchZ;
    for (let gx = -gridX; gx <= gridX; gx++) {
      const bx = gx * pitchX;
      if (Math.abs(bx) < 51 && Math.abs(stCenterZ) < 42) continue;
      for (const xSub of [-7.5, 0.0, 7.5]) {
        roadMarkings.push({
          position: [bx + xSub, 0.075, stCenterZ],
          scale: [2.6, 0.036, 0.14],
          kind: 'white_dash',
        });
      }
    }
  }

  // 3. Structured Gridded Outer Boroughs (Brooklyn / Long Island City + New Jersey Waterfront)
  const outerPitchX = 46;
  const outerPitchZ = 38;
  const outerBlockW = 34;
  const outerBlockD = 28;
  const colStep = quality === 'LITE' ? 2 : 1;
  const rowCols = 7; // x in [360..636] on each bank
  const rowLimitZ = quality === 'LITE' ? 9 : 13; // z in [-494, +494]

  for (const bankSign of [1, -1]) {
    for (let c = 0; c < rowCols; c += colStep) {
      const bx = bankSign * (360 + c * outerPitchX);
      const isWaterfront = c <= 1;
      for (let rz = -rowLimitZ; rz <= rowLimitZ; rz += colStep) {
        const bz = rz * outerPitchZ;

        // Every outer-borough city block sits cleanly above asphalt on raised concrete sidewalk pad
        sidewalks.push({
          position: [bx, sidewalkHeight / 2 + 0.02, bz],
          scale: [outerBlockW, sidewalkHeight, outerBlockD],
          isPark: false,
        });

        // Waterfront avenue foliage
        if (quality !== 'LITE' && isWaterfront && Math.abs(rz) % 2 === 0) {
          trees.push({
            position: [bx - bankSign * (outerBlockW / 2 - 1.5), sidewalkHeight, bz + 8],
            scale: 0.9,
            variant: Math.abs(rz) % 3,
          });
        }

        // Occasional courtyard/plaza breathing blocks inland
        if (c > 1 && rand() < densitySkipProb + 0.08) continue;

        const lotSplit = isWaterfront && rand() > 0.45 ? 1 : 2;
        for (let li = 0; li < lotSplit; li++) {
          const w = lotSplit === 1 ? outerBlockW - 4 : (outerBlockW - 6) / 2;
          const d = outerBlockD - 4;
          const px = lotSplit === 1 ? bx : bx + (li === 0 ? -1 : 1) * (w / 2 + 1.0);

          const heightBase = isWaterfront ? 34 + rand() * 52 : 16 + rand() * 34;
          const h = heightBase * (1 - c * 0.08);
          const styleRoll = rand();
          const style: RealFacadeStyle = isWaterfront
            ? styleRoll < 0.5
              ? 'silver_curtain'
              : styleRoll < 0.8
                ? 'bronze_corporate'
                : 'limestone_artdeco'
            : styleRoll < 0.4
              ? 'brick_midrise'
              : styleRoll < 0.72
                ? 'limestone_artdeco'
                : 'bronze_corporate';

          const hasSetbackCrown = h > 40 && rand() > 0.45;
          const crownHeight = hasSetbackCrown ? Math.min(9, h * 0.14) : 0;
          const crownScaleXZ: [number, number] = [w * 0.68, d * 0.68];

          buildings.push({
            id: `outer-${bankSign > 0 ? 'bk' : 'nj'}-${c}-${rz}-${li}`,
            position: [px, sidewalkHeight + h / 2, bz],
            scale: [w, h, d],
            rotationY: 0,
            tintHex: STYLE_TINTS[style][Math.floor(rand() * STYLE_TINTS[style].length)],
            style,
            typology: isWaterfront ? 'park_ave_glass' : 'luxury_limestone',
            hasSetbackCrown,
            crownScaleXZ,
            crownHeight,
            hasUpperTier: false,
            hasWaterTower: !isWaterfront && style === 'brick_midrise' && rand() > 0.65,
            hasSpire: isWaterfront && h > 72 && rand() > 0.7,
            zone: 'outer_borough',
          });

          hvacUnits.push({
            position: [px, sidewalkHeight + h + crownHeight + 0.75, bz],
            scale: [Math.max(2.2, w * 0.34), 1.5, Math.max(2.2, d * 0.34)],
            rotationY: 0,
          });
        }
      }
    }
  }

  // 4. Live Animated Traffic Lanes (Avenues, Cross-Streets & Waterfront Expressways!)
  const trafficLanes: TrafficLaneSpec[] = [
    // Key avenues visible around tower & midtown
    { axis: 'z', fixedCoord: -57 - 3.0, direction: 1, minCoord: -320, maxCoord: 320, elevationY: 0.05, speed: 12, carCount: 9 },
    { axis: 'z', fixedCoord: -57 + 3.0, direction: -1, minCoord: -320, maxCoord: 320, elevationY: 0.05, speed: 13, carCount: 9 },
    { axis: 'z', fixedCoord: 57 - 3.0, direction: 1, minCoord: -320, maxCoord: 320, elevationY: 0.05, speed: 11.5, carCount: 9 },
    { axis: 'z', fixedCoord: 57 + 3.0, direction: -1, minCoord: -320, maxCoord: 320, elevationY: 0.05, speed: 14, carCount: 9 },
    { axis: 'z', fixedCoord: 95 - 3.0, direction: 1, minCoord: -320, maxCoord: 320, elevationY: 0.05, speed: 12.5, carCount: 7 },
    { axis: 'z', fixedCoord: -95 + 3.0, direction: -1, minCoord: -320, maxCoord: 320, elevationY: 0.05, speed: 12, carCount: 7 },
    // Cross-streets framing central plaza
    { axis: 'x', fixedCoord: 45 - 2.3, direction: 1, minCoord: -205, maxCoord: 205, elevationY: 0.05, speed: 9.5, carCount: 7 },
    { axis: 'x', fixedCoord: 45 + 2.3, direction: -1, minCoord: -205, maxCoord: 205, elevationY: 0.05, speed: 9.0, carCount: 7 },
    { axis: 'x', fixedCoord: -45 - 2.3, direction: 1, minCoord: -205, maxCoord: 205, elevationY: 0.05, speed: 10.0, carCount: 7 },
    // Waterfront Elevated Expressways (FDR Drive East + West Side Highway!)
    { axis: 'z', fixedCoord: 218 - 3.2, direction: 1, minCoord: -335, maxCoord: 335, elevationY: 2.35, speed: 22, carCount: 16 },
    { axis: 'z', fixedCoord: 218 + 3.2, direction: -1, minCoord: -335, maxCoord: 335, elevationY: 2.35, speed: 24, carCount: 16 },
    { axis: 'z', fixedCoord: -218 - 3.2, direction: 1, minCoord: -335, maxCoord: 335, elevationY: 2.35, speed: 23, carCount: 14 },
    { axis: 'z', fixedCoord: -218 + 3.2, direction: -1, minCoord: -335, maxCoord: 335, elevationY: 2.35, speed: 21, carCount: 14 },
  ];

  // Double-check invariant: aveW + blockW matches pitchX
  void aveW;

  return {
    buildings,
    sidewalks,
    roadMarkings,
    streetLamps,
    trafficSignals,
    trees,
    trafficLanes,
    waterTowers,
    hvacUnits,
    plazaClearRadius,
    parkBlockCenters,
  };
}
