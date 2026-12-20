import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { LIGHTING_THEMES } from '../../themes/tokens';
import { useWorldStore } from '../../store/useWorldStore';
import {
  createDisplayCardTexture,
  createIdentityWallTexture,
  createProjectPlaqueTexture,
} from '../../utils/interiorDisplays';
import { createWoodFloorTexture } from '../../utils/proceduralTextures';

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
  coveColor = '#ffdcb0',
  pilasterCount = 5,
}: {
  radius: number;
  wallHeight?: number;
  coveColor?: string;
  pilasterCount?: number;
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
      {/* Inward-facing architectural slate acoustic rear shell */}
      <mesh position={[0, wallHeight / 2 + 0.08, 0]}>
        <cylinderGeometry args={[radius, radius, wallHeight, 36, 1, true, thetaStart, thetaLength]} />
        <meshStandardMaterial color="#1f2733" roughness={0.56} metalness={0.22} side={THREE.BackSide} />
      </mesh>
      {/* Warm architectural walnut wainscot lower wainscoting band */}
      <mesh position={[0, 0.85, 0]}>
        <cylinderGeometry args={[radius - 0.04, radius - 0.04, 1.5, 36, 1, true, thetaStart, thetaLength]} />
        <meshStandardMaterial color="#523926" roughness={0.54} metalness={0.08} side={THREE.BackSide} />
      </mesh>
      {/* Brushed titanium top cornice & recessed warm LED cove */}
      <mesh position={[0, wallHeight + 0.06, 0]}>
        <cylinderGeometry args={[radius - 0.05, radius - 0.05, 0.18, 36, 1, true, thetaStart, thetaLength]} />
        <meshStandardMaterial color="#64748b" metalness={0.85} roughness={0.26} side={THREE.BackSide} />
      </mesh>
      <mesh position={[0, wallHeight - 0.08, 0]}>
        <cylinderGeometry args={[radius - 0.06, radius - 0.06, 0.08, 36, 1, true, thetaStart, thetaLength]} />
        <meshStandardMaterial color={coveColor} emissive={coveColor} emissiveIntensity={0.62} side={THREE.BackSide} />
      </mesh>
      {/* Radial brushed titanium + walnut pilaster ribs */}
      {pilasters.map((p, idx) => (
        <mesh key={idx} position={[p.x, wallHeight / 2 + 0.08, p.z]} rotation={[0, p.rotY, 0]} castShadow>
          <boxGeometry args={[0.26, wallHeight, 0.34]} />
          <meshStandardMaterial color="#4a5568" metalness={0.78} roughness={0.3} />
        </mesh>
      ))}
      {/* Subtle architectural brass perimeter floor inlay ring */}
      <mesh position={[0, 0.115, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[radius - 0.55, radius - 0.44, 48]} />
        <meshStandardMaterial color="#8c7353" metalness={0.75} roughness={0.35} />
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

  // Never expose project plaques, labels, or click targets outside in city/intro exterior mode
  const revealFloor1Projects =
    experienceState !== 'loading' &&
    experienceState !== 'intro' &&
    experienceState !== 'city' &&
    (selectedFloorIndex === 1 || towerCutaway || towerExplodedState !== 'idle' || selectedProjectId !== null);

  const theme = LIGHTING_THEMES[settings.timeOfDay];
  const nightBoost = settings.timeOfDay === 'twilight' ? 2.45 : settings.timeOfDay === 'golden_hour' ? 1.35 : 0.9;

  const woodTex = useMemo(() => createWoodFloorTexture(), []);

  // Architectural crescent mezzanine balcony geometries (Lower Gallery y=0 -> Mezzanine y=6.34)
  const { mezzanineSlabGeo, mezzanineDeckGeo } = useMemo(() => {
    const innerR = 3.85;
    const outerR = 8.45;
    const startA = -Math.PI * 0.82;
    const endA = Math.PI * 0.82;

    const slabShape = new THREE.Shape();
    slabShape.absarc(0, 0, outerR, startA, endA, false);
    slabShape.lineTo(Math.cos(endA) * innerR, Math.sin(endA) * innerR);
    slabShape.absarc(0, 0, innerR, endA, startA, true);
    slabShape.closePath();
    const slab = new THREE.ExtrudeGeometry(slabShape, { depth: 0.24, bevelEnabled: false, curveSegments: 42 });
    slab.rotateX(Math.PI / 2);

    const deckShape = new THREE.Shape();
    deckShape.absarc(0, 0, outerR - 0.16, startA + 0.02, endA - 0.02, false);
    deckShape.lineTo(Math.cos(endA - 0.02) * (innerR + 0.16), Math.sin(endA - 0.02) * (innerR + 0.16));
    deckShape.absarc(0, 0, innerR + 0.16, endA - 0.02, startA + 0.02, true);
    deckShape.closePath();
    const deck = new THREE.ExtrudeGeometry(deckShape, { depth: 0.05, bevelEnabled: false, curveSegments: 42 });
    deck.rotateX(Math.PI / 2);

    return { mezzanineSlabGeo: slab, mezzanineDeckGeo: deck };
  }, []);

  const displayTextures = useMemo(() => {
    const identity = createIdentityWallTexture(profile.name, profile.role, profile.location);
    const education = profile.education.map((deg, idx) =>
      createDisplayCardTexture({
        eyebrow: idx === 0 ? 'Graduate Thesis' : 'Undergraduate',
        title: deg.split('—')[0]?.trim() ?? 'Academic Track',
        lines: [deg.split('—')[1]?.trim() ?? '', profile.location, 'WORLDPORT Architect'],
        accentHex: '#7dd3fc',
      })
    );
    const galleryHeader = createDisplayCardTexture({
      eyebrow: 'Floor 01 · Curated Portfolio Gallery',
      title: `${projects.length} Structured Bays · 2 Tiers`,
      lines: ['Lower Hall: Bays 01–08 · Mezzanine: Bays 09–14', 'Click any 3D object to inspect details & launch link'],
      accentHex: '#38bdf8',
    });
    const projectPlaques = projects.map((proj, idx) =>
      createProjectPlaqueTexture(idx, proj.name, proj.categoryLabel?.split('|')[0]?.trim() ?? proj.category)
    );
    const skills = profile.skills.map((grp) =>
      createDisplayCardTexture({
        eyebrow: 'Technical Domain',
        title: grp.group,
        lines: grp.items,
        accentHex: '#60a5fa',
      })
    );
    const achievements = profile.achievements.map((ach) =>
      createDisplayCardTexture({
        eyebrow: `Award · ${ach.year}`,
        title: ach.title.slice(0, 26),
        lines: [ach.detail.slice(0, 38), ach.detail.slice(38, 76)].filter(Boolean),
        accentHex: '#fbbf24',
      })
    );
    const experience = profile.experience.map((exp) =>
      createDisplayCardTexture({
        eyebrow: exp.period,
        title: exp.role.slice(0, 26),
        lines: [exp.organization, exp.summary.slice(0, 38)],
        accentHex: '#34d399',
      })
    );
    const contactHub = createDisplayCardTexture({
      eyebrow: 'Penthouse Command Console',
      title: 'Direct Connect',
      lines: [profile.contact.email, 'GitHub · LinkedIn · Resume', profile.location],
      accentHex: '#7dd3fc',
    });

    return { identity, education, galleryHeader, projectPlaques, skills, achievements, experience, contactHub };
  }, [profile, projects]);

  useEffect(() => {
    return () => {
      woodTex.dispose();
      mezzanineSlabGeo.dispose();
      mezzanineDeckGeo.dispose();
      displayTextures.identity.dispose();
      displayTextures.education.forEach((t) => t.dispose());
      displayTextures.galleryHeader.dispose();
      displayTextures.projectPlaques.forEach((t) => t.dispose());
      displayTextures.skills.forEach((t) => t.dispose());
      displayTextures.achievements.forEach((t) => t.dispose());
      displayTextures.experience.forEach((t) => t.dispose());
      displayTextures.contactHub.dispose();
    };
  }, [displayTextures, woodTex]);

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

  const floorShiftY = (idx: number) => {
    if (towerExplodedState === 'expanded') {
      return idx === 0 ? -4 : idx === 1 ? 5 : idx === 2 ? 14 : idx === 3 ? 23 : idx === 4 ? 32 : 42;
    }
    return 0;
  };

  // Perimeter support colonnade angles sitting cleanly in the gaps between Lower Floor bays
  const mezzanineColumnAngles = [0.35, 1.08, 1.78, 2.34, -2.25, -1.52, -0.56];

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
          <cylinderGeometry args={[12.4, 12.4, 0.08, 40]} />
          <meshStandardMaterial color="#2a323f" roughness={0.32} metalness={0.28} />
        </mesh>
        <mesh position={[0, 0.1, 3.2]} receiveShadow>
          <boxGeometry args={[10.4, 0.05, 14.5]} />
          <meshStandardMaterial map={woodTex} roughness={0.48} metalness={0.06} />
        </mesh>
        <InteriorRoomShell radius={12.0} wallHeight={7.6} coveColor="#ffe3bd" pilasterCount={6} />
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
        <IndoorPlanterTree position={[9.2, 0.1, 5.2]} scale={1.2} />
        {(selectedFloorIndex === 0 || towerExplodedState !== 'idle') && (
          <pointLight position={[1, 8.2, 6]} color="#ffe9cc" intensity={22 * nightBoost} distance={34} decay={2} />
        )}
      </group>

      {/* ===================================================================== */}
      {/* FLOOR 1 (Y=17.08): PROJECTS — Two-Tier 14-Bay Museum Exhibition Hall  */}
      {/* ===================================================================== */}
      <group position={[0, 17.08 + floorShiftY(1), 0]} name="Interior_Floor_1_Projects">
        <mesh position={[0, 0.04, 0]} receiveShadow>
          <cylinderGeometry args={[10.4, 10.4, 0.08, 44]} />
          <meshStandardMaterial color="#242c38" roughness={0.36} metalness={0.3} />
        </mesh>
        <mesh position={[0, 0.09, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <ringGeometry args={[3.2, 9.6, 44]} />
          <meshStandardMaterial map={woodTex} roughness={0.48} />
        </mesh>
        <InteriorRoomShell radius={10.1} wallHeight={13.2} coveColor="#7dd3fc" pilasterCount={5} />
        <ElevatorVestibuleFrame />

        {/* Upper Mezzanine Crescent Balcony (Y=+6.34 above Lower Deck -> clears Floor 2 Y=+14.9 by >7m!) */}
        <group position={[0, 6.3, 0]} name="Floor1_Mezzanine_Gallery">
          <mesh geometry={mezzanineSlabGeo} castShadow receiveShadow>
            <meshStandardMaterial color="#28313f" metalness={0.78} roughness={0.3} />
          </mesh>
          <mesh geometry={mezzanineDeckGeo} position={[0, 0.04, 0]} receiveShadow>
            <meshStandardMaterial color="#4a3829" roughness={0.54} metalness={0.08} />
          </mesh>
          {/* Inner Lightwell Glass Balustrade + Stainless Handrail */}
          <mesh position={[0, 0.5, 0]}>
            <cylinderGeometry args={[3.9, 3.9, 0.92, 42, 1, true, Math.PI * 0.5 - Math.PI * 0.82, Math.PI * 1.64]} />
            <meshStandardMaterial color="#bae6fd" transparent opacity={0.22} roughness={0.08} metalness={0.5} side={THREE.DoubleSide} />
          </mesh>
          {/* Outer Mezzanine Glass Guardrail */}
          <mesh position={[0, 0.5, 0]}>
            <cylinderGeometry args={[8.36, 8.36, 0.92, 46, 1, true, Math.PI * 0.5 - Math.PI * 0.82, Math.PI * 1.64]} />
            <meshStandardMaterial color="#bae6fd" transparent opacity={0.2} roughness={0.08} metalness={0.5} side={THREE.DoubleSide} />
          </mesh>
          {/* Slim Perimeter Structural Steel Support Columns Anchored Clear of All Lower Bays */}
          {mezzanineColumnAngles.map((ang, ci) => (
            <mesh key={ci} position={[Math.cos(ang) * 8.15, -3.18, Math.sin(ang) * 8.15]} castShadow>
              <cylinderGeometry args={[0.13, 0.14, 6.1, 10]} />
              <meshStandardMaterial color="#475569" metalness={0.86} roughness={0.26} />
            </mesh>
          ))}
        </group>

        {/* Curved Helical Oak & Brushed-Steel Staircase Linking Lower Atrium to Upper Mezzanine */}
        <group name="Floor1_Mezzanine_Stairs">
          {Array.from({ length: 14 }).map((_, si) => {
            const t = si / 13;
            const ang = -0.22 - t * 1.05;
            const r = 4.32;
            const sx = Math.cos(ang) * r;
            const sz = Math.sin(ang) * r;
            const sy = 0.4 + t * 5.88;
            return (
              <group key={si} position={[sx, sy, sz]} rotation={[0, -ang, 0]}>
                <mesh castShadow>
                  <boxGeometry args={[1.05, 0.08, 0.42]} />
                  <meshStandardMaterial color="#5c422c" roughness={0.48} />
                </mesh>
                <mesh position={[0, -0.06, 0]}>
                  <boxGeometry args={[0.45, 0.08, 0.2]} />
                  <meshStandardMaterial color="#64748b" metalness={0.86} roughness={0.24} />
                </mesh>
              </group>
            );
          })}
        </group>

        {/* Rear Wall Exhibition Directory Banner — Only illuminated when inside Floor 1 / cutaway (no exterior leak!) */}
        {revealFloor1Projects && (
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

        {/* Dual Overhead Concentric Gallery Track Lighting Halo (Tucked cleanly at Y=12.6 below Floor 2 slab!) */}
        <mesh position={[0, 12.6, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[6.4, 0.12, 8, 48]} />
          <meshStandardMaterial color="#475569" metalness={0.86} roughness={0.24} />
        </mesh>
        <mesh position={[0, 12.6, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[3.4, 0.09, 8, 36]} />
          <meshStandardMaterial color="#64748b" metalness={0.86} roughness={0.24} />
        </mesh>
        {projects.map((proj, idx) => {
          const [px, , pz] = proj.anchorPosition;
          const spotAngle = Math.atan2(px, pz);
          const trackR = proj.tier === 'mezzanine' ? 6.4 : 3.4;
          return (
            <GallerySpotBarrel
              key={`spot-${idx}`}
              position={[Math.sin(spotAngle) * trackR, 12.52, Math.cos(spotAngle) * trackR]}
              rotationY={spotAngle}
            />
          );
        })}

        {/* 14 Structured Exhibition Plinths Across Lower Hall (01-08) & Upper Mezzanine (09-14) */}
        {projects.map((proj, idx) => {
          const [px, py, pz] = proj.anchorPosition;
          const topY = py - 17.08;
          const isMezz = proj.tier === 'mezzanine';
          const pedestalHeight = isMezz ? 0.66 : 0.62;
          const pedestalCenterY = topY - pedestalHeight * 0.5;
          const dist = Math.hypot(px, pz);
          const angle = Math.atan2(px, pz);
          // Point each plaque inward toward atrium center (1.2, 0) so details never face outside windows!
          const inwardAngle = Math.atan2(1.2 - px, -pz);
          const plaqueDist = 1.24;
          const plaqueTex = displayTextures.projectPlaques[idx];

          return (
            <group key={proj.id}>
              {/* Floor illuminated conduit spoke for Lower Hall bays */}
              {revealFloor1Projects && !isMezz && (
                <mesh position={[px * 0.48, 0.11, pz * 0.48]} rotation={[0, angle, 0]}>
                  <boxGeometry args={[0.12, 0.02, Math.max(0.5, dist - 2.2)]} />
                  <meshStandardMaterial color="#38bdf8" emissive="#38bdf8" emissiveIntensity={0.5} />
                </mesh>
              )}

              {/* Compact Precision Two-Tiered Exhibition Plinth (radius 1.05m, strictly inside floorplate!) */}
              <group
                position={[px, pedestalCenterY, pz]}
                onClick={(e) => {
                  if (!revealFloor1Projects) return;
                  e.stopPropagation();
                  inspectProject(proj.id);
                }}
              >
                <mesh castShadow receiveShadow>
                  <cylinderGeometry args={[1.05, 1.16, pedestalHeight, 12]} />
                  <meshStandardMaterial color="#343f52" metalness={0.74} roughness={0.3} />
                </mesh>
                <mesh position={[0, pedestalHeight * 0.5 - 0.03, 0]}>
                  <cylinderGeometry args={[0.98, 1.02, 0.06, 20]} />
                  <meshStandardMaterial color="#18202c" metalness={0.82} roughness={0.22} />
                </mesh>
                <mesh position={[0, pedestalHeight * 0.5 + 0.005, 0]} rotation={[-Math.PI / 2, 0, 0]}>
                  <ringGeometry args={[0.98, 1.04, 28]} />
                  <meshBasicMaterial color={revealFloor1Projects ? '#7dd3fc' : '#475569'} />
                </mesh>

                {/* Angled Stainless Stanchion Plaque Facing Inward — strictly suppressed outside tower */}
                {revealFloor1Projects && plaqueTex && (
                  <group
                    position={[Math.sin(inwardAngle) * plaqueDist, 0.04, Math.cos(inwardAngle) * plaqueDist]}
                    rotation={[0, inwardAngle, 0]}
                    onClick={(e) => {
                      e.stopPropagation();
                      inspectProject(proj.id);
                    }}
                  >
                    <mesh position={[0, 0.14, 0]}>
                      <cylinderGeometry args={[0.035, 0.05, 0.64, 8]} />
                      <meshStandardMaterial color="#94a3b8" metalness={0.88} roughness={0.22} />
                    </mesh>
                    <mesh position={[0, 0.48, 0.04]} rotation={[-0.42, 0, 0]}>
                      <boxGeometry args={[1.18, 0.52, 0.045]} />
                      <meshStandardMaterial color="#334155" metalness={0.82} roughness={0.25} />
                    </mesh>
                    <mesh position={[0, 0.48, 0.072]} rotation={[-0.42, 0, 0]}>
                      <planeGeometry args={[1.1, 0.44]} />
                      <meshStandardMaterial
                        map={plaqueTex}
                        emissive="#ffffff"
                        emissiveMap={plaqueTex}
                        emissiveIntensity={0.38}
                      />
                    </mesh>
                  </group>
                )}
              </group>
            </group>
          );
        })}

        {/* Central Exhibition Viewing Lounge beneath double-height lightwell */}
        <DesignerSofa position={[0.6, 0.1, 0.1]} rotationY={Math.PI / 2} width={2.8} />
        <BrassArcFloorLamp position={[0.4, 0.09, 1.9]} rotationY={-0.6} />
        {(selectedFloorIndex === 1 || towerExplodedState !== 'idle') && (
          <>
            <pointLight position={[0, 9.2, 0]} color="#e6f2ff" intensity={24 * nightBoost} distance={38} decay={2} />
            <pointLight position={[4, 12.2, 2]} color="#dbeafe" intensity={18 * nightBoost} distance={32} decay={2} />
          </>
        )}
      </group>

      {/* ===================================================================== */}
      {/* FLOOR 2 (Y=33.04): TECHNICAL SKILLS — Systems Engineering Lab         */}
      {/* ===================================================================== */}
      <group position={[0, 33.04 + floorShiftY(2), 0]} name="Interior_Floor_2_Skills">
        <mesh position={[0, 0.04, 0]} receiveShadow>
          <cylinderGeometry args={[9.8, 9.8, 0.08, 36]} />
          <meshStandardMaterial color="#252e3c" roughness={0.38} metalness={0.26} />
        </mesh>
        <mesh position={[1.4, 0.09, 0]} receiveShadow>
          <boxGeometry args={[12.5, 0.04, 10.5]} />
          <meshStandardMaterial map={woodTex} roughness={0.5} />
        </mesh>
        <InteriorRoomShell radius={9.4} wallHeight={7.2} coveColor="#60a5fa" pilasterCount={5} />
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
        <AreaRug position={[1.6, 0.116, 0.5]} width={6.0} depth={6.0} color="#1f2937" borderColor="#64748b" />
        <group position={[1.6, 0.86, 0.5]}>
          <mesh>
            <cylinderGeometry args={[2.2, 2.0, 0.12, 28]} />
            <meshStandardMaterial color="#3c526b" transparent opacity={0.65} roughness={0.1} metalness={0.7} />
          </mesh>
          <mesh position={[0, -0.38, 0]}>
            <cylinderGeometry args={[0.75, 0.95, 0.72, 16]} />
            <meshStandardMaterial color="#475569" metalness={0.82} roughness={0.26} />
          </mesh>
          {/* Floating Geometric Hologram Core above collaboration table */}
          <mesh position={[0, 0.68, 0]} rotation={[0.4, 0.6, 0]}>
            <icosahedronGeometry args={[0.48, 0]} />
            <meshStandardMaterial color="#7dd3fc" emissive="#38bdf8" emissiveIntensity={0.85} wireframe />
          </mesh>
          {[0, 1, 2, 3].map((ci) => {
            const ca = (ci / 4) * Math.PI * 2 + Math.PI / 4;
            return (
              <ErgonomicChair
                key={ci}
                position={[Math.cos(ca) * 2.65, -0.78, Math.sin(ca) * 2.65]}
                rotationY={-ca - Math.PI / 2}
              />
            );
          })}
        </group>
        <RectangularPendantChandelier position={[1.6, 6.1, 0.5]} width={4.2} depth={4.2} dropY={1.1} />

        {/* 4 Dedicated Domain Workstation Display Pods with Chairs & Compute Towers */}
        {displayTextures.skills.map((tex, i) => {
          const positions: Array<[number, number, number]> = [
            [-1.8, 0.1, -5.2],
            [5.2, 0.1, -4.6],
            [6.2, 0.1, 2.2],
            [-1.4, 0.1, 5.4],
          ];
          const rots = [0.25, -0.45, -1.65, 2.9];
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

        <IndoorPlanterTree position={[7.4, 0.1, -1.8]} scale={0.95} />
        <BrassArcFloorLamp position={[7.2, 0.11, -3.5]} rotationY={-2.2} />
        {(selectedFloorIndex === 2 || towerExplodedState !== 'idle') && (
          <pointLight position={[2, 7.2, 1]} color="#dbeafe" intensity={24 * nightBoost} distance={32} decay={2} />
        )}
      </group>

      {/* ===================================================================== */}
      {/* FLOOR 3 (Y=48.04): ACHIEVEMENTS — Honors & Trophy Salon               */}
      {/* ===================================================================== */}
      <group position={[0, 48.04 + floorShiftY(3), 0]} name="Interior_Floor_3_Achievements">
        <mesh position={[0, 0.04, 0]} receiveShadow>
          <cylinderGeometry args={[8.6, 8.6, 0.08, 32]} />
          <meshStandardMaterial map={woodTex} roughness={0.46} />
        </mesh>
        <InteriorRoomShell radius={8.2} wallHeight={7.0} coveColor="#fde68a" pilasterCount={5} />
        <ElevatorVestibuleFrame />

        {displayTextures.achievements.map((tex, idx) => {
          const x = -3.4 + idx * 3.6;
          const z = -2.8;
          return (
            <group key={idx} position={[x, 0.1, z]}>
              <mesh position={[0, 2.8, -1.6]} castShadow>
                <boxGeometry args={[3.1, 2.0, 0.16]} />
                <meshStandardMaterial color="#3c4654" metalness={0.82} roughness={0.26} />
              </mesh>
              <mesh position={[0, 2.8, -1.5]}>
                <planeGeometry args={[2.9, 1.8]} />
                <meshStandardMaterial map={tex} emissive="#ffffff" emissiveMap={tex} emissiveIntensity={0.4} />
              </mesh>
              <mesh position={[0, 0.65, 1.8]} castShadow>
                <cylinderGeometry args={[0.62, 0.72, 1.3, 16]} />
                <meshStandardMaterial color="#2f3847" metalness={0.76} roughness={0.28} />
              </mesh>
              <mesh position={[0, 1.62, 1.8]} rotation={[0.22, idx * 0.7, 0.15]}>
                <octahedronGeometry args={[0.42, 0]} />
                <meshStandardMaterial color="#fde68a" metalness={0.94} roughness={0.14} />
              </mesh>
              <mesh position={[0, 1.72, 1.8]}>
                <boxGeometry args={[1.05, 0.88, 1.05]} />
                <meshStandardMaterial color="#e0f2fe" transparent opacity={0.2} roughness={0.08} metalness={0.55} />
              </mesh>
            </group>
          );
        })}

        <AreaRug position={[0.4, 0.088, 3.2]} width={7.2} depth={3.2} color="#2c2420" borderColor="#a88c5d" />
        <mesh position={[0.4, 0.42, 2.8]} castShadow>
          <boxGeometry args={[4.4, 0.42, 1.1]} />
          <meshStandardMaterial color="#3c4452" roughness={0.72} />
        </mesh>
        <LoungeArmchair position={[-3.2, 0.1, 3.8]} rotationY={0.5} />
        <LoungeArmchair position={[4.0, 0.1, 3.8]} rotationY={-0.5} />
        <BrassArcFloorLamp position={[-4.2, 0.08, 2.5]} rotationY={0.85} />
        <RectangularPendantChandelier position={[0.4, 5.8, 0.4]} width={5.6} depth={2.4} dropY={1.1} />
        <IndoorPlanterTree position={[6.0, 0.1, 1.5]} scale={0.9} />
        {(selectedFloorIndex === 3 || towerExplodedState !== 'idle') && (
          <pointLight position={[0, 7.2, 2]} color="#ffe9c7" intensity={22 * nightBoost} distance={30} decay={2} />
        )}
      </group>

      {/* ===================================================================== */}
      {/* FLOOR 4 (Y=63.04): EXPERIENCE — Executive Career Timeline & Lounge    */}
      {/* ===================================================================== */}
      <group position={[0, 63.04 + floorShiftY(4), 0]} name="Interior_Floor_4_Experience">
        <mesh position={[0, 0.04, 0]} receiveShadow>
          <cylinderGeometry args={[8.4, 8.4, 0.08, 32]} />
          <meshStandardMaterial color="#28313f" roughness={0.42} metalness={0.26} />
        </mesh>
        <mesh position={[0.8, 0.09, 0]} receiveShadow>
          <boxGeometry args={[11.2, 0.04, 9.2]} />
          <meshStandardMaterial map={woodTex} roughness={0.46} />
        </mesh>
        <InteriorRoomShell radius={8.0} wallHeight={7.0} coveColor="#6ee7b7" pilasterCount={5} />
        <ElevatorVestibuleFrame />

        {/* Continuous Chronoline Rail Beam Linking All 3 Career Monoliths */}
        <mesh position={[1.4, 0.24, -1.8]}>
          <boxGeometry args={[9.0, 0.08, 0.2]} />
          <meshStandardMaterial color="#34d399" emissive="#10b981" emissiveIntensity={0.62} />
        </mesh>

        {displayTextures.experience.map((tex, idx) => {
          const x = -2.0 + idx * 3.4;
          return (
            <group key={idx} position={[x, 0.1, -1.8]}>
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

        {/* Luxury Break Lounge with Architectural Billiards/Model Table (Ref Image 83ab5c97) */}
        <AreaRug position={[0.8, 0.116, 3.6]} width={8.4} depth={3.0} color="#1f2d2b" borderColor="#8f7a56" />
        <DesignerSofa position={[0.4, 0.1, 3.8]} rotationY={Math.PI} width={3.4} />
        <LoungeArmchair position={[-2.6, 0.1, 3.4]} rotationY={0.75} />
        <BrassArcFloorLamp position={[-3.9, 0.11, 4.2]} rotationY={1.1} />
        <group position={[4.0, 0.56, 3.4]}>
          <mesh castShadow>
            <boxGeometry args={[2.2, 0.14, 1.25]} />
            <meshStandardMaterial color="#2d3748" metalness={0.8} roughness={0.25} />
          </mesh>
          <mesh position={[0, 0.08, 0]}>
            <boxGeometry args={[1.9, 0.02, 0.96]} />
            <meshStandardMaterial color="#1f513b" roughness={0.88} />
          </mesh>
        </group>
        <RectangularPendantChandelier position={[1.0, 5.8, 1.4]} width={5.4} depth={3.2} dropY={1.1} />
        <IndoorPlanterTree position={[6.2, 0.1, 2.2]} scale={0.9} />
        {(selectedFloorIndex === 4 || towerExplodedState !== 'idle') && (
          <pointLight position={[1, 7.2, 1]} color="#dcfce7" intensity={22 * nightBoost} distance={30} decay={2} />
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
        <RectangularPendantChandelier position={[3.8, 7.6, 1.6]} width={6.2} depth={4.4} dropY={2.4} />

        {/* Central Executive Glass Briefing Table + Holo Core + 6 Chairs */}
        <group position={[3.8, 0.86, 1.6]}>
          <mesh castShadow>
            <cylinderGeometry args={[3.0, 2.85, 0.14, 32]} />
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
                position={[Math.cos(a) * 3.55, -0.7, Math.sin(a) * 3.55]}
                rotationY={-a - Math.PI / 2}
              />
            );
          })}
        </group>

        {/* East Panoramic Sky Lounge: Twin Sofas + 3 Cognac Leather Chairs + Coffee Table */}
        <AreaRug position={[10.4, 0.166, 0]} width={5.4} depth={8.2} color="#222a38" borderColor="#9e8259" />
        <DesignerSofa position={[11.2, 0.16, -3.5]} rotationY={-Math.PI / 2} width={3.0} />
        <DesignerSofa position={[11.2, 0.16, 3.5]} rotationY={-Math.PI / 2} width={3.0} />
        <LoungeArmchair position={[8.6, 0.16, -4.6]} rotationY={0.55} />
        <LoungeArmchair position={[8.6, 0.16, 4.6]} rotationY={2.55} />
        <LoungeArmchair position={[11.9, 0.16, 0]} rotationY={-Math.PI / 2} />
        <BrassArcFloorLamp position={[12.7, 0.16, -4.8]} rotationY={-2.3} />
        <BrassArcFloorLamp position={[12.7, 0.16, 4.8]} rotationY={2.3} />
        <mesh position={[9.6, 0.42, 0]}>
          <boxGeometry args={[1.45, 0.08, 2.8]} />
          <meshStandardMaterial color="#1f2937" roughness={0.12} metalness={0.65} />
        </mesh>
        <IndoorPlanterTree position={[12.4, 0.16, -6.2]} scale={1.15} />
        <IndoorPlanterTree position={[12.4, 0.16, 6.2]} scale={1.15} />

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
