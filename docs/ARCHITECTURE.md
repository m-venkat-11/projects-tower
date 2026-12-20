# WORLDPORT — Technical Architecture

> **Tagline:** THE WORLD IS YOUR PORTFOLIO.  
> **PRD Source:** [master prompt](../master%20prompt) (permanent product specification)

---

## 1. Pre-Implementation Audit

### 1.1 Workspace Inspection
- **Root directory:** `c:\Users\mvenk\v view`
- **Existing files:** `master prompt` (1,082 lines, 26,330 bytes) — permanent product requirements specification.
- **Missing scaffolding:** No `package.json`, TypeScript config, Vite config, source tree (`src/`), public asset folders (`public/`), tests, or `.env` configuration exist yet.

### 1.2 Required Dependencies
| Layer | Packages | Purpose |
|---|---|---|
| **UI & App Shell** | `react`, `react-dom`, `lucide-react`, `zustand` | Component UI, HUD panels, central state store |
| **Build & Styling** | `vite`, `@vitejs/plugin-react`, `typescript`, `tailwindcss`, `@tailwindcss/vite` | Fast ESM bundling, strict TS, utility-first charcoal/navy/ice-blue UI |
| **3D Rendering** | `three`, `@types/three`, `@react-three/fiber`, `@react-three/drei` | WebGL PBR scene graph, R3F declarative rendering, GLTF/Meshopt loading |
| **Animation** | `gsap` | Coordinated camera transitions, exploded-view timelines, staggered transforms |
| **GLB Pipeline** | `@gltf-transform/core`, `@gltf-transform/extensions`, `@gltf-transform/functions`, `meshoptimizer` | Parametric `.glb` assembly, Meshopt compression, vertex quantization, validation |
| **Backend (Phase 10)** | `@supabase/supabase-js` | Auth, Postgres RLS persistence, Storage uploads, draft/published state |
| **Testing** | `vitest`, `@testing-library/react`, `jsdom` | Engine unit tests, state machine verification, GLB manifest checks |

### 1.3 Missing External Assets & Mitigation Strategy
1. **Avengers Tower & Project 3D GLB Models:** No `.glb` models or Blender binary exist on disk.
   - *Solution:* Deterministic Node.js parametric 3D asset generator (`scripts/build-tower-glb.mjs` & later `scripts/build-project-glbs.mjs`) using `three` geometry builders + `GLTFExporter` + `@gltf-transform` (`Meshopt` + quantization) to output real, lightweight, multi-group `.glb` files into `public/models/`.
2. **Environment Maps (HDRI) & Architectural Textures:** No external `.hdr` or `.ktx2` files exist locally.
   - *Solution:* Procedural PMREM sky/horizon cubemap generator (`EnvironmentEngine`) + procedural high-res PBR canvas textures (anisotropic brushed titanium, curtain-wall glass mullion normal/roughness maps, interior illuminated window atlas, road/asphalt grid maps) + `KTX2Loader` hook ready for user-uploaded assets.
3. **Supabase Project Credentials:** No `.env` credentials configured.
   - *Solution:* Dual-mode persistence adapter (`Supabase` when `VITE_SUPABASE_URL` & `VITE_SUPABASE_ANON_KEY` exist, typed `localStorage` draft/published storage fallback otherwise).

---

## 2. System Architecture (12 Core Engines)

Business, camera, animation, and portfolio data logic live inside `src/engines/` and `src/services/`, strictly decoupled from R3F presentation meshes in `src/three/` and React HUD panels in `src/components/`.

