import { create } from 'zustand';

export interface ThemeTokens {
  '--plx-bg': string;
  '--plx-surface': string;
  '--plx-card': string;
  '--plx-card-header': string;
  '--plx-border': string;
  '--plx-border-hover': string;
  '--plx-border-focus': string;
  '--plx-text': string;
  '--plx-text-muted': string;
  '--plx-accent': string;
  '--plx-accent-glow': string;
  '--prism-primary': string;
  '--prism-secondary': string;
  '--prism-tertiary': string;
  '--prism-quaternary': string;
  '--prism-success': string;
  '--prism-warning': string;
  '--prism-danger': string;
  '--plx-grid-dot': string;
  '--plx-guide-line': string;
}

export interface ThemePreset {
  id: string;
  name: string;
  description: string;
  category: 'Standard' | 'Omarchy' | 'Sensory & Accessibility' | 'Custom';
  tokens: ThemeTokens;
  isCustom?: boolean;
}

export const BUILTIN_THEMES: ThemePreset[] = [
  {
    id: 'standard-cosmic',
    name: 'Standard Cosmic',
    description: 'Deep space dark slate with crisp cyan, indigo, and amber analytical prism optics',
    category: 'Standard',
    tokens: {
      '--plx-bg': '#0b0f19',
      '--plx-surface': '#111827',
      '--plx-card': 'rgba(17, 24, 39, 0.65)',
      '--plx-card-header': 'rgba(31, 41, 55, 0.7)',
      '--plx-border': 'rgba(55, 65, 81, 0.6)',
      '--plx-border-hover': 'rgba(75, 85, 99, 0.85)',
      '--plx-border-focus': '#38bdf8',
      '--plx-text': '#f8fafc',
      '--plx-text-muted': '#94a3b8',
      '--plx-accent': '#38bdf8',
      '--plx-accent-glow': 'rgba(56, 189, 248, 0.35)',
      '--prism-primary': '#38bdf8',
      '--prism-secondary': '#818cf8',
      '--prism-tertiary': '#c084fc',
      '--prism-quaternary': '#f472b6',
      '--prism-success': '#34d399',
      '--prism-warning': '#fbbf24',
      '--prism-danger': '#f43f5e',
      '--plx-grid-dot': 'rgba(148, 163, 184, 0.12)',
      '--plx-guide-line': '#38bdf8',
    },
  },
  {
    id: 'ristretto',
    name: 'Ristretto (Omarchy)',
    description: 'Warm roasted espresso backdrop with soothing peach terracotta, ochre, and sepia',
    category: 'Omarchy',
    tokens: {
      '--plx-bg': '#181414',
      '--plx-surface': '#211b1b',
      '--plx-card': 'rgba(44, 37, 37, 0.65)',
      '--plx-card-header': 'rgba(44, 37, 37, 0.85)',
      '--plx-border': 'rgba(64, 62, 65, 0.75)',
      '--plx-border-hover': 'rgba(114, 105, 106, 0.9)',
      '--plx-border-focus': '#f38d70',
      '--plx-text': '#f8fafc',
      '--plx-text-muted': '#a89984',
      '--plx-accent': '#f38d70',
      '--plx-accent-glow': 'rgba(243, 141, 112, 0.35)',
      '--prism-primary': '#f38d70',
      '--prism-secondary': '#f9cc6c',
      '--prism-tertiary': '#d4a373',
      '--prism-quaternary': '#e76f51',
      '--prism-success': '#a7c080',
      '--prism-warning': '#f9cc6c',
      '--prism-danger': '#e06c75',
      '--plx-grid-dot': 'rgba(168, 153, 132, 0.14)',
      '--plx-guide-line': '#f38d70',
    },
  },
  {
    id: 'catppuccin-mocha',
    name: 'Catppuccin Mocha',
    description: 'Cozy pastel violet-slate with soothing sapphire, soft yellow, and lavender core',
    category: 'Omarchy',
    tokens: {
      '--plx-bg': '#1e1e2e',
      '--plx-surface': '#181825',
      '--plx-card': 'rgba(49, 50, 68, 0.55)',
      '--plx-card-header': 'rgba(49, 50, 68, 0.8)',
      '--plx-border': 'rgba(88, 91, 112, 0.7)',
      '--plx-border-hover': 'rgba(108, 112, 134, 0.9)',
      '--plx-border-focus': '#cba6f7',
      '--plx-text': '#cdd6f4',
      '--plx-text-muted': '#a6adc8',
      '--plx-accent': '#cba6f7',
      '--plx-accent-glow': 'rgba(203, 166, 247, 0.35)',
      '--prism-primary': '#cba6f7',
      '--prism-secondary': '#89b4fa',
      '--prism-tertiary': '#f5c2e7',
      '--prism-quaternary': '#fab387',
      '--prism-success': '#a6e3a1',
      '--prism-warning': '#f9e2af',
      '--prism-danger': '#f38ba8',
      '--plx-grid-dot': 'rgba(166, 173, 200, 0.12)',
      '--plx-guide-line': '#cba6f7',
    },
  },
  {
    id: 'nord-arctic',
    name: 'Nord Arctic',
    description: 'Arctic polar night with icy frost cyan, calm yellow, and minimum visual glare',
    category: 'Omarchy',
    tokens: {
      '--plx-bg': '#2e3440',
      '--plx-surface': '#242933',
      '--plx-card': 'rgba(46, 52, 64, 0.65)',
      '--plx-card-header': 'rgba(59, 66, 82, 0.8)',
      '--plx-border': 'rgba(76, 86, 106, 0.75)',
      '--plx-border-hover': 'rgba(136, 192, 208, 0.6)',
      '--plx-border-focus': '#88c0d0',
      '--plx-text': '#eceff4',
      '--plx-text-muted': '#d8dee9',
      '--plx-accent': '#88c0d0',
      '--plx-accent-glow': 'rgba(136, 192, 208, 0.35)',
      '--prism-primary': '#88c0d0',
      '--prism-secondary': '#81a1c1',
      '--prism-tertiary': '#b48ead',
      '--prism-quaternary': '#d08770',
      '--prism-success': '#a3be8c',
      '--prism-warning': '#ebcb8b',
      '--prism-danger': '#bf616a',
      '--plx-grid-dot': 'rgba(216, 222, 233, 0.12)',
      '--plx-guide-line': '#88c0d0',
    },
  },
  {
    id: 'sensory-calm',
    name: 'Sensory Calm',
    description: 'Low-stimulation desaturated slate pastels formulated to eliminate sensory overload',
    category: 'Sensory & Accessibility',
    tokens: {
      '--plx-bg': '#16191d',
      '--plx-surface': '#181c21',
      '--plx-card': 'rgba(33, 38, 45, 0.6)',
      '--plx-card-header': 'rgba(40, 46, 54, 0.85)',
      '--plx-border': 'rgba(60, 68, 79, 0.7)',
      '--plx-border-hover': 'rgba(147, 197, 253, 0.6)',
      '--plx-border-focus': '#a5b4fc',
      '--plx-text': '#e2e8f0',
      '--plx-text-muted': '#94a3b8',
      '--plx-accent': '#a5b4fc',
      '--plx-accent-glow': 'rgba(165, 180, 252, 0.25)',
      '--prism-primary': '#93c5fd',
      '--prism-secondary': '#d8b4fe',
      '--prism-tertiary': '#a5b4fc',
      '--prism-quaternary': '#fbcfe8',
      '--prism-success': '#86efac',
      '--prism-warning': '#fde047',
      '--prism-danger': '#fca5a5',
      '--plx-grid-dot': 'rgba(148, 163, 184, 0.1)',
      '--plx-guide-line': '#a5b4fc',
    },
  },
  {
    id: 'monochrome-slate',
    name: 'Monochrome Slate',
    description: 'Distraction-free high-contrast grayscale with silver and charcoal precision',
    category: 'Sensory & Accessibility',
    tokens: {
      '--plx-bg': '#090d16',
      '--plx-surface': '#0f141c',
      '--plx-card': 'rgba(26, 33, 44, 0.6)',
      '--plx-card-header': 'rgba(33, 42, 56, 0.85)',
      '--plx-border': 'rgba(51, 65, 85, 0.75)',
      '--plx-border-hover': 'rgba(148, 163, 184, 0.8)',
      '--plx-border-focus': '#e2e8f0',
      '--plx-text': '#f8fafc',
      '--plx-text-muted': '#94a3b8',
      '--plx-accent': '#e2e8f0',
      '--plx-accent-glow': 'rgba(226, 232, 240, 0.25)',
      '--prism-primary': '#e2e8f0',
      '--prism-secondary': '#94a3b8',
      '--prism-tertiary': '#cbd5e1',
      '--prism-quaternary': '#64748b',
      '--prism-success': '#f8fafc',
      '--prism-warning': '#94a3b8',
      '--prism-danger': '#475569',
      '--plx-grid-dot': 'rgba(148, 163, 184, 0.1)',
      '--plx-guide-line': '#e2e8f0',
    },
  },
];

