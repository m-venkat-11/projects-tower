import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { getTowerExplodeFloorShiftY } from '../../data/defaultPortfolio';
import { LIGHTING_THEMES, QUALITY_CONFIGS } from '../../themes/tokens';
import { useWorldStore } from '../../store/useWorldStore';
import type { PortfolioProject } from '../../types/worldport';
import {
  createAcousticSlatWallPBR,
  createContactShadowTexture,
  createTravertineFloorPBR,
  createWarmOakPlankPBR,
  type ArchvizPBRSet,
} from '../../utils/archvizTextures';
import {
  createDisplayCardTexture,
  createIdentityWallTexture,
  createProjectPlaqueTexture,
} from '../../utils/interiorDisplays';
import { getProjectsOnFloorPage } from '../../utils/projectLayout';
import { GlbProp } from '../components/GlbProp';
import { IronSpiderSuit } from '../tower/IronSpiderSuit';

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
    <group position={[position[0], position[1] + 0.015, position[2]]} rotation={[0, rotationY, 0]}>
      <mesh receiveShadow>
        <boxGeometry args={[width, 0.022, depth]} />
        <meshStandardMaterial color={borderColor} roughness={0.9} metalness={0.04} />
      </mesh>
      <mesh position={[0, 0.012, 0]} receiveShadow>
        <boxGeometry args={[width - 0.36, 0.016, depth - 0.36]} />
        <meshStandardMaterial
          color={color}
          roughness={0.94}
          metalness={0.02}
          polygonOffset
          polygonOffsetFactor={-1}
        />
      </mesh>
    </group>
  );
}

/**
 * Brushed-brass / Polyfork arc floor lamp wrapper grounded cleanly with optional AO contact shadow.
 */
function BrassArcFloorLamp({
  position,
  rotationY = 0,
}: {
  position: [number, number, number];
  rotationY?: number;
  shadeColor?: string;
}) {
  return (
    <GlbProp
      url="/models/interior/arc-floor-lamp.glb"
      position={position}
      rotation={[0, rotationY, 0]}
      scale={2.35}
    />
  );
}

function ErgonomicChair({
  position,
  rotationY = 0,
}: {
  position: [number, number, number];
  rotationY?: number;
}) {
  return (
    <GlbProp
      url="/models/interior/meeting-chair.glb"
      position={position}
      rotation={[0, rotationY, 0]}
      scale={1.06}
    />
  );
}

function LoungeArmchair({
  position,
  rotationY = 0,
}: {
  position: [number, number, number];
  rotationY?: number;
}) {
  return (
    <GlbProp
      url="/models/interior/lounge-armchair.glb"
      position={position}
      rotation={[0, rotationY, 0]}
      scale={1.05}
    />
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
    <GlbProp
      url={width >= 3.0 ? '/models/interior/lounge-sofa.glb' : '/models/interior/sofa.glb'}
      position={position}
      rotation={[0, rotationY, 0]}
      scale={width}
    />
  );
}

