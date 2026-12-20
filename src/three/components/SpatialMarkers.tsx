import { Html } from '@react-three/drei';
import { PROJECT_OBJECT_SCALE, TOWER_FLOORS, computeProjectInspectCameraPose } from '../../data/defaultPortfolio';
import { useWorldStore } from '../../store/useWorldStore';

export function SpatialMarkers() {
  const experienceState = useWorldStore((s) => s.experienceState);
  const selectedFloorIndex = useWorldStore((s) => s.selectedFloorIndex);
  const selectedProjectId = useWorldStore((s) => s.selectedProjectId);
  const selectedComponentId = useWorldStore((s) => s.selectedComponentId);
  const projectExplodedState = useWorldStore((s) => s.projectExplodedState);
  const towerExplodedState = useWorldStore((s) => s.towerExplodedState);
  const projects = useWorldStore((s) => s.projects);
  const selectFloor = useWorldStore((s) => s.selectFloor);
  const selectComponent = useWorldStore((s) => s.selectComponent);
  const requestCameraTransition = useWorldStore((s) => s.requestCameraTransition);

  if (
    experienceState === 'loading' ||
    experienceState === 'intro' ||
    experienceState === 'fallback_2d'
  ) {
    return null;
  }

  const activeProject = selectedProjectId
    ? projects.find((p) => p.id === selectedProjectId) ?? null
    : null;

  return (
    <group name="Spatial_3D_HUD_Markers">
      {/* Minimalist Architectural Edge Index Pins (reveal floor name cleanly on hover without cluttering 3D view!) */}
      {selectedFloorIndex === null && selectedProjectId === null && towerExplodedState === 'idle' && (
        <>
          {TOWER_FLOORS.map((floor) => {
            const x = floor.index === 5 ? 34.5 : 21.5;
            const y = floor.elevationY + 6.0;
            const z = 4.0;

            return (
              <group key={floor.key} position={[x, y, z]}>
                <Html center distanceFactor={145} zIndexRange={[10, 0]}>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      selectFloor(floor.index, true);
                    }}
                    className="group flex items-center gap-1 rounded-full border border-sky-300/35 bg-[#0b111c]/80 px-1.5 py-0.5 text-[9px] font-medium text-sky-200 shadow transition hover:border-sky-300 hover:bg-[#0d1624] cursor-pointer whitespace-nowrap"
                    title={`${floor.code} — ${floor.title}`}
                  >
                    <span className="font-mono font-bold text-sky-300">{floor.code}</span>
                    <span className="hidden group-hover:inline text-slate-200">{floor.title}</span>
                  </button>
                </Html>
              </group>
            );
          })}
        </>
      )}

      {/* Exploded Project Component Architectural Callouts (strictly scoped inside active tower floor) */}
      {selectedFloorIndex !== null && activeProject && projectExplodedState === 'expanded' && (
        <>
          {activeProject.components.map((comp) => {
            const [ax, ay, az] = activeProject.anchorPosition;
            const [cx, cy, cz] = comp.expandedTransform.position;
            const isSelected = selectedComponentId === comp.id;

            return (
              <group
                key={comp.id}
                position={[
                  ax + cx * PROJECT_OBJECT_SCALE,
                  ay + cy * PROJECT_OBJECT_SCALE + 0.72,
                  az + cz * PROJECT_OBJECT_SCALE,
                ]}
              >
                <Html center distanceFactor={14} zIndexRange={[15, 0]}>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      selectComponent(comp.id);
                      requestCameraTransition(
                        computeProjectInspectCameraPose(
                          activeProject.anchorPosition,
                          comp.expandedTransform.position,
                          true,
                          activeProject.floorIndex
                        ),
                        'focus_object'
                      );
                    }}
                    className={`rounded-lg border px-2 py-1 text-[10px] font-medium shadow-lg transition whitespace-nowrap cursor-pointer ${
                      isSelected
                        ? 'border-sky-300 bg-sky-500/45 text-white'
                        : 'border-slate-500/50 bg-[#0b111c]/92 text-slate-200 hover:border-sky-300/70'
                    }`}
                  >
                    {comp.name}
                  </button>
                </Html>
              </group>
            );
          })}
        </>
      )}
    </group>
  );
}
