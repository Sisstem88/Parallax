import { create } from 'zustand';
import { WidgetBounds } from '../components/canvas/canvasTypes';

export const DEFAULT_WIDGETS: WidgetBounds[] = [
  {
    id: 'kpi',
    title: 'Mission Velocity',
    x: 60,
    y: 60,
    width: 380,
    height: 230,
    badge: 'LIVE ARROW',
    badgeColor: 'var(--prism-primary)',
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
  },
];

const LOCAL_STORAGE_KEY_WIDGETS = 'parallax_canvas_widgets_v2';
const LOCAL_STORAGE_KEY_VIEWPORT = 'parallax_canvas_viewport_v2';

interface CanvasState {
  widgets: WidgetBounds[];
  selectedId: string | null;
  pan: { x: number; y: number };
  zoom: number;

  setWidgets: (updater: WidgetBounds[] | ((prev: WidgetBounds[]) => WidgetBounds[])) => void;
  updateWidgetPosition: (id: string, x: number, y: number) => void;
  updateWidgetBounds: (id: string, width: number, height: number, x: number, y: number) => void;
  setSelectedId: (id: string | null) => void;
  setPan: (updater: { x: number; y: number } | ((prev: { x: number; y: number }) => { x: number; y: number })) => void;
  setZoom: (updater: number | ((prev: number) => number)) => void;
  toggleLock: (id: string) => void;
  duplicateWidget: (id: string) => string | null;
  removeWidget: (id: string) => void;
  resetCanvas: () => void;
  zoomToFit: (containerW: number, containerH: number) => void;
  assignMeasureToWidget: (id: string, measureId?: string) => void;
}

export const useCanvasStore = create<CanvasState>((set, get) => {
  // 1. Initial State from localStorage if available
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

  const persistWidgets = (newWidgets: WidgetBounds[]) => {
    if (typeof window !== 'undefined') {
      try {
        localStorage.setItem(LOCAL_STORAGE_KEY_WIDGETS, JSON.stringify(newWidgets));
      } catch (e) {
        console.error(e);
      }
    }
  };

  const persistViewport = (pan: { x: number; y: number }, zoom: number) => {
    if (typeof window !== 'undefined') {
      try {
        localStorage.setItem(LOCAL_STORAGE_KEY_VIEWPORT, JSON.stringify({ pan, zoom }));
      } catch (e) {
        console.error(e);
      }
    }
  };

  return {
    widgets: savedWidgets,
    selectedId: 'kpi',
    pan: savedPan,
    zoom: savedZoom,

    setWidgets: (updater) => {
      const current = get().widgets;
      const next = typeof updater === 'function' ? updater(current) : updater;
      persistWidgets(next);
      set({ widgets: next });
    },

    updateWidgetPosition: (id, x, y) => {
      const next = get().widgets.map((w) => (w.id === id ? { ...w, x, y } : w));
      persistWidgets(next);
      set({ widgets: next });
    },

    updateWidgetBounds: (id, width, height, x, y) => {
      const next = get().widgets.map((w) =>
        w.id === id ? { ...w, width, height, x, y } : w
      );
      persistWidgets(next);
      set({ widgets: next });
    },

    setSelectedId: (id) => set({ selectedId: id }),

    setPan: (updater) => {
      const current = get().pan;
      const next = typeof updater === 'function' ? updater(current) : updater;
      persistViewport(next, get().zoom);
      set({ pan: next });
    },

    setZoom: (updater) => {
      const current = get().zoom;
      const next = typeof updater === 'function' ? updater(current) : updater;
      persistViewport(get().pan, next);
      set({ zoom: next });
    },

    toggleLock: (id) => {
      const next = get().widgets.map((w) =>
        w.id === id ? { ...w, locked: !w.locked } : w
      );
      persistWidgets(next);
      set({ widgets: next });
    },

    duplicateWidget: (id) => {
      const target = get().widgets.find((w) => w.id === id);
      if (!target) return null;
      const newId = `${target.id}-copy-${Date.now().toString().slice(-4)}`;
      const duplicated: WidgetBounds = {
        ...target,
        id: newId,
        title: `${target.title} (Copy)`,
        x: target.x + 32,
        y: target.y + 32,
      };
      const next = [...get().widgets, duplicated];
      persistWidgets(next);
      set({ widgets: next, selectedId: newId });
      return newId;
    },

    removeWidget: (id) => {
      const next = get().widgets.filter((w) => w.id !== id);
      persistWidgets(next);
      set({
        widgets: next,
        selectedId: get().selectedId === id ? null : get().selectedId,
      });
    },

    resetCanvas: () => {
      persistWidgets(DEFAULT_WIDGETS);
      persistViewport({ x: 0, y: 0 }, 1.0);
      set({
        widgets: DEFAULT_WIDGETS,
        pan: { x: 0, y: 0 },
        zoom: 1.0,
      });
    },

    zoomToFit: (containerW, containerH) => {
      const widgets = get().widgets;
      if (widgets.length === 0) return;

      let minX = Infinity;
      let minY = Infinity;
      let maxX = -Infinity;
      let maxY = -Infinity;

      for (const w of widgets) {
        if (w.x < minX) minX = w.x;
        if (w.y < minY) minY = w.y;
        if (w.x + w.width > maxX) maxX = w.x + w.width;
        if (w.y + w.height > maxY) maxY = w.y + w.height;
      }

      const padding = 100;
      const boundingW = maxX - minX + padding * 2;
      const boundingH = maxY - minY + padding * 2;

      const scaleX = containerW / boundingW;
      const scaleY = containerH / boundingH;
      const nextZoom = Math.min(1.4, Math.max(0.5, Math.min(scaleX, scaleY)));

      const nextPanX = (containerW - (maxX - minX) * nextZoom) / 2 - minX * nextZoom;
      const nextPanY = (containerH - (maxY - minY) * nextZoom) / 2 - minY * nextZoom;

      const roundedZoom = Math.round(nextZoom * 100) / 100;
      const roundedPan = { x: Math.round(nextPanX), y: Math.round(nextPanY) };

      persistViewport(roundedPan, roundedZoom);
      set({ zoom: roundedZoom, pan: roundedPan });
    },

    assignMeasureToWidget: (id, measureId) => {
      const next = get().widgets.map((w) =>
        w.id === id ? { ...w, measureId } : w
      );
      persistWidgets(next);
      set({ widgets: next });
    },
  };
});
