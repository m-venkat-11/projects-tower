import type { PortfolioProject, ProjectComponentItem } from '../types/worldport';

export class ProjectManager {
  private projects: PortfolioProject[];

  constructor(initialProjects: PortfolioProject[]) {
    this.projects = initialProjects.map((p) => ({
      ...p,
      components: p.components.map((c) => ({ ...c })),
    }));
  }

  list(): PortfolioProject[] {
    return this.projects;
  }

  getById(id: string): PortfolioProject | undefined {
    return this.projects.find((p) => p.id === id);
  }

  getByFloor(floorIndex: number): PortfolioProject[] {
    return this.projects.filter((p) => p.floorIndex === floorIndex);
  }

  upsert(project: PortfolioProject): PortfolioProject[] {
    const idx = this.projects.findIndex((p) => p.id === project.id);
    if (idx >= 0) {
      this.projects[idx] = project;
    } else {
      this.projects.push(project);
    }
    return [...this.projects];
  }

  remove(projectId: string): PortfolioProject[] {
    this.projects = this.projects.filter((p) => p.id !== projectId);
    return [...this.projects];
  }
}

export class ComponentManager {
  getComponents(project: PortfolioProject): ProjectComponentItem[] {
    return project.components;
  }

  findComponent(project: PortfolioProject, componentId: string): ProjectComponentItem | undefined {
    return project.components.find((c) => c.id === componentId);
  }

  upsertComponent(project: PortfolioProject, component: ProjectComponentItem): PortfolioProject {
    const exists = project.components.some((c) => c.id === component.id);
    return {
      ...project,
      components: exists
        ? project.components.map((c) => (c.id === component.id ? component : c))
        : [...project.components, component],
    };
  }

  removeComponent(project: PortfolioProject, componentId: string): PortfolioProject {
    return {
      ...project,
      components: project.components.filter((c) => c.id !== componentId),
    };
  }
}
