import { create } from 'zustand';
import { WidgetBounds, WidgetConfig, CanvasPage } from '../components/canvas/canvasTypes';
import { useMeasureStore } from './measureStore';
import { useCatalogStore } from './catalogStore';
import {
  createHistoryStack,
  pushHistorySnapshot,
  undoHistory,
  redoHistory,
} from './canvasHistoryLogic';
import {
  toggleSelect,
  duplicateWidgets,
  removeWidgets,
} from './canvasSelectionLogic';

export const APOGEE_TEMPLATE_WIDGETS: WidgetBounds[] = [
  {
    id: 'kpi',
    title: 'Mission Velocity',
    x: 60,
    y: 60,
    width: 380,
    height: 230,
    badge: 'LIVE ARROW',
    badgeColor: 'var(--prism-primary)',
    config: {
      chartType: 'kpi',
      table: 'fact_tasks',
      metricField: 'burn_rate',
      aggregation: 'SUM',
      format: 'number',
    },
  },
  {
    id: 'burndown',
    title: 'Throughput by Project',
    x: 480,
    y: 60,
    width: 520,
    height: 290,
    badge: 'CROSS-FILTERABLE',
    badgeColor: 'var(--prism-secondary)',
    config: {
      chartType: 'bar',
      table: 'fact_tasks',
      dimensionField: 'dim_projects.project_name',
      metricField: 'task_id',
      aggregation: 'COUNT',
      sortBy: 'metric',
      sortDirection: 'DESC',
    },
  },
  {
    id: 'radar',
    title: 'Apogee Orbital Radar',
    x: 60,
    y: 320,
    width: 380,
    height: 380,
    badge: 'ORBITAL RETICLE',
    badgeColor: 'var(--prism-warning)',
    config: {
      chartType: 'radar',
      table: 'fact_tasks',
      dimensionField: 'orbit_level',
      metricField: 'task_id',
      aggregation: 'COUNT',
    },
  },
  {
    id: 'grid',
    title: 'Live Task Stream',
    x: 480,
    y: 380,
    width: 580,
    height: 320,
    badge: 'DUCKDB TABLE',
    badgeColor: 'var(--prism-success)',
    config: {
      chartType: 'table',
      table: 'fact_tasks',
      limit: 50,
    },
  },
];

export const DEFAULT_WIDGETS: WidgetBounds[] = [];

const LOCAL_STORAGE_KEY_PAGES = 'parallax_canvas_pages_v1';
const LOCAL_STORAGE_KEY_ACTIVE_PAGE = 'parallax_canvas_active_page_v1';
const LOCAL_STORAGE_KEY_WIDGETS = 'parallax_canvas_widgets_v3';
const LOCAL_STORAGE_KEY_VIEWPORT = 'parallax_canvas_viewport_v3';

interface CanvasState {
  pages: CanvasPage[];
  activePageId: string;
  widgets: WidgetBounds[];
  selectedId: string | null;
  selectedIds: string[];
  configModalWidgetId: string | null;
  pan: { x: number; y: number };
  zoom: number;

  // History & Undo / Redo
  canUndo: boolean;
  canRedo: boolean;
  undo: () => boolean;
  redo: () => boolean;
  recordSnapshot: () => void;

  setWidgets: (updater: WidgetBounds[] | ((prev: WidgetBounds[]) => WidgetBounds[])) => void;
  updateWidgetPosition: (id: string, x: number, y: number) => void;
  updateWidgetBounds: (id: string, width: number, height: number, x: number, y: number) => void;
  updateWidgetConfig: (id: string, config: Partial<WidgetConfig>) => void;
  updateWidgetTitle: (id: string, title: string) => void;
  setSelectedId: (id: string | null) => void;
  setSelectedIds: (ids: string[]) => void;
  toggleSelectWidget: (id: string, isMulti?: boolean, preserveIfSelected?: boolean) => void;
  clearSelection: () => void;
  moveWidgets: (positions: Record<string, { x: number; y: number }>) => void;
  duplicateSelectedWidgets: () => string[];
  removeSelectedWidgets: () => void;
  setConfigModalWidgetId: (id: string | null) => void;
  addWidget: (preset?: Partial<WidgetBounds>) => string;
  setPan: (updater: { x: number; y: number } | ((prev: { x: number; y: number }) => { x: number; y: number })) => void;
  setZoom: (updater: number | ((prev: number) => number)) => void;
  toggleLock: (id: string) => void;
  duplicateWidget: (id: string) => string | null;
  removeWidget: (id: string) => void;
  resetCanvas: () => { tableName?: string };
  clearWidgets: () => void;
  generateDashboardForTable: (table: { name: string; columns: Array<{ name: string; type: string }> }) => void;
  applyPresetTemplate: (templateId: 'sales' | 'apogee' | 'expenses', targetTable?: string) => void;
  zoomToFit: (containerW: number, containerH: number) => void;
  assignMeasureToWidget: (id: string, measureId?: string) => void;

  // Multi-Page Workspaces
  addPage: (title?: string) => string;
  setActivePage: (id: string) => void;
  renamePage: (id: string, title: string) => void;
  duplicatePage: (id: string) => string | null;
  removePage: (id: string) => void;
  reorderPages: (fromIndex: number, toIndex: number) => void;
}

