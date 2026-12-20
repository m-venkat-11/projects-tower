# WORLDPORT — Phased Implementation Plan

Every phase is implemented sequentially, tested locally (typecheck, Vitest unit checks, Vite build, and browser visual/functional verification), and documented before advancing.

**Current Verified Progress:** Phases 1 through 6 are implemented and verified. Phases 7 through 12 remain on the roadmap below.

---

## Phase 1 — Application Foundation & Project Structure
- **Goal:** Establish a clean, strongly typed React + Vite + TypeScript + Tailwind v4 + R3F + Drei + GSAP + Zustand + Vitest workspace implementing all 12 core engine interfaces, portfolio data contracts, design-system UI shell, and accessible 2D fallback skeleton.
- **Files:** `package.json`, `tsconfig.json`, `vite.config.ts`, `index.html`, `src/index.css`, `src/types/worldport.ts`, `src/themes/tokens.ts`, `src/data/defaultPortfolio.ts`, `src/engines/*.ts`, `src/store/useWorldStore.ts`, `src/components/**`, `src/three/world/WorldCanvas.tsx`, `src/app/App.tsx`, `src/main.tsx`, `src/__tests__/*.test.ts`.
- **Verification:** `npx tsc --noEmit`, `npx vitest run`, `npm run build`, and live Vite server browser render check (zero console errors, UI HUD + 2D fallback toggle + basic 3D viewport active).

## Phase 2 — New York City Environment
- **Goal:** Build a 360-degree Manhattan-inspired cityscape divided into Zones A–E: Central Plaza (Zone A), instanced surrounding skyscrapers & Empire State / Chrysler-inspired silhouettes (Zone B), street grid/avenues/intersections/sidewalks/plaza lighting (Zone C), distant urban ring & East/Hudson river bridges (Zone D), and golden-hour/day/twilight atmospheric sky + volumetric-style cloud layers + PMREM reflections (Zone E).
- **Files:** `src/three/environment/*`, `src/utils/cityGenerator.ts`, `src/engines/EnvironmentEngine.ts`, updated quality tier culling (`ULTRA` / `BALANCED` / `LITE`).
- **Verification:** Unit tests for deterministic city block layout & collision exclusion zone; browser verification inspecting 360° city silhouette, water, sun shadows, and time-of-day switching.

## Phase 3 — Avengers Tower GLB Modelling & Integration
- **Goal:** Author a parametric Three.js + `@gltf-transform` pipeline (`scripts/build-tower-glb.mjs`) generating `public/models/avengers-tower.glb` (Meshopt-compressed, quantized, with named mesh groups faithfully matching reference images: parabolic lower arch, curved dark-blue glass curtain wall, brushed titanium vertical left spine, dual projecting cantilevered upper decks, recessed under-bay, stepped rooftop crown & antennas, original WORLDPORT illuminated crest, main entrance portal, and 6 distinct floor structural groups). Integrate via `TowerEngine` + R3F scene binding with hover/click selection & outline emphasis.
- **Files:** `scripts/build-tower-glb.mjs`, `public/models/avengers-tower.glb`, `src/data/towerManifest.ts`, `src/three/tower/*`, `src/engines/TowerEngine.ts`, `src/utils/proceduralTextures.ts`.
- **Verification:** Automated GLB inspection test confirming all required named mesh groups, triangle counts, and bounding alignment; live browser visual inspection comparing front, 3/4, low-angle street, and upper cantilever views against the supplied reference images.

## Phase 4 — Camera & 360-Degree Navigation + Cinematic Entry
- **Goal:** Implement smooth minimal loading screen -> aerial NYC fly-in revealing the central tower -> WORLDPORT title/tagline + `ENTER WORLD` + `Skip Intro`; implement unified `CameraController` (all 8 modes) and `NavigationController` supporting desktop (`WASD`, mouse drag, scroll zoom, click select, `ESC`, `0`-`5`, `R`, `E`) and mobile (touch look, virtual movement joystick, pinch zoom, tap select), plus bottom-left nav guide and bottom-right compass/minimap with collision boundaries.
- **Files:** `src/three/camera/CameraRig.tsx`, `src/components/navigation/*`, `src/components/ui/IntroOverlay.tsx`, `src/engines/CameraController.ts`, `src/engines/NavigationController.ts`.
- **Verification:** Unit tests for camera clamp/collision math & navigation state machine; browser test exercising Skip Intro, Enter World, Orbit, First-Person WASD, Reset, and mobile viewport layout.

## Phase 5 — Tower Interior & Floor Navigation
- **Goal:** Build cohesive architectural interiors nested inside the curved tower envelope: main ground entrance & reception lobby, continuous central glass elevator shaft with animated cabin, corridors, observation glass balustrades, and distinct furnished interior spaces for all 6 configurable portfolio floors (`0: About Me`, `1: Projects`, `2: Technical Skills`, `3: Achievements`, `4: Experience`, `5: Contact`). Support entering via the front entrance, exterior floor clicks, glass elevator controls, and top HUD navigation with cutaway wall reveal.
- **Files:** `src/three/interiors/*`, `src/components/panels/FloorInspectorPanel.tsx`, `src/components/panels/TowerArrivalPrompt.tsx`, `src/components/navigation/ElevatorPanel.tsx`.
- **Verification:** Unit tests for floor index resolution & state transitions; browser test entering the tower, riding to every floor `0..5`, inspecting cutaway interiors, and returning to city orbit.

## Phase 6 — Exploded-View Animation Engine
- **Goal:** Implement the reversible GSAP + state-machine `ExplodedViewEngine` powering both:
  1. **Tower Architectural Exploded View:** Vertical and radial separation of foundation, core, columns, floor slabs `0..5`, curved curtain-wall glazing, exterior steel arch/spine modules, cantilevered decks, and rooftop crown (matching reference diagrams 3 & 6).
  2. **Object / Component Deconstruction:** Smooth expansion of interactive 3D project assemblies into deterministic component positions with hover emphasis, click-to-focus, component preview + URL launch, and exact reversible collapse (`ESC` / Collapse button).
- **Files:** `src/engines/ExplodedViewEngine.ts`, `src/engines/AnimationManager.ts`, `src/three/animations/*`, `src/three/objects/*`, `src/components/panels/ComponentInspectorPanel.tsx`.
- **Verification:** Unit tests proving deterministic state transitions, no overlapping animation locks, and exact original transform restoration; browser E2E test toggling Tower Exploded View, expanding a Project Object, inspecting components, and collapsing back cleanly.

## Phases 7–12 (Subsequent Roadmap)
- **Phase 7:** Full library of 6 distinct contextual multi-part project GLBs (Healthcare Hospital, AI Core, Music Studio, E-Commerce Complex, Knowledge Library, Finance Vault) + safe website launching.
- **Phase 8:** WORLDPORT Studio 3-panel 3D portfolio editor (hierarchy, live viewport gizmos, properties/materials/animations, undo/redo, asset validation).
- **Phase 9:** Website-to-World Importer with secure backend SSRF-protected metadata extraction and owner review flow.
- **Phase 10:** Supabase Postgres schema + RLS policies + Storage + draft/published workflow.
- **Phase 11:** Performance optimization pass (KTX2 hooks, instancing budgets, `ULTRA`/`BALANCED`/`LITE` validation, full 2D fallback parity).
- **Phase 12:** End-to-end automated & visual QA, production build verification, and deployment configuration.