const LOCAL_STORAGE_KEY_ACTIVE = 'parallax_active_theme_id';
const LOCAL_STORAGE_KEY_CUSTOM = 'parallax_custom_themes';

function applyCssTokensToDocument(tokens: ThemeTokens) {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  for (const [key, value] of Object.entries(tokens)) {
    root.style.setProperty(key, value);
  }
}

interface ThemeState {
  activeThemeId: string;
  activeTokens: ThemeTokens;
  customThemes: ThemePreset[];
  isThemeStudioOpen: boolean;
  toastMessage: string | null;

  // Actions
  openThemeStudio: () => void;
  closeThemeStudio: () => void;
  setTheme: (themeId: string) => void;
  saveCustomTheme: (name: string, customTokens: Partial<ThemeTokens>) => string;
  deleteCustomTheme: (id: string) => void;
  importThemeJson: (jsonString: string) => { success: boolean; error?: string; themeId?: string };
  exportThemeJson: () => string;
  setToast: (msg: string | null) => void;
}

export const useThemeStore = create<ThemeState>((set, get) => {
  // Load initial custom themes from localStorage
  let savedCustom: ThemePreset[] = [];
  let savedThemeId = 'standard-cosmic';
  if (typeof window !== 'undefined') {
    try {
      const storedThemes = localStorage.getItem(LOCAL_STORAGE_KEY_CUSTOM);
      if (storedThemes) {
        savedCustom = JSON.parse(storedThemes);
      }
      const storedActiveId = localStorage.getItem(LOCAL_STORAGE_KEY_ACTIVE);
      if (storedActiveId) {
        savedThemeId = storedActiveId;
      }
    } catch (e) {
      console.warn('Failed to load themes from localStorage', e);
    }
  }

  const allThemes = [...BUILTIN_THEMES, ...savedCustom];
  const initialTheme = allThemes.find((t) => t.id === savedThemeId) || BUILTIN_THEMES[0];
  applyCssTokensToDocument(initialTheme.tokens);

  return {
    activeThemeId: initialTheme.id,
    activeTokens: initialTheme.tokens,
    customThemes: savedCustom,
    isThemeStudioOpen: false,
    toastMessage: null,

    openThemeStudio: () => set({ isThemeStudioOpen: true }),
    closeThemeStudio: () => set({ isThemeStudioOpen: false }),

    setToast: (msg) => {
      set({ toastMessage: msg });
      if (msg) {
        setTimeout(() => {
          if (get().toastMessage === msg) {
            set({ toastMessage: null });
          }
        }, 3200);
      }
    },

    setTheme: (themeId: string) => {
      const currentAll = [...BUILTIN_THEMES, ...get().customThemes];
      const target = currentAll.find((t) => t.id === themeId);
      if (target) {
        applyCssTokensToDocument(target.tokens);
        if (typeof window !== 'undefined') {
          try {
            localStorage.setItem(LOCAL_STORAGE_KEY_ACTIVE, target.id);
          } catch (e) {
            console.error(e);
          }
        }
        set({ activeThemeId: target.id, activeTokens: target.tokens });
      }
    },

    saveCustomTheme: (name: string, customTokens: Partial<ThemeTokens>) => {
      const defaultTokens = BUILTIN_THEMES[0].tokens;
      const completeTokens: ThemeTokens = {
        ...defaultTokens,
        ...customTokens,
      };

      const newId = `custom-${Date.now()}`;
      const newTheme: ThemePreset = {
        id: newId,
        name: name.trim() || 'Custom Prism Theme',
        description: 'User-designed analytical theme',
        category: 'Custom',
        tokens: completeTokens,
        isCustom: true,
      };

      const updatedCustom = [...get().customThemes, newTheme];
      if (typeof window !== 'undefined') {
        try {
          localStorage.setItem(LOCAL_STORAGE_KEY_CUSTOM, JSON.stringify(updatedCustom));
          localStorage.setItem(LOCAL_STORAGE_KEY_ACTIVE, newId);
        } catch (e) {
          console.error(e);
        }
      }

      applyCssTokensToDocument(completeTokens);
      set({
        customThemes: updatedCustom,
        activeThemeId: newId,
        activeTokens: completeTokens,
      });
      get().setToast(`Custom theme "${newTheme.name}" saved and applied!`);
      return newId;
    },

    deleteCustomTheme: (id: string) => {
      const updatedCustom = get().customThemes.filter((t) => t.id !== id);
      if (typeof window !== 'undefined') {
        try {
          localStorage.setItem(LOCAL_STORAGE_KEY_CUSTOM, JSON.stringify(updatedCustom));
        } catch (e) {
          console.error(e);
        }
      }
      set({ customThemes: updatedCustom });
      if (get().activeThemeId === id) {
        get().setTheme(BUILTIN_THEMES[0].id);
      }
      get().setToast('Custom theme removed.');
    },

    importThemeJson: (jsonString: string) => {
      try {
        const parsed = JSON.parse(jsonString);

        // Check if it's Apogee format (has bg, card, border, accent/core, etc.)
        const isApogee = parsed.bg || parsed.sidebar || parsed.core || parsed.coreFill;

        let tokens: ThemeTokens;
        let name = parsed.name || (isApogee ? 'Imported Apogee Theme' : 'Imported Prism Theme');

        if (isApogee) {
          const bg = parsed.bg || '#0b0f19';
          const card = parsed.card || 'rgba(17, 24, 39, 0.65)';
          const cardHeader = parsed.cardHeader || 'rgba(31, 41, 55, 0.7)';
          const border = parsed.border || 'rgba(55, 65, 81, 0.6)';
          const borderHover = parsed.borderHover || 'rgba(75, 85, 99, 0.85)';
          const accent = parsed.accent || parsed.core || '#38bdf8';
          const inner = parsed.inner || '#818cf8';
          const middle = parsed.middle || '#fbbf24';

          tokens = {
            ...BUILTIN_THEMES[0].tokens,
            '--plx-bg': bg,
            '--plx-surface': parsed.sidebar || bg,
            '--plx-card': card,
            '--plx-card-header': cardHeader,
            '--plx-border': border,
            '--plx-border-hover': borderHover,
            '--plx-border-focus': accent,
            '--plx-accent': accent,
            '--plx-accent-glow': parsed.coreGlow || `${accent}40`,
            '--prism-primary': accent,
            '--prism-secondary': inner,
            '--prism-tertiary': parsed.outer || '#c084fc',
            '--prism-warning': middle,
            '--plx-guide-line': accent,
          };
        } else if (parsed.tokens) {
          // Native Parallax export format
          tokens = {
            ...BUILTIN_THEMES[0].tokens,
            ...parsed.tokens,
          };
        } else if (parsed['--plx-bg'] || parsed['--prism-primary']) {
          // Direct token dictionary
          tokens = {
            ...BUILTIN_THEMES[0].tokens,
            ...parsed,
          };
        } else {
          return { success: false, error: 'Unrecognized theme format. Please provide an Apogee or Parallax theme JSON.' };
        }

        const newId = `imported-${Date.now()}`;
        const newTheme: ThemePreset = {
          id: newId,
          name,
          description: isApogee ? 'Imported from Apogee theme JSON' : 'Imported custom prism theme',
          category: 'Custom',
          tokens,
          isCustom: true,
        };

        const updatedCustom = [...get().customThemes, newTheme];
        if (typeof window !== 'undefined') {
          try {
            localStorage.setItem(LOCAL_STORAGE_KEY_CUSTOM, JSON.stringify(updatedCustom));
            localStorage.setItem(LOCAL_STORAGE_KEY_ACTIVE, newId);
          } catch (e) {
            console.error(e);
          }
        }

        applyCssTokensToDocument(tokens);
        set({
          customThemes: updatedCustom,
          activeThemeId: newId,
          activeTokens: tokens,
        });

        get().setToast(`Successfully imported and applied "${name}"!`);
        return { success: true, themeId: newId };
      } catch (err: any) {
        return { success: false, error: `JSON Parse error: ${err.message || 'Invalid syntax'}` };
      }
    },

    exportThemeJson: () => {
      const activeId = get().activeThemeId;
      const all = [...BUILTIN_THEMES, ...get().customThemes];
      const active = all.find((t) => t.id === activeId) || BUILTIN_THEMES[0];

      const exportData = {
        name: active.name,
        parallax_version: '0.1.0',
        exported_at: new Date().toISOString(),
        tokens: active.tokens,
        apogee_compatible: {
          bg: active.tokens['--plx-bg'],
          sidebar: active.tokens['--plx-surface'],
          card: active.tokens['--plx-card'],
          cardHeader: active.tokens['--plx-card-header'],
          border: active.tokens['--plx-border'],
          accent: active.tokens['--plx-accent'],
          core: active.tokens['--prism-primary'],
          inner: active.tokens['--prism-secondary'],
        },
      };

      const jsonStr = JSON.stringify(exportData, null, 2);
      if (typeof navigator !== 'undefined' && navigator.clipboard) {
        navigator.clipboard.writeText(jsonStr).then(() => {
          get().setToast('Theme JSON copied to clipboard!');
        }).catch(() => {
          get().setToast('Could not write to clipboard automatically.');
        });
      }
      return jsonStr;
    },
  };
});