```
src/
  app/                  # Application shell, mode routing (Public 3D / Studio / 2D Fallback)
  components/
    ui/                 # Design system primitives (glass panels, buttons, badges, progress)
    navigation/         # Top HUD, bottom-left nav guide, bottom-right minimap/compass, mobile controls
    panels/             # Floor inspector, tower arrival prompt, component detail & launch drawer
    fallback/           # Accessible 2D portfolio view with full parity
  engines/              # Pure TypeScript engines (unit-testable outside WebGL)
    WorldEngine.ts
    EnvironmentEngine.ts
    TowerEngine.ts
    CameraController.ts
    NavigationController.ts
    ObjectInteractionEngine.ts
    ExplodedViewEngine.ts
    ProjectManager.ts
    ComponentManager.ts
    AssetManager.ts
    AnimationManager.ts
    URLManager.ts
  three/
    world/              # Root R3F Canvas, performance scaling, scene wiring
    environment/        # NYC Zones A-E, instanced skyline, waterways, sky & clouds
    tower/              # Avengers Tower GLB loader, named mesh group binding, highlight & explode hooks
    interiors/          # Lobby, glass elevator core, floor interiors (Ground..Top Floor)
    objects/            # Contextual 3D project models (Hospital, AI Core, Studio, etc.)
    components/         # Interactive 3D sub-components
    camera/             # R3F camera rig synced to CameraController & NavigationController
    interactions/       # Pointer hover/click raycasting & selection visuals
    animations/         # GSAP tick integration & reduced-motion enforcement
  editor/               # Phase 8-9: WORLDPORT Studio 3D scene editor & URL Importer
  services/             # Phase 9-10: URL validation/import proxy, Supabase client & repository
  data/                 # Default configurable portfolio profile, floor metadata, projects
  types/                # Strongly typed domain, engine, GLB manifest & state contracts
  themes/               # Charcoal / deep navy / ice-blue tokens & 3D lighting presets
  utils/                # Math helpers, geometry bounding & collision utilities
scripts/
  build-tower-glb.mjs   # Generates public/models/avengers-tower.glb with named mesh groups
public/
  models/               # Optimized Meshopt .glb assets
  textures/             # Generated or uploaded textures
  environments/         # Environment assets
  images/               # Previews & thumbnails
```

### Engine Responsibilities & Data Flow
1. **WorldEngine** (`src/engines/WorldEngine.ts`): Central state orchestrator (`loading` -> `intro` -> `city` -> `tower_approach` -> `tower_interior` -> `floor_focus` -> `project_inspect` -> `exploded` | `studio` | `fallback_2d`) + quality tier (`ULTRA`, `BALANCED`, `LITE`) + reduced-motion flag.
2. **EnvironmentEngine** (`src/engines/EnvironmentEngine.ts`): Lighting presets (`golden_hour`, `daylight`, `twilight`), atmospheric fog, sun coordinates, cloud density, and city zone culling budgets per quality tier.
3. **TowerEngine** (`src/engines/TowerEngine.ts`): Registry mapping every named GLB mesh group (`Tower_LowerArch`, `Tower_MainSpine`, `Tower_CurtainGlass`, `Tower_Cantilever_Upper`, `Tower_Cantilever_Lower`, `Tower_Entrance_Lobby`, `Tower_Floor_0`..`Tower_Floor_5`, `Tower_Rooftop_Crown`, `Tower_WorldportCrest`, etc.) to interactive semantic metadata, floor index (`0..5`), world bounding boxes, and cutaway visibility states.
4. **CameraController** (`src/engines/CameraController.ts`): Deterministic target/position solver for 8 modes (`free`, `orbit`, `first_person`, `focus_object`, `floor_inspection`, `interior_navigation`, `cinematic_transition`, `return_to_world`) with smooth GSAP interpolation, collision volume checks against city blocks & tower envelope, and non-disorienting vertical pitch clamps.
5. **NavigationController** (`src/engines/NavigationController.ts`): Normalized input accumulator for WASD/Arrow keys, mouse orbit/look, scroll/pinch zoom, touch joystick vectors, `ESC` back-navigation stack, and number shortcuts (`0`-`5`, `R`, `E`).
6. **ObjectInteractionEngine** (`src/engines/ObjectInteractionEngine.ts`): Manages hover ID, selected ID, interaction lock during animations, and outline/emissive highlight targets.
7. **ExplodedViewEngine** (`src/engines/ExplodedViewEngine.ts`): Explicit finite state machine (`idle` | `expanding` | `expanded` | `focusing_component` | `collapsing`) preventing overlapping sequences, computing deterministic per-part `originalTransform` & `expandedTransform`, and supporting both **Tower Structural/Floor Deconstruction** and **Project Object Deconstruction**.
8. **ProjectManager** & 9. **ComponentManager**: Manages configurable portfolio projects, floor assignments, and component definitions with immutable state updates.
10. **AssetManager**: Tracks progressive loading progress, registers `MeshoptDecoder` / `KTX2Loader`, validates uploaded `.glb`/image MIME & byte limits, and handles GPU buffer disposal.
11. **AnimationManager**: Registry of active GSAP timelines with automatic cancellation of superseded tweens and instant-seek support for `prefers-reduced-motion`.
12. **URLManager**: Strict `http:` / `https:` validator (blocking unsafe schemes and private/SSRF targets), opens verified external pages safely (`window.open(..., '_blank', 'noopener,noreferrer')`), and records user-visible status/error states.

---

## 3. Architectural Design of the Central Landmark (Avengers Tower-Inspired)

