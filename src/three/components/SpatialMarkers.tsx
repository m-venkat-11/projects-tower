import { Html } from '@react-three/drei';
import {
  PROJECT_OBJECT_SCALE,
  TOWER_FLOORS,
  computeProjectInspectCameraPose,
  rotateOffsetByY,
} from '../../data/defaultPortfolio';
import { useWorldStore } from '../../store/useWorldStore';
import { getProjectsOnFloorPage } from '../../utils/projectLayout';

export function SpatialMarkers() {
  const experienceState = useWorldStore((s) => s.experienceState);
  const selectedFloorIndex = useWorldStore((s) => s.selectedFloorIndex);
  const selectedProjectId = useWorldStore((s) => s.selectedProjectId);
  const selectedComponentId = useWorldStore((s) => s.selectedComponentId);
  const projectExplodedState = useWorldStore((s) => s.projectExplodedState);
  const towerExplodedState = useWorldStore((s) => s.towerExplodedState);
  const projects = useWorldStore((s) => s.projects);
  const floorPageByIndex = useWorldStore((s) => s.floorPageByIndex);
  const selectFloor = useWorldStore((s) => s.selectFloor);
  const inspectProject = useWorldStore((s) => s.inspectProject);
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
                <Html center zIndexRange={[10, 0]}>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      selectFloor(floor.index, true);
                    }}
                    className="group flex items-center gap-1 rounded-full border border-sky-300/40 bg-[#0b111c]/82 px-2 py-0.5 text-[9.5px] sm:text-[10px] font-medium text-sky-200 shadow transition hover:border-sky-300 hover:bg-[#0d1624] cursor-pointer whitespace-nowrap"
                    title={`${floor.code} — ${floor.title}`}
                  >
                    <span className="font-mono font-bold text-sky-300">{floor.code}</span>
                    <span className="hidden md:group-hover:inline text-slate-200">{floor.title}</span>
                  </button>
                </Html>
              </group>
            );
          })}
        </>
      )}

      {/* Clean In-Room Project Title Pins when standing inside a floor (never leaked outdoors!) */}
      {experienceState !== 'city' &&
        selectedFloorIndex !== null &&
        selectedProjectId === null &&
        towerExplodedState === 'idle' && (
          <>
            {getProjectsOnFloorPage(
              projects,
              selectedFloorIndex,
              floorPageByIndex[selectedFloorIndex] ?? 0
            ).map((proj, localIdx) => {
                const bayIndex = projects.findIndex((p) => p.id === proj.id) + 1;
                const [ax, ay, az] = proj.anchorPosition;
                const pinHeight = localIdx % 2 === 0 ? 1.42 : 1.76;
                return (
                  <group key={`pin-${proj.id}`} position={[ax, ay + pinHeight, az]}>
                    <Html center zIndexRange={[12, 0]}>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          inspectProject(proj.id);
                        }}
                        className="max-w-[108px] sm:max-w-none truncate rounded-full border border-sky-300/40 bg-[#0b111c]/88 px-1.5 sm:px-2 py-0.5 text-[9px] sm:text-[10px] font-medium text-white shadow backdrop-blur-sm transition hover:border-sky-300 hover:bg-sky-500/35 whitespace-nowrap cursor-pointer"
                      >
                        <span className="mr-1 font-mono text-sky-300">
                          {String(bayIndex).padStart(2, '0')}
                        </span>
                        {proj.name}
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
            const [cx, cy, cz] = rotateOffsetByY(
              comp.expandedTransform.position,
              activeProject.anchorRotationY ?? Math.PI / 2
            );
            const isSelected = selectedComponentId === comp.id;

            return (
              <group
                key={comp.id}
                position={[
                  ax + cx * PROJECT_OBJECT_SCALE,
                  ay + Math.min(2.15, (cy + 1.08) * PROJECT_OBJECT_SCALE),
                  az + cz * PROJECT_OBJECT_SCALE,
                ]}
              >
                <Html center zIndexRange={[15, 0]}>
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
                          activeProject.floorIndex,
                          activeProject.anchorRotationY ?? Math.PI / 2
                        ),
                        'focus_object'
                      );
                    }}
                    className={`max-w-[132px] sm:max-w-none truncate rounded-lg border px-2 py-1 text-[9.5px] sm:text-[10px] font-medium shadow-lg transition whitespace-nowrap cursor-pointer ${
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
