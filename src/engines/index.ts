import { DEFAULT_PROJECTS } from '../data/defaultPortfolio';
import { AnimationManager } from './AnimationManager';
import { AssetManager } from './AssetManager';
import { CameraController } from './CameraController';
import { EnvironmentEngine } from './EnvironmentEngine';
import { ExplodedViewEngine } from './ExplodedViewEngine';
import { NavigationController } from './NavigationController';
import { ObjectInteractionEngine } from './ObjectInteractionEngine';
import { ComponentManager, ProjectManager } from './ProjectManager';
import { TowerEngine } from './TowerEngine';
import { URLManager } from './URLManager';
import { WorldEngine } from './WorldEngine';

export {
  AnimationManager,
  AssetManager,
  CameraController,
  ComponentManager,
  EnvironmentEngine,
  ExplodedViewEngine,
  NavigationController,
  ObjectInteractionEngine,
  ProjectManager,
  TowerEngine,
  URLManager,
  WorldEngine,
};

export interface WorldportRuntime {
  world: WorldEngine;
  environment: EnvironmentEngine;
  tower: TowerEngine;
  camera: CameraController;
  navigation: NavigationController;
  interaction: ObjectInteractionEngine;
  exploded: ExplodedViewEngine;
  projects: ProjectManager;
  components: ComponentManager;
  assets: AssetManager;
  animations: AnimationManager;
}

export function createWorldportRuntime(): WorldportRuntime {
  return {
    world: new WorldEngine(),
    environment: new EnvironmentEngine(),
    tower: new TowerEngine(),
    camera: new CameraController(),
    navigation: new NavigationController(),
    interaction: new ObjectInteractionEngine(),
    exploded: new ExplodedViewEngine(),
    projects: new ProjectManager(DEFAULT_PROJECTS),
    components: new ComponentManager(),
    assets: new AssetManager(),
    animations: new AnimationManager(),
  };
}