function IndoorPlanterTree({ position, scale = 1 }: { position: [number, number, number]; scale?: number }) {
  return (
    <GlbProp
      url="/models/interior/houseplant.glb"
      position={position}
      scale={2.15 * scale}
    />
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
 * Curved rear-crescent interior wall shell with walnut wainscot, fluted pilasters, and cove LED trim.
 * Open strictly toward the front-right camera sector (+X, +Z) so cutaway visibility stays 100% clear!
 */
function InteriorRoomShell({
  radius,
  wallHeight = 5.4,
  coveColor = '#fff0d9',
  pilasterCount = 5,
  slatMap,
  enableNormalMaps = true,
  enableAO = true,
}: {
  radius: number;
  wallHeight?: number;
  coveColor?: string;
  pilasterCount?: number;
  slatMap?: ArchvizPBRSet;
  enableNormalMaps?: boolean;
  enableAO?: boolean;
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
          normalMap={enableNormalMaps ? slatMap?.normalMap : undefined}
          normalScale={new THREE.Vector2(0.45, 0.45)}
          aoMap={enableAO ? slatMap?.aoMap : undefined}
          aoMapIntensity={0.68}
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
 * Real Polyfork stainless lift landing door framing the elevator reveal flush to the core.
 */
function ElevatorVestibuleFrame({ floorY = 0.08, xPos = -2.92 }: { floorY?: number; xPos?: number }) {
  return (
    <group position={[xPos, floorY, 0]}>
      <GlbProp
        url="/models/interior/lift-door.glb"
        position={[0, 0, 0]}
        rotation={[0, Math.PI / 2, 0]}
        scale={3.65}
      />
      <mesh position={[0.42, 3.64, 0]}>
        <boxGeometry args={[0.04, 0.06, 2.2]} />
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
            {/* Baked soft radial ambient occlusion contact shadow grounding pedestal flush to floor */}
            <mesh position={[0, -pedestalHeight * 0.5 + 0.024, 0]} rotation={[-Math.PI / 2, 0, 0]}>
              <planeGeometry args={[2.55, 2.55]} />
              <meshBasicMaterial
                map={contactShadowTex}
                transparent
                opacity={0.7}
                depthWrite={false}
                polygonOffset
                polygonOffsetFactor={-2}
              />
            </mesh>
            {/* Tapered Dark Architectural Graphite & Brushed Titanium Museum Plinth */}
            <mesh castShadow receiveShadow>
              <cylinderGeometry args={[0.7, 0.76, pedestalHeight, 44]} />
              <meshStandardMaterial color="#1d2430" metalness={0.34} roughness={0.42} />
            </mesh>
            {/* Brushed Champagne-Titanium Recessed Foot Shadow Gap */}
            <mesh position={[0, -pedestalHeight * 0.5 + 0.032, 0]}>
              <cylinderGeometry args={[0.77, 0.79, 0.064, 44]} />
              <meshStandardMaterial color="#6e7785" metalness={0.86} roughness={0.26} />
            </mesh>
            {/* Matte Slate Display Deck + Recessed Exterior Rim Collar (clean contrast under hardware) */}
            <mesh position={[0, pedestalHeight * 0.5 - 0.02, 0]}>
              <cylinderGeometry args={[0.72, 0.71, 0.04, 44]} />
              <meshStandardMaterial color="#2a3342" metalness={0.68} roughness={0.24} />
            </mesh>
            <mesh position={[0, pedestalHeight * 0.5 - 0.032, 0]} rotation={[Math.PI / 2, 0, 0]}>
              <torusGeometry args={[0.722, 0.011, 10, 48]} />
              <meshBasicMaterial color={revealFloorProjects ? '#38bdf8' : '#64748b'} />
            </mesh>

            {revealFloorProjects && plaqueTex && (
              <group
                position={[Math.sin(facingAngle) * 0.8, -pedestalHeight * 0.5 + 0.22, Math.cos(facingAngle) * 0.8]}
                rotation={[0, facingAngle, 0]}
                onClick={(e) => {
                  if (e.delta > 5) return;
                  e.stopPropagation();
                  inspectProject(proj.id);
                }}
              >
                <mesh position={[0, 0, 0.015]} rotation={[-0.44, 0, 0]}>
                  <boxGeometry args={[0.92, 0.31, 0.032]} />
                  <meshStandardMaterial color="#212936" metalness={0.84} roughness={0.24} />
                </mesh>
                <mesh position={[0, 0, 0.036]} rotation={[-0.44, 0, 0]}>
                  <planeGeometry args={[0.86, 0.26]} />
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
  const quality = QUALITY_CONFIGS[settings.qualityPreset];

  const travertinePbr = useMemo(
    () => createTravertineFloorPBR(4, 4, settings.qualityPreset),
    [settings.qualityPreset]
  );
  const oakPbr = useMemo(
    () => createWarmOakPlankPBR(3, 3, settings.qualityPreset),
    [settings.qualityPreset]
  );
  const slatPbr = useMemo(
    () => createAcousticSlatWallPBR(7, 1, settings.qualityPreset),
    [settings.qualityPreset]
  );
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

  // Persistent dual-light interior rig avoids mounting/unmounting pointLights (zero shader recompile stalls!)
  const interiorLightSpec = useMemo(() => {
    const isNight = settings.timeOfDay === 'twilight';
    const isBlueHour = settings.timeOfDay === 'blue_hour';
    const isSunset = settings.timeOfDay === 'golden_hour';
    const timeFactor = isNight ? 1.75 : isBlueHour ? 1.45 : isSunset ? 1.2 : 1.0;
    if (selectedFloorIndex === null && towerExplodedState === 'idle') {
      return {
        keyPos: [2, 22, 4] as [number, number, number],
        keyColor: '#ffe0b3',
        keyIntensity: isNight ? 62 : isBlueHour ? 42 : 20 * timeFactor,
        keyDistance: 78,
        keyDecay: 1.2,
        fillPos: [2, 68, 4] as [number, number, number],
        fillColor: '#ffe8c8',
        fillIntensity: isNight ? 66 : isBlueHour ? 44 : 16 * timeFactor,
        fillDistance: 78,
        fillDecay: 1.2,
      };
    }
    const specs: Array<{ keyPos: [number, number, number]; keyColor: string; fillPos: [number, number, number] }> = [
      { keyPos: [2.2, 11.2, 2.2], keyColor: '#fff5e6', fillPos: [-2.4, 8.6, 4.8] },
      { keyPos: [4.6, 24.8, 0], keyColor: '#f4faff', fillPos: [-1.8, 22.8, 4.5] },
      { keyPos: [3.2, 39.8, 0], keyColor: '#eff6ff', fillPos: [-2.2, 38.4, -3.5] },
      { keyPos: [0.4, 54.8, 0], keyColor: '#fff7ed', fillPos: [-1.8, 53.2, 3.6] },
      { keyPos: [3.4, 69.8, 0], keyColor: '#f0fdf4', fillPos: [-2.0, 68.4, 3.4] },
      { keyPos: [9.5, 83.8, 0], keyColor: '#ffe8cc', fillPos: [14.5, 82.8, 0] },
    ];
    const activeIdx = selectedFloorIndex ?? 1;
    const shift = floorShiftY(activeIdx);
    const chosen = specs[activeIdx] ?? specs[1];
    return {
      keyPos: [chosen.keyPos[0], chosen.keyPos[1] + shift, chosen.keyPos[2]] as [number, number, number],
      keyColor: chosen.keyColor,
      keyIntensity: 34 * timeFactor,
      keyDistance: 48,
      keyDecay: 1.75,
      fillPos: [chosen.fillPos[0], chosen.fillPos[1] + shift, chosen.fillPos[2]] as [number, number, number],
      fillColor: '#fff5e4',
      fillIntensity: 20 * (theme.towerWindowGlow * 0.4 + timeFactor * 0.65),
      fillDistance: 38,
      fillDecay: 1.75,
    };
  }, [selectedFloorIndex, settings.timeOfDay, theme.towerWindowGlow, towerExplodedState]);

  return (
    <group name="AvengersTower_Interiors">
      {/* Persistent Always-Mounted Dual Interior Light Rig (smooth Morning/Sunset/Night + Floor transitions) */}
      <pointLight
        position={interiorLightSpec.keyPos}
        color={interiorLightSpec.keyColor}
        intensity={interiorLightSpec.keyIntensity}
        distance={interiorLightSpec.keyDistance}
        decay={interiorLightSpec.keyDecay}
      />
      <pointLight
        position={interiorLightSpec.fillPos}
        color={interiorLightSpec.fillColor}
        intensity={interiorLightSpec.fillIntensity}
        distance={interiorLightSpec.fillDistance}
        decay={interiorLightSpec.fillDecay}
      />

      {/* Detailed Glass Express Elevator Cabin docked cleanly outside core East face at X=-1.82 */}
      <group ref={elevatorRef} position={[-1.82, 4.68, 0]} name="Tower_GlassElevatorCab">
        <mesh>
          <boxGeometry args={[2.1, 3.4, 2.1]} />
          <meshStandardMaterial
            color="#9bd0f5"
            transparent
            opacity={0.34}
            roughness={0.08}
            metalness={0.65}
          />
        </mesh>
        <mesh position={[0, -1.65, 0]}>
          <boxGeometry args={[2.22, 0.16, 2.22]} />
          <meshStandardMaterial color="#475569" metalness={0.86} roughness={0.26} />
        </mesh>
        <mesh position={[0, 1.65, 0]}>
          <boxGeometry args={[2.2, 0.14, 2.2]} />
          <meshStandardMaterial color="#64748b" metalness={0.86} roughness={0.24} />
        </mesh>
        <mesh position={[0, 1.56, 0]}>
          <boxGeometry args={[1.5, 0.05, 1.5]} />
          <meshBasicMaterial color="#fff3db" />
        </mesh>
      </group>

      {/* ===================================================================== */}
      {/* GROUND FLOOR (Y=2.88): ABOUT ME — Grand Atrium, Identity & Pillars   */}
      {/* ===================================================================== */}
      <group position={[0, 2.88 + floorShiftY(0), 0]} name="Interior_Floor_0_About">
        <mesh position={[-0.4, 0.04, 0]} receiveShadow>
          <cylinderGeometry args={[11.4, 11.4, 0.08, 48]} />
          <meshStandardMaterial
            color="#f5f1ea"
            map={travertinePbr.map}
            roughnessMap={travertinePbr.roughnessMap}
            normalMap={quality.enableNormalMaps ? travertinePbr.normalMap : null}
            normalScale={new THREE.Vector2(0.28, 0.28)}
            aoMap={quality.enableAO ? travertinePbr.aoMap : null}
            aoMapIntensity={0.62}
            roughness={0.34}
            metalness={0.08}
            envMapIntensity={1.4}
          />
        </mesh>
        <mesh position={[0.4, 0.1, 2.8]} receiveShadow>
          <boxGeometry args={[9.6, 0.05, 12.8]} />
          <meshStandardMaterial
            map={oakPbr.map}
            roughnessMap={oakPbr.roughnessMap}
            normalMap={quality.enableNormalMaps ? oakPbr.normalMap : null}
            normalScale={new THREE.Vector2(0.32, 0.32)}
            aoMap={quality.enableAO ? oakPbr.aoMap : null}
            aoMapIntensity={0.58}
            roughness={0.48}
            metalness={0.05}
          />
        </mesh>
        <InteriorRoomShell
          radius={11.1}
          wallHeight={7.6}
          coveColor="#ffe8c9"
          pilasterCount={6}
          slatMap={slatPbr}
          enableNormalMaps={quality.enableNormalMaps}
          enableAO={quality.enableAO}
        />
        <ElevatorVestibuleFrame />

        {/* Architectural Backlit Identity Wall Grounded on Brushed Titanium Credenza Plinth */}
        <group position={[2.2, 0.1, -4.8]}>
          <mesh position={[0, 0.4, 0]} castShadow receiveShadow>
            <boxGeometry args={[8.9, 0.8, 0.62]} />
            <meshStandardMaterial color="#3c4654" metalness={0.82} roughness={0.28} />
          </mesh>
          <mesh position={[0, 2.9, 0]} castShadow>
            <boxGeometry args={[8.6, 4.4, 0.35]} />
            <meshStandardMaterial color="#27303d" metalness={0.78} roughness={0.28} />
          </mesh>
          <mesh position={[0, 2.9, 0.2]}>
            <planeGeometry args={[8.1, 4.0]} />
            <meshStandardMaterial map={displayTextures.identity} emissive="#ffffff" emissiveMap={displayTextures.identity} emissiveIntensity={0.42} />
          </mesh>
        </group>
        {/* Floor-Grounded Brushed Titanium Stanchion Kiosks (eliminates mid-air floating panels!) */}
        {displayTextures.education.slice(0, 2).map((tex, idx) => (
          <group key={idx} position={[idx === 0 ? -3.4 : 7.6, 0.1, -3.2]} rotation={[0, idx === 0 ? 0.38 : -0.38, 0]}>
            <mesh position={[0, 0.05, 0]} castShadow receiveShadow>
              <boxGeometry args={[1.6, 0.1, 0.72]} />
              <meshStandardMaterial color="#3b4554" metalness={0.86} roughness={0.26} />
            </mesh>
            {[-0.65, 0.65].map((sx) => (
              <mesh key={sx} position={[sx, 0.85, -0.02]} castShadow>
                <cylinderGeometry args={[0.045, 0.055, 1.6, 12]} />
                <meshStandardMaterial color="#64748b" metalness={0.88} roughness={0.24} />
              </mesh>
            ))}
            <mesh position={[0, 1.75, 0]} castShadow>
              <boxGeometry args={[2.5, 1.7, 0.16]} />
              <meshStandardMaterial color="#2d3748" metalness={0.8} roughness={0.28} />
            </mesh>
            <mesh position={[0, 1.75, 0.09]}>
              <planeGeometry args={[2.32, 1.52]} />
              <meshStandardMaterial map={tex} emissive="#ffffff" emissiveMap={tex} emissiveIntensity={0.42} />
            </mesh>
          </group>
        ))}

        {/* Proportionally Scaled Reception Desk (2.25m W x 1.36m H) with Peripherals Cleanly on Tabletop (y=1.35) */}
        <group
          position={[0.5, 0.1, 8.6]}
          onClick={(e) => {
            e.stopPropagation();
            selectFloor(0, true);
          }}
        >
          <GlbProp
            url="/models/interior/office-desk.glb"
            position={[0, 0, 0]}
            rotation={[0, Math.PI, 0]}
            scale={2.25}
            shadowMap={contactShadowTex}
            shadowRadius={1.8}
          />
          <GlbProp url="/models/interior/desk-monitor.glb" position={[-0.45, 1.34, -0.05]} rotation={[0, Math.PI, 0]} scale={0.58} />
          <GlbProp url="/models/interior/desk-monitor.glb" position={[0.45, 1.34, -0.05]} rotation={[0, Math.PI, 0]} scale={0.58} />
          <GlbProp url="/models/interior/desk-keyboard.glb" position={[0, 1.34, -0.25]} rotation={[0, Math.PI, 0]} scale={0.42} />
          <GlbProp url="/models/interior/desk-mouse.glb" position={[0.34, 1.34, -0.25]} rotation={[0, Math.PI, 0]} scale={0.12} />
        </group>
        <ErgonomicChair position={[0.5, 0.1, 7.25]} rotationY={0} />
        <GlbProp url="/models/interior/directory-totem.glb" position={[-1.6, 0.1, 8.8]} rotation={[0, 0.25, 0]} scale={2.2} shadowMap={contactShadowTex} shadowRadius={0.6} />
        <GlbProp url="/models/interior/planter-divider.glb" position={[-2.2, 0.1, -3.9]} rotation={[0, 0.35, 0]} scale={2.0} shadowMap={contactShadowTex} shadowRadius={1.2} />
        <GlbProp url="/models/interior/planter-divider.glb" position={[7.2, 0.1, 0.4]} rotation={[0, -0.35, 0]} scale={2.0} shadowMap={contactShadowTex} shadowRadius={1.2} />
        {/* Illuminated Stark Tempered-Glass Cupboard showcasing MCU Iron Spider Suit (clear of core radius 3.4m) */}
        <group position={[-5.2, 0.08, 5.6]} rotation={[0, 1.18, 0]}>
          <IronSpiderSuit />
        </group>
        <GlbProp url="/models/interior/wall-art.glb" position={[-7.6, 1.5, -5.2]} rotation={[0, 0.55, 0]} scale={2.2} />
        <GlbProp url="/models/interior/wall-art.glb" position={[7.8, 1.5, -5.2]} rotation={[0, -0.55, 0]} scale={2.2} />
        <GlbProp url="/models/interior/sculpture.glb" position={[6.2, 0.1, 7.6]} scale={2.2} shadowMap={contactShadowTex} shadowRadius={0.9} />

        <AreaRug position={[0.8, 0.132, 3.6]} width={6.8} depth={3.4} color="#263140" borderColor="#9a7d56" />
        <DesignerSofa position={[-5.4, 0.1, 10.1]} rotationY={0.35} width={2.8} />
        <DesignerSofa position={[5.8, 0.1, 10.1]} rotationY={-0.35} width={2.8} />
        <LoungeArmchair position={[-2.8, 0.1, 3.6]} rotationY={0.55} />
        <LoungeArmchair position={[4.6, 0.1, 3.6]} rotationY={-0.55} />
        <BrassArcFloorLamp position={[-2.35, 0.1, 5.15]} rotationY={0.65} />
        <GlbProp url="/models/interior/coffee-table.glb" position={[0.8, 0.12, 3.4]} scale={1.9} shadowMap={contactShadowTex} shadowRadius={1.3} />
        <GlbProp url="/models/interior/ceiling-pendant.glb" position={[0.8, 5.65, 3.6]} scale={1.55} />

        <IndoorPlanterTree position={[-8.8, 0.1, 5.8]} scale={1.15} />
        <IndoorPlanterTree position={[8.6, 0.1, 5.2]} scale={1.15} />
      </group>

      {/* ===================================================================== */}
      {/* FLOOR 1 (Y=17.08): HEALTHCARE & CONNECTED HARDWARE EXHIBITION HALL     */}
      {/* ===================================================================== */}
      <group position={[0, 17.08 + floorShiftY(1), 0]} name="Interior_Floor_1_Projects">
        <mesh position={[-0.6, 0.04, 0]} receiveShadow>
          <cylinderGeometry args={[10.2, 10.2, 0.08, 48]} />
          <meshStandardMaterial
            map={travertinePbr.map}
            roughnessMap={travertinePbr.roughnessMap}
            normalMap={quality.enableNormalMaps ? travertinePbr.normalMap : null}
            normalScale={new THREE.Vector2(0.32, 0.32)}
            aoMap={quality.enableAO ? travertinePbr.aoMap : null}
            aoMapIntensity={0.62}
            roughness={0.42}
            metalness={0.08}
          />
        </mesh>
        <mesh position={[-0.6, 0.09, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <ringGeometry args={[3.2, 9.4, 48]} />
          <meshStandardMaterial
            map={oakPbr.map}
            roughnessMap={oakPbr.roughnessMap}
            normalMap={quality.enableNormalMaps ? oakPbr.normalMap : null}
            normalScale={new THREE.Vector2(0.32, 0.32)}
            aoMap={quality.enableAO ? oakPbr.aoMap : null}
            aoMapIntensity={0.58}
            roughness={0.48}
          />
        </mesh>
        <InteriorRoomShell
          radius={10.1}
          wallHeight={8.6}
          coveColor="#fff0d9"
          pilasterCount={5}
          slatMap={slatPbr}
          enableNormalMaps={quality.enableNormalMaps}
          enableAO={quality.enableAO}
        />
        <ElevatorVestibuleFrame />

        {/* Rear Wall Exhibition Directory Banner Anchored to Twin Floor Stanchions */}
        {isFloorRevealed(1) && (
          <group position={[1.2, 0.1, -8.8]} rotation={[0, -0.1, 0]}>
            {[-1.8, 1.8].map((sx) => (
              <mesh key={sx} position={[sx, 2.0, 0]} castShadow>
                <cylinderGeometry args={[0.06, 0.075, 4.0, 12]} />
                <meshStandardMaterial color="#64748b" metalness={0.86} roughness={0.26} />
              </mesh>
            ))}
            <mesh position={[0, 4.1, 0]} castShadow>
              <boxGeometry args={[5.4, 2.2, 0.16]} />
              <meshStandardMaterial color="#26303d" metalness={0.8} roughness={0.28} />
            </mesh>
            <mesh position={[0, 4.1, 0.1]}>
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

        {/* Exhibition Lounge cleanly offset in South-West bay (unobstructed elevator walkway at Z=0!) */}
        <AreaRug position={[-2.2, 0.098, 5.8]} width={3.6} depth={2.8} color="#212b3a" borderColor="#967a54" />
        <DesignerSofa position={[-2.2, 0.1, 6.7]} rotationY={Math.PI} width={2.8} />
        <GlbProp url="/models/interior/coffee-table.glb" position={[-2.2, 0.1, 5.3]} scale={1.45} shadowMap={contactShadowTex} shadowRadius={1.0} />
        <GlbProp url="/models/interior/directory-totem.glb" position={[-2.6, 0.1, -4.6]} rotation={[0, 0.55, 0]} scale={2.0} shadowMap={contactShadowTex} shadowRadius={0.5} />
        <GlbProp url="/models/interior/planter-divider.glb" position={[-4.6, 0.1, -5.0]} rotation={[0, 0.45, 0]} scale={2.0} />
        <GlbProp url="/models/interior/wall-art.glb" position={[-6.8, 1.8, -5.2]} rotation={[0, 0.65, 0]} scale={2.0} />
        <GlbProp url="/models/interior/ceiling-pendant.glb" position={[1.4, 6.6, 0]} scale={1.5} />
        <BrassArcFloorLamp position={[-3.7, 0.09, 6.2]} rotationY={0.75} />
        <IndoorPlanterTree position={[-3.4, 0.1, -6.8]} scale={1.0} />
        <IndoorPlanterTree position={[4.2, 0.1, 7.0]} scale={1.0} />
      </group>

      {/* ===================================================================== */}
      {/* FLOOR 2 (Y=33.04): TECHNICAL SKILLS — Systems Engineering Lab         */}
      {/* ===================================================================== */}
      <group position={[0, 33.04 + floorShiftY(2), 0]} name="Interior_Floor_2_Skills">
        <mesh position={[-0.6, 0.04, 0]} receiveShadow>
          <cylinderGeometry args={[9.4, 9.4, 0.08, 44]} />
          <meshStandardMaterial
            map={travertinePbr.map}
            roughnessMap={travertinePbr.roughnessMap}
            normalMap={quality.enableNormalMaps ? travertinePbr.normalMap : null}
            normalScale={new THREE.Vector2(0.32, 0.32)}
            aoMap={quality.enableAO ? travertinePbr.aoMap : null}
            aoMapIntensity={0.62}
            roughness={0.42}
            metalness={0.08}
          />
        </mesh>
        <mesh position={[0.4, 0.09, 0]} receiveShadow>
          <boxGeometry args={[11.2, 0.04, 10.2]} />
          <meshStandardMaterial
            map={woodTex}
            roughnessMap={oakPbr.roughnessMap}
            normalMap={quality.enableNormalMaps ? oakPbr.normalMap : null}
            normalScale={new THREE.Vector2(0.3, 0.3)}
            aoMap={quality.enableAO ? oakPbr.aoMap : null}
            aoMapIntensity={0.58}
            roughness={0.5}
          />
        </mesh>
        <InteriorRoomShell
          radius={9.4}
          wallHeight={7.2}
          coveColor="#e0f2fe"
          pilasterCount={5}
          slatMap={slatPbr}
          enableNormalMaps={quality.enableNormalMaps}
          enableAO={quality.enableAO}
        />
        <ElevatorVestibuleFrame />

        {/* Rear Brushed Steel Telemetry Server Cabinets supporting upper wall skill screens */}
        {[-3.4, 0.4].map((sx, idx) => (
          <group key={idx} position={[sx, 1.35, -7.6]}>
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

        {/* Proportionally Scaled Collaboration Table (2.45m W x 0.76m H) clear of elevator core & project bays */}
        <AreaRug position={[-1.4, 0.116, 0]} width={3.6} depth={3.6} color="#1f2937" borderColor="#64748b" />
        <GlbProp url="/models/interior/boardroom-table.glb" position={[-1.4, 0.1, 0]} rotation={[0, Math.PI / 2, 0]} scale={2.45} shadowMap={contactShadowTex} shadowRadius={1.5} />
        {[0, 1, 2, 3].map((ci) => {
          const ca = (ci / 4) * Math.PI * 2 + Math.PI / 4;
          return (
            <ErgonomicChair
              key={ci}
              position={[-1.4 + Math.cos(ca) * 1.28, 0.1, Math.sin(ca) * 1.28]}
              rotationY={-ca - Math.PI / 2}
            />
          );
        })}
        <GlbProp url="/models/interior/pendant-strip.glb" position={[-1.4, 5.5, 0]} rotation={[0, Math.PI / 2, 0]} scale={2.5} />
        <GlbProp url="/models/interior/bookcase.glb" position={[-6.4, 0.1, -5.2]} rotation={[0, 0.72, 0]} scale={2.2} shadowMap={contactShadowTex} shadowRadius={1.0} />
        <GlbProp url="/models/interior/bookcase.glb" position={[3.6, 0.1, -6.2]} rotation={[0, -0.32, 0]} scale={2.2} shadowMap={contactShadowTex} shadowRadius={1.0} />
        <GlbProp url="/models/interior/tv-screen.glb" position={[4.0, 1.75, -5.0]} rotation={[0, -0.5, 0]} scale={2.1} />

        {/* Real Polyfork North Workstation Pods (desk 2.1m -> top y=0.945, monitors & keyboard flush on desk) */}
        {displayTextures.skills.slice(0, 2).map((tex, i) => {
          const positions: Array<[number, number, number]> = [
            [-4.2, 0.1, -5.6],
            [-0.4, 0.1, -5.8],
          ];
          const rots = [0.35, -0.15];
          const [px, py, pz] = positions[i] ?? [0, 0.1, 0];
          return (
            <group key={i} position={[px, py, pz]} rotation={[0, rots[i] ?? 0, 0]}>
              <GlbProp url="/models/interior/bench-desk.glb" position={[0, 0, 0]} scale={2.1} shadowMap={contactShadowTex} shadowRadius={1.3} />
              <GlbProp url="/models/interior/desk-monitor.glb" position={[-0.42, 0.94, -0.14]} scale={0.56} />
              <GlbProp url="/models/interior/desk-monitor.glb" position={[0.42, 0.94, -0.14]} scale={0.56} />
              <GlbProp url="/models/interior/desk-keyboard.glb" position={[0, 0.94, 0.22]} scale={0.4} />
              <GlbProp url="/models/interior/desk-mouse.glb" position={[0.34, 0.94, 0.22]} scale={0.12} />
              {/* Dual Widescreen Domain Dashboards anchored onto rear desk spine */}
              <mesh position={[-0.65, 1.48, -0.45]}>
                <cylinderGeometry args={[0.04, 0.04, 1.15, 8]} />
                <meshStandardMaterial color="#475569" metalness={0.85} roughness={0.25} />
              </mesh>
              <mesh position={[0.65, 1.48, -0.45]}>
                <cylinderGeometry args={[0.04, 0.04, 1.15, 8]} />
                <meshStandardMaterial color="#475569" metalness={0.85} roughness={0.25} />
              </mesh>
              <mesh position={[0, 2.05, -0.45]}>
                <boxGeometry args={[2.6, 1.62, 0.08]} />
                <meshStandardMaterial color="#273140" metalness={0.8} roughness={0.25} />
              </mesh>
              <mesh position={[0, 2.05, -0.39]}>
                <planeGeometry args={[2.46, 1.5]} />
                <meshStandardMaterial map={tex} emissive="#ffffff" emissiveMap={tex} emissiveIntensity={0.42} />
              </mesh>
              <ErgonomicChair position={[0.25, 0, 1.05]} rotationY={Math.PI} />
            </group>
          );
        })}
        {displayTextures.skills.slice(2, 4).map((tex, i) => (
          <group key={`wall-skill-${i}`} position={[-3.4 + i * 3.8, 3.6, -7.6]}>
            <mesh position={[0, -0.82, 0]}>
              <cylinderGeometry args={[0.06, 0.07, 0.85, 10]} />
              <meshStandardMaterial color="#64748b" metalness={0.86} roughness={0.24} />
            </mesh>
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
        <IndoorPlanterTree position={[-5.2, 0.1, 4.8]} scale={0.95} />
        <BrassArcFloorLamp position={[-5.8, 0.11, 3.2]} rotationY={0.75} />
      </group>

      {/* ===================================================================== */}
      {/* FLOOR 3 (Y=48.04): ACHIEVEMENTS — Honors & Trophy Salon               */}
      {/* ===================================================================== */}
      <group position={[0, 48.04 + floorShiftY(3), 0]} name="Interior_Floor_3_Achievements">
        <mesh position={[-0.6, 0.04, 0]} receiveShadow>
          <cylinderGeometry args={[8.1, 8.1, 0.08, 40]} />
          <meshStandardMaterial
            map={travertinePbr.map}
            roughnessMap={travertinePbr.roughnessMap}
            normalMap={quality.enableNormalMaps ? travertinePbr.normalMap : null}
            normalScale={new THREE.Vector2(0.32, 0.32)}
            aoMap={quality.enableAO ? travertinePbr.aoMap : null}
            aoMapIntensity={0.62}
            roughness={0.42}
            metalness={0.08}
          />
        </mesh>
        <InteriorRoomShell
          radius={7.9}
          wallHeight={7.0}
          coveColor="#fef3c7"
          pilasterCount={5}
          slatMap={slatPbr}
          enableNormalMaps={quality.enableNormalMaps}
          enableAO={quality.enableAO}
        />
        <ElevatorVestibuleFrame />

        {displayTextures.achievements.slice(0, 2).map((tex, idx) => {
          const x = -2.2 + idx * 3.8;
          const z = -5.1;
          return (
            <group key={idx} position={[x, 0.1, z]}>
              <mesh position={[0, 0.06, -1.4]} castShadow receiveShadow>
                <boxGeometry args={[2.0, 0.12, 0.56]} />
                <meshStandardMaterial color="#3c4654" metalness={0.84} roughness={0.26} />
              </mesh>
              {[-0.85, 0.85].map((sx) => (
                <mesh key={sx} position={[sx, 1.35, -1.4]} castShadow>
                  <cylinderGeometry args={[0.05, 0.06, 2.55, 10]} />
                  <meshStandardMaterial color="#64748b" metalness={0.86} roughness={0.24} />
                </mesh>
              ))}
              <mesh position={[0, 2.75, -1.4]} castShadow>
                <boxGeometry args={[3.1, 2.0, 0.16]} />
                <meshStandardMaterial color="#3c4654" metalness={0.82} roughness={0.26} />
              </mesh>
              <mesh position={[0, 2.75, -1.3]}>
                <planeGeometry args={[2.9, 1.8]} />
                <meshStandardMaterial map={tex} emissive="#ffffff" emissiveMap={tex} emissiveIntensity={0.4} />
              </mesh>
            </group>
          );
        })}

        <AreaRug position={[-1.2, 0.088, 5.2]} width={5.2} depth={2.4} color="#2c2420" borderColor="#a88c5d" />
        <DesignerSofa position={[-1.2, 0.1, 5.4]} rotationY={Math.PI} width={2.8} />
        <GlbProp url="/models/interior/coffee-table.glb" position={[-1.2, 0.1, 4.1]} scale={1.55} shadowMap={contactShadowTex} shadowRadius={1.0} />
        <LoungeArmchair position={[-3.8, 0.1, 4.8]} rotationY={2.4} />
        <LoungeArmchair position={[1.4, 0.1, 4.8]} rotationY={-2.4} />
        <BrassArcFloorLamp position={[-4.8, 0.08, 4.2]} rotationY={0.85} />
        <GlbProp url="/models/interior/bookcase.glb" position={[-5.4, 0.1, -3.8]} rotation={[0, 0.72, 0]} scale={2.2} />
        <GlbProp url="/models/interior/wall-art.glb" position={[3.2, 1.7, -5.2]} rotation={[0, -0.45, 0]} scale={2.0} />
        <GlbProp url="/models/interior/ceiling-pendant.glb" position={[0.4, 5.1, 0.4]} scale={1.4} />
        <IndoorPlanterTree position={[3.4, 0.1, 4.2]} scale={0.9} />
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
      </group>

      {/* ===================================================================== */}
      {/* FLOOR 4 (Y=63.04): EXPERIENCE — Executive Career Timeline & Lounge    */}
      {/* ===================================================================== */}
      <group position={[0, 63.04 + floorShiftY(4), 0]} name="Interior_Floor_4_Experience">
        <mesh position={[-0.6, 0.04, 0]} receiveShadow>
          <cylinderGeometry args={[8.1, 8.1, 0.08, 40]} />
          <meshStandardMaterial
            map={travertinePbr.map}
            roughnessMap={travertinePbr.roughnessMap}
            normalMap={quality.enableNormalMaps ? travertinePbr.normalMap : null}
            normalScale={new THREE.Vector2(0.32, 0.32)}
            aoMap={quality.enableAO ? travertinePbr.aoMap : null}
            aoMapIntensity={0.62}
            roughness={0.42}
            metalness={0.08}
          />
        </mesh>
        <mesh position={[0.2, 0.09, 0]} receiveShadow>
          <boxGeometry args={[10.8, 0.04, 10.6]} />
          <meshStandardMaterial
            map={woodTex}
            roughnessMap={oakPbr.roughnessMap}
            normalMap={quality.enableNormalMaps ? oakPbr.normalMap : null}
            normalScale={new THREE.Vector2(0.3, 0.3)}
            aoMap={quality.enableAO ? oakPbr.aoMap : null}
            aoMapIntensity={0.58}
            roughness={0.46}
          />
        </mesh>
        <InteriorRoomShell
          radius={7.9}
          wallHeight={7.0}
          coveColor="#d1fae5"
          pilasterCount={5}
          slatMap={slatPbr}
          enableNormalMaps={quality.enableNormalMaps}
          enableAO={quality.enableAO}
        />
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
              {[-0.95, 0.95].map((sx) => (
                <mesh key={sx} position={[sx, 0.6, 0]}>
                  <cylinderGeometry args={[0.05, 0.06, 0.56, 8]} />
                  <meshStandardMaterial color="#64748b" metalness={0.84} roughness={0.24} />
                </mesh>
              ))}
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

        {/* South-West Break Lounge cleanly clear of Elevator Entrance & Exhibition Bays */}
        <AreaRug position={[-4.2, 0.116, 4.0]} width={3.2} depth={2.8} color="#1f2d2b" borderColor="#8f7a56" />
        <DesignerSofa position={[-4.4, 0.1, 4.9]} rotationY={Math.PI} width={2.5} />
        <LoungeArmchair position={[-2.9, 0.1, 3.6]} rotationY={-0.65} />
        <BrassArcFloorLamp position={[-5.7, 0.11, 4.3]} rotationY={0.9} />
        <GlbProp url="/models/interior/coffee-table.glb" position={[-4.4, 0.11, 3.6]} scale={1.35} shadowMap={contactShadowTex} shadowRadius={0.9} />
        <GlbProp url="/models/interior/planter-divider.glb" position={[-5.2, 0.1, -3.6]} rotation={[0, 0.45, 0]} scale={1.9} />
        <GlbProp url="/models/interior/wall-art.glb" position={[-5.4, 1.65, -4.4]} rotation={[0, 0.72, 0]} scale={1.9} />
        <GlbProp url="/models/interior/ceiling-pendant.glb" position={[1.0, 5.2, 0.2]} scale={1.45} />
        <IndoorPlanterTree position={[4.6, 0.1, 4.2]} scale={0.9} />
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
      </group>

      {/* ===================================================================== */}
      {/* TOP FLOOR (Y=75.3): CONTACT — Luxury Penthouse (Ref Image 83ab5c97)   */}
      {/* ===================================================================== */}
      <group position={[4.5, 75.3 + floorShiftY(5), 0]} name="Interior_Floor_5_Contact">
        {/* Satin Polished European Oak Penthouse Deck */}
        <mesh position={[2.2, 0.08, 0]} receiveShadow>
          <boxGeometry args={[24.2, 0.16, 15.6]} />
          <meshStandardMaterial
            color="#e7dfd2"
            map={woodTex}
            roughnessMap={oakPbr.roughnessMap}
            normalMap={quality.enableNormalMaps ? oakPbr.normalMap : null}
            normalScale={new THREE.Vector2(0.3, 0.3)}
            aoMap={quality.enableAO ? oakPbr.aoMap : null}
            aoMapIntensity={0.6}
            roughness={0.38}
            metalness={0.06}
            envMapIntensity={1.38}
          />
        </mesh>
        <ElevatorVestibuleFrame floorY={0.16} xPos={-7.42} />

        {/* Architectural Cantilevered Mezzanine Bridge (x = -3.8..+3.8, clears Contact Console & aligns stair at +3.8!) */}
        <group position={[0.0, 4.6, 0]}>
          <mesh castShadow>
            <boxGeometry args={[7.6, 0.28, 8.2]} />
            <meshStandardMaterial color="#3c4654" metalness={0.82} roughness={0.26} />
          </mesh>
          {/* Steel underside support columns & angled cantilever fascia struts */}
          {[-3.0, 3.0].map((sx) => (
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
                <boxGeometry args={[7.6, 0.96, 0.06]} />
                <meshStandardMaterial color="#bae6fd" transparent opacity={0.28} roughness={0.08} metalness={0.55} />
              </mesh>
              <mesh position={[0, 0.5, 0]}>
                <boxGeometry args={[7.6, 0.07, 0.1]} />
                <meshStandardMaterial color="#cbd5e1" metalness={0.92} roughness={0.2} />
              </mesh>
            </group>
          ))}
          {/* Upper Mezzanine Strategy Desk (2.0m W x 1.21m H) with Monitor flush on desk surface (y=1.35) */}
          <GlbProp url="/models/interior/office-desk.glb" position={[0.4, 0.14, -1.6]} scale={2.0} shadowMap={contactShadowTex} shadowRadius={1.4} />
          <GlbProp url="/models/interior/desk-monitor.glb" position={[0.4, 1.35, -1.65]} scale={0.58} />
          <LoungeArmchair position={[-1.8, 0.14, 1.6]} rotationY={0.5} />
          <LoungeArmchair position={[1.6, 0.14, 1.6]} rotationY={-0.5} />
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
              <mesh>
                <boxGeometry args={[6.95, 0.18, 0.09]} />
                <meshStandardMaterial color="#586375" metalness={0.86} roughness={0.24} />
              </mesh>
              <mesh position={[0, 0.56, 0]}>
                <boxGeometry args={[6.8, 0.92, 0.04]} />
                <meshStandardMaterial color="#bae6fd" transparent opacity={0.26} roughness={0.08} metalness={0.55} />
              </mesh>
              <mesh position={[0, 1.04, 0]}>
                <boxGeometry args={[6.95, 0.06, 0.08]} />
                <meshStandardMaterial color="#cbd5e1" metalness={0.92} roughness={0.18} />
              </mesh>
            </group>
          ))}
        </group>

        {/* Real Polyfork Suspended Linear Pendant Strips over Executive Boardroom Table */}
        <GlbProp url="/models/interior/pendant-strip.glb" position={[2.4, 5.4, -0.9]} rotation={[0, Math.PI / 2, 0]} scale={3.2} />
        <GlbProp url="/models/interior/pendant-strip.glb" position={[2.4, 5.4, 0.9]} rotation={[0, Math.PI / 2, 0]} scale={3.2} />

        {/* Real Polyfork Executive Boardroom Table (3.2m W x 1.00m H) + Conference Bar + 6 Chairs */}
        <GlbProp url="/models/interior/boardroom-table.glb" position={[2.4, 0.16, 0]} rotation={[0, Math.PI / 2, 0]} scale={3.2} shadowMap={contactShadowTex} shadowRadius={2.2} />
        <GlbProp url="/models/interior/conference-cam.glb" position={[2.4, 1.15, -1.15]} rotation={[0, Math.PI / 2, 0]} scale={0.44} />
        {[0, 1, 2, 3, 4, 5].map((ci) => {
          const a = (ci / 6) * Math.PI * 2;
          return (
            <ErgonomicChair
              key={ci}
              position={[2.4 + Math.cos(a) * 1.95, 0.16, Math.sin(a) * 1.95]}
              rotationY={-a - Math.PI / 2}
            />
          );
        })}

        {/* East Panoramic Sky Lounge */}
        <AreaRug position={[9.8, 0.166, 0]} width={5.4} depth={8.6} color="#222a38" borderColor="#9e8259" />
        <DesignerSofa position={[11.2, 0.16, -3.5]} rotationY={-Math.PI / 2} width={3.0} />
        <DesignerSofa position={[11.2, 0.16, 3.5]} rotationY={-Math.PI / 2} width={3.0} />
        <LoungeArmchair position={[8.4, 0.16, -4.4]} rotationY={0.55} />
        <LoungeArmchair position={[8.4, 0.16, 4.4]} rotationY={2.55} />
        <LoungeArmchair position={[11.8, 0.16, 0]} rotationY={-Math.PI / 2} />
        <BrassArcFloorLamp position={[12.5, 0.16, -4.6]} rotationY={-2.3} />
        <BrassArcFloorLamp position={[12.5, 0.16, 4.6]} rotationY={2.3} />
        <GlbProp url="/models/interior/coffee-table.glb" position={[9.4, 0.16, 0]} rotation={[0, Math.PI / 2, 0]} scale={2.4} shadowMap={contactShadowTex} shadowRadius={1.6} />
        <IndoorPlanterTree position={[12.4, 0.16, -5.8]} scale={1.15} />
        <IndoorPlanterTree position={[12.4, 0.16, 5.8]} scale={1.15} />

        {/* Rear Left High-Tech Contact Command Console & Bookcases (clear of elevator vestibule at -7.42) */}
        <group position={[-4.6, 0.16, 0]}>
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
          <GlbProp url="/models/interior/bookcase.glb" position={[-0.2, 0, -4.4]} rotation={[0, Math.PI / 2, 0]} scale={2.4} />
          <GlbProp url="/models/interior/bookcase.glb" position={[-0.2, 0, 4.4]} rotation={[0, Math.PI / 2, 0]} scale={2.4} />
        </group>
      </group>
    </group>
  );
}
