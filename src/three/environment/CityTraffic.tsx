import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import type { TrafficLaneSpec } from '../../utils/cityGenerator';

interface CarAgent {
  laneIdx: number;
  offset: number;
  length: number;
  width: number;
  height: number;
  color: string;
}

const VEHICLE_PALETTE = [
  '#eab308', // NYC Yellow Cab
  '#eab308',
  '#eab308',
  '#1e242e', // Black Executive Sedan
  '#333b48',
  '#b8c0cc', // Silver SUV
  '#dde2e8', // White Van / Sedan
  '#7c2d2d', // Burgundy Sedan
  '#2c4257', // Dark Navy
];

/**
 * Instanced real-time moving Manhattan traffic:
 * Drives realistic scaled vehicles (NYC yellow cabs, sedans, SUVs) along avenues,
 * cross-streets, and waterfront elevated highways with discrete headlights & taillights.
 */
export function CityTraffic({ lanes }: { lanes: TrafficLaneSpec[] }) {
  const bodyRef = useRef<THREE.InstancedMesh>(null!);
  const cabinRef = useRef<THREE.InstancedMesh>(null!);
  const headlightRef = useRef<THREE.InstancedMesh>(null!);
  const taillightRef = useRef<THREE.InstancedMesh>(null!);

  const cars = useMemo<CarAgent[]>(() => {
    const list: CarAgent[] = [];
    lanes.forEach((lane, laneIdx) => {
      const span = lane.maxCoord - lane.minCoord;
      for (let i = 0; i < lane.carCount; i++) {
        const seed = laneIdx * 131 + i * 37;
        const frac = (i + ((seed * 17) % 10) * 0.04) / lane.carCount;
        const color = VEHICLE_PALETTE[seed % VEHICLE_PALETTE.length];
        const isVan = seed % 11 === 0;
        list.push({
          laneIdx,
          offset: frac * span,
          length: isVan ? 3.0 : 2.3,
          width: isVan ? 1.25 : 1.08,
          height: isVan ? 1.15 : 0.72,
          color: isVan ? '#dce2ea' : color,
        });
      }
    });
    return list;
  }, [lanes]);

  const progressRef = useRef<number[]>([]);
  const dummy = useMemo(() => new THREE.Object3D(), []);

  useEffect(() => {
    progressRef.current = cars.map((c) => c.offset);
    if (!bodyRef.current) return;
    const col = new THREE.Color();
    cars.forEach((car, i) => {
      col.set(car.color);
      bodyRef.current.setColorAt(i, col);
    });
    if (bodyRef.current.instanceColor) {
      bodyRef.current.instanceColor.needsUpdate = true;
    }
  }, [cars]);

  useFrame((_, delta) => {
    if (!bodyRef.current || !cabinRef.current || !headlightRef.current || !taillightRef.current) return;
    const dt = Math.min(delta, 0.05);

    for (let i = 0; i < cars.length; i++) {
      const car = cars[i];
      const lane = lanes[car.laneIdx];
      const span = lane.maxCoord - lane.minCoord;

      let pos = (progressRef.current[i] ?? car.offset) + lane.speed * dt;
      if (pos > span) pos -= span;
      progressRef.current[i] = pos;

      const travelCoord =
        lane.direction === 1 ? lane.minCoord + pos : lane.maxCoord - pos;

      const x = lane.axis === 'x' ? travelCoord : lane.fixedCoord;
      const z = lane.axis === 'z' ? travelCoord : lane.fixedCoord;
      const rotY =
        lane.axis === 'z'
          ? lane.direction === 1
            ? 0
            : Math.PI
          : lane.direction === 1
            ? Math.PI / 2
            : -Math.PI / 2;

      const fx = Math.sin(rotY);
      const fz = Math.cos(rotY);
      const rx = Math.cos(rotY);
      const rz = -Math.sin(rotY);

      // Lower chassis
      dummy.position.set(x, lane.elevationY + 0.34, z);
      dummy.rotation.set(0, rotY, 0);
      dummy.scale.set(car.width, car.height * 0.65, car.length);
      dummy.updateMatrix();
      bodyRef.current.setMatrixAt(i, dummy.matrix);

      // Upper cabin greenhouse
      dummy.position.set(x - fx * 0.14, lane.elevationY + 0.68, z - fz * 0.14);
      dummy.scale.set(car.width * 0.86, car.height * 0.56, car.length * 0.54);
      dummy.updateMatrix();
      cabinRef.current.setMatrixAt(i, dummy.matrix);

      // Pair of crisp warm headlights
      for (let side = 0; side < 2; side++) {
        const sOff = (side === 0 ? -1 : 1) * (car.width * 0.32);
        dummy.position.set(
          x + fx * (car.length * 0.51) + rx * sOff,
          lane.elevationY + 0.36,
          z + fz * (car.length * 0.51) + rz * sOff
        );
        dummy.scale.set(0.22, 0.14, 0.08);
        dummy.updateMatrix();
        headlightRef.current.setMatrixAt(i * 2 + side, dummy.matrix);

        dummy.position.set(
          x - fx * (car.length * 0.51) + rx * sOff,
          lane.elevationY + 0.38,
          z - fz * (car.length * 0.51) + rz * sOff
        );
        dummy.scale.set(0.24, 0.13, 0.08);
        dummy.updateMatrix();
        taillightRef.current.setMatrixAt(i * 2 + side, dummy.matrix);
      }
    }

    bodyRef.current.instanceMatrix.needsUpdate = true;
    cabinRef.current.instanceMatrix.needsUpdate = true;
    headlightRef.current.instanceMatrix.needsUpdate = true;
    taillightRef.current.instanceMatrix.needsUpdate = true;
  });

  if (cars.length === 0) return null;

  return (
    <group name="Zone_C_LiveTraffic">
      <instancedMesh ref={bodyRef} args={[undefined, undefined, cars.length]} frustumCulled={false}>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial metalness={0.55} roughness={0.32} />
      </instancedMesh>
      <instancedMesh ref={cabinRef} args={[undefined, undefined, cars.length]} frustumCulled={false}>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial color="#182230" metalness={0.85} roughness={0.14} />
      </instancedMesh>
      <instancedMesh ref={headlightRef} args={[undefined, undefined, cars.length * 2]} frustumCulled={false}>
        <boxGeometry args={[1, 1, 1]} />
        <meshBasicMaterial color="#fff3cf" toneMapped={false} />
      </instancedMesh>
      <instancedMesh ref={taillightRef} args={[undefined, undefined, cars.length * 2]} frustumCulled={false}>
        <boxGeometry args={[1, 1, 1]} />
        <meshBasicMaterial color="#ff4757" toneMapped={false} />
      </instancedMesh>
    </group>
  );
}
