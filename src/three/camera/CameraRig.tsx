import { useEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import * as THREE from 'three';
import { animationManager } from '../../engines/AnimationManager';
import { useWorldStore, worldRuntime } from '../../store/useWorldStore';

export function CameraRig() {
  const { camera } = useThree();
  const controlsRef = useRef<OrbitControlsImpl>(null!);

  const experienceState = useWorldStore((s) => s.experienceState);
  const cameraMode = useWorldStore((s) => s.cameraMode);
  const cameraPose = useWorldStore((s) => s.cameraPose);
  const cameraRevision = useWorldStore((s) => s.cameraRevision);
  const setTowerApproachPromptVisible = useWorldStore((s) => s.setTowerApproachPromptVisible);
  const setCompassHeadingDeg = useWorldStore((s) => s.setCompassHeadingDeg);

  const isTransitioningRef = useRef(false);
  const introAngleRef = useRef(0.68);
  const lastApproachRef = useRef(false);
  const lastHeadingRef = useRef(0);

  const forwardVec = useRef(new THREE.Vector3());
  const rightVec = useRef(new THREE.Vector3());
  const moveDelta = useRef(new THREE.Vector3());

  // Attach global keyboard navigation listeners
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) {
        return;
      }
      worldRuntime.navigation.handleKeyChange(e.code, true);

      // Quick navigation shortcuts
      const store = useWorldStore.getState();
      if (e.code === 'KeyR') {
        store.resetCamera();
      } else if (e.code === 'KeyE' && store.experienceState !== 'intro' && store.experienceState !== 'loading') {
        const next = store.towerExplodedState === 'idle' ? 'expanding' : 'collapsing';
        store.setTowerExplodedState(next);
      } else if (e.code.startsWith('Digit')) {
        const num = Number(e.code.replace('Digit', ''));
        if (num >= 0 && num <= 5 && store.experienceState !== 'intro' && store.experienceState !== 'loading') {
          store.selectFloor(num, true);
        }
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      worldRuntime.navigation.handleKeyChange(e.code, false);
    };

    const onBlur = () => {
      worldRuntime.navigation.resetInput();
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  }, []);

  // Smooth GSAP camera interpolation scaled naturally by travel distance
  useEffect(() => {
    if (cameraRevision === 0 || !controlsRef.current) return;

    const controls = controlsRef.current;
    const proxy = {
      px: camera.position.x,
      py: camera.position.y,
      pz: camera.position.z,
      tx: controls.target.x,
      ty: controls.target.y,
      tz: controls.target.z,
    };

    const travelDist = Math.hypot(
      cameraPose.position[0] - proxy.px,
      cameraPose.position[1] - proxy.py,
      cameraPose.position[2] - proxy.pz
    );
    const smoothDur = THREE.MathUtils.clamp(0.62 + travelDist * 0.0085, 0.68, 1.28);

    isTransitioningRef.current = true;
    controls.enableDamping = false;

    const tl = animationManager.createTimeline('camera-move', {
      onUpdate: () => {
        camera.position.set(proxy.px, proxy.py, proxy.pz);
        controls.target.set(proxy.tx, proxy.ty, proxy.tz);
        controls.update();
      },
      onComplete: () => {
        isTransitioningRef.current = false;
        controls.enableDamping = true;
      },
    });

    tl.to(proxy, {
      px: cameraPose.position[0],
      py: cameraPose.position[1],
      pz: cameraPose.position[2],
      tx: cameraPose.target[0],
      ty: cameraPose.target[1],
      tz: cameraPose.target[2],
      duration: animationManager.effectiveDuration(smoothDur),
      ease: 'power3.inOut',
    });
  }, [camera, cameraPose, cameraRevision]);

  useFrame((_, delta) => {
    const controls = controlsRef.current;
    if (!controls) return;

    const clampedDelta = Math.min(delta, 0.05);

    // Cinematic opening aerial orbit revealing NYC and the central tower
    if (experienceState === 'intro') {
      introAngleRef.current += clampedDelta * 0.11;
      const radius = 168;
      const camX = Math.sin(introAngleRef.current) * radius;
      const camZ = Math.cos(introAngleRef.current) * radius;
      camera.position.set(camX, 82, camZ);
      controls.target.set(0, 62, 0);
      controls.update();
      return;
    }

    if (experienceState === 'fallback_2d' || experienceState === 'loading') {
      return;
    }

    // Apply WASD / Virtual Joystick locomotion when not mid-GSAP transition
    if (!isTransitioningRef.current) {
      const vec = worldRuntime.navigation.getMovementVector();
      if (vec.forward !== 0 || vec.strafe !== 0 || vec.vertical !== 0) {
        const speed = (cameraMode === 'interior_navigation' ? 22 : 52) * vec.speedMultiplier;

        camera.getWorldDirection(forwardVec.current);
        if (cameraMode !== 'free') {
          forwardVec.current.y = 0;
        }
        if (forwardVec.current.lengthSq() > 0.0001) {
          forwardVec.current.normalize();
        }
        rightVec.current.crossVectors(forwardVec.current, camera.up).normalize();

        moveDelta.current.set(0, 0, 0);
        moveDelta.current.addScaledVector(forwardVec.current, vec.forward * speed * clampedDelta);
        moveDelta.current.addScaledVector(rightVec.current, vec.strafe * speed * clampedDelta);
        moveDelta.current.y += vec.vertical * speed * 0.7 * clampedDelta;

        const nextPos = worldRuntime.camera.clampCameraPosition([
          camera.position.x + moveDelta.current.x,
          camera.position.y + moveDelta.current.y,
          camera.position.z + moveDelta.current.z,
        ]);

        const appliedDx = nextPos[0] - camera.position.x;
        const appliedDy = nextPos[1] - camera.position.y;
        const appliedDz = nextPos[2] - camera.position.z;

        camera.position.set(nextPos[0], nextPos[1], nextPos[2]);
        controls.target.set(
          controls.target.x + appliedDx,
          controls.target.y + appliedDy,
          controls.target.z + appliedDz
        );
        controls.update();
      } else {
        // Clamp only if camera coordinates actually violate bounds (avoids idle object churn)
        const cx = camera.position.x;
        const cy = camera.position.y;
        const cz = camera.position.z;
        const clamped = worldRuntime.camera.clampCameraPosition([cx, cy, cz]);
        if (clamped[0] !== cx || clamped[1] !== cy || clamped[2] !== cz) {
          camera.position.set(clamped[0], clamped[1], clamped[2]);
        }
      }
    }

    // Update live compass heading (throttled to >2 deg deltas to avoid unnecessary React renders)
    camera.getWorldDirection(forwardVec.current);
    const heading = Math.round(
      ((Math.atan2(forwardVec.current.x, -forwardVec.current.z) * 180) / Math.PI + 360) % 360
    );
    if (Math.abs(heading - lastHeadingRef.current) >= 2) {
      lastHeadingRef.current = heading;
      setCompassHeadingDeg(heading);
    }

    // Detect close tower approach in City mode to surface ENTER TOWER prompt
    const distFromTower = Math.hypot(camera.position.x, camera.position.z);
    const shouldShowApproach =
      experienceState === 'city' && distFromTower < 66 && camera.position.y < 52;
    if (shouldShowApproach !== lastApproachRef.current) {
      lastApproachRef.current = shouldShowApproach;
      setTowerApproachPromptVisible(shouldShowApproach);
    }
  });

  const isInside =
    cameraMode === 'interior_navigation' ||
    cameraMode === 'floor_inspection' ||
    cameraMode === 'focus_object';

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enableDamping
      dampingFactor={0.07}
      enablePan
      enableRotate={experienceState !== 'intro'}
      enableZoom={experienceState !== 'intro'}
      minDistance={isInside ? 2.0 : 24}
      maxDistance={isInside ? 85 : 320}
      maxPolarAngle={isInside ? Math.PI * 0.85 : Math.PI * 0.492}
      minPolarAngle={0.08}
      rotateSpeed={cameraMode === 'first_person' ? 0.55 : 0.78}
      zoomSpeed={0.95}
      onStart={() => {
        if (isTransitioningRef.current) {
          animationManager.killChannel('camera-move');
          isTransitioningRef.current = false;
          if (controlsRef.current) {
            controlsRef.current.enableDamping = true;
          }
        }
      }}
    />
  );
}
