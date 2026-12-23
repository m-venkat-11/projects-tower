import { useEffect, useRef, useState } from 'react';
import { Download, Pencil, Plus, RotateCcw, Trash2, Upload, X } from 'lucide-react';
import { TOWER_FLOORS } from '../../data/defaultPortfolio';
import { useWorldStore } from '../../store/useWorldStore';
import {
  AVAILABLE_PROJECT_MODELS,
  CUSTOM_MONOLITH_URL,
  GALLERY_FLOOR_INDICES,
  getFloorPagesInfo,
} from '../../utils/projectLayout';
import { exportProjectsJson, parseImportedProjectsJson } from '../../utils/projectStorage';

export function ProjectManagerModal() {
  const open = useWorldStore((s) => s.projectManagerOpen);
  const editingProjectId = useWorldStore((s) => s.editingProjectId);
  const projects = useWorldStore((s) => s.projects);
  const closeProjectManager = useWorldStore((s) => s.closeProjectManager);
  const addProject = useWorldStore((s) => s.addProject);
  const updateProject = useWorldStore((s) => s.updateProject);
  const deleteProject = useWorldStore((s) => s.deleteProject);
  const importProjects = useWorldStore((s) => s.importProjects);
  const resetProjectsToDefault = useWorldStore((s) => s.resetProjectsToDefault);
  const inspectProject = useWorldStore((s) => s.inspectProject);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const [name, setName] = useState('');
  const [categoryLabel, setCategoryLabel] = useState('');
  const [description, setDescription] = useState('');
  const [featuresText, setFeaturesText] = useState('');
  const [primaryUrl, setPrimaryUrl] = useState('');
  const [floorIndex, setFloorIndex] = useState(4);
  const [modelId, setModelId] = useState('custom-monolith');
  const [customModelUrl, setCustomModelUrl] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'form' | 'list'>('form');
  const [localEditId, setLocalEditId] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setFormError(null);
    if (editingProjectId) {
      const p = projects.find((x) => x.id === editingProjectId);
      if (p) {
        setLocalEditId(p.id);
        setName(p.name);
        setCategoryLabel(p.categoryLabel ?? p.category);
        setDescription(p.description);
        setFeaturesText((p.features ?? []).join(', '));
        setPrimaryUrl(p.primaryUrl);
        setFloorIndex(p.floorIndex);
        const matchModel = AVAILABLE_PROJECT_MODELS.find((m) => m.modelUrl === p.modelUrl);
        setModelId(matchModel?.id ?? 'custom-monolith');
        setCustomModelUrl(matchModel ? '' : p.modelUrl === CUSTOM_MONOLITH_URL ? '' : p.modelUrl);
        setActiveTab('form');
        return;
      }
    }
    setLocalEditId(null);
    setName('');
    setCategoryLabel('');
    setDescription('');
    setFeaturesText('');
    setPrimaryUrl('');
    setFloorIndex(4);
    setModelId('custom-monolith');
    setCustomModelUrl('');
    setActiveTab('form');
  }, [editingProjectId, open, projects]);

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const features = featuresText
      .split(/[\n,]/)
      .map((s) => s.trim())
      .filter(Boolean);

    if (localEditId) {
      const res = updateProject(localEditId, {
        name,
        categoryLabel,
        description,
        features,
        primaryUrl,
        floorIndex,
        modelId,
        customModelUrl,
      });
      if (!res.ok) {
        setFormError(res.error ?? 'Failed to update project.');
        return;
      }
      setLocalEditId(null);
      setActiveTab('list');
    } else {
      const res = addProject({
        name,
        categoryLabel,
        description,
        features,
        primaryUrl,
        floorIndex,
        modelId,
        customModelUrl,
      });
      if (!res.ok) {
        setFormError(res.error ?? 'Failed to add project.');
        return;
      }
      if (res.project) {
        closeProjectManager();
        inspectProject(res.project.id);
      }
    }
  };

  const handleExport = () => {
    const blob = new Blob([exportProjectsJson(projects)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'worldport-projects.json';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const res = parseImportedProjectsJson(text);
    if (!res.ok || !res.projects) {
      setFormError(res.error ?? 'Invalid JSON file.');
      return;
    }
    importProjects(res.projects);
    setActiveTab('list');
    e.target.value = '';
  };

  const startEdit = (id: string) => {
    const p = projects.find((x) => x.id === id);
    if (!p) return;
    setLocalEditId(p.id);
    setName(p.name);
    setCategoryLabel(p.categoryLabel ?? p.category);
    setDescription(p.description);
    setFeaturesText((p.features ?? []).join(', '));
    setPrimaryUrl(p.primaryUrl);
    setFloorIndex(p.floorIndex);
    const matchModel = AVAILABLE_PROJECT_MODELS.find((m) => m.modelUrl === p.modelUrl);
    setModelId(matchModel?.id ?? 'custom-monolith');
    setCustomModelUrl(matchModel ? '' : p.modelUrl === CUSTOM_MONOLITH_URL ? '' : p.modelUrl);
    setFormError(null);
    setActiveTab('form');
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Manage Dynamic Tower Projects"
      className="pointer-events-auto fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-3 backdrop-blur-sm"
    >
      <div className="wp-glass-panel wp-scroll flex max-h-[88dvh] w-full max-w-2xl flex-col rounded-2xl border border-sky-400/25 p-4 sm:p-6 shadow-2xl">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-slate-700/60 pb-3">
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-sky-300">
              Dynamic Tower Studio · Unlimited Bays
            </p>
            <h2 className="mt-0.5 text-lg font-semibold text-white">
              Manage Portfolio Projects ({projects.length})
            </h2>
          </div>
          <button
            type="button"
            onClick={closeProjectManager}
            aria-label="Close project manager"
            className="rounded-lg border border-slate-700 p-1.5 text-slate-300 hover:border-sky-400/40 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Mode Tabs + Import/Export Bar */}
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex gap-1 rounded-xl bg-slate-900/70 p-1 text-xs">
            <button
              type="button"
              onClick={() => {
                setLocalEditId(null);
                setName('');
                setCategoryLabel('');
                setDescription('');
                setFeaturesText('');
                setPrimaryUrl('');
                setCustomModelUrl('');
                setActiveTab('form');
              }}
              className={`inline-flex items-center gap-1 rounded-lg px-3 py-1.5 font-medium transition ${
                activeTab === 'form' ? 'bg-sky-500/25 text-sky-100 ring-1 ring-sky-400/40' : 'text-slate-400 hover:text-white'
              }`}
            >
              <Plus className="h-3.5 w-3.5" />
              {localEditId ? 'Edit Project' : 'Add New'}
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('list')}
              className={`rounded-lg px-3 py-1.5 font-medium transition ${
                activeTab === 'list' ? 'bg-sky-500/25 text-sky-100 ring-1 ring-sky-400/40' : 'text-slate-400 hover:text-white'
              }`}
            >
              All Projects ({projects.length})
            </button>
          </div>

          <div className="flex flex-wrap gap-1.5 text-[11px]">
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json"
              className="hidden"
              onChange={handleImportFile}
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900/70 px-2.5 py-1.5 text-slate-200 hover:border-sky-400/40"
            >
              <Upload className="h-3 w-3" /> Import
            </button>
            <button
              type="button"
              onClick={handleExport}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900/70 px-2.5 py-1.5 text-slate-200 hover:border-sky-400/40"
            >
              <Download className="h-3 w-3" /> Export
            </button>
            <button
              type="button"
              onClick={resetProjectsToDefault}
              className="inline-flex items-center gap-1 rounded-lg border border-rose-500/35 bg-rose-500/10 px-2.5 py-1.5 text-rose-200 hover:bg-rose-500/20"
            >
              <RotateCcw className="h-3 w-3" /> Reset
            </button>
          </div>
        </div>

        {/* Scrollable Body */}
        <div className="wp-scroll mt-3 flex-1 overflow-y-auto pr-1">
          {formError && (
            <div className="mb-3 rounded-xl border border-rose-400/45 bg-rose-500/15 px-3 py-2 text-xs text-rose-200">
              {formError}
            </div>
          )}

          {activeTab === 'form' ? (
            <form onSubmit={handleSubmit} className="space-y-3 text-xs">
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="block space-y-1">
                  <span className="font-medium text-slate-300">Project Name *</span>
                  <input
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g., Smart Traffic AI"
                    className="w-full rounded-xl border border-slate-700 bg-slate-900/80 px-3 py-2 text-white outline-none focus:border-sky-400"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="font-medium text-slate-300">Category</span>
                  <input
                    value={categoryLabel}
                    onChange={(e) => setCategoryLabel(e.target.value)}
                    placeholder="e.g., AI | Web Application"
                    className="w-full rounded-xl border border-slate-700 bg-slate-900/80 px-3 py-2 text-white outline-none focus:border-sky-400"
                  />
                </label>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <label className="block space-y-1">
                  <span className="font-medium text-slate-300">Project URL (HTTPS) *</span>
                  <input
                    required
                    type="url"
                    value={primaryUrl}
                    onChange={(e) => setPrimaryUrl(e.target.value)}
                    placeholder="https://my-project.vercel.app"
                    className="w-full rounded-xl border border-slate-700 bg-slate-900/80 px-3 py-2 text-white outline-none focus:border-sky-400"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="font-medium text-slate-300">Assign to Tower Floor</span>
                  <select
                    value={floorIndex}
                    onChange={(e) => setFloorIndex(Number(e.target.value))}
                    className="w-full rounded-xl border border-slate-700 bg-slate-900/90 px-3 py-2 text-white outline-none focus:border-sky-400"
                  >
                    {GALLERY_FLOOR_INDICES.map((fi) => {
                      const f = TOWER_FLOORS.find((t) => t.index === fi);
                      const { floorProjects, totalPages } = getFloorPagesInfo(projects, fi);
                      return (
                        <option key={fi} value={fi}>
                          {f?.code} — {f?.title} ({floorProjects.length} bays · {totalPages} wing{totalPages > 1 ? 's' : ''})
                        </option>
                      );
                    })}
                  </select>
                </label>
              </div>

              <label className="block space-y-1">
                <span className="font-medium text-slate-300">Description</span>
                <textarea
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Concise summary of what this project does..."
                  className="w-full rounded-xl border border-slate-700 bg-slate-900/80 px-3 py-2 text-white outline-none focus:border-sky-400"
                />
              </label>

              <label className="block space-y-1">
                <span className="font-medium text-slate-300">Key Features (comma-separated)</span>
                <input
                  value={featuresText}
                  onChange={(e) => setFeaturesText(e.target.value)}
                  placeholder="Real-time dashboard, Cloud sync, Mobile ready"
                  className="w-full rounded-xl border border-slate-700 bg-slate-900/80 px-3 py-2 text-white outline-none focus:border-sky-400"
                />
              </label>

              <div className="grid gap-3 sm:grid-cols-2">
                <label className="block space-y-1">
                  <span className="font-medium text-slate-300">3D Exhibit Model</span>
                  <select
                    value={modelId}
                    onChange={(e) => setModelId(e.target.value)}
                    className="w-full rounded-xl border border-slate-700 bg-slate-900/90 px-3 py-2 text-white outline-none focus:border-sky-400"
                  >
                    {AVAILABLE_PROJECT_MODELS.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.label} ({m.categoryHint})
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block space-y-1">
                  <span className="font-medium text-slate-300">Custom .GLB URL (optional)</span>
                  <input
                    value={customModelUrl}
                    onChange={(e) => setCustomModelUrl(e.target.value)}
                    placeholder="https://.../model.glb"
                    className="w-full rounded-xl border border-slate-700 bg-slate-900/80 px-3 py-2 text-white outline-none focus:border-sky-400"
                  />
                </label>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
                <p className="text-[11px] text-slate-400">
                  Saved automatically in this browser. Exceeding 6 bays on a floor creates extra navigable Wing pages seamlessly.
                </p>
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-sky-500 to-blue-600 px-5 py-2 text-xs font-semibold text-white shadow-lg hover:brightness-110"
                >
                  {localEditId ? 'Save Changes' : 'Add to Tower'}
                </button>
              </div>
            </form>
          ) : (
            <div className="space-y-2">
              {projects.map((proj, idx) => {
                const f = TOWER_FLOORS.find((t) => t.index === proj.floorIndex);
                return (
                  <div
                    key={proj.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-700/70 bg-slate-900/65 p-3 text-xs"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="rounded bg-sky-400/15 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-sky-300">
                          {String(idx + 1).padStart(2, '0')} · {f?.code}
                        </span>
                        <span className="truncate font-semibold text-white">{proj.name}</span>
                      </div>
                      <p className="mt-0.5 truncate text-[11px] text-slate-400">{proj.primaryUrl}</p>
                    </div>
                    <div className="flex gap-1.5">
                      <button
                        type="button"
                        onClick={() => startEdit(proj.id)}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-700 px-2.5 py-1 text-[11px] text-slate-200 hover:border-sky-400/40"
                      >
                        <Pencil className="h-3 w-3" /> Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteProject(proj.id)}
                        className="inline-flex items-center gap-1 rounded-lg border border-rose-500/35 bg-rose-500/10 px-2.5 py-1 text-[11px] text-rose-200 hover:bg-rose-500/20"
                      >
                        <Trash2 className="h-3 w-3" /> Delete
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
