import { useEffect, useMemo, useRef } from 'react';
import { type ThreeEvent, useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { useWorldStore } from '../../store/useWorldStore';

function createExtrudedPlate(
  pts: Array<[number, number]>,
  depth: number,
  bevelSize = 0.012,
  bevelThickness = 0.012
): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) shape.lineTo(pts[i][0], pts[i][1]);
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelSegments: 3,
    steps: 1,
    bevelSize,
    bevelThickness,
  });
  geo.center();
  return geo;
}

/**
 * Movie-accurate Mark III/IV Red & Gold Armored Suit staged inside the Stark
 * horizontal-slatted Hall-of-Armor bay gantry on top of the open upper cantilever roof deck.
 * Grounded flush at Y = 87.80 (verified directly against public/models/avengers-tower.glb).
 */
export function IronManSuit() {
  const towerExplodedState = useWorldStore((s) => s.towerExplodedState);
  const requestCameraTransition = useWorldStore((s) => s.requestCameraTransition);
  const setHoveredTarget = useWorldStore((s) => s.setHoveredTarget);
  const settings = useWorldStore((s) => s.settings);

  const arcCoreMatRef = useRef<THREE.MeshStandardMaterial>(null!);
  const eyeMatRef = useRef<THREE.MeshStandardMaterial>(null!);
  const suitGroupRef = useRef<THREE.Group>(null!);
  const outerBayRef = useRef<THREE.Group>(null!);

  const geometries = useMemo(() => {
    // Sculpted calf greave lathe profile (flared shin curving cleanly to ankle)
    const calfPts = [
      new THREE.Vector2(0.068, 0.0),
      new THREE.Vector2(0.088, 0.08),
      new THREE.Vector2(0.105, 0.2),
      new THREE.Vector2(0.118, 0.34),
      new THREE.Vector2(0.106, 0.44),
      new THREE.Vector2(0.082, 0.49),
    ];
    const calf = new THREE.LatheGeometry(calfPts, 24);

    // Sculpted muscular thigh profile
    const thighPts = [
      new THREE.Vector2(0.095, 0.0),
      new THREE.Vector2(0.122, 0.14),
      new THREE.Vector2(0.138, 0.32),
      new THREE.Vector2(0.126, 0.48),
      new THREE.Vector2(0.098, 0.54),
    ];
    const thigh = new THREE.LatheGeometry(thighPts, 24);

    // Tapered forearm gauntlet profile
    const forearmPts = [
      new THREE.Vector2(0.044, 0.0),
      new THREE.Vector2(0.056, 0.12),
      new THREE.Vector2(0.072, 0.25),
      new THREE.Vector2(0.066, 0.32),
      new THREE.Vector2(0.052, 0.35),
    ];
    const forearm = new THREE.LatheGeometry(forearmPts, 20);

    // Beveled iconic gold thigh armor inlay plate
    const thighGold = createExtrudedPlate(
      [
        [-0.065, -0.2],
        [0.065, -0.2],
        [0.09, 0.1],
        [0.062, 0.21],
        [-0.062, 0.21],
        [-0.09, 0.1],
      ],
      0.048,
      0.012,
      0.014
    );

    // Beveled wide chest cuirass pectoral plate
    const chestPlate = createExtrudedPlate(
      [
        [-0.24, -0.14],
        [0.24, -0.14],
        [0.31, 0.05],
        [0.22, 0.18],
        [0.09, 0.15],
        [0.0, 0.19],
        [-0.09, 0.15],
        [-0.22, 0.18],
        [-0.31, 0.05],
      ],
      0.16,
      0.022,
      0.024
    );

    // Tapered V-shaped abdominal armor plate
    const abPlate = createExtrudedPlate(
      [
        [-0.105, -0.14],
        [0.105, -0.14],
        [0.185, 0.12],
        [-0.185, 0.12],
      ],
      0.135,
      0.016,
      0.016
    );

    // Iconic angular brushed-gold helmet faceplate
    const faceplate = createExtrudedPlate(
      [
        [-0.058, -0.105],
        [0.058, -0.105],
        [0.088, -0.02],
        [0.092, 0.08],
        [0.052, 0.128],
        [-0.052, 0.128],
        [-0.092, 0.08],
        [-0.088, -0.02],
      ],
      0.072,
      0.012,
      0.014
    );

    // Hinged knee guard plate
    const kneePlate = createExtrudedPlate(
      [
        [-0.052, -0.06],
        [0.052, -0.06],
        [0.068, 0.01],
        [0.045, 0.075],
        [-0.045, 0.075],
        [-0.068, 0.01],
      ],
      0.05,
      0.01,
      0.012
    );

    // Beveled shoulder clavicle armor wedge
    const collarWedge = createExtrudedPlate(
      [
        [-0.09, -0.032],
        [0.09, -0.032],
        [0.065, 0.038],
        [-0.065, 0.038],
      ],
      0.09,
      0.01,
      0.01
    );

    return { calf, thigh, forearm, thighGold, chestPlate, abPlate, faceplate, kneePlate, collarWedge };
  }, []);

  const materials = useMemo(() => {
    const crimson = new THREE.MeshPhysicalMaterial({
      color: '#7c0f16',
      metalness: 0.92,
      roughness: 0.17,
      clearcoat: 1.0,
      clearcoatRoughness: 0.04,
      envMapIntensity: 1.9,
    });
    const crimsonDark = new THREE.MeshPhysicalMaterial({
      color: '#52090e',
      metalness: 0.9,
      roughness: 0.24,
      clearcoat: 0.85,
      clearcoatRoughness: 0.06,
      envMapIntensity: 1.6,
    });
    const gold = new THREE.MeshPhysicalMaterial({
      color: '#d4a64a',
      metalness: 0.95,
      roughness: 0.19,
      clearcoat: 0.9,
      clearcoatRoughness: 0.06,
      envMapIntensity: 2.0,
    });
    const gunmetal = new THREE.MeshStandardMaterial({
      color: '#252b35',
      metalness: 0.88,
      roughness: 0.34,
      envMapIntensity: 1.25,
    });
    const bayTitanium = new THREE.MeshStandardMaterial({
      color: '#545b64',
      metalness: 0.8,
      roughness: 0.36,
      envMapIntensity: 1.05,
    });
    const bayFrame = new THREE.MeshStandardMaterial({
      color: '#7e848d',
      metalness: 0.82,
      roughness: 0.28,
      envMapIntensity: 1.15,
    });
    const ledStrip = new THREE.MeshBasicMaterial({
      color: '#eaf5ff',
      toneMapped: false,
    });
    const slitDark = new THREE.MeshStandardMaterial({
      color: '#12151a',
      metalness: 0.4,
      roughness: 0.6,
    });

    return { crimson, crimsonDark, gold, gunmetal, bayTitanium, bayFrame, ledStrip, slitDark };
  }, []);

  useEffect(() => {
    return () => {
      Object.values(geometries).forEach((g) => g.dispose());
      Object.values(materials).forEach((m) => m.dispose());
    };
  }, [geometries, materials]);

  // Subtle living breathing Arc Reactor pulse + smoothly follow Tower_Cantilever_UpperDeck when exploded
  const targetOffset = useMemo(() => new THREE.Vector3(), []);
  useFrame((state, delta) => {
    const t = state.clock.elapsedTime;
    const pulse = 2.6 + Math.sin(t * 2.2) * 0.42;
    if (arcCoreMatRef.current) arcCoreMatRef.current.emissiveIntensity = pulse;
    if (eyeMatRef.current) eyeMatRef.current.emissiveIntensity = 2.3 + Math.sin(t * 1.4) * 0.2;
    if (suitGroupRef.current) {
      suitGroupRef.current.rotation.y = Math.sin(t * 0.35) * 0.015;
    }
    if (outerBayRef.current) {
      if (towerExplodedState === 'expanded') targetOffset.set(16.8 + 22, 87.8 + 52, -4);
      else targetOffset.set(16.8, 87.8, 0);
      outerBayRef.current.position.lerp(targetOffset, Math.min(1, delta * 5));
    }
  });

  const handleClick = (e: ThreeEvent<MouseEvent>) => {
    if (e.delta > 5) return;
    e.stopPropagation();
    requestCameraTransition(
      {
        position: [29.9, 94.8, 8.3],
        target: [16.8, 93.4, 0],
      },
      'focus_object'
    );
  };

  const isNight = settings.timeOfDay === 'twilight';

  return (
    <group
      ref={outerBayRef}
      position={[16.8, 87.8, 0]}
      rotation={[0, Math.PI * 0.32, 0]}
      name="Roof_IronMan_ArmorBay"
      onClick={handleClick}
      onPointerOver={(e) => {
        if (e.pointerType === 'touch') return;
        e.stopPropagation();
        document.body.style.cursor = 'pointer';
        setHoveredTarget({
          id: 'iron-man-mark-armor',
          kind: 'component',
          label: 'Mark III/IV Armor Bay',
          subtitle: 'Click to inspect suit close-up',
        });
      }}
      onPointerOut={() => {
        document.body.style.cursor = 'auto';
        setHoveredTarget(null);
      }}
    >
      {/* Monumental Hero Display Scale (suit ~10.1m tall inside ~11.6m Stark Gantry Bay!) */}
      <group scale={4.65}>
        {/* ================================================================ */}
        {/* STARK HALL-OF-ARMOR TITANIUM GANTRY BAY (Ref Screenshot 3)       */}
        {/* ================================================================ */}
        <group name="ArmorBay_Gantry" position={[0, 0, -0.46]}>
          {/* Heavy Base Plinth Deck flush to Y=0 */}
          <mesh position={[0, 0.04, 0.38]} receiveShadow castShadow material={materials.bayTitanium}>
            <boxGeometry args={[1.66, 0.08, 1.05]} />
          </mesh>
          <mesh position={[0, 0.082, 0.72]} rotation={[-Math.PI / 2, 0, 0]}>
            <planeGeometry args={[1.48, 0.024]} />
            <primitive object={materials.ledStrip} attach="material" />
          </mesh>

          {/* Horizontal Brushed-Titanium Armor Slats with Glowing Cool-White Slits */}
          {Array.from({ length: 11 }).map((_, idx) => {
            const sy = 0.2 + idx * 0.215;
            return (
              <group key={idx} position={[0, sy, 0]}>
                <mesh castShadow receiveShadow material={materials.bayTitanium}>
                  <boxGeometry args={[1.42, 0.195, 0.14]} />
                </mesh>
                {[-0.46, 0.46].map((lx) => (
                  <mesh key={lx} position={[lx, -0.1, 0.072]} material={materials.ledStrip}>
                    <boxGeometry args={[0.14, 0.018, 0.012]} />
                  </mesh>
                ))}
              </group>
            );
          })}

          {/* Central Backlit Vertical Silhouette Track Behind Legs/Torso */}
          <mesh position={[0, 1.24, 0.06]} material={materials.ledStrip}>
            <boxGeometry args={[0.26, 2.32, 0.014]} />
          </mesh>
          {Array.from({ length: 9 }).map((_, idx) => (
            <mesh key={`rung-${idx}`} position={[0, 0.24 + idx * 0.24, 0.072]} material={materials.gunmetal}>
              <boxGeometry args={[0.3, 0.042, 0.032]} />
            </mesh>
          ))}

          {/* Left & Right Framing Titanium Pillars with Warm-White Inner Light Edges */}
          {[-0.78, 0.78].map((px) => (
            <group key={px} position={[px, 1.24, 0.18]}>
              <mesh castShadow receiveShadow material={materials.bayFrame}>
                <boxGeometry args={[0.18, 2.48, 0.48]} />
              </mesh>
              <mesh
                position={[px > 0 ? -0.095 : 0.095, 0, 0.14]}
                material={materials.ledStrip}
              >
                <boxGeometry args={[0.018, 2.32, 0.05]} />
              </mesh>
            </group>
          ))}

          {/* Overhead Gantry Cap Hood */}
          <mesh position={[0, 2.48, 0.22]} castShadow material={materials.bayFrame}>
            <boxGeometry args={[1.76, 0.14, 0.62]} />
          </mesh>
          <mesh position={[0, 2.4, 0.36]} material={materials.ledStrip}>
            <boxGeometry args={[1.28, 0.02, 0.12]} />
          </mesh>

          {/* Hydraulic Boot Locking Clamps Anchored Around Suit Feet */}
          {[-0.22, 0.22].map((fx) => (
            <group key={`clamp-${fx}`} position={[fx, 0.09, 0.46]}>
              <mesh position={[-0.08, 0.03, 0]} material={materials.bayFrame}>
                <boxGeometry args={[0.055, 0.06, 0.28]} />
              </mesh>
              <mesh position={[0.08, 0.03, 0]} material={materials.bayFrame}>
                <boxGeometry args={[0.055, 0.06, 0.28]} />
              </mesh>
              <mesh position={[0, 0.03, -0.14]} material={materials.gunmetal}>
                <boxGeometry args={[0.2, 0.06, 0.05]} />
              </mesh>
            </group>
          ))}
        </group>

        {/* ================================================================ */}
        {/* SCULPTED MARK III / MARK IV IRON MAN ARMORED SUIT                */}
        {/* ================================================================ */}
        <group ref={suitGroupRef} position={[0, 0.08, 0.0]} name="IronMan_MarkIV_Sculpt">
          {/* ---------------- LEGS & BOOTS ---------------- */}
          {[-1, 1].map((side) => (
            <group key={`leg-${side}`} position={[side * 0.2, 0, 0]} rotation={[0, side * 0.08, 0]}>
              {/* Armored Sabaton Boot Foot */}
              <mesh position={[0, 0.045, 0.055]} castShadow material={materials.crimson}>
                <boxGeometry args={[0.145, 0.088, 0.27]} />
              </mesh>
              <mesh position={[0, 0.042, 0.18]} rotation={[0.28, 0, 0]} castShadow material={materials.crimsonDark}>
                <boxGeometry args={[0.128, 0.065, 0.1]} />
              </mesh>
              <mesh position={[0, 0.082, 0.015]} material={materials.gunmetal}>
                <boxGeometry args={[0.148, 0.025, 0.11]} />
              </mesh>

              {/* Sculpted Tapered Crimson Shin Greave */}
              <mesh geometry={geometries.calf} position={[0, 0.08, -0.01]} castShadow material={materials.crimson} />
              {/* Gold Boot Collar Ring Accent */}
              <mesh position={[0, 0.43, 0.065]} rotation={[0.12, 0, 0]} material={materials.gold}>
                <boxGeometry args={[0.11, 0.038, 0.04]} />
              </mesh>

              {/* Hinged Knee Joint + Beveled Knee Guard */}
              <mesh position={[0, 0.56, 0]} rotation={[0, 0, Math.PI / 2]} material={materials.gunmetal}>
                <cylinderGeometry args={[0.072, 0.072, 0.16, 16]} />
              </mesh>
              <mesh geometry={geometries.kneePlate} position={[0, 0.58, 0.082]} castShadow material={materials.crimson} />

              {/* Muscular Sculpted Crimson Thigh + Signature Gold Front Armor Inlay */}
              <mesh geometry={geometries.thigh} position={[0, 0.57, 0]} castShadow material={materials.crimson} />
              <mesh
                geometry={geometries.thighGold}
                position={[0, 0.85, 0.095]}
                rotation={[-0.08, side * 0.08, 0]}
                castShadow
                material={materials.gold}
              />
            </group>
          ))}

          {/* ---------------- PELVIS, WAIST & ABDOMEN ---------------- */}
          <group position={[0, 1.09, 0]}>
            <mesh castShadow material={materials.crimsonDark}>
              <boxGeometry args={[0.36, 0.16, 0.24]} />
            </mesh>
            <mesh position={[0, -0.04, 0.06]} rotation={[0.2, 0, 0]} castShadow material={materials.crimson}>
              <boxGeometry args={[0.13, 0.18, 0.18]} />
            </mesh>
            {[-1, 1].map((side) => (
              <mesh
                key={`hip-${side}`}
                position={[side * 0.21, 0.02, 0.01]}
                rotation={[0, 0, side * -0.25]}
                castShadow
                material={materials.gold}
              >
                <boxGeometry args={[0.065, 0.15, 0.2]} />
              </mesh>
            ))}

            {/* Tapered 3-Segment Crimson Abdominal Armor + Gold Oblique Side Ribs */}
            <mesh geometry={geometries.abPlate} position={[0, 0.22, 0.02]} castShadow material={materials.crimson} />
            {[0.14, 0.23, 0.31].map((ay, idx) => (
              <mesh key={`ab-rib-${idx}`} position={[0, ay, 0.105]} material={materials.gold}>
                <boxGeometry args={[0.16 + idx * 0.035, 0.016, 0.02]} />
              </mesh>
            ))}
            {[-1, 1].map((side) => (
              <mesh
                key={`oblique-${side}`}
                position={[side * 0.18, 0.23, 0.01]}
                rotation={[0, side * 0.28, side * 0.22]}
                material={materials.gold}
              >
                <boxGeometry args={[0.065, 0.17, 0.18]} />
              </mesh>
            ))}
          </group>

          {/* ---------------- HEROIC CHEST CUIRASS & ARC REACTOR ---------------- */}
          <group position={[0, 1.56, 0.02]}>
            <mesh geometry={geometries.chestPlate} castShadow material={materials.crimson} />
            {/* Gold Trapezoid Collar Inlays */}
            {[-1, 1].map((side) => (
              <mesh
                key={`col-${side}`}
                position={[side * 0.16, 0.17, 0.075]}
                rotation={[-0.3, side * 0.18, side * -0.3]}
                material={materials.gold}
              >
                <boxGeometry args={[0.13, 0.042, 0.05]} />
              </mesh>
            ))}
            {/* Sculpted Gold Pectoral Accents */}
            {[-1, 1].map((side) => (
              <mesh
                key={`pec-trim-${side}`}
                position={[side * 0.22, -0.02, 0.098]}
                rotation={[0, side * 0.34, side * 0.38]}
                material={materials.gold}
              >
                <boxGeometry args={[0.12, 0.026, 0.025]} />
              </mesh>
            ))}

            {/* Signature Back Housing Thruster Spine */}
            <mesh position={[0, -0.02, -0.14]} castShadow material={materials.crimsonDark}>
              <boxGeometry args={[0.42, 0.36, 0.1]} />
            </mesh>

            {/* Glowing Circular Chest Arc Reactor Core */}
            <group position={[0, 0.02, 0.115]} rotation={[Math.PI / 2, 0, 0]}>
              <mesh material={materials.gunmetal}>
                <cylinderGeometry args={[0.095, 0.105, 0.04, 24]} />
              </mesh>
              <mesh position={[0, 0.014, 0]}>
                <torusGeometry args={[0.078, 0.012, 10, 24]} />
                <primitive object={materials.bayFrame} attach="material" />
              </mesh>
              <mesh position={[0, 0.016, 0]}>
                <cylinderGeometry args={[0.064, 0.064, 0.02, 24]} />
                <meshStandardMaterial
                  ref={arcCoreMatRef}
                  color="#eefaff"
                  emissive="#9be4ff"
                  emissiveIntensity={2.8}
                  toneMapped={false}
                />
              </mesh>
              <mesh position={[0, 0.028, 0]}>
                <ringGeometry args={[0.036, 0.056, 20]} />
                <meshBasicMaterial color="#ffffff" side={THREE.DoubleSide} toneMapped={false} />
              </mesh>
            </group>

            {/* Collar Ring Neckguard */}
            <mesh position={[0, 0.19, 0]} material={materials.gunmetal}>
              <cylinderGeometry args={[0.088, 0.106, 0.12, 18]} />
            </mesh>
            <mesh position={[0, 0.16, 0.06]} material={materials.crimson}>
              <cylinderGeometry args={[0.095, 0.105, 0.06, 16, 1, true, -0.9, 1.8]} />
            </mesh>
          </group>

          {/* ---------------- SHOULDERS, ARMS & REPULSOR HANDS ---------------- */}
          {[-1, 1].map((side) => (
            <group key={`arm-${side}`} position={[side * 0.34, 1.65, 0]} rotation={[0.04, 0, side * 0.16]}>
              {/* Dark Mechanical Shoulder Ball Joint */}
              <mesh material={materials.gunmetal}>
                <sphereGeometry args={[0.092, 18, 16]} />
              </mesh>
              {/* Layered Crimson Shoulder Pauldron Armor */}
              <mesh position={[side * 0.045, 0.04, 0]} rotation={[0, 0, side * -0.22]} castShadow material={materials.crimson}>
                <sphereGeometry args={[0.135, 22, 16, 0, Math.PI * 2, 0, Math.PI * 0.62]} />
              </mesh>
              <mesh
                geometry={geometries.collarWedge}
                position={[side * 0.04, 0.12, 0.01]}
                rotation={[0, 0, side * -0.22]}
                material={materials.gold}
              />

              {/* Bicep — Crimson Outer Cuff + Brushed Gold Inner Sleeve */}
              <mesh position={[side * 0.02, -0.15, 0]} castShadow material={materials.gold}>
                <cylinderGeometry args={[0.072, 0.064, 0.24, 18]} />
              </mesh>
              <mesh position={[side * 0.045, -0.13, 0.015]} castShadow material={materials.crimson}>
                <boxGeometry args={[0.068, 0.18, 0.115]} />
              </mesh>

              {/* Elbow Hydraulic Hinge + Crimson Forearm Gauntlet */}
              <group position={[side * 0.02, -0.31, 0.02]} rotation={[-0.18, 0, side * -0.08]}>
                <mesh rotation={[0, 0, Math.PI / 2]} material={materials.gunmetal}>
                  <cylinderGeometry args={[0.052, 0.052, 0.12, 14]} />
                </mesh>
                <mesh
                  geometry={geometries.forearm}
                  position={[0, -0.34, 0]}
                  castShadow
                  material={materials.crimson}
                />
                <mesh position={[0, -0.22, 0.058]} material={materials.gold}>
                  <boxGeometry args={[0.045, 0.16, 0.02]} />
                </mesh>

                {/* Articulated Gauntlet Hand & Palm Repulsor */}
                <group position={[0, -0.38, 0.01]} rotation={[0.05, side * -0.45, 0]}>
                  <mesh castShadow material={materials.crimson}>
                    <boxGeometry args={[0.068, 0.1, 0.045]} />
                  </mesh>
                  <mesh position={[0, -0.01, -0.025]} rotation={[Math.PI / 2, 0, 0]}>
                    <circleGeometry args={[0.018, 12]} />
                    <meshBasicMaterial color="#c4f1ff" toneMapped={false} />
                  </mesh>
                  {[-0.024, -0.008, 0.008, 0.024].map((fx, fi) => (
                    <mesh
                      key={fi}
                      position={[fx, -0.072, 0.008]}
                      rotation={[0.3, 0, 0]}
                      material={materials.crimsonDark}
                    >
                      <boxGeometry args={[0.014, 0.068, 0.016]} />
                    </mesh>
                  ))}
                  <mesh
                    position={[side * -0.042, -0.032, 0.016]}
                    rotation={[0.25, 0, side * 0.45]}
                    material={materials.crimsonDark}
                  >
                    <boxGeometry args={[0.016, 0.056, 0.018]} />
                  </mesh>
                </group>
              </group>
            </group>
          ))}

          {/* ---------------- SIGNATURE MARK III/IV HELMET ---------------- */}
          <group position={[0, 1.9, 0.02]} rotation={[0.04, 0, 0]}>
            {/* Rounded Crimson Cranium Dome */}
            <mesh scale={[0.92, 1.14, 1.04]} castShadow material={materials.crimson}>
              <sphereGeometry args={[0.128, 28, 22]} />
            </mesh>
            {/* Sculpted Ear Pods */}
            {[-1, 1].map((side) => (
              <mesh
                key={`ear-${side}`}
                position={[side * 0.118, -0.008, -0.005]}
                rotation={[0, 0, Math.PI / 2]}
                material={materials.gunmetal}
              >
                <cylinderGeometry args={[0.038, 0.04, 0.028, 14]} />
              </mesh>
            ))}
            {/* Iconic Beveled Brushed-Gold Faceplate */}
            <mesh geometry={geometries.faceplate} position={[0, -0.005, 0.088]} castShadow material={materials.gold} />
            {/* Dark Recessed Mouth / Chin Slit */}
            <mesh position={[0, -0.068, 0.13]} material={materials.slitDark}>
              <boxGeometry args={[0.064, 0.012, 0.014]} />
            </mesh>
            {/* Glowing Ice-White Angled Optical Eye Slits */}
            {[-1, 1].map((side) => (
              <group key={`eye-${side}`} position={[side * 0.04, 0.018, 0.13]} rotation={[0, 0, side * 0.16]}>
                <mesh material={materials.slitDark}>
                  <boxGeometry args={[0.046, 0.018, 0.014]} />
                </mesh>
                <mesh position={[0, 0, 0.005]}>
                  <boxGeometry args={[0.038, 0.01, 0.01]} />
                  <meshStandardMaterial
                    ref={side === 1 ? eyeMatRef : undefined}
                    color="#f2fbff"
                    emissive="#bdeaff"
                    emissiveIntensity={2.4}
                    toneMapped={false}
                  />
                </mesh>
              </group>
            ))}
            {/* Recessed Forehead Gold Seam Ridge */}
            <mesh position={[0, 0.105, 0.04]} rotation={[-0.35, 0, 0]} material={materials.crimsonDark}>
              <boxGeometry args={[0.056, 0.05, 0.095]} />
            </mesh>
          </group>
        </group>

        {/* Dedicated Museum Spotlights so glossy red-and-gold armor gleams Day, Sunset & Night! */}
        <pointLight position={[0.4, 2.2, 1.4]} color="#fff7eb" intensity={isNight ? 42 : 24} distance={24} decay={1.8} />
        <pointLight position={[-0.6, 1.5, -0.1]} color="#d8f0ff" intensity={isNight ? 30 : 14} distance={18} decay={1.8} />
      </group>
    </group>
  );
}
