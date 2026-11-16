import { create } from 'zustand';
import type { BrandKitConfig } from '../components/canvas/canvasTypes';

export type BrandPresetKey = 'cosmic' | 'emerald' | 'royal' | 'crimson' | 'gold' | 'minimal';

export interface BrandPreset {
  id: BrandPresetKey;
  name: string;
  primaryColor: string;
  accentColor: string;
  backgroundStyle: 'midnight' | 'dark' | 'light' | 'custom';
  customBgColor: string;
  description: string;
}

export const BRAND_PRESETS: BrandPreset[] = [
  {
    id: 'cosmic',
    name: 'Cosmic Cyan',
    primaryColor: '#38bdf8',
    accentColor: '#818cf8',
    backgroundStyle: 'midnight',
    customBgColor: '#0b0c10',
    description: 'High-contrast neon cyan & deep space indigo',
  },
  {
    id: 'emerald',
    name: 'Emerald Horizon',
    primaryColor: '#10b981',
    accentColor: '#06b6d4',
    backgroundStyle: 'midnight',
    customBgColor: '#04140e',
    description: 'Vibrant bio-emerald & crystalline cyan',
  },
  {
    id: 'royal',
    name: 'Royal Sovereign',
    primaryColor: '#6366f1',
    accentColor: '#a855f7',
    backgroundStyle: 'midnight',
    customBgColor: '#0a0a18',
    description: 'Deep royal indigo & regal ultraviolet',
  },
  {
    id: 'crimson',
    name: 'Crimson Vanguard',
    primaryColor: '#f43f5e',
    accentColor: '#fb923c',
    backgroundStyle: 'midnight',
    customBgColor: '#15080a',
    description: 'Electric rose red & glowing amber flare',
  },
  {
    id: 'gold',
    name: 'Imperial Amber',
    primaryColor: '#eab308',
    accentColor: '#f97316',
    backgroundStyle: 'midnight',
    customBgColor: '#140f04',
    description: 'Luxurious champagne gold & warm sunburst',
  },
  {
    id: 'minimal',
    name: 'Executive White',
    primaryColor: '#0284c7',
    accentColor: '#6366f1',
    backgroundStyle: 'light',
    customBgColor: '#f8fafc',
    description: 'Crisp editorial white with professional corporate cerulean',
  },
];

export const DEFAULT_BRAND_KIT: BrandKitConfig = {
  clientName: '',
  reportTitle: 'Executive Analytics & Operations Dossier',
  reportSubtitle: 'Board of Directors • Strategic Telemetry',
  primaryColor: '#38bdf8',
  accentColor: '#818cf8',
  backgroundStyle: 'midnight',
  customBgColor: '#0b0c10',
  footerDisclaimer: 'Confidential & Proprietary • Parallax Analytics Platform',
  showParallaxBadge: true,
};

const STORAGE_KEY = 'parallax_brand_kit_v1';

const loadSavedBrandKit = (): BrandKitConfig => {
  if (typeof window === 'undefined') return DEFAULT_BRAND_KIT;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return { ...DEFAULT_BRAND_KIT, ...parsed };
    }
  } catch (err) {
    console.warn('Failed to load brand kit from localStorage:', err);
  }
  return DEFAULT_BRAND_KIT;
};

const saveBrandKit = (config: BrandKitConfig) => {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(config));
  } catch (err) {
    console.warn('Failed to save brand kit to localStorage:', err);
  }
};

interface BrandKitState {
  brandKit: BrandKitConfig;
  isDrawerOpen: boolean;
  setDrawerOpen: (open: boolean) => void;
  updateBrandKit: (patch: Partial<BrandKitConfig>) => void;
  setLogo: (base64: string, fileName: string) => void;
  removeLogo: () => void;
  applyPresetPalette: (presetId: BrandPresetKey) => void;
  resetBrandKit: () => void;
  setBrandKit: (config: BrandKitConfig) => void;
}

export const useBrandKitStore = create<BrandKitState>((set, get) => ({
  brandKit: loadSavedBrandKit(),
  isDrawerOpen: false,

  setDrawerOpen: (open) => set({ isDrawerOpen: open }),

  updateBrandKit: (patch) => {
    const next = { ...get().brandKit, ...patch };
    saveBrandKit(next);
    set({ brandKit: next });
  },

  setLogo: (logoBase64, logoFileName) => {
    const next = { ...get().brandKit, logoBase64, logoFileName };
    saveBrandKit(next);
    set({ brandKit: next });
  },

  removeLogo: () => {
    const { logoBase64, logoFileName, ...rest } = get().brandKit;
    const next: BrandKitConfig = { ...rest, logoBase64: undefined, logoFileName: undefined };
    saveBrandKit(next);
    set({ brandKit: next });
  },

  applyPresetPalette: (presetId) => {
    const preset = BRAND_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    const next: BrandKitConfig = {
      ...get().brandKit,
      primaryColor: preset.primaryColor,
      accentColor: preset.accentColor,
      backgroundStyle: preset.backgroundStyle,
      customBgColor: preset.customBgColor,
    };
    saveBrandKit(next);
    set({ brandKit: next });
  },

  resetBrandKit: () => {
    saveBrandKit(DEFAULT_BRAND_KIT);
    set({ brandKit: DEFAULT_BRAND_KIT });
  },

  setBrandKit: (config) => {
    const merged = { ...DEFAULT_BRAND_KIT, ...config };
    saveBrandKit(merged);
    set({ brandKit: merged });
  },
}));

