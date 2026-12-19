import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import {
  X,
  Palette,
  Check,
  Upload,
  Copy,
  Sparkles,
  Trash2,
  ArrowUpRight,
} from 'lucide-react';
import { useThemeStore, BUILTIN_THEMES, ThemeTokens } from '../store/themeStore';

export const ThemeStudioModal: React.FC = () => {
  const {
    isThemeStudioOpen,
    closeThemeStudio,
    activeThemeId,
    activeTokens,
    setTheme,
    customThemes,
    saveCustomTheme,
    deleteCustomTheme,
    importThemeJson,
    exportThemeJson,
  } = useThemeStore();

  const [activeTab, setActiveTab] = useState<'presets' | 'builder' | 'json'>('presets');

  // Custom Builder form state
  const [customName, setCustomName] = useState('My Custom Prism');
  const [customBg, setCustomBg] = useState(activeTokens['--plx-bg'] || '#0b0f19');
  const [customCard, setCustomCard] = useState('rgba(17, 24, 39, 0.65)');
  const [customBorder, setCustomBorder] = useState('rgba(55, 65, 81, 0.6)');
  const [customPrimary, setCustomPrimary] = useState(activeTokens['--prism-primary'] || '#38bdf8');
  const [customSecondary, setCustomSecondary] = useState(activeTokens['--prism-secondary'] || '#818cf8');

  // JSON import textarea state
  const [jsonInput, setJsonInput] = useState('');
  const [importStatus, setImportStatus] = useState<string | null>(null);

  if (!isThemeStudioOpen) return null;

  const handleSaveCustom = (e: React.FormEvent) => {
    e.preventDefault();
    const newTokens: Partial<ThemeTokens> = {
      '--plx-bg': customBg,
      '--plx-surface': customBg,
      '--plx-card': customCard,
      '--plx-border': customBorder,
      '--plx-accent': customPrimary,
      '--prism-primary': customPrimary,
      '--prism-secondary': customSecondary,
      '--plx-guide-line': customPrimary,
    };
    saveCustomTheme(customName, newTokens);
    setActiveTab('presets');
  };

  const handleImport = () => {
    if (!jsonInput.trim()) {
      setImportStatus('Please paste JSON theme first.');
      return;
    }
    const result = importThemeJson(jsonInput);
    if (result.success) {
      setImportStatus('Theme imported & applied successfully!');
      setTimeout(() => {
        setImportStatus(null);
        setActiveTab('presets');
      }, 1200);
    } else {
      setImportStatus(result.error || 'Failed to import JSON');
    }
  };

  const handleLoadSampleApogee = () => {
    const sampleApogee = {
      id: "ristretto",
      name: "Apogee Ristretto Theme",
      bg: "#181414",
      sidebar: "rgba(33, 27, 27, 0.96)",
      card: "rgba(44, 37, 37, 0.65)",
      cardHeader: "rgba(44, 37, 37, 0.85)",
      border: "rgba(64, 62, 65, 0.75)",
      borderHover: "rgba(114, 105, 106, 0.9)",
      accent: "#f38d70",
      core: "#f38d70",
      inner: "#f9cc6c",
      outer: "#72696a",
      desc: "Warm roasted espresso with peach terracotta from Apogee"
    };
    setJsonInput(JSON.stringify(sampleApogee, null, 2));
    setImportStatus('Sample Apogee JSON loaded. Click "Apply & Import JSON" below.');
  };

  const allThemes = [...BUILTIN_THEMES, ...customThemes];
  const activePreset = allThemes.find((t) => t.id === activeThemeId) || BUILTIN_THEMES[0];

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-black/75 backdrop-blur-sm animate-in fade-in duration-200 overflow-y-auto">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="theme-studio-modal-title"
        className="relative w-full max-w-4xl max-h-[94vh] my-auto flex flex-col rounded-xl sm:rounded-2xl border border-[var(--plx-border)] bg-[var(--plx-surface)] shadow-2xl overflow-hidden text-[var(--plx-text)]"
      >
        {/* Modal Header */}
        <div className="px-4 sm:px-6 py-3 sm:py-4 border-b border-[var(--plx-border)] bg-[var(--plx-card-header)] flex items-center justify-between select-none shrink-0">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-xl bg-[var(--prism-primary)]/15 border border-[var(--prism-primary)]/30 text-[var(--prism-primary)]">
              <Palette className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 id="theme-studio-modal-title" className="text-base font-display font-bold tracking-wide">
                  Parallax Theme Studio
                </h3>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-[var(--prism-primary)]/20 text-[var(--prism-primary)] border border-[var(--prism-primary)]/30">
                  {activePreset.name}
                </span>
              </div>
              <p className="text-xs text-[var(--plx-text-muted)] font-mono">
                Sibling Design Tokens • Instant CSS Custom Properties Injection
              </p>
            </div>
          </div>

          <button
            onClick={closeThemeStudio}
            aria-label="Close Theme Studio"
            className="p-1.5 rounded-lg text-[var(--plx-text-muted)] hover:text-[var(--plx-text)] hover:bg-[var(--plx-card)] border border-transparent hover:border-[var(--plx-border)] transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Live Interactive Theme Preview Strip */}
        <div className="px-6 py-3.5 bg-[var(--plx-bg)] border-b border-[var(--plx-border)] select-none">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-mono text-[var(--plx-text-muted)] uppercase tracking-wider flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-[var(--prism-primary)]" />
              Live Interactive Theme Preview Strip
            </span>
            <span className="text-[10px] font-mono text-[var(--plx-text-muted)]">
              Real-time DOM CSS variable feedback
            </span>
          </div>

          {/* 2-Card Miniature Dashboard */}
          <div className="grid grid-cols-2 gap-4">
            {/* Card 1: Mini KPI Metric */}
            <div className="p-3.5 rounded-xl border border-[var(--plx-border)] bg-[var(--plx-card)] shadow-md flex items-center justify-between">
              <div>
                <span className="text-[10px] font-mono text-[var(--plx-text-muted)] uppercase">
                  Throughput Velocity
                </span>
                <div className="text-xl font-display font-bold text-[var(--plx-text)] mt-0.5">
                  124.8 <span className="text-xs font-mono text-[var(--plx-text-muted)]">pts</span>
                </div>
              </div>
              <div className="flex items-center gap-1 px-2 py-0.5 rounded-full bg-[var(--prism-success)]/15 border border-[var(--prism-success)]/30 text-[var(--prism-success)] text-xs font-mono">
                <ArrowUpRight className="w-3.5 h-3.5" />
                <span>+8.5%</span>
              </div>
            </div>

            {/* Card 2: Mini Prism Sparkline / Dual Bars */}
            <div className="p-3.5 rounded-xl border border-[var(--plx-border)] bg-[var(--plx-card)] shadow-md flex flex-col justify-between">
              <div className="flex items-center justify-between text-[10px] font-mono">
                <span className="text-[var(--plx-text-muted)]">Capacity vs Burned</span>
                <span className="text-[var(--prism-primary)] font-semibold">Star-Path Active</span>
              </div>
              <div className="space-y-1.5 my-1">
                <div className="w-full bg-[var(--plx-surface)] rounded-full h-2 overflow-hidden border border-[var(--plx-border)]/60">
                  <div className="bg-[var(--prism-primary)] h-full rounded-full w-[78%]" />
                </div>
                <div className="w-full bg-[var(--plx-surface)] rounded-full h-1.5 overflow-hidden border border-[var(--plx-border)]/60">
                  <div className="bg-[var(--prism-secondary)] h-full rounded-full w-[62%]" />
                </div>
              </div>
              <div className="flex items-center justify-between text-[9px] font-mono text-[var(--plx-text-muted)]">
                <span className="flex items-center gap-1">
                  <span className="w-2 h-2 rounded-full bg-[var(--prism-primary)]" /> Primary Prism
                </span>
                <span className="flex items-center gap-1">
                  <span className="w-2 h-2 rounded-full bg-[var(--prism-secondary)]" /> Secondary Prism
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Tab Navigation */}
        <div className="px-6 pt-3 border-b border-[var(--plx-border)] bg-[var(--plx-surface)]/60 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <button
              onClick={() => setActiveTab('presets')}
              className={`px-4 py-2 font-display text-xs font-medium rounded-t-lg border-b-2 transition-all ${
                activeTab === 'presets'
                  ? 'border-[var(--prism-primary)] text-[var(--plx-text)] bg-[var(--plx-card)]/70'
                  : 'border-transparent text-[var(--plx-text-muted)] hover:text-[var(--plx-text)]'
              }`}
            >
              Preset Library ({allThemes.length})
            </button>
            <button
              onClick={() => setActiveTab('builder')}
              className={`px-4 py-2 font-display text-xs font-medium rounded-t-lg border-b-2 transition-all ${
                activeTab === 'builder'
                  ? 'border-[var(--prism-primary)] text-[var(--plx-text)] bg-[var(--plx-card)]/70'
                  : 'border-transparent text-[var(--plx-text-muted)] hover:text-[var(--plx-text)]'
              }`}
            >
              Custom Theme Builder
            </button>
            <button
              onClick={() => setActiveTab('json')}
              className={`px-4 py-2 font-display text-xs font-medium rounded-t-lg border-b-2 transition-all ${
                activeTab === 'json'
                  ? 'border-[var(--prism-primary)] text-[var(--plx-text)] bg-[var(--plx-card)]/70'
                  : 'border-transparent text-[var(--plx-text-muted)] hover:text-[var(--plx-text)]'
              }`}
            >
              Apogee & JSON Interoperability
            </button>
          </div>

          <button
            onClick={() => exportThemeJson()}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[var(--plx-card)] hover:bg-[var(--plx-surface)] text-[var(--plx-text)] border border-[var(--plx-border)] text-xs font-mono transition-colors"
          >
            <Copy className="w-3.5 h-3.5 text-[var(--prism-primary)]" />
            <span>Export Theme JSON</span>
          </button>
        </div>

        {/* Modal Tab Content Area */}
        <div className="flex-1 overflow-y-auto p-6">
          {/* TAB 1: PRESET LIBRARY */}
          {activeTab === 'presets' && (
            <div className="space-y-6">
              {['Standard', 'Omarchy', 'Sensory & Accessibility', 'Custom'].map((cat) => {
                const groupThemes = allThemes.filter((t) => t.category === cat);
                if (groupThemes.length === 0) return null;

                return (
                  <div key={cat} className="space-y-3">
                    <h4 className="text-xs font-mono text-[var(--plx-text-muted)] uppercase tracking-wider">
                      {cat} Palettes
                    </h4>
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
                      {groupThemes.map((preset) => {
                        const isSelected = activeThemeId === preset.id;
                        const pTokens = preset.tokens;

                        return (
                          <div
                            key={preset.id}
                            role="button"
                            tabIndex={0}
                            onClick={() => setTheme(preset.id)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter' || e.key === ' ') {
                                e.preventDefault();
                                setTheme(preset.id);
                              }
                            }}
                            className={`p-4 rounded-xl border transition-all cursor-pointer relative group flex flex-col justify-between ${
                              isSelected
                                ? 'border-[var(--plx-border-focus)] shadow-lg ring-1 ring-[var(--prism-primary)]'
                                : 'border-[var(--plx-border)] hover:border-[var(--plx-border-hover)] hover:bg-[var(--plx-card)]/40'
                            }`}
                            style={{
                              backgroundColor: pTokens['--plx-card'],
                            }}
                          >
                            <div>
                              {/* Header & Check */}
                              <div className="flex items-center justify-between mb-2">
                                <span className="font-display font-semibold text-sm text-[var(--plx-text)]">
                                  {preset.name}
                                </span>
                                {isSelected ? (
                                  <div className="w-5 h-5 rounded-full bg-[var(--prism-primary)] text-[var(--plx-bg)] flex items-center justify-center">
                                    <Check className="w-3.5 h-3.5 stroke-[3]" />
                                  </div>
                                ) : (
                                  preset.isCustom && (
                                    <button
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        deleteCustomTheme(preset.id);
                                      }}
                                      className="text-[var(--plx-text-muted)] hover:text-[var(--prism-danger)] p-1 rounded"
                                      title="Delete Custom Theme"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  )
                                )}
                              </div>

                              <p className="text-[11px] text-[var(--plx-text-muted)] font-mono line-clamp-2 mb-3">
                                {preset.description}
                              </p>
                            </div>

                            {/* Color Swatch Dots */}
                            <div className="flex items-center gap-1.5 pt-2 border-t border-[var(--plx-border)]/40">
                              <span
                                className="w-4 h-4 rounded-full border border-black/30 shadow-inner"
                                style={{ backgroundColor: pTokens['--plx-bg'] }}
                                title={`Background: ${pTokens['--plx-bg']}`}
                              />
                              <span
                                className="w-4 h-4 rounded-full border border-black/30 shadow-inner"
                                style={{ backgroundColor: pTokens['--prism-primary'] }}
                                title={`Prism Primary: ${pTokens['--prism-primary']}`}
                              />
                              <span
                                className="w-4 h-4 rounded-full border border-black/30 shadow-inner"
                                style={{ backgroundColor: pTokens['--prism-secondary'] }}
                                title={`Prism Secondary: ${pTokens['--prism-secondary']}`}
                              />
                              <span
                                className="w-4 h-4 rounded-full border border-black/30 shadow-inner"
                                style={{ backgroundColor: pTokens['--prism-tertiary'] }}
                                title={`Prism Tertiary: ${pTokens['--prism-tertiary']}`}
                              />
                              <span
                                className="w-4 h-4 rounded-full border border-black/30 shadow-inner"
                                style={{ backgroundColor: pTokens['--prism-warning'] }}
                                title={`Warning / Amber: ${pTokens['--prism-warning']}`}
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* TAB 2: CUSTOM THEME BUILDER */}
          {activeTab === 'builder' && (
            <form onSubmit={handleSaveCustom} className="max-w-2xl mx-auto space-y-6">
              <div>
                <label className="block text-xs font-mono text-[var(--plx-text-muted)] uppercase mb-1">
                  Custom Theme Name
                </label>
                <input
                  type="text"
                  value={customName}
                  onChange={(e) => setCustomName(e.target.value)}
                  className="w-full bg-[var(--plx-surface)] border border-[var(--plx-border)] focus:border-[var(--prism-primary)] rounded-lg px-3 py-2 text-sm text-[var(--plx-text)] font-display outline-none"
                  required
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {/* 1. Background (--plx-bg) */}
                <div className="p-3.5 rounded-xl border border-[var(--plx-border)] bg-[var(--plx-card)]">
                  <label className="block text-xs font-mono text-[var(--plx-text-muted)] uppercase mb-2">
                    Background (--plx-bg)
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={customBg.startsWith('#') ? customBg : '#0b0f19'}
                      onChange={(e) => setCustomBg(e.target.value)}
                      className="w-9 h-9 rounded cursor-pointer border border-[var(--plx-border)] bg-transparent p-0"
                    />
                    <input
                      type="text"
                      value={customBg}
                      onChange={(e) => setCustomBg(e.target.value)}
                      className="flex-1 bg-[var(--plx-surface)] border border-[var(--plx-border)] rounded px-2.5 py-1.5 font-mono text-xs text-[var(--plx-text)]"
                    />
                  </div>
                </div>

                {/* 2. Card Surface (--plx-card) */}
                <div className="p-3.5 rounded-xl border border-[var(--plx-border)] bg-[var(--plx-card)]">
                  <label className="block text-xs font-mono text-[var(--plx-text-muted)] uppercase mb-2">
                    Card Surface (--plx-card)
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={customCard.startsWith('#') ? customCard : '#111827'}
                      onChange={(e) => setCustomCard(e.target.value)}
                      className="w-9 h-9 rounded cursor-pointer border border-[var(--plx-border)] bg-transparent p-0"
                    />
                    <input
                      type="text"
                      value={customCard}
                      onChange={(e) => setCustomCard(e.target.value)}
                      className="flex-1 bg-[var(--plx-surface)] border border-[var(--plx-border)] rounded px-2.5 py-1.5 font-mono text-xs text-[var(--plx-text)]"
                    />
                  </div>
                </div>

                {/* 3. Border Color (--plx-border) */}
                <div className="p-3.5 rounded-xl border border-[var(--plx-border)] bg-[var(--plx-card)]">
                  <label className="block text-xs font-mono text-[var(--plx-text-muted)] uppercase mb-2">
                    Border Color (--plx-border)
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={customBorder.startsWith('#') ? customBorder : '#374151'}
                      onChange={(e) => setCustomBorder(e.target.value)}
                      className="w-9 h-9 rounded cursor-pointer border border-[var(--plx-border)] bg-transparent p-0"
                    />
                    <input
                      type="text"
                      value={customBorder}
                      onChange={(e) => setCustomBorder(e.target.value)}
                      className="flex-1 bg-[var(--plx-surface)] border border-[var(--plx-border)] rounded px-2.5 py-1.5 font-mono text-xs text-[var(--plx-text)]"
                    />
                  </div>
                </div>

                {/* 4. Primary Prism Accent (--prism-primary) */}
                <div className="p-3.5 rounded-xl border border-[var(--plx-border)] bg-[var(--plx-card)]">
                  <label className="block text-xs font-mono text-[var(--plx-text-muted)] uppercase mb-2">
                    Primary Prism (--prism-primary)
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={customPrimary.startsWith('#') ? customPrimary : '#38bdf8'}
                      onChange={(e) => setCustomPrimary(e.target.value)}
                      className="w-9 h-9 rounded cursor-pointer border border-[var(--plx-border)] bg-transparent p-0"
                    />
                    <input
                      type="text"
                      value={customPrimary}
                      onChange={(e) => setCustomPrimary(e.target.value)}
                      className="flex-1 bg-[var(--plx-surface)] border border-[var(--plx-border)] rounded px-2.5 py-1.5 font-mono text-xs text-[var(--plx-text)]"
                    />
                  </div>
                </div>

                {/* 5. Secondary Prism Accent (--prism-secondary) */}
                <div className="p-3.5 rounded-xl border border-[var(--plx-border)] bg-[var(--plx-card)] sm:col-span-2">
                  <label className="block text-xs font-mono text-[var(--plx-text-muted)] uppercase mb-2">
                    Secondary Prism Accent (--prism-secondary)
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={customSecondary.startsWith('#') ? customSecondary : '#818cf8'}
                      onChange={(e) => setCustomSecondary(e.target.value)}
                      className="w-9 h-9 rounded cursor-pointer border border-[var(--plx-border)] bg-transparent p-0"
                    />
                    <input
                      type="text"
                      value={customSecondary}
                      onChange={(e) => setCustomSecondary(e.target.value)}
                      className="flex-1 bg-[var(--plx-surface)] border border-[var(--plx-border)] rounded px-2.5 py-1.5 font-mono text-xs text-[var(--plx-text)]"
                    />
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-[var(--plx-border)]">
                <button
                  type="button"
                  onClick={() => setActiveTab('presets')}
                  className="px-4 py-2 rounded-lg border border-[var(--plx-border)] text-xs font-mono text-[var(--plx-text-muted)] hover:text-[var(--plx-text)]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-lg bg-[var(--prism-primary)] text-[var(--plx-bg)] font-semibold text-xs font-display flex items-center gap-2 shadow-lg hover:opacity-90 active:scale-95 transition-all"
                >
                  <Sparkles className="w-3.5 h-3.5 fill-current" />
                  <span>Save Custom Theme</span>
                </button>
              </div>
            </form>
          )}

          {/* TAB 3: APOGEE / JSON INTEROPERABILITY */}
          {activeTab === 'json' && (
            <div className="space-y-5">
              <div className="p-4 rounded-xl border border-[var(--plx-border)] bg-[var(--plx-card)] flex items-start justify-between">
                <div>
                  <h4 className="font-display font-semibold text-sm text-[var(--plx-text)]">
                    Apogee & Parallax Theme Bridge
                  </h4>
                  <p className="text-xs text-[var(--plx-text-muted)] font-mono mt-1">
                    Paste a theme exported from Apogee or Parallax. Apogee tokens (<code className="text-[var(--prism-primary)]">bg</code>, <code className="text-[var(--prism-primary)]">card</code>, <code className="text-[var(--prism-primary)]">border</code>, <code className="text-[var(--prism-primary)]">accent/core</code>) are automatically mapped to Parallax CSS custom properties.
                  </p>
                </div>
                <button
                  onClick={handleLoadSampleApogee}
                  className="px-3 py-1.5 rounded-lg border border-[var(--prism-secondary)]/50 bg-[var(--prism-secondary)]/15 text-[var(--prism-secondary)] hover:bg-[var(--prism-secondary)]/25 text-xs font-mono transition-colors shrink-0"
                >
                  Load Sample Apogee Theme
                </button>
              </div>

              <div>
                <label className="block text-xs font-mono text-[var(--plx-text-muted)] uppercase mb-2">
                  Theme JSON Input
                </label>
                <textarea
                  value={jsonInput}
                  onChange={(e) => setJsonInput(e.target.value)}
                  placeholder="Paste JSON theme here (e.g. { &quot;bg&quot;: &quot;#181414&quot;, &quot;accent&quot;: &quot;#f38d70&quot;, ... })"
                  rows={8}
                  className="w-full bg-[var(--plx-surface)] font-mono text-xs text-[var(--plx-text)] p-3 rounded-xl border border-[var(--plx-border)] focus:border-[var(--prism-primary)] outline-none resize-none shadow-inner"
                  spellCheck={false}
                />
              </div>

              {importStatus && (
                <div
                  className={`p-3 rounded-lg text-xs font-mono ${
                    importStatus.includes('success')
                      ? 'bg-[var(--prism-success)]/15 text-[var(--prism-success)] border border-[var(--prism-success)]/30'
                      : 'bg-[var(--prism-warning)]/15 text-[var(--prism-warning)] border border-[var(--prism-warning)]/30'
                  }`}
                >
                  {importStatus}
                </div>
              )}

              <div className="flex items-center justify-between pt-2">
                <button
                  onClick={() => exportThemeJson()}
                  className="flex items-center gap-2 px-4 py-2 rounded-lg bg-[var(--plx-card)] border border-[var(--plx-border)] hover:border-[var(--plx-border-hover)] text-xs font-mono text-[var(--plx-text)] transition-colors"
                >
                  <Copy className="w-3.5 h-3.5 text-[var(--prism-primary)]" />
                  <span>Copy Active Theme JSON</span>
                </button>

                <button
                  onClick={handleImport}
                  className="flex items-center gap-2 px-5 py-2 rounded-lg bg-[var(--prism-primary)] text-[var(--plx-bg)] font-semibold text-xs font-display hover:opacity-90 active:scale-95 transition-all shadow-md"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>Import & Apply Theme JSON</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
};