export const useCanvasStore = create<CanvasState>((set, get) => {
  // 1. Initial State from localStorage with Multi-Page Migration
  let initialPages: CanvasPage[] = [];
  let initialActivePageId = 'page-1';

  if (typeof window !== 'undefined') {
    try {
      const storedPages = localStorage.getItem(LOCAL_STORAGE_KEY_PAGES);
      if (storedPages) {
        const parsed = JSON.parse(storedPages);
        if (Array.isArray(parsed) && parsed.length > 0) {
          initialPages = parsed;
        }
      }
    } catch (e) {
      console.warn('Failed to parse stored pages', e);
    }
  }

  if (initialPages.length === 0) {
    let savedWidgets = DEFAULT_WIDGETS;
    let savedPan = { x: 0, y: 0 };
    let savedZoom = 1.0;

    if (typeof window !== 'undefined') {
      try {
        const storedWidgets = localStorage.getItem(LOCAL_STORAGE_KEY_WIDGETS);
        if (storedWidgets) {
          savedWidgets = JSON.parse(storedWidgets);
        }
        const storedViewport = localStorage.getItem(LOCAL_STORAGE_KEY_VIEWPORT);
        if (storedViewport) {
          const parsed = JSON.parse(storedViewport);
          if (parsed.pan) savedPan = parsed.pan;
          if (parsed.zoom) savedZoom = parsed.zoom;
        }
      } catch (e) {
        console.warn('Failed to load canvas state from localStorage', e);
      }
    }

    initialPages = [
      {
        id: 'page-1',
        title: 'Executive Overview',
        widgets: savedWidgets,
        pan: savedPan,
        zoom: savedZoom,
      },
    ];
  }

  if (typeof window !== 'undefined') {
    try {
      const storedActiveId = localStorage.getItem(LOCAL_STORAGE_KEY_ACTIVE_PAGE);
      if (storedActiveId && initialPages.some((p) => p.id === storedActiveId)) {
        initialActivePageId = storedActiveId;
      } else {
        initialActivePageId = initialPages[0].id;
      }
    } catch (e) {}
  }

  const activePage = initialPages.find((p) => p.id === initialActivePageId) || initialPages[0];

  const persistState = (
    pages: CanvasPage[],
    activeId: string,
    currentWidgets: WidgetBounds[],
    pan: { x: number; y: number },
    zoom: number
  ) => {
    if (typeof window !== 'undefined') {
      try {
        localStorage.setItem(LOCAL_STORAGE_KEY_PAGES, JSON.stringify(pages));
        localStorage.setItem(LOCAL_STORAGE_KEY_ACTIVE_PAGE, activeId);
        localStorage.setItem(LOCAL_STORAGE_KEY_WIDGETS, JSON.stringify(currentWidgets));
        localStorage.setItem(LOCAL_STORAGE_KEY_VIEWPORT, JSON.stringify({ pan, zoom }));
      } catch (e) {
        console.error(e);
      }
    }
  };

  const historyStack = createHistoryStack<WidgetBounds[]>(40);

  const pushSnapshot = (widgets: WidgetBounds[]) => {
    const pushed = pushHistorySnapshot(historyStack, widgets);
    if (pushed) {
      set({ canUndo: historyStack.past.length > 0, canRedo: false });
    }
  };

  return {
    pages: initialPages,
    activePageId: initialActivePageId,
    widgets: activePage.widgets,
    selectedId: null,
    selectedIds: [],
    configModalWidgetId: null,
    pan: activePage.pan || { x: 0, y: 0 },
    zoom: activePage.zoom || 1.0,

    canUndo: false,
    canRedo: false,

    recordSnapshot: () => {
      pushSnapshot(get().widgets);
    },

    undo: () => {
      const res = undoHistory(historyStack, get().widgets);
      if (!res) return false;

      const activeId = get().activePageId;
      const updatedPages = get().pages.map((p) =>
        p.id === activeId ? { ...p, widgets: res.newState } : p
      );

      set({
        widgets: res.newState,
        pages: updatedPages,
        canUndo: res.canUndo,
        canRedo: res.canRedo,
      });

      persistState(updatedPages, activeId, res.newState, get().pan, get().zoom);
      return true;
    },

    redo: () => {
      const res = redoHistory(historyStack, get().widgets);
      if (!res) return false;

      const activeId = get().activePageId;
      const updatedPages = get().pages.map((p) =>
        p.id === activeId ? { ...p, widgets: res.newState } : p
      );

      set({
        widgets: res.newState,
        pages: updatedPages,
        canUndo: res.canUndo,
        canRedo: res.canRedo,
      });

      persistState(updatedPages, activeId, res.newState, get().pan, get().zoom);
      return true;
    },

    setConfigModalWidgetId: (id) => set({ configModalWidgetId: id }),

    // --- Multi-Page Actions ---
    addPage: (title) => {
      const state = get();
      const newId = `page-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const pageTitle = title || `Page ${state.pages.length + 1}`;
      const newPage: CanvasPage = {
        id: newId,
        title: pageTitle,
        widgets: [],
        pan: { x: 0, y: 0 },
        zoom: 1.0,
      };
      const updatedPages = [...state.pages, newPage];
      set({
        pages: updatedPages,
        activePageId: newId,
        widgets: [],
        pan: { x: 0, y: 0 },
        zoom: 1.0,
        selectedId: null,
        selectedIds: [],
      });
      persistState(updatedPages, newId, [], { x: 0, y: 0 }, 1.0);
      return newId;
    },

    setActivePage: (id) => {
      const state = get();
      if (state.activePageId === id) return;
      const targetPage = state.pages.find((p) => p.id === id);
      if (!targetPage) return;

      const targetPan = targetPage.pan || { x: 0, y: 0 };
      const targetZoom = targetPage.zoom || 1.0;
      set({
        activePageId: id,
        widgets: targetPage.widgets,
        pan: targetPan,
        zoom: targetZoom,
        selectedId: null,
        selectedIds: [],
      });
      persistState(state.pages, id, targetPage.widgets, targetPan, targetZoom);
    },

    renamePage: (id, title) => {
      set((state) => {
        const cleanTitle = title.trim() || 'Untitled Page';
        const updatedPages = state.pages.map((p) => (p.id === id ? { ...p, title: cleanTitle } : p));
        persistState(updatedPages, state.activePageId, state.widgets, state.pan, state.zoom);
        return { pages: updatedPages };
      });
    },

    duplicatePage: (id) => {
      const state = get();
      const sourcePage = state.pages.find((p) => p.id === id);
      if (!sourcePage) return null;

      const newId = `page-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const clonedWidgets = sourcePage.widgets.map((w) => ({
        ...w,
        id: `widget-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      }));

      const newPage: CanvasPage = {
        id: newId,
        title: `${sourcePage.title} (Copy)`,
        widgets: clonedWidgets,
        pan: { ...(sourcePage.pan || { x: 0, y: 0 }) },
        zoom: sourcePage.zoom || 1.0,
      };

      const targetIndex = state.pages.findIndex((p) => p.id === id);
      const updatedPages = [...state.pages];
      updatedPages.splice(targetIndex + 1, 0, newPage);

      set({
        pages: updatedPages,
        activePageId: newId,
        widgets: clonedWidgets,
        pan: newPage.pan,
        zoom: newPage.zoom,
        selectedId: null,
        selectedIds: [],
      });
      persistState(updatedPages, newId, clonedWidgets, newPage.pan, newPage.zoom);
      return newId;
    },

    removePage: (id) => {
      const state = get();
      if (state.pages.length <= 1) {
        get().clearWidgets();
        return;
      }

      const deleteIndex = state.pages.findIndex((p) => p.id === id);
      if (deleteIndex === -1) return;

      const updatedPages = state.pages.filter((p) => p.id !== id);
      let nextActiveId = state.activePageId;
      let nextActivePage = updatedPages.find((p) => p.id === nextActiveId);

      if (state.activePageId === id) {
        const newIdx = Math.min(deleteIndex, updatedPages.length - 1);
        nextActivePage = updatedPages[newIdx];
        nextActiveId = nextActivePage.id;
      }

      const activeWidgets = nextActivePage ? nextActivePage.widgets : [];
      const activePan = nextActivePage ? nextActivePage.pan : { x: 0, y: 0 };
      const activeZoom = nextActivePage ? nextActivePage.zoom : 1.0;

      set({
        pages: updatedPages,
        activePageId: nextActiveId,
        widgets: activeWidgets,
        pan: activePan,
        zoom: activeZoom,
        selectedId: null,
        selectedIds: [],
      });
      persistState(updatedPages, nextActiveId, activeWidgets, activePan, activeZoom);
    },

    reorderPages: (fromIndex, toIndex) => {
      set((state) => {
        if (fromIndex < 0 || fromIndex >= state.pages.length || toIndex < 0 || toIndex >= state.pages.length) {
          return state;
        }
        const updated = [...state.pages];
        const [moved] = updated.splice(fromIndex, 1);
        updated.splice(toIndex, 0, moved);
        persistState(updated, state.activePageId, state.widgets, state.pan, state.zoom);
        return { pages: updated };
      });
    },

    addWidget: (preset) => {
      const state = get();
      pushSnapshot(state.widgets);
      const newId = preset?.id || `widget-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const index = state.widgets.length;
      const newWidget: WidgetBounds = {
        id: newId,
        title: preset?.title || `Visual Chart #${index + 1}`,
        x: preset?.x ?? (100 + (index % 5) * 40),
        y: preset?.y ?? (100 + (index % 5) * 40),
        width: preset?.width ?? 440,
        height: preset?.height ?? 240,
        badge:
          preset?.badge !== undefined
            ? preset.badge
            : preset?.config?.chartType?.startsWith('annotation_')
            ? undefined
            : 'DYNAMIC',
        badgeColor: preset?.badgeColor ?? 'var(--prism-secondary)',
        config: preset?.config || {
          chartType: 'bar',
          table: 'fact_tasks',
          dimensionField: 'category',
          metricField: 'id',
          aggregation: 'COUNT',
        },
      };

      const updated = [...state.widgets, newWidget];
      const updatedPages = state.pages.map((p) =>
        p.id === state.activePageId ? { ...p, widgets: updated } : p
      );
      const shouldOpenModal = preset?.config?.chartType ? false : true;
      set({
        widgets: updated,
        pages: updatedPages,
        selectedId: newId,
        configModalWidgetId: shouldOpenModal ? newId : null,
      });
      persistState(updatedPages, state.activePageId, updated, state.pan, state.zoom);
      return newId;
    },

    setWidgets: (updater) => {
      pushSnapshot(get().widgets);
      set((state) => {
        const newWidgets = typeof updater === 'function' ? updater(state.widgets) : updater;
        const updatedPages = state.pages.map((p) =>
          p.id === state.activePageId ? { ...p, widgets: newWidgets } : p
        );
        persistState(updatedPages, state.activePageId, newWidgets, state.pan, state.zoom);
        return { widgets: newWidgets, pages: updatedPages };
      });
    },

    updateWidgetPosition: (id, x, y) => {
      set((state) => {
        const newWidgets = state.widgets.map((w) => (w.id === id ? { ...w, x, y } : w));
        const updatedPages = state.pages.map((p) =>
          p.id === state.activePageId ? { ...p, widgets: newWidgets } : p
        );
        persistState(updatedPages, state.activePageId, newWidgets, state.pan, state.zoom);
        return { widgets: newWidgets, pages: updatedPages };
      });
    },

    updateWidgetBounds: (id, width, height, x, y) => {
      pushSnapshot(get().widgets);
      set((state) => {
        const newWidgets = state.widgets.map((w) => (w.id === id ? { ...w, width, height, x, y } : w));
        const updatedPages = state.pages.map((p) =>
          p.id === state.activePageId ? { ...p, widgets: newWidgets } : p
        );
        persistState(updatedPages, state.activePageId, newWidgets, state.pan, state.zoom);
        return { widgets: newWidgets, pages: updatedPages };
      });
    },

    updateWidgetConfig: (id, configUpdate) => {
      pushSnapshot(get().widgets);
      set((state) => {
        const newWidgets = state.widgets.map((w) => {
          if (w.id !== id) return w;
          const currentConfig: WidgetConfig = w.config || {
            chartType: 'bar',
            table: 'fact_tasks',
          };
          return {
            ...w,
            config: {
              ...currentConfig,
              ...configUpdate,
            },
          };
        });
        const updatedPages = state.pages.map((p) =>
          p.id === state.activePageId ? { ...p, widgets: newWidgets } : p
        );
        persistState(updatedPages, state.activePageId, newWidgets, state.pan, state.zoom);
        return { widgets: newWidgets, pages: updatedPages };
      });
    },

    updateWidgetTitle: (id, title) => {
      pushSnapshot(get().widgets);
      set((state) => {
        const newWidgets = state.widgets.map((w) => (w.id === id ? { ...w, title } : w));
        const updatedPages = state.pages.map((p) =>
          p.id === state.activePageId ? { ...p, widgets: newWidgets } : p
        );
        persistState(updatedPages, state.activePageId, newWidgets, state.pan, state.zoom);
        return { widgets: newWidgets, pages: updatedPages };
      });
    },

    setSelectedId: (id) =>
      set({
        selectedId: id,
        selectedIds: id ? [id] : [],
      }),

    setSelectedIds: (ids) =>
      set({
        selectedIds: ids,
        selectedId: ids[0] || null,
      }),

    toggleSelectWidget: (id, isMulti = false, preserveIfSelected = false) => {
      const state = get();
      if (preserveIfSelected && state.selectedIds.includes(id)) {
        return;
      }
      const updated = toggleSelect(state.selectedIds, id, isMulti);
      set({
        selectedIds: updated,
        selectedId: updated[0] || null,
      });
    },

    clearSelection: () =>
      set({
        selectedId: null,
        selectedIds: [],
      }),

    moveWidgets: (positions) => {
      set((state) => {
        const updatedWidgets = state.widgets.map((w) => {
          const newPos = positions[w.id];
          if (newPos) {
            return { ...w, x: newPos.x, y: newPos.y };
          }
          return w;
        });
        const updatedPages = state.pages.map((p) =>
          p.id === state.activePageId ? { ...p, widgets: updatedWidgets } : p
        );
        persistState(updatedPages, state.activePageId, updatedWidgets, state.pan, state.zoom);
        return { widgets: updatedWidgets, pages: updatedPages };
      });
    },

    duplicateSelectedWidgets: () => {
      const state = get();
      const targetIds =
        state.selectedIds.length > 0
          ? state.selectedIds
          : state.selectedId
          ? [state.selectedId]
          : [];
      if (targetIds.length === 0) return [];

      pushSnapshot(state.widgets);

      const { updatedWidgets, newSelectedIds } = duplicateWidgets(state.widgets, targetIds, 40);
      const updatedPages = state.pages.map((p) =>
        p.id === state.activePageId ? { ...p, widgets: updatedWidgets } : p
      );

      set({
        widgets: updatedWidgets,
        pages: updatedPages,
        selectedIds: newSelectedIds,
        selectedId: newSelectedIds[0] || null,
      });
      persistState(updatedPages, state.activePageId, updatedWidgets, state.pan, state.zoom);
      return newSelectedIds;
    },

    removeSelectedWidgets: () => {
      const state = get();
      const targetIds =
        state.selectedIds.length > 0
          ? state.selectedIds
          : state.selectedId
          ? [state.selectedId]
          : [];
      if (targetIds.length === 0) return;

      pushSnapshot(state.widgets);

      const { updatedWidgets } = removeWidgets(state.widgets, targetIds);
      const updatedPages = state.pages.map((p) =>
        p.id === state.activePageId ? { ...p, widgets: updatedWidgets } : p
      );

      set({
        widgets: updatedWidgets,
        pages: updatedPages,
        selectedIds: [],
        selectedId: null,
      });
      persistState(updatedPages, state.activePageId, updatedWidgets, state.pan, state.zoom);
    },

    setPan: (updater) => {
      set((state) => {
        const newPan = typeof updater === 'function' ? updater(state.pan) : updater;
        const updatedPages = state.pages.map((p) =>
          p.id === state.activePageId ? { ...p, pan: newPan } : p
        );
        persistState(updatedPages, state.activePageId, state.widgets, newPan, state.zoom);
        return { pan: newPan, pages: updatedPages };
      });
    },

    setZoom: (updater) => {
      set((state) => {
        const newZoom = typeof updater === 'function' ? updater(state.zoom) : updater;
        const updatedPages = state.pages.map((p) =>
          p.id === state.activePageId ? { ...p, zoom: newZoom } : p
        );
        persistState(updatedPages, state.activePageId, state.widgets, state.pan, newZoom);
        return { zoom: newZoom, pages: updatedPages };
      });
    },

    toggleLock: (id) => {
      set((state) => {
        const newWidgets = state.widgets.map((w) => (w.id === id ? { ...w, locked: !w.locked } : w));
        const updatedPages = state.pages.map((p) =>
          p.id === state.activePageId ? { ...p, widgets: newWidgets } : p
        );
        persistState(updatedPages, state.activePageId, newWidgets, state.pan, state.zoom);
        return { widgets: newWidgets, pages: updatedPages };
      });
    },

    duplicateWidget: (id) => {
      const widget = get().widgets.find((w) => w.id === id);
      if (!widget) return null;
      pushSnapshot(get().widgets);

      const newId = `widget-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const duplicated: WidgetBounds = {
        ...widget,
        id: newId,
        title: `${widget.title} (Copy)`,
        x: widget.x + 30,
        y: widget.y + 30,
        locked: false,
      };

      set((state) => {
        const newWidgets = [...state.widgets, duplicated];
        const updatedPages = state.pages.map((p) =>
          p.id === state.activePageId ? { ...p, widgets: newWidgets } : p
        );
        persistState(updatedPages, state.activePageId, newWidgets, state.pan, state.zoom);
        return { widgets: newWidgets, pages: updatedPages, selectedId: newId, selectedIds: [newId] };
      });

      return newId;
    },

    removeWidget: (id) => {
      pushSnapshot(get().widgets);
      set((state) => {
        const newWidgets = state.widgets.filter((w) => w.id !== id);
        const updatedPages = state.pages.map((p) =>
          p.id === state.activePageId ? { ...p, widgets: newWidgets } : p
        );
        persistState(updatedPages, state.activePageId, newWidgets, state.pan, state.zoom);
        const remaining = state.selectedIds.filter((selId) => selId !== id);
        return {
          widgets: newWidgets,
          pages: updatedPages,
          selectedId: state.selectedId === id ? (remaining[0] || null) : state.selectedId,
          selectedIds: remaining,
        };
      });
    },

    resetCanvas: () => {
      pushSnapshot(get().widgets);
      // Data-aware reset: inspect loaded tables in the catalog
      const catalog = useCatalogStore.getState();
      const tables = catalog.tables || [];
      const selectedName = catalog.selectedTableName;

      // Filter out demo system tables (Apogee default demo)
      const userTables = tables.filter(
        (t) => !['fact_tasks', 'dim_projects', 'dim_dates'].includes(t.name)
      );

      // Prioritize active user table -> user fact table -> any user table -> selected table -> tables[0]
      let targetTable = userTables.find((t) => t.name === selectedName);
      if (!targetTable) {
        targetTable = userTables.find((t) => t.type === 'fact') || userTables[0];
      }
      if (!targetTable && tables.length > 0) {
        targetTable = tables.find((t) => t.name === selectedName) || tables[0];
      }

      if (targetTable && targetTable.columns && targetTable.columns.length > 0 && targetTable.name !== 'fact_tasks') {
        get().generateDashboardForTable(targetTable);
        return { tableName: targetTable.name };
      } else if (tables.some((t) => t.name === 'fact_tasks')) {
        // Apogee sample dataset is loaded
        set((state) => {
          const updatedPages = state.pages.map((p) =>
            p.id === state.activePageId
              ? { ...p, widgets: APOGEE_TEMPLATE_WIDGETS, pan: { x: 0, y: 0 }, zoom: 1.0 }
              : p
          );
          persistState(updatedPages, state.activePageId, APOGEE_TEMPLATE_WIDGETS, { x: 0, y: 0 }, 1.0);
          return {
            widgets: APOGEE_TEMPLATE_WIDGETS,
            pages: updatedPages,
            pan: { x: 0, y: 0 },
            zoom: 1.0,
            selectedId: null,
            selectedIds: [],
          };
        });
        return { tableName: 'fact_tasks' };
      } else {
        // No tables in catalog, reset to clean blank canvas
        get().clearWidgets();
        return { tableName: '' };
      }
    },

    clearWidgets: () => {
      pushSnapshot(get().widgets);

      set((state) => {
        const updatedPages = state.pages.map((p) =>
          p.id === state.activePageId
            ? { ...p, widgets: [], pan: { x: 0, y: 0 }, zoom: 1.0 }
            : p
        );
        persistState(updatedPages, state.activePageId, [], { x: 0, y: 0 }, 1.0);
        return {
          widgets: [],
          pages: updatedPages,
          selectedId: null,
          selectedIds: [],
          pan: { x: 0, y: 0 },
          zoom: 1.0,
        };
      });
    },

    generateDashboardForTable: (table) => {
      const cols = table.columns;
      if (!cols || cols.length === 0) return;

      const formatColName = (name: string) =>
        name.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());

      const isNumericType = (type: string) =>
        ['INT', 'BIGINT', 'FLOAT', 'DOUBLE'].includes(type.toUpperCase());
      const isIdCol = (name: string) => /id$|_id$/i.test(name);

      // 1. Identify primary metric column (prioritize business revenue, amount, total over IDs and unit price)
      const topRevenueMetric = cols.find(
        (c) =>
          isNumericType(c.type) &&
          !isIdCol(c.name) &&
          /total.*amount|revenue|total_revenue|net_amount|grand_total/i.test(c.name)
      );

      const highValueMetric = cols.find(
        (c) =>
          isNumericType(c.type) &&
          !isIdCol(c.name) &&
          /amount|revenue|total|sales|spend|cost|margin|profit|burn/i.test(c.name)
      );

      const secondaryMetric = cols.find(
        (c) =>
          isNumericType(c.type) &&
          !isIdCol(c.name) &&
          /qty|quantity|price|val|value|rate|hours|score|count/i.test(c.name)
      );

      const anyNonIdNumeric = cols.find(
        (c) => isNumericType(c.type) && !isIdCol(c.name)
      );

      const numCol =
        (topRevenueMetric || highValueMetric || secondaryMetric || anyNonIdNumeric)?.name ||
        cols.find((c) => isNumericType(c.type))?.name ||
        cols[0]?.name;

      const isCurrency = /amount|revenue|price|cost|spend|total|sales/i.test(numCol);

      // 2. Identify temporal date column
      const dateCol = cols.find(
        (c) =>
          (c.type === 'TIMESTAMP' || /date|time|created|day|month|year/i.test(c.name)) &&
          !isIdCol(c.name)
      )?.name;

      // 3. Identify primary categorical grouping (prioritize product_category, category, dept, department)
      const topCategory = cols.find(
        (c) =>
          (c.type === 'VARCHAR' || c.type === 'BOOLEAN') &&
          c.name !== dateCol &&
          !isIdCol(c.name) &&
          /product.*category|category|dept|department/i.test(c.name)
      );

      const highValueCat = cols.find(
        (c) =>
          (c.type === 'VARCHAR' || c.type === 'BOOLEAN') &&
          c.name !== dateCol &&
          !isIdCol(c.name) &&
          /segment|type|status|region|country|state|priority/i.test(c.name)
      );

      const anyNonIdCat = cols.find(
        (c) =>
          (c.type === 'VARCHAR' || c.type === 'BOOLEAN') &&
          c.name !== dateCol &&
          !isIdCol(c.name)
      );

      const catCol =
        (topCategory || highValueCat || anyNonIdCat)?.name ||
        cols.find((c) => c.name !== numCol && c.name !== dateCol)?.name ||
        cols[0]?.name;

      // 4. Identify secondary categorical grouping for Donut / Distribution
      // Filter out high-cardinality descriptive text columns (titles, names, descriptions, comments, URLs)
      const isDescriptiveText = (name: string) =>
        /title|desc|description|name|notes|comment|summary|body|detail|text|message|msg|url|path/i.test(name);

      const highValueSecCat = cols.find(
        (c) =>
          (c.type === 'VARCHAR' || c.type === 'BOOLEAN') &&
          c.name !== catCol &&
          c.name !== dateCol &&
          c.name !== numCol &&
          !isIdCol(c.name) &&
          !isDescriptiveText(c.name) &&
          /orbit|tier|type|status|priority|level|stage|phase|segment|group|dept|department|category|region|country|quarter/i.test(c.name)
      );

      const anyOtherCat = cols.find(
        (c) =>
          (c.type === 'VARCHAR' || c.type === 'BOOLEAN') &&
          c.name !== catCol &&
          c.name !== dateCol &&
          c.name !== numCol &&
          !isIdCol(c.name) &&
          !isDescriptiveText(c.name)
      );

      const secCatCol = (highValueSecCat || anyOtherCat)?.name || (cols.find(c => c.name === 'orbit_level')?.name);

      const now = Date.now();
      const newWidgets: WidgetBounds[] = [
        // Widget 1: Executive KPI
        {
          id: `kpi_${now}`,
          title: numCol.toLowerCase().startsWith('total') ? formatColName(numCol) : `Total ${formatColName(numCol)}`,
          x: 60,
          y: 60,
          width: 380,
          height: 240,
          badge: 'EXECUTIVE KPI',
          badgeColor: 'var(--prism-primary)',
          config: {
            chartType: 'kpi',
            table: table.name,
            metricField: numCol,
            aggregation: 'SUM',
            format: isCurrency ? 'currency' : 'number',
          },
        },
        // Widget 2: Categorical Breakdown (Bar Chart)
        {
          id: `bar_${now + 1}`,
          title: `${formatColName(catCol)} Breakdown`,
          x: 480,
          y: 60,
          width: 580,
          height: 280,
          badge: 'CROSS-FILTERABLE',
          badgeColor: 'var(--prism-secondary)',
          config: {
            chartType: 'bar',
            table: table.name,
            dimensionField: catCol,
            metricField: numCol,
            aggregation: 'SUM',
            sortBy: 'metric',
            sortDirection: 'DESC',
          },
        },
      ];

      // Widget 3: Time Series Trend (if date column exists)
      if (dateCol) {
        newWidgets.push({
          id: `trend_${now + 2}`,
          title: `${formatColName(numCol)} Trend over Time`,
          x: 60,
          y: 330,
          width: 480,
          height: 340,
          badge: 'MONTHLY OLAP',
          badgeColor: 'var(--prism-warning)',
          config: {
            chartType: 'area',
            table: table.name,
            dimensionField: dateCol,
            dateTrunc: 'MONTH',
            metricField: numCol,
            aggregation: 'SUM',
            sortBy: 'dimension',
            sortDirection: 'ASC',
          },
        });
      }

      // Widget 4: Donut / Distribution Breakdown
      const donutDim = secCatCol || (!dateCol ? catCol : undefined);
      if (donutDim) {
        newWidgets.push({
          id: `donut_${now + 3}`,
          title: `${formatColName(donutDim)} Distribution`,
          x: dateCol ? 570 : 60,
          y: dateCol ? 370 : 330,
          width: dateCol ? 490 : 380,
          height: 340,
          badge: 'DISTRIBUTION',
          badgeColor: 'var(--prism-warning)',
          config: {
            chartType: 'donut',
            table: table.name,
            dimensionField: donutDim,
            metricField: numCol,
            aggregation: 'COUNT',
            sortBy: 'metric',
            sortDirection: 'DESC',
          },
        });
      }

      // Widget 5: Data Stream Table
      const tableY = dateCol && donutDim ? 740 : 370;
      const tableX = dateCol && donutDim ? 60 : (donutDim ? 480 : 60);
      const tableW = dateCol && donutDim ? 1000 : 580;

      newWidgets.push({
        id: `grid_${now + 4}`,
        title: `${table.name} Data Stream`,
        x: tableX,
        y: tableY,
        width: tableW,
        height: 320,
        badge: 'DUCKDB TABLE',
        badgeColor: 'var(--prism-success)',
        config: {
          chartType: 'table',
          table: table.name,
          limit: 50,
        },
      });

      pushSnapshot(get().widgets);

      set((state) => {
        const updatedPages = state.pages.map((p) =>
          p.id === state.activePageId
            ? { ...p, widgets: newWidgets, pan: { x: 0, y: 0 }, zoom: 1.0 }
            : p
        );
        persistState(updatedPages, state.activePageId, newWidgets, { x: 0, y: 0 }, 1.0);
        return {
          widgets: newWidgets,
          pages: updatedPages,
          selectedId: null,
          pan: { x: 0, y: 0 },
          zoom: 1.0,
        };
      });
    },

    applyPresetTemplate: (templateId, targetTable) => {
      pushSnapshot(get().widgets);
      const now = Date.now();
      const defaultTable = targetTable || 'fact_tasks';

      if (templateId === 'sales') {
        const salesWidgets: WidgetBounds[] = [
          {
            id: `kpi_rev_${now}`,
            title: 'Total Gross Revenue',
            x: 60,
            y: 60,
            width: 380,
            height: 230,
            badge: 'REVENUE KPI',
            badgeColor: 'var(--prism-primary)',
            config: {
              chartType: 'kpi',
              table: defaultTable,
              metricField: 'amount',
              aggregation: 'SUM',
              format: 'currency',
            },
          },
          {
            id: `bar_cat_${now + 1}`,
            title: 'Revenue by Category',
            x: 480,
            y: 60,
            width: 580,
            height: 290,
            badge: 'CROSS-FILTERABLE',
            badgeColor: 'var(--prism-secondary)',
            config: {
              chartType: 'bar',
              table: defaultTable,
              dimensionField: 'category',
              metricField: 'amount',
              aggregation: 'SUM',
              sortBy: 'metric',
              sortDirection: 'DESC',
            },
          },
          {
            id: `trend_time_${now + 2}`,
            title: 'Monthly Revenue Velocity',
            x: 60,
            y: 320,
            width: 380,
            height: 330,
            badge: 'DATE HIERARCHY',
            badgeColor: 'var(--prism-warning)',
            config: {
              chartType: 'line',
              table: defaultTable,
              dimensionField: 'order_date',
              dateTrunc: 'MONTH',
              metricField: 'amount',
              aggregation: 'SUM',
              sortBy: 'dimension',
              sortDirection: 'ASC',
            },
          },
          {
            id: `table_sales_${now + 3}`,
            title: 'Recent Transactions',
            x: 480,
            y: 380,
            width: 580,
            height: 320,
            badge: 'LIVE LEDGER',
            badgeColor: 'var(--prism-success)',
            config: {
              chartType: 'table',
              table: defaultTable,
              limit: 50,
            },
          },
        ];
        set((state) => {
          const updatedPages = state.pages.map((p) =>
            p.id === state.activePageId
              ? { ...p, widgets: salesWidgets, pan: { x: 0, y: 0 }, zoom: 1.0 }
              : p
          );
          persistState(updatedPages, state.activePageId, salesWidgets, { x: 0, y: 0 }, 1.0);
          return {
            widgets: salesWidgets,
            pages: updatedPages,
            selectedId: null,
            pan: { x: 0, y: 0 },
            zoom: 1.0,
          };
        });
      } else if (templateId === 'expenses') {
        const expenseWidgets: WidgetBounds[] = [
          {
            id: `kpi_exp_${now}`,
            title: 'Total Operating Expenses',
            x: 60,
            y: 60,
            width: 380,
            height: 230,
            badge: 'OPEX KPI',
            badgeColor: 'var(--prism-warning)',
            config: {
              chartType: 'kpi',
              table: defaultTable,
              metricField: 'cost',
              aggregation: 'SUM',
              format: 'currency',
            },
          },
          {
            id: `donut_exp_${now + 1}`,
            title: 'Expenses by Department',
            x: 480,
            y: 60,
            width: 580,
            height: 290,
            badge: 'DISTRIBUTION',
            badgeColor: 'var(--prism-primary)',
            config: {
              chartType: 'donut',
              table: defaultTable,
              dimensionField: 'department',
              metricField: 'cost',
              aggregation: 'SUM',
              sortBy: 'metric',
              sortDirection: 'DESC',
            },
          },
          {
            id: `area_exp_${now + 2}`,
            title: 'Monthly Spend Velocity',
            x: 60,
            y: 320,
            width: 380,
            height: 330,
            badge: 'BURN RATE',
            badgeColor: 'var(--prism-secondary)',
            config: {
              chartType: 'area',
              table: defaultTable,
              dimensionField: 'recorded_at',
              dateTrunc: 'MONTH',
              metricField: 'cost',
              aggregation: 'SUM',
              sortBy: 'dimension',
              sortDirection: 'ASC',
            },
          },
          {
            id: `table_exp_${now + 3}`,
            title: 'Expense Itemization',
            x: 480,
            y: 380,
            width: 580,
            height: 320,
            badge: 'DUCKDB TABLE',
            badgeColor: 'var(--prism-success)',
            config: {
              chartType: 'table',
              table: defaultTable,
              limit: 50,
            },
          },
        ];
        set((state) => {
          const updatedPages = state.pages.map((p) =>
            p.id === state.activePageId
              ? { ...p, widgets: expenseWidgets, pan: { x: 0, y: 0 }, zoom: 1.0 }
              : p
          );
          persistState(updatedPages, state.activePageId, expenseWidgets, { x: 0, y: 0 }, 1.0);
          return {
            widgets: expenseWidgets,
            pages: updatedPages,
            selectedId: null,
            pan: { x: 0, y: 0 },
            zoom: 1.0,
          };
        });
      } else {
        // Apogee Project Health
        set((state) => {
          const updatedPages = state.pages.map((p) =>
            p.id === state.activePageId
              ? { ...p, widgets: APOGEE_TEMPLATE_WIDGETS, pan: { x: 0, y: 0 }, zoom: 1.0 }
              : p
          );
          persistState(updatedPages, state.activePageId, APOGEE_TEMPLATE_WIDGETS, { x: 0, y: 0 }, 1.0);
          return {
            widgets: APOGEE_TEMPLATE_WIDGETS,
            pages: updatedPages,
            selectedId: null,
            pan: { x: 0, y: 0 },
            zoom: 1.0,
          };
        });
      }
    },

    zoomToFit: (containerW, containerH) => {
      const { widgets } = get();
      if (widgets.length === 0) return;

      const minX = Math.min(...widgets.map((w) => w.x));
      const minY = Math.min(...widgets.map((w) => w.y));
      const maxX = Math.max(...widgets.map((w) => w.x + w.width));
      const maxY = Math.max(...widgets.map((w) => w.y + w.height));

      const boundingW = maxX - minX;
      const boundingH = maxY - minY;

      const padding = 60;
      const scaleX = (containerW - padding * 2) / Math.max(boundingW, 100);
      const scaleY = (containerH - padding * 2) / Math.max(boundingH, 100);
      const targetZoom = Math.min(Math.max(0.4, Math.min(scaleX, scaleY)), 1.5);

      const targetPanX = Math.round((containerW - boundingW * targetZoom) / 2 - minX * targetZoom);
      const targetPanY = Math.round((containerH - boundingH * targetZoom) / 2 - minY * targetZoom);

      set((state) => {
        const newPan = { x: targetPanX, y: targetPanY };
        const newZoom = parseFloat(targetZoom.toFixed(2));
        const updatedPages = state.pages.map((p) =>
          p.id === state.activePageId ? { ...p, pan: newPan, zoom: newZoom } : p
        );
        persistState(updatedPages, state.activePageId, state.widgets, newPan, newZoom);
        return {
          zoom: newZoom,
          pan: newPan,
          pages: updatedPages,
        };
      });
    },

    assignMeasureToWidget: (widgetId, measureId) => {
      pushSnapshot(get().widgets);
      set((state) => {
        const m = measureId ? useMeasureStore.getState().measures[measureId] : undefined;
        const newWidgets = state.widgets.map((w) => {
          if (w.id !== widgetId) return w;
          if (!measureId || !m) {
            return { ...w, measureId: undefined };
          }
          const isSql = m.type === 'sql';
          const updatedConfig: WidgetConfig = w.config
            ? {
                ...w.config,
                table: m.baseTable || w.config.table || 'fact_tasks',
                metricField: m.column || (isSql ? 'task_id' : w.config.metricField || 'burn_rate'),
                aggregation: (m.aggregation as any) || (isSql ? 'SUM' : w.config.aggregation || 'SUM'),
                format: m.format?.type || w.config.format || 'number',
              }
            : {
                chartType: 'kpi',
                table: m.baseTable || 'fact_tasks',
                metricField: m.column || 'burn_rate',
                aggregation: (m.aggregation as any) || 'SUM',
                format: m.format?.type || 'number',
              };

          return {
            ...w,
            title: m.name,
            badge: isSql ? 'SQL MEASURE' : 'VISUAL MEASURE',
            badgeColor: 'var(--prism-primary)',
            measureId,
            config: updatedConfig,
          };
        });
        const updatedPages = state.pages.map((p) =>
          p.id === state.activePageId ? { ...p, widgets: newWidgets } : p
        );
        persistState(updatedPages, state.activePageId, newWidgets, state.pan, state.zoom);
        return { widgets: newWidgets, pages: updatedPages };
      });
    },
  };
});

if (typeof window !== 'undefined') {
  (window as any).__canvasStore = useCanvasStore;
}
