import { useEffect, useMemo, useRef, useState } from 'react';
import { type ThreeEvent, useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { PROJECT_OBJECT_SCALE, computeProjectInspectCameraPose, getTowerExplodeFloorShiftY } from '../../data/defaultPortfolio';
import { animationManager } from '../../engines/AnimationManager';
import { ExplodedViewEngine } from '../../engines/ExplodedViewEngine';
import { useWorldStore } from '../../store/useWorldStore';
import type { PortfolioProject, ProjectComponentItem } from '../../types/worldport';
import { CUSTOM_MONOLITH_URL, GALLERY_FLOOR_INDICES, getProjectsOnFloorPage } from '../../utils/projectLayout';
import { getTapDeltaThreshold } from '../../utils/mobileViewport';

function ArchitecturalMonolithPlaceholder({ label }: { label: string }) {
  return (
    <group name={`Monolith_${label}`}>
      <mesh position={[0, 0.08, 0]} receiveShadow>
        <cylinderGeometry args={[1.05, 1.12, 0.16, 36]} />
        <meshStandardMaterial color="#e6e1d9" metalness={0.14} roughness={0.28} />
      </mesh>
      <mesh position={[0, 0.92, 0]} castShadow>
        <boxGeometry args={[0.92, 1.5, 0.24]} />
        <meshPhysicalMaterial
          color="#bae6fd"
          metalness={0.15}
          roughness={0.08}
          transmission={0.62}
          transparent
          opacity={0.78}
        />
      </mesh>
      <mesh position={[0, 0.92, 0]} rotation={[0.45, 0.5, 0]}>
        <octahedronGeometry args={[0.36, 0]} />
        <meshStandardMaterial color="#38bdf8" emissive="#0ea5e9" emissiveIntensity={0.65} metalness={0.5} roughness={0.2} />
      </mesh>
      <mesh position={[0, 1.72, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.52, 0.025, 12, 36]} />
        <meshStandardMaterial color="#d4af7a" metalness={0.86} roughness={0.22} />
      </mesh>
    </group>
  );
}

function InteractiveProjectStructure({
  project,
  isInsideTower,
}: {
  project: PortfolioProject;
  isInsideTower: boolean;
}) {
  const selectedProjectId = useWorldStore((s) => s.selectedProjectId);
  const selectedComponentId = useWorldStore((s) => s.selectedComponentId);
  const projectExplodedState = useWorldStore((s) => s.projectExplodedState);
  const towerExplodedState = useWorldStore((s) => s.towerExplodedState);
  const inspectProject = useWorldStore((s) => s.inspectProject);
  const selectComponent = useWorldStore((s) => s.selectComponent);
  const setProjectExplodedState = useWorldStore((s) => s.setProjectExplodedState);
  const setHoveredTarget = useWorldStore((s) => s.setHoveredTarget);
  const requestCameraTransition = useWorldStore((s) => s.requestCameraTransition);

  const isSelectedProject = selectedProjectId === project.id;
  const [hoveredCompId, setHoveredCompId] = useState<string | null>(null);
  const [loadedGroups, setLoadedGroups] = useState<Map<string, THREE.Object3D> | null>(null);
  const [useMonolithFallback, setUseMonolithFallback] = useState(
    project.modelUrl === CUSTOM_MONOLITH_URL
  );
  const spinGroupRef = useRef<THREE.Group>(null!);
  const compRefs = useRef<Map<string, THREE.Group>>(new Map());
  const hoverRefs = useRef<Map<string, THREE.Group>>(new Map());
  const originalEmissiveRef = useRef<Map<THREE.Material, THREE.Color>>(new Map());
  const explodeEngine = useMemo(() => new ExplodedViewEngine(), [project.id]);

  const towerShiftY = getTowerExplodeFloorShiftY(project.floorIndex, towerExplodedState === 'expanded');

  // Load real Meshopt GLB for each contextual project structure (with instant Monolith fallback)
  useEffect(() => {
    if (project.modelUrl === CUSTOM_MONOLITH_URL) {
      setUseMonolithFallback(true);
      setLoadedGroups(null);
      return;
    }
    setUseMonolithFallback(false);
    let cancelled = false;
    const loader = new GLTFLoader();
    loader.setMeshoptDecoder(MeshoptDecoder);

    const loadUrl = project.modelUrl.startsWith('/')
      ? `${project.modelUrl}?v=20261227d`
      : project.modelUrl;

    loader.load(
      loadUrl,
      (gltf) => {
        if (cancelled) return;
        const map = new Map<string, THREE.Object3D>();
        const emissives = new Map<THREE.Material, THREE.Color>();

        gltf.scene.traverse((obj) => {
          if (obj instanceof THREE.Mesh) {
            obj.castShadow = true;
            obj.receiveShadow = true;
            if (obj.material instanceof THREE.MeshStandardMaterial) {
              const cloned = obj.material.clone();
              const hasVColors = Boolean(obj.geometry.getAttribute('color'));
              if (cloned.name === 'Proj_GlassBlue') {
                cloned.color.set('#2b6ea8');
                cloned.metalness = 0.72;
                cloned.roughness = 0.08;
                cloned.transparent = true;
                cloned.opacity = 0.64;
                cloned.envMapIntensity = 1.85;
                cloned.side = THREE.DoubleSide;
              } else {
                cloned.envMapIntensity = hasVColors ? 1.18 : 1.42;
                if (hasVColors) {
                  cloned.roughness = Math.max(0.32, Math.min(0.68, cloned.roughness));
                }
                if (cloned.emissive.getHex() !== 0) {
                  cloned.emissiveIntensity = Math.min(Math.max(cloned.emissiveIntensity, 0.85), 1.15);
                }
              }
              obj.material = cloned;
              emissives.set(cloned, cloned.emissive.clone());
            }
          }
        });

        // Compute assembled GLB world bounds so base sits cleanly flush on the pedestal top (y = 0.000)
        gltf.scene.updateMatrixWorld(true);
        const fullBox = new THREE.Box3().setFromObject(gltf.scene);
        const liftFixY = Number.isFinite(fullBox.min.y) ? -fullBox.min.y : 0;

        for (const comp of project.components) {
          const found = gltf.scene.getObjectByName(comp.meshGroupName);
          if (found) {
            // Preserve quantized node TRS intact — only normalize any residual global minY offset
            if (Math.abs(liftFixY) > 0.0005) {
              found.position.y += liftFixY;
            }
            map.set(comp.id, found);
          }
        }

        if (map.size === 0) {
          setUseMonolithFallback(true);
          return;
        }
        originalEmissiveRef.current = emissives;
        setLoadedGroups(map);
      },
      undefined,
      (err) => {
        console.warn(`Falling back to architectural monolith for ${project.modelUrl}:`, err);
        if (!cancelled) setUseMonolithFallback(true);
      }
    );

    return () => {
      cancelled = true;
    };
  }, [project.components, project.modelUrl]);

  // Reset stale animations & transforms immediately whenever a different project is chosen or deselected
  useEffect(() => {
    if (isSelectedProject) {
      // Schedule crisp mechanical disassembly order: top cap opens upward first -> middle modules split outward -> base slides cleanly last
      // (Reassembly automatically executes exact LIFO reverse so lower parts dock before upper crown seals!)
      const indexedByHeight = project.components
        .map((c, idx) => ({ idx, y: c.expandedTransform.position[1] }))
        .sort((a, b) => b.y - a.y);
      const orderByIdx = new Map<number, number>();
      indexedByHeight.forEach((entry, rank) => orderByIdx.set(entry.idx, rank));

      explodeEngine.registerParts(
        'project',
        project.id,
        project.components.map((c, idx) => {
          const rank = orderByIdx.get(idx) ?? idx;
          return {
            id: c.id,
            meshName: c.meshGroupName,
            originalTransform: c.originalTransform,
            expandedTransform: c.expandedTransform,
            delaySec: rank * 0.14,
            durationSec: 0.48,
          };
        })
      );
    } else {
      animationManager.killChannel(`proj-explode-${project.id}`);
      explodeEngine.forceReset();
      setHoveredCompId(null);
    }

    for (const c of project.components) {
      const grp = compRefs.current.get(c.id);
      if (grp) {
        grp.position.set(...c.originalTransform.position);
        grp.rotation.set(...c.originalTransform.rotation);
      }
      const hGrp = hoverRefs.current.get(c.id);
      if (hGrp) hGrp.position.y = 0;
    }
  }, [explodeEngine, isSelectedProject, project.id, project.components]);

  const isHoveredWhole = hoveredCompId !== null;
  const originalColorRef = useRef<Map<THREE.Material, THREE.Color>>(new Map());

  // Highlight hovered & selected projects clearly AND highlight active exploded component distinctly
  useEffect(() => {
    if (!loadedGroups) return;
    for (const comp of project.components) {
      const grp = compRefs.current.get(comp.id);
      if (!grp) continue;
      const isActiveComp =
        isSelectedProject &&
        projectExplodedState === 'expanded' &&
        (selectedComponentId === comp.id || hoveredCompId === comp.id);
      const isWholeFocus =
        (isSelectedProject && projectExplodedState !== 'expanded') ||
        (!isSelectedProject && isHoveredWhole);
      const shouldDim =
        isSelectedProject &&
        projectExplodedState === 'expanded' &&
        (selectedComponentId !== null || hoveredCompId !== null) &&
        !isActiveComp;

      grp.traverse((child) => {
        if (child instanceof THREE.Mesh && child.material instanceof THREE.MeshStandardMaterial) {
          if (!originalColorRef.current.has(child.material)) {
            originalColorRef.current.set(child.material, child.material.color.clone());
          }
          const origCol = originalColorRef.current.get(child.material)!;
          const origEm = originalEmissiveRef.current.get(child.material);
          if (child.material.emissiveMap) {
            if (origEm) child.material.emissive.copy(origEm);
            child.material.emissiveIntensity = isActiveComp ? 0.95 : shouldDim ? 0.35 : 0.78;
          } else if (isActiveComp) {
            child.material.color.copy(origCol).multiplyScalar(1.08);
            child.material.emissive.set('#38bdf8');
            child.material.emissiveIntensity = 0.38;
          } else if (isWholeFocus && hoveredCompId !== null) {
            child.material.color.copy(origCol).multiplyScalar(1.05);
            child.material.emissive.set('#38bdf8');
            child.material.emissiveIntensity = 0.2;
          } else if (isSelectedProject && projectExplodedState !== 'expanded') {
            child.material.color.copy(origCol).multiplyScalar(1.02);
            child.material.emissive.set('#38bdf8');
            child.material.emissiveIntensity = 0.1;
          } else if (shouldDim) {
            child.material.color.copy(origCol).multiplyScalar(0.76);
            if (origEm) child.material.emissive.copy(origEm);
            child.material.emissiveIntensity = origEm && origEm.getHex() !== 0 ? 0.22 : 0;
          } else {
            child.material.color.copy(origCol);
            if (origEm) {
              child.material.emissive.copy(origEm);
              child.material.emissiveIntensity = origEm.getHex() === 0 ? 0 : 0.78;
            }
          }
        }
      });
    }
  }, [hoveredCompId, isHoveredWhole, isSelectedProject, loadedGroups, project.components, projectExplodedState, selectedComponentId]);

  // Execute reversible GSAP expansion / collapse timeline cleanly on per-project ExplodedViewEngine
  useEffect(() => {
    if (!isSelectedProject) return;

    if (projectExplodedState === 'expanding') {
      if (!explodeEngine.beginExpand()) {
        explodeEngine.forceReset();
        explodeEngine.beginExpand();
      }
      const startT = Math.min(0.99, Math.max(0, explodeEngine.getSnapshot().progress));
      const proxy = { t: startT };
      const tl = animationManager.createTimeline(`proj-explode-${project.id}`, {
        onUpdate: () => {
          explodeEngine.setProgress(proxy.t);
          for (const state of explodeEngine.getSnapshot().parts) {
            const grp = compRefs.current.get(state.id);
            if (!grp) continue;
            grp.position.set(...state.currentTransform.position);
            grp.rotation.set(...state.currentTransform.rotation);
          }
        },
        onComplete: () => {
          explodeEngine.completeExpand();
          setProjectExplodedState('expanded');
        },
      });
      tl.to(proxy, {
        t: 1,
        duration: animationManager.effectiveDuration(Math.max(0.25, 1.12 * (1 - startT))),
        ease: 'none',
      });
    } else if (projectExplodedState === 'collapsing') {
      if (!explodeEngine.beginCollapse()) {
        explodeEngine.forceReset();
        for (const c of project.components) {
          const grp = compRefs.current.get(c.id);
          if (grp) {
            grp.position.set(...c.originalTransform.position);
            grp.rotation.set(...c.originalTransform.rotation);
          }
        }
        setProjectExplodedState('idle');
        return;
      }

      const startT = Math.max(0.01, explodeEngine.getSnapshot().progress);
      const proxy = { t: startT };
      const tl = animationManager.createTimeline(`proj-explode-${project.id}`, {
        onUpdate: () => {
          explodeEngine.setProgress(proxy.t);
          for (const state of explodeEngine.getSnapshot().parts) {
            const grp = compRefs.current.get(state.id);
            if (!grp) continue;
            grp.position.set(...state.currentTransform.position);
            grp.rotation.set(...state.currentTransform.rotation);
          }
        },
        onComplete: () => {
          explodeEngine.completeCollapse();
          for (const c of project.components) {
            const grp = compRefs.current.get(c.id);
            if (grp) {
              grp.position.set(...c.originalTransform.position);
              grp.rotation.set(...c.originalTransform.rotation);
            }
          }
          setProjectExplodedState('idle');
        },
      });
      tl.to(proxy, {
        t: 0,
        duration: animationManager.effectiveDuration(Math.max(0.25, 0.98 * startT)),
        ease: 'none',
      });
    }
  }, [explodeEngine, isSelectedProject, project, projectExplodedState, setProjectExplodedState]);

  const anchorRotY = project.anchorRotationY ?? Math.PI / 2;
  const baseWorldY = project.anchorPosition[1] + towerShiftY + 0.008;

  useFrame((_, delta) => {
    if (!isInsideTower) return;

    // Museum exhibition poise with gentle hover scale emphasis (never fights exploded base transform)
    if (spinGroupRef.current) {
      const targetHoverY = baseWorldY + (hoveredCompId !== null && !isSelectedProject ? 0.07 : 0);
      if (Math.abs(spinGroupRef.current.position.y - targetHoverY) > 0.001) {
        spinGroupRef.current.position.y = THREE.MathUtils.lerp(
          spinGroupRef.current.position.y,
          targetHoverY,
          Math.min(1, delta * 10)
        );
      }
      const targetScale =
        PROJECT_OBJECT_SCALE * (isSelectedProject ? 1.02 : hoveredCompId !== null ? 1.045 : 1.0);
      if (Math.abs(spinGroupRef.current.scale.x - targetScale) > 0.001) {
        const nextS = THREE.MathUtils.lerp(spinGroupRef.current.scale.x, targetScale, Math.min(1, delta * 10));
        spinGroupRef.current.scale.setScalar(nextS);
      }
      if (Math.abs(spinGroupRef.current.rotation.y - anchorRotY) > 0.002) {
        spinGroupRef.current.rotation.y = THREE.MathUtils.lerp(
          spinGroupRef.current.rotation.y,
          anchorRotY,
          Math.min(1, delta * 10)
        );
      }
    }

    const step = Math.min(1, delta * 10);
    const expandedMode = isSelectedProject && projectExplodedState === 'expanded';
    for (const c of project.components) {
      const hGrp = hoverRefs.current.get(c.id);
      if (!hGrp) continue;
      const isActive = expandedMode && (hoveredCompId === c.id || selectedComponentId === c.id);
      const targetLift = isActive ? 0.16 : 0;
      if (Math.abs(hGrp.position.y - targetLift) > 0.002) {
        hGrp.position.y = THREE.MathUtils.lerp(hGrp.position.y, targetLift, step);
      } else if (hGrp.position.y !== targetLift) {
        hGrp.position.y = targetLift;
      }
    }
  });

  const handleComponentClick = (e: ThreeEvent<MouseEvent>, comp: ProjectComponentItem) => {
    const maxDelta = getTapDeltaThreshold(e.nativeEvent);
    if (!isInsideTower || e.delta > maxDelta) return;
    e.stopPropagation();
    if (!isSelectedProject) {
      inspectProject(project.id);
      return;
    }

    if (projectExplodedState === 'idle') {
      setProjectExplodedState('expanding');
      return;
    }

    if (projectExplodedState === 'expanded' || projectExplodedState === 'focusing_component') {
      explodeEngine.focusPart(comp.id);
      selectComponent(comp.id);
      const pose = computeProjectInspectCameraPose(
        [project.anchorPosition[0], project.anchorPosition[1] + towerShiftY, project.anchorPosition[2]],
        comp.expandedTransform.position,
        true,
        project.floorIndex,
        anchorRotY
      );
      requestCameraTransition(pose, 'focus_object');
    }
  };

  if (useMonolithFallback) {
    return (
      <group
        ref={spinGroupRef}
        position={[project.anchorPosition[0], baseWorldY, project.anchorPosition[2]]}
        rotation={[0, anchorRotY, 0]}
        scale={PROJECT_OBJECT_SCALE}
        name={`Project_${project.id}`}
        onClick={(e) => {
          const maxDelta = getTapDeltaThreshold(e.nativeEvent);
          if (!isInsideTower || e.delta > maxDelta) return;
          e.stopPropagation();
          inspectProject(project.id);
        }}
      >
        <ArchitecturalMonolithPlaceholder label={project.id} />
      </group>
    );
  }

  if (!loadedGroups) return null;

  return (
    <group
      ref={spinGroupRef}
      position={[
        project.anchorPosition[0],
        baseWorldY,
        project.anchorPosition[2],
      ]}
      rotation={[0, anchorRotY, 0]}
      scale={PROJECT_OBJECT_SCALE}
      name={`Project_${project.id}`}
    >
      {/* Illuminated Selection & Hover Halo Ring aligned cleanly to outer stage collar */}
      {(isSelectedProject || isHoveredWhole) && (
        <mesh position={[0, 0.092, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.84, 0.94, 48]} />
          <meshBasicMaterial
            color={isSelectedProject ? '#38bdf8' : '#7dd3fc'}
            transparent
            opacity={isSelectedProject ? 0.88 : 0.68}
            depthWrite={false}
            polygonOffset
            polygonOffsetFactor={-2}
            toneMapped={false}
          />
        </mesh>
      )}
      {project.components.map((comp) => {
        const obj = loadedGroups.get(comp.id);
        if (!obj) return null;
        return (
          <group
            key={comp.id}
            name={comp.meshGroupName}
            ref={(el) => {
              if (el) compRefs.current.set(comp.id, el);
              else compRefs.current.delete(comp.id);
            }}
            position={comp.originalTransform.position}
            rotation={comp.originalTransform.rotation}
            onPointerOver={(e) => {
              if (!isInsideTower || e.pointerType === 'touch') return;
              e.stopPropagation();
              setHoveredCompId(comp.id);
              document.body.style.cursor = 'pointer';
              setHoveredTarget({
                id: isSelectedProject && projectExplodedState === 'expanded' ? comp.id : project.id,
                kind: isSelectedProject && projectExplodedState === 'expanded' ? 'component' : 'project',
                label:
                  isSelectedProject && projectExplodedState === 'expanded'
                    ? comp.name
                    : project.name,
                subtitle:
                  isSelectedProject && projectExplodedState === 'expanded'
                    ? comp.description
                    : isSelectedProject
                      ? 'Click object to deconstruct in 3D'
                      : `${project.categoryLabel ?? project.category.toUpperCase()} · Click to inspect`,
              });
            }}
            onPointerOut={() => {
              setHoveredCompId(null);
              setHoveredTarget(null);
              document.body.style.cursor = 'auto';
            }}
            onClick={(e) => handleComponentClick(e, comp)}
          >
            <group
              ref={(el) => {
                if (el) hoverRefs.current.set(comp.id, el);
                else hoverRefs.current.delete(comp.id);
              }}
            >
              <primitive object={obj} />
            </group>
          </group>
        );
      })}
    </group>
  );
}

export function ProjectExhibition() {
  const experienceState = useWorldStore((s) => s.experienceState);
  const selectedFloorIndex = useWorldStore((s) => s.selectedFloorIndex);
  const selectedProjectId = useWorldStore((s) => s.selectedProjectId);
  const towerCutaway = useWorldStore((s) => s.towerCutaway);
  const towerExplodedState = useWorldStore((s) => s.towerExplodedState);
  const projects = useWorldStore((s) => s.projects);
  const floorPageByIndex = useWorldStore((s) => s.floorPageByIndex);

  // Keep visible projects synchronized with each floor's active Wing page (supports unlimited projects!)
  const visibleProjects = GALLERY_FLOOR_INDICES.flatMap((fi) =>
    getProjectsOnFloorPage(projects, fi, floorPageByIndex[fi] ?? 0)
  );

  // Keep active wing GLBs revealed & interactive inside the open tower
  const isInsideTower =
    experienceState !== 'loading' &&
    experienceState !== 'intro' &&
    experienceState !== 'city' &&
    (selectedFloorIndex !== null ||
      towerCutaway ||
      towerExplodedState !== 'idle' ||
      selectedProjectId !== null);

  useEffect(() => {
    if (!isInsideTower) {
      document.body.style.cursor = 'auto';
      const hovered = useWorldStore.getState().hoveredTarget;
      if (hovered?.kind === 'project' || hovered?.kind === 'component') {
        useWorldStore.getState().setHoveredTarget(null);
      }
    }
  }, [isInsideTower]);

  return (
    <group name="MultiFloor_ProjectExhibition" visible={isInsideTower}>
      {visibleProjects.map((project) => (
        <InteractiveProjectStructure
          key={project.id}
          project={project}
          isInsideTower={isInsideTower}
        />
      ))}
    </group>
  );
}
