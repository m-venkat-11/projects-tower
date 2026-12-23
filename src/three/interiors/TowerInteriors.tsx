import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { getTowerExplodeFloorShiftY } from '../../data/defaultPortfolio';
import { LIGHTING_THEMES } from '../../themes/tokens';
import { useWorldStore } from '../../store/useWorldStore';
import type { PortfolioProject } from '../../types/worldport';
import {
  createAcousticSlatWallPBR,
  createContactShadowTexture,
  createTravertineFloorPBR,
  createWarmOakPlankPBR,
} from '../../utils/archvizTextures';
import {
  createDisplayCardTexture,
  createIdentityWallTexture,
  createProjectPlaqueTexture,
} from '../../utils/interiorDisplays';
import { getProjectsOnFloorPage } from '../../utils/projectLayout';

function ErgonomicChair({
  position,
  rotationY = 0,
}: {
  position: [number, number, number];
  rotationY?: number;
}) {
  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      {[0, 1, 2, 3, 4].map((i) => {
        const a = (i / 5) * Math.PI * 2;
        return (
          <mesh key={i} position={[Math.cos(a) * 0.16, 0.04, Math.sin(a) * 0.16]} rotation={[0, -a, 0]}>
            <boxGeometry args={[0.32, 0.04, 0.045]} />
            <meshStandardMaterial color="#a8b3c2" metalness={0.9} roughness={0.2} />
          </mesh>
        );
      })}
      <mesh position={[0, 0.24, 0]}>
        <cylinderGeometry args={[0.035, 0.045, 0.36, 8]} />
        <meshStandardMaterial color="#94a3b8" metalness={0.9} roughness={0.2} />
      </mesh>
      <mesh position={[0, 0.44, 0]}>
        <boxGeometry args={[0.48, 0.08, 0.46]} />
        <meshStandardMaterial color="#232b36" roughness={0.48} />
      </mesh>
      {[-0.26, 0.26].map((ax) => (
        <mesh key={ax} position={[ax, 0.56, 0]}>
          <boxGeometry args={[0.04, 0.04, 0.32]} />
          <meshStandardMaterial color="#64748b" metalness={0.85} roughness={0.25} />
        </mesh>
      ))}
      <mesh position={[0, 0.72, -0.2]} rotation={[-0.14, 0, 0]}>
        <boxGeometry args={[0.45, 0.52, 0.07]} />
        <meshStandardMaterial color="#2a3342" roughness={0.48} />
      </mesh>
    </group>
  );
}

/**
 * Cognac saddle-leather designer armchair inspired by the Avengers Tower lounge aesthetic.
 */
function LoungeArmchair({
  position,
  rotationY = 0,
}: {
  position: [number, number, number];
  rotationY?: number;
}) {
  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      {/* Dark bronze sled leg frame */}
      {[-0.36, 0.36].map((lx) => (
        <mesh key={lx} position={[lx, 0.19, 0]}>
          <boxGeometry args={[0.045, 0.38, 0.68]} />
          <meshStandardMaterial color="#374151" metalness={0.85} roughness={0.26} />
        </mesh>
      ))}
      {/* Sculpted cognac leather seat & reclined backrest */}
      <mesh position={[0, 0.41, 0.02]}>
        <boxGeometry args={[0.78, 0.14, 0.74]} />
        <meshStandardMaterial color="#9e4b28" roughness={0.56} />
      </mesh>
      <mesh position={[0, 0.68, -0.3]} rotation={[-0.22, 0, 0]}>
        <boxGeometry args={[0.76, 0.54, 0.14]} />
        <meshStandardMaterial color="#8f4222" roughness={0.58} />
      </mesh>
      {[-0.41, 0.41].map((ax) => (
        <mesh key={ax} position={[ax, 0.56, -0.02]}>
          <boxGeometry args={[0.08, 0.24, 0.66]} />
          <meshStandardMaterial color="#823b1e" roughness={0.58} />
        </mesh>
      ))}
    </group>
  );
}

function DesignerSofa({
  position,
  rotationY = 0,
  width = 2.9,
}: {
  position: [number, number, number];
  rotationY?: number;
  width?: number;
}) {
  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      <mesh position={[0, 0.07, 0]}>
        <boxGeometry args={[width - 0.16, 0.14, 0.88]} />
        <meshStandardMaterial color="#586375" metalness={0.82} roughness={0.28} />
      </mesh>
      <mesh position={[0, 0.29, 0]}>
        <boxGeometry args={[width, 0.3, 1.04]} />
        <meshStandardMaterial color="#3c4452" roughness={0.78} />
      </mesh>
      <mesh position={[0, 0.59, -0.4]}>
        <boxGeometry args={[width, 0.46, 0.22]} />
        <meshStandardMaterial color="#454e5e" roughness={0.76} />
      </mesh>
      {[-width / 2 + 0.12, width / 2 - 0.12].map((ax) => (
        <mesh key={ax} position={[ax, 0.45, 0]}>
          <boxGeometry args={[0.24, 0.38, 1.04]} />
          <meshStandardMaterial color="#454e5e" roughness={0.76} />
        </mesh>
      ))}
      {[-width / 2 + 0.46, width / 2 - 0.46].map((px) => (
        <mesh key={`pil-${px}`} position={[px, 0.55, -0.22]} rotation={[0.18, px > 0 ? -0.25 : 0.25, 0]}>
          <boxGeometry args={[0.38, 0.32, 0.1]} />
          <meshStandardMaterial color="#9e5a38" roughness={0.82} />
        </mesh>
      ))}
    </group>
  );
}

function IndoorPlanterTree({ position, scale = 1 }: { position: [number, number, number]; scale?: number }) {
  return (
    <group position={position} scale={scale}>
      <mesh position={[0, 0.34, 0]}>
        <cylinderGeometry args={[0.42, 0.32, 0.68, 12]} />
        <meshStandardMaterial color="#a8a298" roughness={0.72} />
      </mesh>
      <mesh position={[0, 0.67, 0]}>
        <cylinderGeometry args={[0.38, 0.38, 0.04, 12]} />
        <meshStandardMaterial color="#3b2f26" roughness={0.92} />
      </mesh>
      <mesh position={[0, 1.2, 0]}>
        <cylinderGeometry args={[0.04, 0.07, 1.1, 6]} />
        <meshStandardMaterial color="#594534" roughness={0.9} />
      </mesh>
      <mesh position={[0, 1.95, 0]}>
        <icosahedronGeometry args={[0.62, 1]} />
        <meshStandardMaterial color="#386135" roughness={0.84} />
      </mesh>
      <mesh position={[0.28, 1.72, 0.18]}>
        <icosahedronGeometry args={[0.42, 1]} />
        <meshStandardMaterial color="#44733d" roughness={0.84} />
      </mesh>
    </group>
  );
}

/**
 * Tailored low-profile woven architectural rug with contrasting mitered trim band.
 */
function AreaRug({
  position,
  width = 6.2,
  depth = 3.8,
  color = '#242d3b',
  borderColor = '#8d7453',
  rotationY = 0,
}: {
  position: [number, number, number];
  width?: number;
  depth?: number;
  color?: string;
  borderColor?: string;
  rotationY?: number;
}) {
  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      <mesh receiveShadow>
        <boxGeometry args={[width, 0.014, depth]} />
        <meshStandardMaterial color={borderColor} roughness={0.9} metalness={0.04} />
      </mesh>
      <mesh position={[0, 0.004, 0]} receiveShadow>
        <boxGeometry args={[width - 0.36, 0.012, depth - 0.36]} />
        <meshStandardMaterial color={color} roughness={0.94} metalness={0.02} />
      </mesh>
    </group>
  );
}

/**
 * Sculpted brushed-brass cantilevered floor lamp with warm linen drum shade.
 */
