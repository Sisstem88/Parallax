import { create } from 'zustand';
import type { BrandKitConfig } from '../components/canvas/canvasTypes';

export type BrandPresetCategory = 'corporate' | 'omarchy' | 'sensory' | 'light';

export type BrandPresetKey =
  | 'cosmic'
  | 'emerald'
  | 'royal'
  | 'crimson'
  | 'gold'
  | 'minimal'
  | 'ristretto'
  | 'catppuccin'
  | 'nord'
  | 'everforest'
  | 'gruvbox'
  | 'rose_pine'
  | 'tokyo_night'
  | 'amberbyte'
  | 'matrix'
  | 'sensory_calm'
  | 'high_contrast'
  | string;

export interface BrandPreset {
  id: BrandPresetKey;
  name: string;
  category: BrandPresetCategory;
  primaryColor: string;
  accentColor: string;
  backgroundStyle: 'midnight' | 'dark' | 'light' | 'custom';
  customBgColor: string;
  cardBgColor?: string;
  cardBorderColor?: string;
  description: string;
}

export function isColorDark(color?: string): boolean {
  if (!color) return true;
  let hex = color.trim().replace(/^#/, '');
  if (hex.length === 3) {
    hex = hex.split('').map((c) => c + c).join('');
  }
  if (hex.length >= 6) {
    const r = parseInt(hex.substring(0, 2), 16) || 0;
    const g = parseInt(hex.substring(2, 4), 16) || 0;
    const b = parseInt(hex.substring(4, 6), 16) || 0;
    const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
    return luminance < 0.55;
  }
  if (color.startsWith('rgb')) {
    const parts = color.match(/\d+/g);
    if (parts && parts.length >= 3) {
      const r = parseInt(parts[0], 10) || 0;
      const g = parseInt(parts[1], 10) || 0;
      const b = parseInt(parts[2], 10) || 0;
      const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
      return luminance < 0.55;
    }
  }
  return true;
}

export const BRAND_PRESETS: BrandPreset[] = [
  // 1. Corporate & Executive Presets
  {
    id: 'cosmic',
    name: 'Cosmic Cyan',
    category: 'corporate',
    primaryColor: '#38bdf8',
    accentColor: '#818cf8',
    backgroundStyle: 'midnight',
    customBgColor: '#0b0c10',
    cardBgColor: '#12141a',
    cardBorderColor: 'rgba(56, 189, 248, 0.25)',
    description: 'High-contrast neon cyan & deep space indigo',
  },
  {
    id: 'emerald',
    name: 'Emerald Horizon',
    category: 'corporate',
    primaryColor: '#10b981',
    accentColor: '#06b6d4',
    backgroundStyle: 'midnight',
    customBgColor: '#04140e',
    cardBgColor: '#0a1d17',
    cardBorderColor: 'rgba(16, 185, 129, 0.25)',
    description: 'Vibrant bio-emerald & crystalline cyan',
  },
  {
    id: 'royal',
    name: 'Royal Sovereign',
    category: 'corporate',
    primaryColor: '#6366f1',
    accentColor: '#a855f7',
    backgroundStyle: 'midnight',
    customBgColor: '#0a0a18',
    cardBgColor: '#141426',
    cardBorderColor: 'rgba(99, 102, 241, 0.25)',
    description: 'Deep royal indigo & regal ultraviolet',
  },
  {
    id: 'crimson',
    name: 'Crimson Vanguard',
    category: 'corporate',
    primaryColor: '#f43f5e',
    accentColor: '#fb923c',
    backgroundStyle: 'midnight',
    customBgColor: '#15080a',
    cardBgColor: '#200f13',
    cardBorderColor: 'rgba(244, 63, 94, 0.25)',
    description: 'Electric rose red & glowing amber flare',
  },
  {
    id: 'gold',
    name: 'Imperial Amber',
    category: 'corporate',
    primaryColor: '#eab308',
    accentColor: '#f97316',
    backgroundStyle: 'midnight',
    customBgColor: '#140f04',
    cardBgColor: '#1f190c',
    cardBorderColor: 'rgba(234, 179, 8, 0.25)',
    description: 'Luxurious champagne gold & warm sunburst',
  },
  {
    id: 'minimal',
    name: 'Executive White',
    category: 'light',
    primaryColor: '#0284c7',
    accentColor: '#6366f1',
    backgroundStyle: 'light',
    customBgColor: '#f8fafc',
    cardBgColor: '#ffffff',
    cardBorderColor: '#e2e8f0',
    description: 'Crisp editorial white with professional corporate cerulean',
  },

  // 2. Omarchy System Presets (Apogee Theme Suite)
  {
    id: 'ristretto',
    name: 'Ristretto (Omarchy)',
    category: 'omarchy',
    primaryColor: '#f38d70',
    accentColor: '#f9cc6c',
    backgroundStyle: 'custom',
    customBgColor: '#181414',
    cardBgColor: '#241e1e',
    cardBorderColor: '#3d3232',
    description: 'Warm roasted espresso backdrop with soothing peach terracotta, ochre, and warm slate',
  },
  {
    id: 'catppuccin',
    name: 'Catppuccin Mocha',
    category: 'omarchy',
    primaryColor: '#cba6f7',
    accentColor: '#89b4fa',
    backgroundStyle: 'custom',
    customBgColor: '#1e1e2e',
    cardBgColor: '#26263b',
    cardBorderColor: '#3d3d5c',
    description: 'Cozy pastel violet-slate with soothing sapphire, soft yellow, and lavender core',
  },
  {
    id: 'nord',
    name: 'Nord Arctic (Omarchy)',
    category: 'omarchy',
    primaryColor: '#88c0d0',
    accentColor: '#ebcb8b',
    backgroundStyle: 'custom',
    customBgColor: '#242933',
    cardBgColor: '#2e3440',
    cardBorderColor: '#434c5e',
    description: 'Arctic polar night with icy frost cyan and calm yellow for minimum visual glare',
  },
  {
    id: 'everforest',
    name: 'Everforest (Omarchy)',
    category: 'omarchy',
    primaryColor: '#a7c080',
    accentColor: '#dbbc7f',
    backgroundStyle: 'custom',
    customBgColor: '#232a2e',
    cardBgColor: '#2d353b',
    cardBorderColor: '#475258',
    description: 'Gentle organic forest charcoal with calming sage, warm amber earth, and moss',
  },
  {
    id: 'gruvbox',
    name: 'Gruvbox Dark (Omarchy)',
    category: 'omarchy',
    primaryColor: '#8ec07c',
    accentColor: '#fabd2f',
    backgroundStyle: 'custom',
    customBgColor: '#1d2021',
    cardBgColor: '#282828',
    cardBorderColor: '#3c3836',
    description: 'Retro earthy dark palette with aqua, retro gold, and warm amber-orange',
  },
  {
    id: 'rose_pine',
    name: 'Rose Pine (Omarchy)',
    category: 'omarchy',
    primaryColor: '#ebbcba',
    accentColor: '#f6c177',
    backgroundStyle: 'custom',
    customBgColor: '#191724',
    cardBgColor: '#26233a',
    cardBorderColor: '#403d52',
    description: 'Dreamy vintage aesthetic with dusty rose, warm gold, and iris core accent',
  },
  {
    id: 'tokyo_night',
    name: 'Tokyo Night (Omarchy)',
    category: 'omarchy',
    primaryColor: '#7aa2f7',
    accentColor: '#bb9af7',
    backgroundStyle: 'custom',
    customBgColor: '#16161e',
    cardBgColor: '#1f2335',
    cardBorderColor: '#292e42',
    description: 'Clean nocturnal dark indigo with electric neon blue, amber, and violet',
  },
  {
    id: 'amberbyte',
    name: 'Amberbyte CRT (Omarchy)',
    category: 'omarchy',
    primaryColor: '#f59e0b',
    accentColor: '#d97706',
    backgroundStyle: 'custom',
    customBgColor: '#140c00',
    cardBgColor: '#211600',
    cardBorderColor: '#382500',
    description: 'Vintage warm amber phosphor CRT display aesthetic for deep focus sessions',
  },
  {
    id: 'matrix',
    name: 'Hackerman Matrix',
    category: 'omarchy',
    primaryColor: '#22c55e',
    accentColor: '#4ade80',
    backgroundStyle: 'custom',
    customBgColor: '#051107',
    cardBgColor: '#0c1f10',
    cardBorderColor: '#14381b',
    description: 'Monochrome terminal green phosphor glow on deep matrix black',
  },

  // 3. Sensory & Accessibility Presets
  {
    id: 'sensory_calm',
    name: 'Sensory Calm',
    category: 'sensory',
    primaryColor: '#7dd3fc',
    accentColor: '#a7f3d0',
    backgroundStyle: 'custom',
    customBgColor: '#0f172a',
    cardBgColor: '#1e293b',
    cardBorderColor: '#334155',
    description: 'Soft desaturated pastels specifically formulated to eliminate sensory overload',
  },
  {
    id: 'high_contrast',
    name: 'High-Contrast Focus',
    category: 'sensory',
    primaryColor: '#38bdf8',
    accentColor: '#facc15',
    backgroundStyle: 'custom',
    customBgColor: '#000000',
    cardBgColor: '#111111',
    cardBorderColor: '#444444',
    description: 'Maximum chromatic distinction on pitch black to aid spatial scanning and legibility',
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
  isModalOpen: boolean;
  setDrawerOpen: (open: boolean) => void;
  setModalOpen: (open: boolean) => void;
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
  get isModalOpen() {
    return get().isDrawerOpen;
  },

  setDrawerOpen: (open) => set({ isDrawerOpen: open }),
  setModalOpen: (open) => set({ isDrawerOpen: open }),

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
      cardBgColor: preset.cardBgColor,
      cardBorderColor: preset.cardBorderColor,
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

