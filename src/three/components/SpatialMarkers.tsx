import { Html } from '@react-three/drei';
import { TOWER_FLOORS } from '../../data/defaultPortfolio';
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
      {/* Exterior Architectural Floor Callout Pins offset neatly beside the right silhouette edge */}
      {selectedFloorIndex === null && selectedProjectId === null && towerExplodedState === 'idle' && (
        <>
          {TOWER_FLOORS.map((floor) => {
            const x = floor.index === 5 ? 36 : 22.5;
            const y = floor.elevationY + 6.0;
            const z = 4.0;

            return (
              <group key={floor.key} position={[x, y, z]}>
                <Html center distanceFactor={135} zIndexRange={[10, 0]}>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      selectFloor(floor.index, true);
                    }}
                    className="group flex items-center gap-1.5 rounded-full border border-slate-400/35 bg-[#0d131d]/92 px-2.5 py-0.5 text-[10px] font-medium text-slate-100 shadow-md transition hover:border-sky-300/70 hover:bg-slate-800 cursor-pointer whitespace-nowrap"
                  >
                    <span className="font-mono font-bold text-sky-300">{floor.code}</span>
                    <span className="text-slate-200">{floor.title}</span>
                  </button>
                </Html>
              </group>
            );
          })}
        </>
      )}

      {/* Exploded Project Component Architectural Callouts (matching exploded diagram labels) */}
      {activeProject && projectExplodedState === 'expanded' && (
        <>
          {activeProject.components.map((comp) => {
            const [ax, ay, az] = activeProject.anchorPosition;
            const [cx, cy, cz] = comp.expandedTransform.position;
            const isSelected = selectedComponentId === comp.id;

            return (
              <group key={comp.id} position={[ax + cx, ay + cy + 1.15, az + cz]}>
                <Html center distanceFactor={16} zIndexRange={[15, 0]}>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      selectComponent(comp.id);
                      requestCameraTransition(
                        {
                          position: [ax + cx + 3.2, ay + cy + 2.0, az + cz + 4.2],
                          target: [ax + cx, ay + cy, az + cz],
                        },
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
