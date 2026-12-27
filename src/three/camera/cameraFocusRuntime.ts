import * as THREE from 'three';

/**
 * High-frequency mutable camera focus state read inside R3F useFrame without
 * causing React tree re-renders every frame during OrbitControls damping or locomotion.
 */
export const cameraFocusRuntime = {
  target: new THREE.Vector3(0, 66, 0),
  distanceToTarget: 220,
  isTransitioning: false,
};