Drawing directly from the supplied architectural reference images while maintaining original WORLDPORT branding (per PRD Section 3.1):

| Semantic GLB Group | Architectural Role | Selectable / Interactive |
|---|---|---|
| `Tower_Foundation_Plaza` | Stepped granite/steel arrival podium, perimeter security bollards, reflecting pool & stairs | Ambient / Approach anchor |
| `Tower_Entrance_Lobby` | Double-height recessed glass portal, cantilevered entrance canopy, central reception desk & elevator core base | Selectable (`ENTER TOWER`) |
| `Tower_LowerArch_Ribs` | Sweeping parabolic steel spine rising diagonally from lower-right base across the facade | Explodable exterior frame |
| `Tower_LowerAtrium_Glass` | Curved dark-blue reflective curtain-wall wedge nested inside the lower arch | Explodable glazing layer |
| `Tower_MainSpine_Cladding` | Tall brushed titanium-steel vertical fin on the west/left flank sweeping upward past the crown | Structural spine |
| `Tower_Floor_0_About` | **Ground Floor — ABOUT ME** slab, curved facade ring, and interior reception/bio gallery | Floor 0 (`0..5`) |
| `Tower_Floor_1_Projects` | **Floor 1 — PROJECTS** double-height curved gallery & holographic/pedestal bays | Floor 1 (`0..5`) |
| `Tower_Floor_2_Skills` | **Floor 2 — TECHNICAL SKILLS** curved structural deck & computing matrix racks | Floor 2 (`0..5`) |
| `Tower_Floor_3_Achievements` | **Floor 3 — ACHIEVEMENTS** mid-upper tapered floor & trophy/award plinths | Floor 3 (`0..5`) |
| `Tower_Floor_4_Experience` | **Floor 4 — EXPERIENCE** upper transition floor below the cantilever with diagonal V-struts | Floor 4 (`0..5`) |
| `Tower_Floor_5_Contact` | **Top Floor — CONTACT** cantilevered command penthouse + upper observation & landing terrace | Floor 5 (`0..5`) |
| `Tower_Cantilever_LowerDeck` | Sweeping lower cantilevered deck & recessed cylindrical under-bay | Selectable exterior / explodable |
| `Tower_Cantilever_UpperDeck` | Projecting penthouse roof/observation terrace & safety glass balustrades | Selectable exterior / explodable |
| `Tower_Rooftop_Crown` | Tiered cylindrical mechanical drums, angled roof spine, communications masts & antennas | Explodable roof cap |
| `Tower_Worldport_Crest` | Original illuminated ice-blue architectural WORLDPORT portal emblem on upper curved facade | Branded landmark crest |
| `Tower_Elevator_Core` | Continuous central structural shaft & animated glass elevator cabin running Ground -> Top | Interior navigation anchor |

---

## 4. Known Limitations (3D Models, Rendering & External Assets)

1. **Parametric GLB Generation vs. Hand-Sculpted DCC Assets:** Without Blender installed locally or external licensed `.glb` architecture packs, all 3D models are parametrically built in Three.js and compiled via `@gltf-transform` (`Meshopt` + quantized buffers). This guarantees clean topology, exact floor alignment, and named mesh groups, though organic micro-props (e.g., foliage/furniture) use crisp geometric forms rather than high-poly scans.
2. **Real-time WebGL Reflection Budget:** Curved skyscrapers with thousands of glass panes cannot run real-time multi-bounce raytracing in WebGL at 60 FPS. Reflections use a procedural PMREM sky/city environment map combined with `MeshPhysicalMaterial` (`metalness`, `roughness`, `clearcoat`, `ior`, mullion normal map) and quality-tier-controlled shadow maps.
3. **Trademark / Original Branding Compliance:** Per PRD Section 3.1, the tower replaces Marvel's trademarked "A" logo with an original sleek WORLDPORT geometric emblem while faithfully preserving the iconic silhouette, curved glass curtain wall, parabolic arch, dual cantilevered decks, and stepped rooftop spire.
4. **KTX2 Offline Transcoding:** Native `ktx`/`basisu` CLI tools are not present on the host; `.glb` assets embed optimized procedural textures + Meshopt geometry compression, while `KTX2Loader` remains wired in `AssetManager` for external KTX2 uploads.
5. **External URL Import & Supabase Access:** Arbitrary website scraping in the browser is blocked by CORS and requires a backend proxy with SSRF protection (Phase 9). Supabase operates with local draft/published persistence fallback until project credentials are supplied (Phase 10).