function BrassArcFloorLamp({
  position,
  rotationY = 0,
  shadeColor = '#f5ecd9',
}: {
  position: [number, number, number];
  rotationY?: number;
  shadeColor?: string;
}) {
  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      <mesh position={[0, 0.03, 0]}>
        <cylinderGeometry args={[0.28, 0.3, 0.06, 16]} />
        <meshStandardMaterial color="#272e3a" roughness={0.35} metalness={0.6} />
      </mesh>
      <mesh position={[0, 1.15, 0]}>
        <cylinderGeometry args={[0.024, 0.028, 2.25, 8]} />
        <meshStandardMaterial color="#c9a56b" metalness={0.86} roughness={0.26} />
      </mesh>
      <mesh position={[0.36, 2.28, 0]} rotation={[0, 0, Math.PI / 2 - 0.14]}>
        <cylinderGeometry args={[0.02, 0.02, 0.78, 8]} />
        <meshStandardMaterial color="#c9a56b" metalness={0.86} roughness={0.26} />
      </mesh>
      <mesh position={[0.7, 2.18, 0]}>
        <cylinderGeometry args={[0.24, 0.3, 0.32, 16, 1, true]} />
        <meshStandardMaterial
          color={shadeColor}
          emissive="#ffdca6"
          emissiveIntensity={0.48}
          roughness={0.78}
          side={THREE.DoubleSide}
        />
      </mesh>
      <mesh position={[0.7, 2.15, 0]}>
        <sphereGeometry args={[0.08, 8, 8]} />
        <meshBasicMaterial color="#fff3d6" />
      </mesh>
    </group>
  );
}

/**
 * Miniature anodized gallery track spotlight mounted cleanly along an overhead rail ring.
 */
function GallerySpotBarrel({
  position,
  rotationY = 0,
}: {
  position: [number, number, number];
  rotationY?: number;
}) {
  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      <mesh position={[0, -0.09, 0]}>
        <boxGeometry args={[0.07, 0.14, 0.07]} />
        <meshStandardMaterial color="#334155" metalness={0.85} roughness={0.28} />
      </mesh>
      <mesh position={[0, -0.22, 0.07]} rotation={[0.52, 0, 0]}>
        <cylinderGeometry args={[0.085, 0.095, 0.24, 10]} />
        <meshStandardMaterial color="#1e293b" metalness={0.84} roughness={0.26} />
      </mesh>
      <mesh position={[0, -0.32, 0.13]} rotation={[0.52, 0, 0]}>
        <cylinderGeometry args={[0.068, 0.068, 0.02, 10]} />
        <meshBasicMaterial color="#fef08a" />
      </mesh>
    </group>
  );
}

/**
 * Suspended architectural rectangular LED luminaire chandelier matching the Stark penthouse ceiling frame.
 */
