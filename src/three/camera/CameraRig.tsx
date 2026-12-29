import { useEffect, useRef, useState } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import * as THREE from 'three';
import { animationManager } from '../../engines/AnimationManager';
import { useWorldStore, worldRuntime } from '../../store/useWorldStore';
import { cameraFocusRuntime } from './cameraFocusRuntime';

export function CameraRig() {
  const { camera, size } = useThree();
  const controlsRef = useRef<OrbitControlsImpl>(null!);

  // Adapt vertical FOV dynamically by viewport aspect so portrait smartphones keep wide horizontal framing
  useEffect(() => {
    if (camera instanceof THREE.PerspectiveCamera) {
      const aspect = size.width / Math.max(1, size.height);
      const targetFov =
        aspect < 1
          ? THREE.MathUtils.clamp((2 * Math.atan(0.51 / Math.max(aspect, 0.48)) * 180) / Math.PI, 44, 72)
          : size.width < 960
            ? 46
            : 42;
      if (Math.abs(camera.fov - targetFov) > 0.1) {
        camera.fov = targetFov;
        camera.updateProjectionMatrix();
      }
    }
  }, [camera, size.width, size.height]);

  const experienceState = useWorldStore((s) => s.experienceState);
  const cameraMode = useWorldStore((s) => s.cameraMode);
  const cameraPose = useWorldStore((s) => s.cameraPose);
  const cameraRevision = useWorldStore((s) => s.cameraRevision);
  const setTowerApproachPromptVisible = useWorldStore((s) => s.setTowerApproachPromptVisible);
  const setCompassHeadingDeg = useWorldStore((s) => s.setCompassHeadingDeg);

  const isTransitioningRef = useRef(false);
  const [isTransitioning, setIsTransitioning] = useState(false);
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

      // Quick navigation shortcuts (ignore key-repeat and non-3D states)
      if (!e.repeat) {
        const store = useWorldStore.getState();
        const inActive3D =
          store.experienceState !== 'intro' &&
          store.experienceState !== 'loading' &&
          store.experienceState !== 'fallback_2d';
        if (inActive3D) {
          if (e.code === 'KeyR') {
            store.resetCamera();
          } else if (e.code === 'KeyE') {
            if (store.selectedProjectId !== null) {
              if (store.projectExplodedState === 'idle') store.setProjectExplodedState('expanding');
              else if (store.projectExplodedState === 'expanded') store.setProjectExplodedState('collapsing');
            } else {
              if (store.towerExplodedState === 'idle') store.setTowerExplodedState('expanding');
              else if (store.towerExplodedState === 'expanded') store.setTowerExplodedState('collapsing');
            }
          } else if (e.code.startsWith('Digit')) {
            const num = Number(e.code.replace('Digit', ''));
            if (num >= 0 && num <= 5) {
              store.selectFloor(num, true);
            }
          }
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

  // Smooth Bezier-arc GSAP camera interpolation without OrbitControls constraint snapping
  useEffect(() => {
    if (cameraRevision === 0 || !controlsRef.current) return;

    const controls = controlsRef.current;
    const startPos = new THREE.Vector3(camera.position.x, camera.position.y, camera.position.z);
    const endTgt = new THREE.Vector3(cameraPose.target[0], cameraPose.target[1], cameraPose.target[2]);
    const endPos = new THREE.Vector3(cameraPose.position[0], cameraPose.position[1], cameraPose.position[2]);
    const startTgt = new THREE.Vector3(controls.target.x, controls.target.y, controls.target.z);

    // Give portrait mobile viewports slightly wider pullback and center objects higher above the bottom action dock
    if (size.width < 768 && size.height > size.width) {
      const ray = new THREE.Vector3().subVectors(endPos, endTgt);
      if (cameraMode === 'focus_object') {
        endPos.copy(endTgt).addScaledVector(ray, 1.08);
        endTgt.y -= 0.16;
      } else {
        endPos.copy(endTgt).addScaledVector(ray, 1.12);
      }
    }

    const travelDist = startPos.distanceTo(endPos);
    const dy = Math.abs(endPos.y - startPos.y);
    const midPos = new THREE.Vector3().addVectors(startPos, endPos).multiplyScalar(0.5);
    const midTgt = new THREE.Vector3().addVectors(startTgt, endTgt).multiplyScalar(0.5);

    // When switching between distant floors or City<->Tower, arc gracefully outside East facade
    if (dy > 10 || (travelDist > 26 && (startPos.length() < 32 || endPos.length() < 32))) {
      midPos.x = Math.max(midPos.x, Math.max(startPos.x, endPos.x) + 10);
      midPos.y += 2.6;
    } else if (travelDist > 2.5) {
      midPos.y += 0.35;
    }

    const smoothDur = THREE.MathUtils.clamp(0.58 + travelDist * 0.0085, 0.65, 1.25);
    const progress = { t: 0 };
    const workPos = new THREE.Vector3();
    const workTgt = new THREE.Vector3();

    isTransitioningRef.current = true;
    cameraFocusRuntime.isTransitioning = true;
    setIsTransitioning(true);
    controls.minDistance = 0.5;
    controls.maxDistance = 420;
    controls.minPolarAngle = 0.02;
    controls.maxPolarAngle = Math.PI * 0.96;
    controls.enableDamping = false;

    const evalQuad = (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, u: number, out: THREE.Vector3) => {
      const inv = 1 - u;
      out.set(
        inv * inv * a.x + 2 * inv * u * b.x + u * u * c.x,
        inv * inv * a.y + 2 * inv * u * b.y + u * u * c.y,
        inv * inv * a.z + 2 * inv * u * b.z + u * u * c.z
      );
    };

    const tl = animationManager.createTimeline('camera-move', {
      onUpdate: () => {
        evalQuad(startPos, midPos, endPos, progress.t, workPos);
        evalQuad(startTgt, midTgt, endTgt, progress.t, workTgt);
        camera.position.copy(workPos);
        controls.target.copy(workTgt);
        controls.update();
      },
      onComplete: () => {
        isTransitioningRef.current = false;
        cameraFocusRuntime.isTransitioning = false;
        setIsTransitioning(false);
        controls.enableDamping = true;
        controls.update();
      },
    });

    tl.to(progress, {
      t: 1,
      duration: animationManager.effectiveDuration(smoothDur),
      ease: 'power2.inOut',
    });
  }, [camera, cameraPose, cameraRevision]);

  useFrame((_, delta) => {
    const controls = controlsRef.current;
    if (!controls) return;

    const clampedDelta = Math.min(delta, 0.05);

    // Sync live focus target & camera distance for camera-gated Depth of Field
    cameraFocusRuntime.target.copy(controls.target);
    cameraFocusRuntime.distanceToTarget = camera.position.distanceTo(controls.target);
    cameraFocusRuntime.isTransitioning = isTransitioningRef.current;

    // Cinematic opening aerial orbit revealing full 145m tower & Manhattan skyline
    if (experienceState === 'intro') {
      introAngleRef.current += clampedDelta * 0.085;
      const radius = 212;
      const camX = Math.sin(introAngleRef.current) * radius;
      const camZ = Math.cos(introAngleRef.current) * radius;
      camera.position.set(camX, 88, camZ);
      controls.target.set(0, 66, 0);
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
  const isObjectFocus = cameraMode === 'focus_object';
  const isCompactMobile = size.width < 768;

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enableDamping
      dampingFactor={0.08}
      enablePan
      screenSpacePanning={isInside}
      enableRotate={experienceState !== 'intro'}
      enableZoom={experienceState !== 'intro'}
      touches={{ ONE: THREE.TOUCH.ROTATE, TWO: THREE.TOUCH.DOLLY_PAN }}
      minDistance={isTransitioning ? 0.5 : isObjectFocus ? 2.2 : isInside ? 2.2 : 12}
      maxDistance={isTransitioning ? 460 : isObjectFocus ? 32 : isInside ? 72 : 340}
      maxPolarAngle={isTransitioning ? Math.PI * 0.96 : isObjectFocus ? Math.PI * 0.54 : Math.PI * 0.495}
      minPolarAngle={isTransitioning ? 0.02 : 0.08}
      rotateSpeed={isCompactMobile ? 0.62 : cameraMode === 'first_person' ? 0.55 : 0.78}
      zoomSpeed={isCompactMobile ? 0.84 : 0.95}
      onStart={() => {
        if (isTransitioningRef.current) {
          animationManager.killChannel('camera-move');
          isTransitioningRef.current = false;
          cameraFocusRuntime.isTransitioning = false;
          if (controlsRef.current) {
            controlsRef.current.minDistance = isObjectFocus || isInside ? 2.2 : 12;
            controlsRef.current.maxDistance = isObjectFocus ? 32 : isInside ? 72 : 340;
            controlsRef.current.enableDamping = true;
          }
          setIsTransitioning(false);
        }
      }}
    />
  );
}