function RectangularPendantChandelier({
  position,
  width = 5.4,
  depth = 3.2,
  dropY = 1.6,
}: {
  position: [number, number, number];
  width?: number;
  depth?: number;
  dropY?: number;
}) {
  return (
    <group position={position}>
      {[
        [-width / 2, -depth / 2],
        [width / 2, -depth / 2],
        [-width / 2, depth / 2],
        [width / 2, depth / 2],
      ].map(([cx, cz], idx) => (
        <mesh key={idx} position={[cx, dropY / 2, cz]}>
          <cylinderGeometry args={[0.02, 0.02, dropY, 6]} />
          <meshStandardMaterial color="#94a3b8" metalness={0.9} roughness={0.2} />
        </mesh>
      ))}
      {[-depth / 2, depth / 2].map((bz, idx) => (
        <group key={`xbar-${idx}`} position={[0, 0, bz]}>
          <mesh>
            <boxGeometry args={[width, 0.12, 0.16]} />
            <meshStandardMaterial color="#475569" metalness={0.88} roughness={0.22} />
          </mesh>
          <mesh position={[0, -0.05, 0]}>
            <boxGeometry args={[width - 0.12, 0.03, 0.1]} />
            <meshStandardMaterial color="#fff3dc" emissive="#ffe5b8" emissiveIntensity={0.75} />
          </mesh>
        </group>
      ))}
      {[-width / 2, width / 2].map((bx, idx) => (
        <group key={`zbar-${idx}`} position={[bx, 0, 0]}>
          <mesh>
            <boxGeometry args={[0.16, 0.12, depth]} />
            <meshStandardMaterial color="#475569" metalness={0.88} roughness={0.22} />
          </mesh>
          <mesh position={[0, -0.05, 0]}>
            <boxGeometry args={[0.1, 0.03, depth - 0.12]} />
            <meshStandardMaterial color="#fff3dc" emissive="#ffe5b8" emissiveIntensity={0.75} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

/**
 * Curved rear-crescent interior wall shell with walnut wainscot, fluted pilasters, and cove LED trim.
 * Open strictly toward the front-right camera sector (+X, +Z) so cutaway visibility stays 100% clear!
 */
function InteriorRoomShell({
  radius,
  wallHeight = 5.4,
  coveColor = '#fff0d9',
  pilasterCount = 5,
  slatMap,
}: {
  radius: number;
  wallHeight?: number;
  coveColor?: string;
  pilasterCount?: number;
  slatMap?: { map: THREE.CanvasTexture; roughnessMap: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture };
}) {
  const thetaStart = Math.PI * 0.88;
  const thetaLength = Math.PI * 0.78;

  const pilasters = useMemo(() => {
    const list: Array<{ x: number; z: number; rotY: number }> = [];
    for (let i = 0; i < pilasterCount; i++) {
      const t = pilasterCount === 1 ? 0.5 : i / (pilasterCount - 1);
      const a = thetaStart + 0.12 + t * (thetaLength - 0.24);
      list.push({
        x: Math.sin(a) * (radius - 0.16),
        z: Math.cos(a) * (radius - 0.16),
        rotY: a,
      });
    }
    return list;
  }, [pilasterCount, radius]);

  return (
    <group>
      {/* Architectural Warm Satin Plaster Upper Acoustic Shell */}
      <mesh position={[0, wallHeight / 2 + 0.08, 0]}>
        <cylinderGeometry args={[radius, radius, wallHeight, 44, 1, true, thetaStart, thetaLength]} />
        <meshStandardMaterial color="#d8d2c7" roughness={0.62} metalness={0.06} side={THREE.BackSide} />
      </mesh>
      {/* Vertical Walnut Acoustic Slat Feature Wainscoting (Apple Park / Museum Grade Finish) */}
      <mesh position={[0, 1.38, 0]}>
        <cylinderGeometry args={[radius - 0.05, radius - 0.05, 2.56, 44, 1, true, thetaStart, thetaLength]} />
        <meshStandardMaterial
          map={slatMap?.map}
          roughnessMap={slatMap?.roughnessMap}
          bumpMap={slatMap?.bumpMap}
          bumpScale={0.06}
          color={slatMap ? '#ffffff' : '#6e4b32'}
          roughness={0.68}
          metalness={0.08}
          side={THREE.BackSide}
        />
      </mesh>
      {/* Recessed Brushed Champagne-Titanium Baseboard Skirting */}
      <mesh position={[0, 0.16, 0]}>
        <cylinderGeometry args={[radius - 0.07, radius - 0.07, 0.14, 44, 1, true, thetaStart, thetaLength]} />
        <meshStandardMaterial color="#b9bec6" metalness={0.78} roughness={0.28} side={THREE.BackSide} />
      </mesh>
      {/* Brushed Champagne Cornice & Warm Continuous Architectural Cove Light */}
      <mesh position={[0, wallHeight + 0.06, 0]}>
        <cylinderGeometry args={[radius - 0.06, radius - 0.06, 0.2, 44, 1, true, thetaStart, thetaLength]} />
        <meshStandardMaterial color="#c4c9d1" metalness={0.82} roughness={0.24} side={THREE.BackSide} />
      </mesh>
      <mesh position={[0, wallHeight - 0.06, 0]}>
        <cylinderGeometry args={[radius - 0.09, radius - 0.09, 0.09, 44, 1, true, thetaStart, thetaLength]} />
        <meshStandardMaterial color="#fff7ea" emissive={coveColor} emissiveIntensity={0.88} side={THREE.BackSide} />
      </mesh>
      {/* Coffered Overhead Ceiling Canopy Perimeter Band */}
      <mesh position={[0, wallHeight + 0.16, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <ringGeometry args={[radius * 0.56, radius - 0.04, 48]} />
        <meshStandardMaterial color="#e4dfd6" roughness={0.72} metalness={0.05} side={THREE.DoubleSide} />
      </mesh>
      {/* Brushed Champagne Pilaster Ribs */}
      {pilasters.map((p, idx) => (
        <mesh key={idx} position={[p.x, wallHeight / 2 + 0.08, p.z]} rotation={[0, p.rotY, 0]} castShadow>
          <boxGeometry args={[0.24, wallHeight, 0.3]} />
          <meshStandardMaterial color="#b8bec8" metalness={0.78} roughness={0.26} />
        </mesh>
      ))}
      {/* Subtle Brushed Brass Floor Perimeter Reveal Ring */}
      <mesh position={[0, 0.116, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[radius - 0.56, radius - 0.45, 56]} />
        <meshStandardMaterial color="#a88b5e" metalness={0.78} roughness={0.32} />
      </mesh>
    </group>
  );
}

/**
 * Framed brushed-steel portal surrounding the elevator cabin reveal without obstructing the glass shaft.
 */
function ElevatorVestibuleFrame({ floorY = 0.08, xPos = -4.38 }: { floorY?: number; xPos?: number }) {
  return (
    <group position={[xPos, floorY, 0]}>
      {[-1.24, 1.24].map((pz) => (
        <mesh key={pz} position={[0, 1.85, pz]} castShadow>
          <boxGeometry args={[0.28, 3.7, 0.18]} />
          <meshStandardMaterial color="#64748b" metalness={0.86} roughness={0.24} />
        </mesh>
      ))}
      <mesh position={[0, 3.72, 0]}>
        <boxGeometry args={[0.32, 0.22, 2.68]} />
        <meshStandardMaterial color="#475569" metalness={0.88} roughness={0.22} />
      </mesh>
      <mesh position={[0.16, 3.64, 0]}>
        <boxGeometry args={[0.04, 0.06, 2.3]} />
        <meshStandardMaterial color="#7dd3fc" emissive="#38bdf8" emissiveIntensity={0.65} />
      </mesh>
    </group>
  );
}

/**
 * Architectural museum pedestals and inward-facing backlit stanchion plaques for project bays
 * situated inside any floor of the tower. Never leaks plaques outdoors in city overview.
 */
function FloorProjectStations({
  floorIndex,
  groupOffsetX = 0,
  floorBaseY,
  projects,
  plaques,
  revealFloorProjects,
  inspectProject,
  contactShadowTex,
  activePage = 0,
}: {
  floorIndex: number;
  groupOffsetX?: number;
  floorBaseY: number;
  projects: PortfolioProject[];
  plaques: THREE.CanvasTexture[];
  revealFloorProjects: boolean;
  inspectProject: (id: string) => void;
  contactShadowTex: THREE.CanvasTexture;
  activePage?: number;
}) {
  const pageProjects = getProjectsOnFloorPage(projects, floorIndex, activePage);
  return (
    <>
      {pageProjects.map((proj) => {
        const globalIdx = projects.findIndex((p) => p.id === proj.id);
        const [wx, wy, wz] = proj.anchorPosition;
        const lx = wx - groupOffsetX;
        const topY = wy - floorBaseY;
        const pedestalHeight = 0.62;
        const pedestalCenterY = topY - pedestalHeight * 0.5;
        const facingAngle = proj.anchorRotationY ?? Math.PI / 2;
        const plaqueTex = plaques[globalIdx];

        return (
          <group
            key={proj.id}
            position={[lx, pedestalCenterY, wz]}
            onClick={(e) => {
              if (!revealFloorProjects || e.delta > 5) return;
              e.stopPropagation();
              inspectProject(proj.id);
            }}
          >
            {/* Baked soft radial ambient occlusion contact shadow grounding pedestal flush to travertine */}
            <mesh position={[0, -pedestalHeight * 0.5 + 0.008, 0]} rotation={[-Math.PI / 2, 0, 0]}>
              <planeGeometry args={[2.95, 2.95]} />
              <meshBasicMaterial map={contactShadowTex} transparent opacity={0.72} depthWrite={false} />
            </mesh>
            {/* Honed Travertine Museum Plinth Body */}
            <mesh castShadow receiveShadow>
              <cylinderGeometry args={[0.92, 0.99, pedestalHeight, 36]} />
              <meshStandardMaterial color="#e6e1d9" metalness={0.08} roughness={0.34} />
            </mesh>
            {/* Recessed Brushed Champagne Shadow-Gap Kickplate */}
            <mesh position={[0, -pedestalHeight * 0.5 + 0.035, 0]}>
              <cylinderGeometry args={[0.92, 0.92, 0.07, 36]} />
              <meshStandardMaterial color="#7e8590" metalness={0.82} roughness={0.28} />
            </mesh>
            {/* Satin Ceramic Display Deck + Subtle Trim Halo */}
            <mesh position={[0, pedestalHeight * 0.5 - 0.025, 0]}>
              <cylinderGeometry args={[0.89, 0.93, 0.05, 36]} />
              <meshStandardMaterial color="#f5f2ed" metalness={0.14} roughness={0.2} />
            </mesh>
            <mesh position={[0, pedestalHeight * 0.5 + 0.004, 0]} rotation={[-Math.PI / 2, 0, 0]}>
              <ringGeometry args={[0.89, 0.94, 40]} />
              <meshBasicMaterial color={revealFloorProjects ? '#38bdf8' : '#94a3b8'} />
            </mesh>

            {revealFloorProjects && plaqueTex && (
              <group
                position={[Math.sin(facingAngle) * 1.02, -0.02, Math.cos(facingAngle) * 1.02]}
                rotation={[0, facingAngle, 0]}
                onClick={(e) => {
                  if (e.delta > 5) return;
                  e.stopPropagation();
                  inspectProject(proj.id);
                }}
              >
                <mesh position={[0, 0, 0.015]} rotation={[-0.44, 0, 0]}>
                  <boxGeometry args={[1.02, 0.36, 0.035]} />
                  <meshStandardMaterial color="#273242" metalness={0.82} roughness={0.24} />
                </mesh>
                <mesh position={[0, 0, 0.038]} rotation={[-0.44, 0, 0]}>
                  <planeGeometry args={[0.96, 0.31]} />
                  <meshStandardMaterial
                    map={plaqueTex}
                    emissive="#ffffff"
                    emissiveMap={plaqueTex}
                    emissiveIntensity={0.42}
                  />
                </mesh>
              </group>
            )}
          </group>
        );
      })}
    </>
  );
}

export function TowerInteriors() {
  const experienceState = useWorldStore((s) => s.experienceState);
  const selectedFloorIndex = useWorldStore((s) => s.selectedFloorIndex);
  const selectedProjectId = useWorldStore((s) => s.selectedProjectId);
  const towerCutaway = useWorldStore((s) => s.towerCutaway);
  const towerExplodedState = useWorldStore((s) => s.towerExplodedState);
  const settings = useWorldStore((s) => s.settings);
  const profile = useWorldStore((s) => s.profile);
  const projects = useWorldStore((s) => s.projects);
  const selectFloor = useWorldStore((s) => s.selectFloor);
  const inspectProject = useWorldStore((s) => s.inspectProject);

  // Never expose project details/plaques outside the tower during intro or city exterior views
  const isInsideTowerView =
    experienceState !== 'loading' &&
    experienceState !== 'intro' &&
    experienceState !== 'city';

  const isFloorRevealed = (idx: number) =>
    isInsideTowerView &&
    (selectedFloorIndex === idx ||
      towerCutaway ||
      towerExplodedState !== 'idle' ||
      (selectedProjectId !== null && projects.some((p) => p.id === selectedProjectId && p.floorIndex === idx)));

  const floorPageByIndex = useWorldStore((s) => s.floorPageByIndex);
  const theme = LIGHTING_THEMES[settings.timeOfDay];
  const nightBoost = settings.timeOfDay === 'twilight' ? 2.45 : settings.timeOfDay === 'golden_hour' ? 1.38 : 1.05;

  const travertinePbr = useMemo(() => createTravertineFloorPBR(4, 4), []);
  const oakPbr = useMemo(() => createWarmOakPlankPBR(3, 3), []);
  const slatPbr = useMemo(() => createAcousticSlatWallPBR(7, 1), []);
  const contactShadowTex = useMemo(() => createContactShadowTexture(), []);
  const woodTex = oakPbr.map;

  const displayTextures = useMemo(() => {
    const identity = createIdentityWallTexture(profile.name, profile.role, profile.location);
    const domainSource =
      profile.education.length > 0
        ? profile.education.map((deg, idx) =>
            createDisplayCardTexture({
              eyebrow: idx === 0 ? 'Background' : 'Academic Track',
              title: deg.split('—')[0]?.trim() ?? 'Education',
              lines: [deg.split('—')[1]?.trim() ?? '', profile.location],
              accentHex: '#7dd3fc',
            })
          )
        : profile.skills.slice(0, 2).map((grp, idx) =>
            createDisplayCardTexture({
              eyebrow: idx === 0 ? 'Focus Area I' : 'Focus Area II',
              title: grp.group,
              lines: grp.items,
              accentHex: '#7dd3fc',
            })
          );
    const galleryHeader = createDisplayCardTexture({
      eyebrow: 'F1–F4 · Project Galleries',
      title: `${projects.length} Interactive 3D Projects`,
      lines: [
        'F1 Mobile & Healthcare · F2 AI & Commerce',
        'F3 Dev Labs · F4 Interactive Web & 3D',
      ],
      accentHex: '#38bdf8',
    });
    const projectPlaques = projects.map((proj, idx) =>
      createProjectPlaqueTexture(idx, proj.name, proj.categoryLabel?.split('|')[0]?.trim() ?? proj.category)
    );
    const skills = profile.skills.map((grp) =>
      createDisplayCardTexture({
        eyebrow: 'Project Gallery Domain',
        title: grp.group,
        lines: grp.items,
        accentHex: '#60a5fa',
      })
    );
    const f3Projects = projects.filter((p) => p.floorIndex === 3);
    const achievements = (f3Projects.length > 0 ? f3Projects : projects.slice(0, 2)).map((proj, idx) =>
      createDisplayCardTexture({
        eyebrow: `Gallery F3 · Lab ${String(idx + 1).padStart(2, '0')}`,
        title: proj.name.slice(0, 24),
        lines: [proj.categoryLabel ?? proj.category, ...((proj.features ?? []).slice(0, 2))],
        accentHex: '#fbbf24',
      })
    );
    const f4Projects = projects.filter((p) => p.floorIndex === 4).slice(0, 3);
    const experience = (f4Projects.length > 0 ? f4Projects : projects.slice(0, 3)).map((proj, idx) =>
      createDisplayCardTexture({
        eyebrow: `Gallery F4 · Bay ${String(idx + 1).padStart(2, '0')}`,
        title: proj.name.slice(0, 24),
        lines: [proj.categoryLabel ?? proj.category, ...((proj.features ?? []).slice(0, 2))],
        accentHex: '#34d399',
      })
    );
    const contactHub = createDisplayCardTexture({
      eyebrow: `${profile.name} · Penthouse Hub`,
      title: 'Direct Contact & Links',
      lines: [
        profile.contact.email,
        'GitHub · github.com/m-venkat-11',
        "Venkat's Digital Room",
      ],
      accentHex: '#7dd3fc',
    });

    return {
      identity,
      education: domainSource,
      galleryHeader,
      projectPlaques,
      skills,
      achievements,
      experience,
      contactHub,
    };
  }, [profile, projects]);

  useEffect(() => {
    return () => {
      travertinePbr.dispose();
      oakPbr.dispose();
      slatPbr.dispose();
      contactShadowTex.dispose();
      displayTextures.identity.dispose();
      displayTextures.education.forEach((t) => t.dispose());
      displayTextures.galleryHeader.dispose();
      displayTextures.projectPlaques.forEach((t) => t.dispose());
      displayTextures.skills.forEach((t) => t.dispose());
      displayTextures.achievements.forEach((t) => t.dispose());
      displayTextures.experience.forEach((t) => t.dispose());
      displayTextures.contactHub.dispose();
    };
  }, [contactShadowTex, displayTextures, oakPbr, slatPbr, travertinePbr]);

  // Animated panoramic glass elevator aligned flush to each oak deck surface
  const floorSurfaceYs = [2.88, 17.08, 33.04, 48.04, 63.04, 75.3];
  const elevatorRef = useRef<THREE.Group>(null!);
  const targetElevatorY =
    selectedFloorIndex !== null
      ? (floorSurfaceYs[selectedFloorIndex] ?? 2.88) + 1.8
      : 2.88 + 1.8;

  useFrame((_, delta) => {
    if (!elevatorRef.current) return;
    const explodeShift =
      towerExplodedState === 'expanded' && selectedFloorIndex !== null
        ? (selectedFloorIndex - 0.5) * 9
        : 0;
    const nextY = targetElevatorY + explodeShift;
    const diff = Math.abs(elevatorRef.current.position.y - nextY);
    if (diff < 0.002) {
      if (diff !== 0) elevatorRef.current.position.y = nextY;
      return;
    }
    elevatorRef.current.position.y = THREE.MathUtils.lerp(
      elevatorRef.current.position.y,
      nextY,
      Math.min(1, delta * 5.5)
    );
  });

  const floorShiftY = (idx: number) => getTowerExplodeFloorShiftY(idx, towerExplodedState === 'expanded');

  return (
    <group name="AvengersTower_Interiors">
      {/* Single Central Tower Core Interior Light during City Overview (saves 5 dynamic lights/frame!) */}
      {selectedFloorIndex === null && towerExplodedState === 'idle' && (
        <pointLight
          position={[2, 42, 4]}
          color="#ffe3ba"
          intensity={14 * nightBoost}
          distance={96}
          decay={1.2}
        />
      )}

      {/* Detailed Glass Express Elevator Cabin docked cleanly against core at X=-6.4 */}
      <group ref={elevatorRef} position={[-3.1, 4.68, 0]} name="Tower_GlassElevatorCab">
        <mesh>
          <boxGeometry args={[2.2, 3.4, 2.2]} />
          <meshStandardMaterial
            color="#9bd0f5"
            transparent
            opacity={0.38}
            roughness={0.08}
            metalness={0.65}
          />
        </mesh>
        <mesh position={[0, -1.65, 0]}>
          <boxGeometry args={[2.3, 0.16, 2.3]} />
          <meshStandardMaterial color="#475569" metalness={0.86} roughness={0.26} />
        </mesh>
        <mesh position={[0, 1.65, 0]}>
          <boxGeometry args={[2.28, 0.14, 2.28]} />
          <meshStandardMaterial color="#64748b" metalness={0.86} roughness={0.24} />
        </mesh>
        <mesh position={[0, 1.56, 0]}>
          <boxGeometry args={[1.6, 0.05, 1.6]} />
          <meshBasicMaterial color="#fff3db" />
        </mesh>
      </group>

      {/* ===================================================================== */}
      {/* GROUND FLOOR (Y=2.88): ABOUT ME — Grand Atrium, Identity & Pillars   */}
      {/* ===================================================================== */}
      <group position={[0, 2.88 + floorShiftY(0), 0]} name="Interior_Floor_0_About">
        <mesh position={[0, 0.04, 1.5]} receiveShadow>
          <cylinderGeometry args={[12.4, 12.4, 0.08, 48]} />
          <meshStandardMaterial
            map={travertinePbr.map}
            roughnessMap={travertinePbr.roughnessMap}
            bumpMap={travertinePbr.bumpMap}
            bumpScale={0.02}
            roughness={0.42}
            metalness={0.08}
          />
        </mesh>
        <mesh position={[0, 0.1, 3.2]} receiveShadow>
          <boxGeometry args={[10.4, 0.05, 14.5]} />
          <meshStandardMaterial
            map={oakPbr.map}
            roughnessMap={oakPbr.roughnessMap}
            bumpMap={oakPbr.bumpMap}
            bumpScale={0.02}
            roughness={0.48}
            metalness={0.05}
          />
        </mesh>
        <InteriorRoomShell radius={12.0} wallHeight={7.6} coveColor="#ffe8c9" pilasterCount={6} slatMap={slatPbr} />
        <ElevatorVestibuleFrame />

        {/* Architectural Backlit Identity Wall + Flanking Education Steles */}
        <group position={[2.2, 3.0, -4.8]}>
          <mesh castShadow>
            <boxGeometry args={[8.6, 4.4, 0.35]} />
            <meshStandardMaterial color="#27303d" metalness={0.78} roughness={0.28} />
          </mesh>
          <mesh position={[0, 0, 0.2]}>
            <planeGeometry args={[8.1, 4.0]} />
            <meshStandardMaterial map={displayTextures.identity} emissive="#ffffff" emissiveMap={displayTextures.identity} emissiveIntensity={0.42} />
          </mesh>
        </group>
        {displayTextures.education.slice(0, 2).map((tex, idx) => (
          <group key={idx} position={[idx === 0 ? -3.4 : 7.6, 1.85, -3.2]} rotation={[0, idx === 0 ? 0.38 : -0.38, 0]}>
            <mesh castShadow>
              <boxGeometry args={[2.5, 1.7, 0.16]} />
              <meshStandardMaterial color="#2d3748" metalness={0.8} roughness={0.28} />
            </mesh>
            <mesh position={[0, 0, 0.09]}>
              <planeGeometry args={[2.32, 1.52]} />
              <meshStandardMaterial map={tex} emissive="#ffffff" emissiveMap={tex} emissiveIntensity={0.42} />
            </mesh>
          </group>
        ))}

        {/* Waterfall Concierge Desk + Dual Monitors + Seating */}
        <group
          position={[0.5, 0.62, 8.6]}
          onClick={(e) => {
            e.stopPropagation();
            selectFloor(0, true);
          }}
        >
          <mesh castShadow>
            <boxGeometry args={[7.4, 1.05, 1.85]} />
            <meshStandardMaterial color="#d2d8e0" metalness={0.68} roughness={0.26} />
          </mesh>
          <mesh position={[0, 0.56, 0]}>
            <boxGeometry args={[7.7, 0.12, 2.1]} />
            <meshStandardMaterial color="#252e3d" metalness={0.82} roughness={0.2} />
          </mesh>
          {[-1.7, 1.7].map((mx) => (
            <mesh key={mx} position={[mx, 0.88, -0.25]} rotation={[-0.22, 0, 0]}>
              <boxGeometry args={[1.05, 0.52, 0.05]} />
              <meshStandardMaterial color="#1e293b" emissive="#38bdf8" emissiveIntensity={0.35} />
            </mesh>
          ))}
        </group>
        <ErgonomicChair position={[0.5, 0.1, 7.1]} rotationY={0} />

        <AreaRug position={[0.8, 0.132, 3.6]} width={6.8} depth={3.4} color="#263140" borderColor="#9a7d56" />
        <DesignerSofa position={[-5.4, 0.1, 10.6]} rotationY={0.35} width={2.8} />
        <DesignerSofa position={[5.8, 0.1, 10.6]} rotationY={-0.35} width={2.8} />
        <LoungeArmchair position={[-3.2, 0.1, 3.6]} rotationY={0.55} />
        <LoungeArmchair position={[4.8, 0.1, 3.6]} rotationY={-0.55} />
        <BrassArcFloorLamp position={[-5.1, 0.1, 4.6]} rotationY={0.8} />
        <mesh position={[0.8, 0.42, 3.4]}>
          <cylinderGeometry args={[1.1, 1.1, 0.08, 24]} />
          <meshStandardMaterial color="#1f2937" roughness={0.12} metalness={0.65} />
        </mesh>
        <RectangularPendantChandelier position={[0.8, 6.2, 4.2]} width={5.2} depth={3.4} dropY={1.4} />

        <IndoorPlanterTree position={[-8.6, 0.1, 5.2]} scale={1.2} />
        <IndoorPlanterTree position={[8.6, 0.1, 5.2]} scale={1.2} />
        {(selectedFloorIndex === 0 || towerExplodedState !== 'idle') && (
          <pointLight position={[2.2, 8.2, 2.2]} color="#fff7ed" intensity={28 * nightBoost} distance={36} decay={2} />
        )}
      </group>

      {/* ===================================================================== */}
      {/* FLOOR 1 (Y=17.08): HEALTHCARE & CONNECTED HARDWARE EXHIBITION HALL     */}
      {/* ===================================================================== */}
      <group position={[0, 17.08 + floorShiftY(1), 0]} name="Interior_Floor_1_Projects">
        <mesh position={[0, 0.04, 0]} receiveShadow>
          <cylinderGeometry args={[10.4, 10.4, 0.08, 48]} />
          <meshStandardMaterial
            map={travertinePbr.map}
            roughnessMap={travertinePbr.roughnessMap}
            bumpMap={travertinePbr.bumpMap}
            bumpScale={0.02}
            roughness={0.42}
            metalness={0.08}
          />
        </mesh>
        <mesh position={[0, 0.09, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <ringGeometry args={[3.2, 9.6, 48]} />
          <meshStandardMaterial
            map={oakPbr.map}
            roughnessMap={oakPbr.roughnessMap}
            bumpMap={oakPbr.bumpMap}
            bumpScale={0.02}
            roughness={0.48}
          />
        </mesh>
        <InteriorRoomShell radius={10.1} wallHeight={8.6} coveColor="#fff0d9" pilasterCount={5} slatMap={slatPbr} />
        <ElevatorVestibuleFrame />

        {/* Rear Wall Exhibition Directory Banner */}
        {isFloorRevealed(1) && (
          <group position={[1.2, 4.2, -9.0]} rotation={[0, -0.1, 0]}>
            <mesh castShadow>
              <boxGeometry args={[5.4, 2.2, 0.16]} />
              <meshStandardMaterial color="#26303d" metalness={0.8} roughness={0.28} />
            </mesh>
            <mesh position={[0, 0, 0.1]}>
              <planeGeometry args={[5.15, 2.0]} />
              <meshStandardMaterial
                map={displayTextures.galleryHeader}
                emissive="#ffffff"
                emissiveMap={displayTextures.galleryHeader}
                emissiveIntensity={0.4}
              />
            </mesh>
          </group>
        )}

        {/* Dual Overhead Concentric Gallery Track Lighting Halo + Aimed Track Barrels */}
        <mesh position={[0, 8.2, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[6.2, 0.12, 8, 48]} />
          <meshStandardMaterial color="#475569" metalness={0.86} roughness={0.24} />
        </mesh>
        <mesh position={[0, 8.2, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[3.4, 0.09, 8, 36]} />
          <meshStandardMaterial color="#64748b" metalness={0.86} roughness={0.24} />
        </mesh>
        {projects
          .filter((p) => p.floorIndex === 1)
          .map((proj, idx) => {
            const [px, , pz] = proj.anchorPosition;
            const spotAngle = Math.atan2(px, pz);
            return (
              <GallerySpotBarrel
                key={`spot-${idx}`}
                position={[Math.sin(spotAngle) * 6.2, 8.12, Math.cos(spotAngle) * 6.2]}
                rotationY={spotAngle}
              />
            );
          })}

        <FloorProjectStations
          floorIndex={1}
          floorBaseY={17.08}
          projects={projects}
          plaques={displayTextures.projectPlaques}
          revealFloorProjects={isFloorRevealed(1)}
          inspectProject={inspectProject}
          contactShadowTex={contactShadowTex}
          activePage={floorPageByIndex[1] ?? 0}
        />

        {/* Central Exhibition Viewing Lounge positioned cleanly behind East Triad */}
        <DesignerSofa position={[-1.8, 0.1, 0]} rotationY={Math.PI / 2} width={3.2} />
        <BrassArcFloorLamp position={[-2.2, 0.09, -2.2]} rotationY={0.75} />
        <IndoorPlanterTree position={[-3.2, 0.1, -6.2]} scale={1.0} />
        <IndoorPlanterTree position={[-3.2, 0.1, 6.2]} scale={1.0} />
        {(selectedFloorIndex === 1 || towerExplodedState !== 'idle') && (
          <pointLight position={[5.2, 7.8, 0]} color="#f0f9ff" intensity={30 * nightBoost} distance={38} decay={2} />
        )}
      </group>

      {/* ===================================================================== */}
      {/* FLOOR 2 (Y=33.04): TECHNICAL SKILLS — Systems Engineering Lab         */}
      {/* ===================================================================== */}
      <group position={[0, 33.04 + floorShiftY(2), 0]} name="Interior_Floor_2_Skills">
        <mesh position={[0, 0.04, 0]} receiveShadow>
          <cylinderGeometry args={[9.8, 9.8, 0.08, 44]} />
          <meshStandardMaterial
            map={travertinePbr.map}
            roughnessMap={travertinePbr.roughnessMap}
            bumpMap={travertinePbr.bumpMap}
            bumpScale={0.02}
            roughness={0.42}
            metalness={0.08}
          />
        </mesh>
        <mesh position={[1.4, 0.09, 0]} receiveShadow>
          <boxGeometry args={[12.5, 0.04, 10.5]} />
          <meshStandardMaterial map={woodTex} roughness={0.5} />
        </mesh>
        <InteriorRoomShell radius={9.4} wallHeight={7.2} coveColor="#e0f2fe" pilasterCount={5} slatMap={slatPbr} />
        <ElevatorVestibuleFrame />

        {/* Rear Brushed Steel Telemetry Server Cabinets */}
        {[-3.4, 0.4].map((sx, idx) => (
          <group key={idx} position={[sx, 1.35, -7.8]}>
            <mesh castShadow>
              <boxGeometry args={[1.5, 2.5, 0.72]} />
              <meshStandardMaterial color="#252e3c" metalness={0.78} roughness={0.3} />
            </mesh>
            {[0.4, 0.9, 1.4, 1.9].map((ry) => (
              <mesh key={ry} position={[0, ry - 1.25, 0.37]}>
                <boxGeometry args={[1.15, 0.04, 0.02]} />
                <meshStandardMaterial color="#60a5fa" emissive="#3b82f6" emissiveIntensity={0.65} />
              </mesh>
            ))}
          </group>
        ))}

        {/* Central Holographic Engineering Table + Suspended Chandelier + 4 Chairs */}
        <AreaRug position={[-2.6, 0.116, 0]} width={4.8} depth={4.8} color="#1f2937" borderColor="#64748b" />
        <group position={[-2.6, 0.86, 0]}>
          <mesh>
            <cylinderGeometry args={[1.65, 1.5, 0.12, 28]} />
            <meshStandardMaterial color="#3c526b" transparent opacity={0.65} roughness={0.1} metalness={0.7} />
          </mesh>
          <mesh position={[0, -0.38, 0]}>
            <cylinderGeometry args={[0.68, 0.86, 0.72, 16]} />
            <meshStandardMaterial color="#475569" metalness={0.82} roughness={0.26} />
          </mesh>
          {/* Floating Geometric Hologram Core above collaboration table */}
          <mesh position={[0, 0.68, 0]} rotation={[0.4, 0.6, 0]}>
            <icosahedronGeometry args={[0.45, 0]} />
            <meshStandardMaterial color="#7dd3fc" emissive="#38bdf8" emissiveIntensity={0.85} wireframe />
          </mesh>
          {[0, 1, 2, 3].map((ci) => {
            const ca = (ci / 4) * Math.PI * 2 + Math.PI / 4;
            return (
              <ErgonomicChair
                key={ci}
                position={[Math.cos(ca) * 2.1, -0.78, Math.sin(ca) * 2.1]}
                rotationY={-ca - Math.PI / 2}
              />
            );
          })}
        </group>
        <RectangularPendantChandelier position={[-2.6, 6.1, 0]} width={3.6} depth={3.6} dropY={1.1} />

        {/* 2 Dedicated North Workstation Pods + 2 Wall Telemetry Panels (clears all 3 East stations!) */}
        {displayTextures.skills.slice(0, 2).map((tex, i) => {
          const positions: Array<[number, number, number]> = [
            [-4.2, 0.1, -5.6],
            [-0.4, 0.1, -5.8],
          ];
          const rots = [0.35, -0.15];
          const [px, py, pz] = positions[i] ?? [0, 0.1, 0];
          return (
            <group key={i} position={[px, py, pz]} rotation={[0, rots[i] ?? 0, 0]}>
              <mesh position={[0, 0.74, 0]} castShadow>
                <boxGeometry args={[2.8, 0.1, 1.05]} />
                <meshStandardMaterial color="#3f4a59" metalness={0.76} roughness={0.28} />
              </mesh>
              <mesh position={[-1.2, 0.36, 0]}>
                <boxGeometry args={[0.12, 0.72, 0.85]} />
                <meshStandardMaterial color="#64748b" metalness={0.82} roughness={0.26} />
              </mesh>
              <mesh position={[1.2, 0.36, 0]}>
                <boxGeometry args={[0.12, 0.72, 0.85]} />
                <meshStandardMaterial color="#64748b" metalness={0.82} roughness={0.26} />
              </mesh>
              {/* Under-desk compute workstation tower */}
              <mesh position={[-0.85, 0.34, 0]}>
                <boxGeometry args={[0.32, 0.62, 0.56]} />
                <meshStandardMaterial color="#1f2937" metalness={0.7} roughness={0.32} />
              </mesh>
              {/* Frosted acoustic glass divider panel + brushed aluminum cap rail */}
              <mesh position={[0, 1.04, -0.48]}>
                <boxGeometry args={[2.72, 0.48, 0.04]} />
                <meshStandardMaterial color="#bae6fd" transparent opacity={0.24} roughness={0.18} metalness={0.45} />
              </mesh>
              <mesh position={[0, 1.29, -0.48]}>
                <boxGeometry args={[2.74, 0.035, 0.055]} />
                <meshStandardMaterial color="#94a3b8" metalness={0.86} roughness={0.24} />
              </mesh>
              {/* Dual Widescreen Domain Dashboards */}
              <mesh position={[0, 1.75, -0.3]}>
                <boxGeometry args={[2.6, 1.62, 0.08]} />
                <meshStandardMaterial color="#273140" metalness={0.8} roughness={0.25} />
              </mesh>
              <mesh position={[0, 1.75, -0.24]}>
                <planeGeometry args={[2.46, 1.5]} />
                <meshStandardMaterial map={tex} emissive="#ffffff" emissiveMap={tex} emissiveIntensity={0.42} />
              </mesh>
              <ErgonomicChair position={[0.25, 0, 0.92]} rotationY={Math.PI} />
            </group>
          );
        })}
        {displayTextures.skills.slice(2, 4).map((tex, i) => (
          <group key={`wall-skill-${i}`} position={[-3.4 + i * 3.8, 3.8, -7.6]}>
            <mesh>
              <boxGeometry args={[2.6, 1.62, 0.08]} />
              <meshStandardMaterial color="#273140" metalness={0.8} roughness={0.25} />
            </mesh>
            <mesh position={[0, 0, 0.06]}>
              <planeGeometry args={[2.46, 1.5]} />
              <meshStandardMaterial map={tex} emissive="#ffffff" emissiveMap={tex} emissiveIntensity={0.42} />
            </mesh>
          </group>
        ))}

        <FloorProjectStations
          floorIndex={2}
          floorBaseY={33.04}
          projects={projects}
          plaques={displayTextures.projectPlaques}
          revealFloorProjects={isFloorRevealed(2)}
          inspectProject={inspectProject}
          contactShadowTex={contactShadowTex}
          activePage={floorPageByIndex[2] ?? 0}
        />
        <IndoorPlanterTree position={[-5.2, 0.1, 4.6]} scale={0.95} />
        <BrassArcFloorLamp position={[-5.6, 0.11, 3.2]} rotationY={0.75} />
        {(selectedFloorIndex === 2 || towerExplodedState !== 'idle') && (
          <pointLight position={[3.6, 6.8, 0]} color="#eff6ff" intensity={28 * nightBoost} distance={34} decay={2} />
        )}
      </group>

      {/* ===================================================================== */}
      {/* FLOOR 3 (Y=48.04): ACHIEVEMENTS — Honors & Trophy Salon               */}
      {/* ===================================================================== */}
      <group position={[0, 48.04 + floorShiftY(3), 0]} name="Interior_Floor_3_Achievements">
        <mesh position={[0, 0.04, 0]} receiveShadow>
          <cylinderGeometry args={[8.6, 8.6, 0.08, 40]} />
          <meshStandardMaterial
            map={travertinePbr.map}
            roughnessMap={travertinePbr.roughnessMap}
            bumpMap={travertinePbr.bumpMap}
            bumpScale={0.02}
            roughness={0.42}
            metalness={0.08}
          />
        </mesh>
        <InteriorRoomShell radius={8.2} wallHeight={7.0} coveColor="#fef3c7" pilasterCount={5} slatMap={slatPbr} />
        <ElevatorVestibuleFrame />

        {displayTextures.achievements.map((tex, idx) => {
          const x = -2.2 + idx * 3.8;
          const z = -5.4;
          return (
            <group key={idx} position={[x, 0.1, z]}>
              <mesh position={[0, 2.8, -1.4]} castShadow>
                <boxGeometry args={[3.1, 2.0, 0.16]} />
                <meshStandardMaterial color="#3c4654" metalness={0.82} roughness={0.26} />
              </mesh>
              <mesh position={[0, 2.8, -1.3]}>
                <planeGeometry args={[2.9, 1.8]} />
                <meshStandardMaterial map={tex} emissive="#ffffff" emissiveMap={tex} emissiveIntensity={0.4} />
              </mesh>
            </group>
          );
        })}

        <AreaRug position={[-1.2, 0.088, 5.2]} width={5.2} depth={2.4} color="#2c2420" borderColor="#a88c5d" />
        <mesh position={[-1.2, 0.42, 5.2]} castShadow>
          <boxGeometry args={[3.6, 0.42, 1.0]} />
          <meshStandardMaterial color="#3c4452" roughness={0.72} />
        </mesh>
        <LoungeArmchair position={[-3.8, 0.1, 4.8]} rotationY={2.4} />
        <LoungeArmchair position={[1.4, 0.1, 4.8]} rotationY={-2.4} />
        <BrassArcFloorLamp position={[-4.3, 0.08, 3.8]} rotationY={0.85} />
        <RectangularPendantChandelier position={[0.4, 5.8, 0.4]} width={5.6} depth={2.4} dropY={1.1} />
        <IndoorPlanterTree position={[2.2, 0.1, 4.8]} scale={0.9} />
        <FloorProjectStations
          floorIndex={3}
          floorBaseY={48.04}
          projects={projects}
          plaques={displayTextures.projectPlaques}
          revealFloorProjects={isFloorRevealed(3)}
          inspectProject={inspectProject}
          contactShadowTex={contactShadowTex}
          activePage={floorPageByIndex[3] ?? 0}
        />
        {(selectedFloorIndex === 3 || towerExplodedState !== 'idle') && (
          <pointLight position={[0.6, 6.8, 0]} color="#fff7ed" intensity={28 * nightBoost} distance={32} decay={2} />
        )}
      </group>

      {/* ===================================================================== */}
      {/* FLOOR 4 (Y=63.04): EXPERIENCE — Executive Career Timeline & Lounge    */}
      {/* ===================================================================== */}
      <group position={[0, 63.04 + floorShiftY(4), 0]} name="Interior_Floor_4_Experience">
        <mesh position={[0, 0.04, 0]} receiveShadow>
          <cylinderGeometry args={[8.4, 8.4, 0.08, 40]} />
          <meshStandardMaterial
            map={travertinePbr.map}
            roughnessMap={travertinePbr.roughnessMap}
            bumpMap={travertinePbr.bumpMap}
            bumpScale={0.02}
            roughness={0.42}
            metalness={0.08}
          />
        </mesh>
        <mesh position={[0.6, 0.09, 0]} receiveShadow>
          <boxGeometry args={[11.6, 0.04, 11.4]} />
          <meshStandardMaterial map={woodTex} roughness={0.46} />
        </mesh>
        <InteriorRoomShell radius={8.0} wallHeight={7.0} coveColor="#d1fae5" pilasterCount={5} slatMap={slatPbr} />
        <ElevatorVestibuleFrame />

        {/* Continuous Chronoline Rail Beam Linking All 3 Career Monoliths along rear wall */}
        <mesh position={[0.4, 0.24, -5.2]}>
          <boxGeometry args={[8.6, 0.08, 0.2]} />
          <meshStandardMaterial color="#34d399" emissive="#10b981" emissiveIntensity={0.62} />
        </mesh>

        {displayTextures.experience.map((tex, idx) => {
          const x = -2.6 + idx * 3.0;
          return (
            <group key={idx} position={[x, 0.1, -5.2]}>
              <mesh position={[0, 0.18, 0]} castShadow>
                <boxGeometry args={[3.1, 0.36, 0.7]} />
                <meshStandardMaterial color="#3c4654" metalness={0.82} roughness={0.26} />
              </mesh>
              <mesh position={[0, 1.75, 0]} castShadow>
                <boxGeometry args={[3.0, 2.0, 0.16]} />
                <meshStandardMaterial color="#252e3c" metalness={0.8} roughness={0.24} />
              </mesh>
              <mesh position={[0, 1.75, 0.1]}>
                <planeGeometry args={[2.82, 1.82]} />
                <meshStandardMaterial map={tex} emissive="#ffffff" emissiveMap={tex} emissiveIntensity={0.42} />
              </mesh>
            </group>
          );
        })}

        {/* Luxury Break Lounge positioned cleanly behind East Exhibition Triad */}
        <AreaRug position={[-2.0, 0.116, 0]} width={3.6} depth={4.0} color="#1f2d2b" borderColor="#8f7a56" />
        <DesignerSofa position={[-2.7, 0.1, 0]} rotationY={Math.PI / 2} width={2.8} />
        <LoungeArmchair position={[-1.6, 0.1, 1.8]} rotationY={2.15} />
        <BrassArcFloorLamp position={[-2.8, 0.11, -1.7]} rotationY={0.9} />
        <group position={[-1.2, 0.56, 0]}>
          <mesh castShadow>
            <boxGeometry args={[1.1, 0.14, 1.4]} />
            <meshStandardMaterial color="#2d3748" metalness={0.8} roughness={0.25} />
          </mesh>
          <mesh position={[0, 0.08, 0]}>
            <boxGeometry args={[0.85, 0.02, 1.15]} />
            <meshStandardMaterial color="#1f513b" roughness={0.88} />
          </mesh>
        </group>
        <RectangularPendantChandelier position={[1.0, 5.8, 0.2]} width={5.0} depth={3.0} dropY={1.1} />
        <IndoorPlanterTree position={[-4.6, 0.1, -3.6]} scale={0.9} />
        <FloorProjectStations
          floorIndex={4}
          floorBaseY={63.04}
          projects={projects}
          plaques={displayTextures.projectPlaques}
          revealFloorProjects={isFloorRevealed(4)}
          inspectProject={inspectProject}
          contactShadowTex={contactShadowTex}
          activePage={floorPageByIndex[4] ?? 0}
        />
        {(selectedFloorIndex === 4 || towerExplodedState !== 'idle') && (
          <pointLight position={[3.6, 7.0, 0]} color="#ecfdf5" intensity={28 * nightBoost} distance={32} decay={2} />
        )}
      </group>

      {/* ===================================================================== */}
      {/* TOP FLOOR (Y=75.3): CONTACT — Luxury Penthouse (Ref Image 83ab5c97)   */}
      {/* ===================================================================== */}
      <group position={[4.5, 75.3 + floorShiftY(5), 0]} name="Interior_Floor_5_Contact">
        {/* Warm Architectural Oak Floor */}
        <mesh position={[2.2, 0.08, 0]} receiveShadow>
          <boxGeometry args={[24.2, 0.16, 15.6]} />
          <meshStandardMaterial map={woodTex} roughness={0.46} metalness={0.06} />
        </mesh>
        <ElevatorVestibuleFrame floorY={0.16} xPos={-8.88} />

        {/* Architectural Z-Fascia Cantilevered Mezzanine Bridge (clears elevator cabin cleanly) */}
        <group position={[-1.0, 4.6, 0]}>
          <mesh castShadow>
            <boxGeometry args={[9.6, 0.28, 8.2]} />
            <meshStandardMaterial color="#3c4654" metalness={0.82} roughness={0.26} />
          </mesh>
          {/* Steel underside support columns & angled cantilever fascia struts cleanly anchored to rear mezzanine wall */}
          {[-3.8, 3.8].map((sx) => (
            <group key={sx}>
              <mesh position={[sx, -2.3, -3.5]} castShadow>
                <boxGeometry args={[0.42, 4.5, 0.42]} />
                <meshStandardMaterial color="#586375" metalness={0.85} roughness={0.26} />
              </mesh>
              <mesh position={[sx, -1.25, -0.95]} rotation={[0.58, 0, 0]}>
                <boxGeometry args={[0.24, 0.24, 4.6]} />
                <meshStandardMaterial color="#475569" metalness={0.86} roughness={0.26} />
              </mesh>
            </group>
          ))}
          {[4.05, -4.05].map((rz) => (
            <group key={rz} position={[0, 0.64, rz]}>
              <mesh>
                <boxGeometry args={[9.6, 0.96, 0.06]} />
                <meshStandardMaterial color="#bae6fd" transparent opacity={0.28} roughness={0.08} metalness={0.55} />
              </mesh>
              <mesh position={[0, 0.5, 0]}>
                <boxGeometry args={[9.6, 0.07, 0.1]} />
                <meshStandardMaterial color="#cbd5e1" metalness={0.92} roughness={0.2} />
              </mesh>
            </group>
          ))}
          {/* Upper Mezzanine Strategy Desk + Dual Cognac Lounge Armchairs */}
          <mesh position={[0.4, 0.56, -1.6]} castShadow>
            <boxGeometry args={[3.4, 0.85, 1.2]} />
            <meshStandardMaterial color="#273140" metalness={0.8} roughness={0.26} />
          </mesh>
          <mesh position={[0.4, 1.25, -1.6]} rotation={[0.2, 0.4, 0]}>
            <octahedronGeometry args={[0.38, 0]} />
            <meshStandardMaterial color="#7dd3fc" emissive="#38bdf8" emissiveIntensity={0.78} wireframe />
          </mesh>
          <LoungeArmchair position={[-2.2, 0.14, 1.6]} rotationY={0.5} />
          <LoungeArmchair position={[1.8, 0.14, 1.6]} rotationY={-0.5} />
        </group>

        {/* Anchored Oak-Tread Staircase + Continuous Steel Stringers + Glass Balustrade */}
        <group position={[3.8, 0.16, -2.6]}>
          {Array.from({ length: 13 }).map((_, i) => {
            const t = i / 12;
            return (
              <mesh key={i} position={[5.2 - t * 5.2, t * 4.42 + 0.08, 0]} castShadow>
                <boxGeometry args={[0.52, 0.08, 1.7]} />
                <meshStandardMaterial map={woodTex} roughness={0.48} />
              </mesh>
            );
          })}
          {[-0.9, 0.9].map((sz) => (
            <group key={sz} position={[2.6, 2.22, sz]} rotation={[0, 0, -0.705]}>
              {/* Solid steel stair stringer */}
              <mesh>
                <boxGeometry args={[6.95, 0.18, 0.09]} />
                <meshStandardMaterial color="#586375" metalness={0.86} roughness={0.24} />
              </mesh>
              {/* Tempered glass stair balustrade */}
              <mesh position={[0, 0.56, 0]}>
                <boxGeometry args={[6.8, 0.92, 0.04]} />
                <meshStandardMaterial color="#bae6fd" transparent opacity={0.26} roughness={0.08} metalness={0.55} />
              </mesh>
              {/* Continuous brushed stainless handrail */}
              <mesh position={[0, 1.04, 0]}>
                <boxGeometry args={[6.95, 0.06, 0.08]} />
                <meshStandardMaterial color="#cbd5e1" metalness={0.92} roughness={0.18} />
              </mesh>
            </group>
          ))}
        </group>

        {/* Iconic Suspended Rectangular Penthouse Pendant Frame over Briefing Table */}
        <RectangularPendantChandelier position={[2.4, 7.6, 0]} width={5.4} depth={4.4} dropY={2.4} />

        {/* Central Executive Glass Briefing Table + Holo Core + 6 Chairs */}
        <group position={[2.4, 0.86, 0]}>
          <mesh castShadow>
            <cylinderGeometry args={[2.5, 2.35, 0.14, 32]} />
            <meshStandardMaterial color="#2c3542" metalness={0.76} roughness={0.24} />
          </mesh>
          <mesh position={[0, -0.38, 0]}>
            <cylinderGeometry args={[0.92, 1.25, 0.72, 18]} />
            <meshStandardMaterial color="#475569" metalness={0.84} roughness={0.24} />
          </mesh>
          <mesh position={[0, 0.09, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <ringGeometry args={[1.05, 1.2, 24]} />
            <meshBasicMaterial color="#7dd3fc" />
          </mesh>
          <mesh position={[0, 0.52, 0]} rotation={[0.3, 0.5, 0]}>
            <octahedronGeometry args={[0.42, 0]} />
            <meshStandardMaterial color="#7dd3fc" emissive="#38bdf8" emissiveIntensity={0.75} wireframe />
          </mesh>
          {[0, 1, 2, 3, 4, 5].map((ci) => {
            const a = (ci / 6) * Math.PI * 2;
            return (
              <ErgonomicChair
                key={ci}
                position={[Math.cos(a) * 3.05, -0.7, Math.sin(a) * 3.05]}
                rotationY={-a - Math.PI / 2}
              />
            );
          })}
        </group>

        {/* East Panoramic Sky Lounge */}
        <AreaRug position={[9.8, 0.166, 0]} width={5.4} depth={8.6} color="#222a38" borderColor="#9e8259" />
        <DesignerSofa position={[11.2, 0.16, -3.5]} rotationY={-Math.PI / 2} width={3.0} />
        <DesignerSofa position={[11.2, 0.16, 3.5]} rotationY={-Math.PI / 2} width={3.0} />
        <LoungeArmchair position={[8.4, 0.16, -4.4]} rotationY={0.55} />
        <LoungeArmchair position={[8.4, 0.16, 4.4]} rotationY={2.55} />
        <LoungeArmchair position={[11.8, 0.16, 0]} rotationY={-Math.PI / 2} />
        <BrassArcFloorLamp position={[12.5, 0.16, -4.6]} rotationY={-2.3} />
        <BrassArcFloorLamp position={[12.5, 0.16, 4.6]} rotationY={2.3} />
        <mesh position={[9.4, 0.42, 0]}>
          <boxGeometry args={[1.35, 0.08, 2.6]} />
          <meshStandardMaterial color="#1f2937" roughness={0.12} metalness={0.65} />
        </mesh>
        <IndoorPlanterTree position={[12.4, 0.16, -5.8]} scale={1.15} />
        <IndoorPlanterTree position={[12.4, 0.16, 5.8]} scale={1.15} />
        {(selectedFloorIndex === 5 || towerExplodedState !== 'idle') && (
          <pointLight position={[8.2, 6.2, 0]} color="#f8fafc" intensity={24 * nightBoost} distance={28} decay={2} />
        )}

        {/* Rear Left High-Tech Contact Command Console & Illuminated Equipment Bays (Ref 83ab5c97) */}
        <group position={[-4.4, 0.16, 0]}>
          <mesh position={[0, 0.72, 0]} castShadow>
            <boxGeometry args={[1.4, 1.44, 6.2]} />
            <meshStandardMaterial color="#313b4b" metalness={0.82} roughness={0.26} />
          </mesh>
          <mesh position={[0.75, 2.2, 0]} rotation={[0, Math.PI / 2, 0]}>
            <boxGeometry args={[4.4, 2.4, 0.12]} />
            <meshStandardMaterial color="#252e3d" metalness={0.8} roughness={0.26} />
          </mesh>
          <mesh position={[0.83, 2.2, 0]} rotation={[0, Math.PI / 2, 0]}>
            <planeGeometry args={[4.15, 2.2]} />
            <meshStandardMaterial
              map={displayTextures.contactHub}
              emissive="#ffffff"
              emissiveMap={displayTextures.contactHub}
              emissiveIntensity={0.45}
            />
          </mesh>
          {/* Flanking Illuminated Tech Alcove Shelving Units */}
          {[-4.2, 4.2].map((az) => (
            <group key={az} position={[-0.2, 1.8, az]}>
              <mesh castShadow>
                <boxGeometry args={[0.9, 3.6, 1.8]} />
                <meshStandardMaterial color="#252e3c" metalness={0.8} roughness={0.28} />
              </mesh>
              {[0.7, 1.6, 2.5].map((sy) => (
                <mesh key={sy} position={[0.47, sy - 1.8, 0]}>
                  <boxGeometry args={[0.04, 0.06, 1.5]} />
                  <meshStandardMaterial color="#7dd3fc" emissive="#38bdf8" emissiveIntensity={0.6} />
                </mesh>
              ))}
            </group>
          ))}
        </group>

        <pointLight position={[5, 8.8, 0]} color="#ffe5c4" intensity={30 * nightBoost} distance={44} decay={2} />
        {selectedFloorIndex === 5 && (
          <pointLight position={[11, 7.8, 0]} color="#ffdca8" intensity={18 * theme.towerWindowGlow} distance={26} decay={2} />
        )}
      </group>
    </group>
  );
}
