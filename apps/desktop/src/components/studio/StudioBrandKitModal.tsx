import React, { useState, useEffect, useRef } from 'react';
import {
  X,
  Palette,
  Upload,
  Trash2,
  Sparkles,
  Building,
  FileText,
  Shield,
  RotateCcw,
  Check,
  Image as ImageIcon,
  Sliders,
  Eye,
  Bookmark,
  AlertTriangle,
  Sun,
  Moon,
} from 'lucide-react';
import {
  useBrandKitStore,
  BRAND_PRESETS,
  DEFAULT_BRAND_KIT,
  BrandPreset,
  BrandPresetCategory,
  isColorDark,
} from '../../store/brandKitStore';
import { useThemeStore } from '../../store/themeStore';
import { PrismLogo } from '../PrismLogo';
import type { BrandKitConfig } from '../canvas/canvasTypes';

export const StudioBrandKitModal: React.FC = () => {
  const {
    brandKit,
    isDrawerOpen,
    setDrawerOpen,
    setBrandKit,
  } = useBrandKitStore();

  const { setToast } = useThemeStore();

  // Local draft state for safe cancellation / exiting without applying
  const [draftKit, setDraftKit] = useState<BrandKitConfig>(() => ({ ...brandKit }));
  const [activeTab, setActiveTab] = useState<'presets' | 'custom' | 'identity'>('presets');
  const [presetCategory, setPresetCategory] = useState<BrandPresetCategory | 'all'>('all');
  const [previewScaleMode, setPreviewScaleMode] = useState<'fit' | '100%'>('fit');
  const [previewThemeToggle, setPreviewThemeToggle] = useState<'dark' | 'light'>('dark');

  const fileInputRef = useRef<HTMLInputElement>(null);

  // Synchronize draft when modal opens
  useEffect(() => {
    if (isDrawerOpen) {
      setDraftKit({ ...brandKit });
      setPreviewThemeToggle(brandKit.backgroundStyle === 'light' ? 'light' : 'dark');
    }
  }, [isDrawerOpen, brandKit]);

  // Keyboard shortcut: Esc closes and discards
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isDrawerOpen) {
        handleDiscard();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isDrawerOpen]);

  if (!isDrawerOpen) return null;

  const handleDiscard = () => {
    setDrawerOpen(false);
  };

  const handleApply = () => {
    setBrandKit(draftKit);
    setToast('Corporate Brand Kit applied to deliverables.');
    setDrawerOpen(false);
  };

  const handleResetToDefault = () => {
    setDraftKit({ ...DEFAULT_BRAND_KIT });
    setToast('Reset draft to default Parallax palette.');
  };

  const updateDraft = (patch: Partial<BrandKitConfig>) => {
    setDraftKit((prev) => ({ ...prev, ...patch }));
  };

  const handleApplyPreset = (preset: BrandPreset) => {
    updateDraft({
      primaryColor: preset.primaryColor,
      accentColor: preset.accentColor,
      backgroundStyle: preset.backgroundStyle,
      customBgColor: preset.customBgColor,
      cardBgColor: preset.cardBgColor,
      cardBorderColor: preset.cardBorderColor,
    });
    setPreviewThemeToggle(preset.backgroundStyle === 'light' ? 'light' : 'dark');
  };

  const handleFileUpload = (file: File) => {
    if (!file.type.startsWith('image/')) {
      setToast('Please upload an image file (PNG, SVG, JPG, or WebP).');
      return;
    }
    const reader = new FileReader();
    reader.onload = (e) => {
      const dataUri = e.target?.result as string;
      if (dataUri) {
        updateDraft({ logoBase64: dataUri, logoFileName: file.name });
        setToast(`Loaded logo: ${file.name}`);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleFileDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleFileUpload(e.dataTransfer.files[0]);
    }
  };

  const handleRemoveLogo = () => {
    updateDraft({ logoBase64: undefined, logoFileName: undefined });
    setToast('Removed logo from draft.');
  };

  const filteredPresets = BRAND_PRESETS.filter((p) => {
    if (presetCategory === 'all') return true;
    return p.category === presetCategory;
  });

  const activePreset = BRAND_PRESETS.find(
    (p) =>
      p.primaryColor.toLowerCase() === (draftKit.primaryColor || '').toLowerCase() &&
      p.customBgColor.toLowerCase() === (draftKit.customBgColor || '').toLowerCase()
  );

  const primaryCol = draftKit.primaryColor || '#38bdf8';
  const accentCol = draftKit.accentColor || '#818cf8';

  // Explicit user preview mode toggle ('light' vs 'dark')
  const isLightPreview = previewThemeToggle === 'light';

  // Adapt background: in light preview, ensure background is light; in dark preview, ensure background is dark
  const previewBg = isLightPreview
    ? (!isColorDark(draftKit.customBgColor) ? draftKit.customBgColor : '#f8fafc')
    : (isColorDark(draftKit.customBgColor) ? draftKit.customBgColor : '#0b0c10');

  // Adapt card surface: in light preview, cards MUST be light so dark text is readable!
  // In dark preview, cards MUST be dark so light text is readable!
  const previewCardBg = isLightPreview
    ? (!isColorDark(draftKit.cardBgColor) ? draftKit.cardBgColor : '#ffffff')
    : (isColorDark(draftKit.cardBgColor) ? draftKit.cardBgColor : '#181b22');

  // Adapt card border: clean border tone suited to the light or dark surface
  const previewCardBorder = isLightPreview
    ? (!isColorDark(draftKit.cardBorderColor) ? draftKit.cardBorderColor : '#e2e8f0')
    : (isColorDark(draftKit.cardBorderColor) ? draftKit.cardBorderColor : 'rgba(255, 255, 255, 0.08)');

  const previewCardShadow = isLightPreview
    ? '0 1px 3px rgba(0, 0, 0, 0.05), 0 1px 2px rgba(0, 0, 0, 0.03)'
    : '0 4px 16px rgba(0, 0, 0, 0.25)';

  const previewText = isLightPreview ? '#0f172a' : '#f0f2f5';
  const previewTextMuted = isLightPreview ? '#64748b' : '#94a3b8';

  return (
    <div
      onClick={handleDiscard}
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-black/80 backdrop-blur-md animate-in fade-in duration-150 select-none font-sans"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-6xl h-[92vh] max-h-[860px] flex flex-col rounded-2xl border border-[var(--plx-border)] bg-[var(--plx-surface)] shadow-2xl overflow-hidden text-[var(--plx-text)]"
      >
        {/* 1. Modal Header */}
        <div className="h-14 px-5 border-b border-[var(--plx-border)] bg-[var(--plx-card-header)] flex items-center justify-between shrink-0 select-none">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-xl bg-[var(--prism-primary)]/15 border border-[var(--prism-primary)]/30 flex items-center justify-center text-[var(--prism-primary)] shadow-xs">
              <Palette className="w-4 h-4" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-sm font-bold text-[var(--plx-text)] tracking-tight font-display">
                  Corporate Brand Kit & Theme Studio
                </h2>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-[var(--prism-primary)]/15 text-[var(--prism-primary)] border border-[var(--prism-primary)]/30 font-medium">
                  {activePreset ? activePreset.name : 'Custom Tuning'}
                </span>
                {draftKit.clientName && (
                  <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-[var(--plx-card)] text-[var(--plx-text-muted)] border border-[var(--plx-border)] hidden md:inline">
                    {draftKit.clientName}
                  </span>
                )}
              </div>
              <p className="text-[11px] text-[var(--plx-text-muted)] font-mono">
                Corporate White-Labeling, Omarchy Presets, Fine-Tuning & Live Deliverable Preview
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={handleDiscard}
              title="Close without saving (Esc)"
              className="p-1.5 rounded-lg text-[var(--plx-text-muted)] hover:text-[var(--plx-text)] hover:bg-[var(--plx-card)] border border-transparent hover:border-[var(--plx-border)] transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* 2. Main 2-Pane Body: Left Controls (48%) + Right Live Preview (52%) */}
        <div className="flex-1 flex overflow-hidden min-h-0">
          {/* LEFT PANE: CONTROLS & FINE TUNING */}
          <div className="w-[48%] border-r border-[var(--plx-border)] flex flex-col bg-[var(--plx-surface)]/60 min-w-0">
            {/* Navigation Tabs */}
            <div className="px-4 pt-2.5 border-b border-[var(--plx-border)] bg-[var(--plx-card-header)] flex items-center gap-1 shrink-0">
              <button
                onClick={() => setActiveTab('presets')}
                className={`flex items-center gap-1.5 px-3 py-2 font-display text-xs font-medium rounded-t-lg border-b-2 transition-all cursor-pointer ${
                  activeTab === 'presets'
                    ? 'border-[var(--prism-primary)] text-[var(--plx-text)] bg-[var(--plx-card)] shadow-xs'
                    : 'border-transparent text-[var(--plx-text-muted)] hover:text-[var(--plx-text)]'
                }`}
              >
                <Sparkles className="w-3.5 h-3.5 text-[var(--prism-primary)]" />
                <span>Presets Library ({BRAND_PRESETS.length})</span>
              </button>

              <button
                onClick={() => setActiveTab('custom')}
                className={`flex items-center gap-1.5 px-3 py-2 font-display text-xs font-medium rounded-t-lg border-b-2 transition-all cursor-pointer ${
                  activeTab === 'custom'
                    ? 'border-[var(--prism-primary)] text-[var(--plx-text)] bg-[var(--plx-card)] shadow-xs'
                    : 'border-transparent text-[var(--plx-text-muted)] hover:text-[var(--plx-text)]'
                }`}
              >
                <Sliders className="w-3.5 h-3.5 text-[var(--prism-secondary)]" />
                <span>Custom Fine-Tuning</span>
              </button>

              <button
                onClick={() => setActiveTab('identity')}
                className={`flex items-center gap-1.5 px-3 py-2 font-display text-xs font-medium rounded-t-lg border-b-2 transition-all cursor-pointer ${
                  activeTab === 'identity'
                    ? 'border-[var(--prism-primary)] text-[var(--plx-text)] bg-[var(--plx-card)] shadow-xs'
                    : 'border-transparent text-[var(--plx-text-muted)] hover:text-[var(--plx-text)]'
                }`}
              >
                <Building className="w-3.5 h-3.5 text-[var(--prism-warning)]" />
                <span>Brand Identity & Logo</span>
              </button>
            </div>

            {/* Left Content Scroll Area */}
            <div className="flex-1 overflow-y-auto custom-scrollbar p-4 space-y-4 text-xs">
              {/* TAB 1: PRESETS LIBRARY */}
              {activeTab === 'presets' && (
                <div className="space-y-3.5">
                  {/* Category Filter Pills */}
                  <div className="flex items-center gap-1 overflow-x-auto pb-1 custom-scrollbar">
                    {[
                      { id: 'all', label: 'All Themes' },
                      { id: 'corporate', label: 'Corporate & Executive' },
                      { id: 'omarchy', label: 'Omarchy System' },
                      { id: 'sensory', label: 'Sensory & Focus' },
                      { id: 'light', label: 'Light Editorial' },
                    ].map((cat) => (
                      <button
                        key={cat.id}
                        onClick={() => setPresetCategory(cat.id as any)}
                        className={`px-2.5 py-1 rounded-lg text-[10px] font-mono whitespace-nowrap transition-all cursor-pointer ${
                          presetCategory === cat.id
                            ? 'bg-[var(--prism-primary)] text-black font-semibold shadow-xs'
                            : 'bg-[var(--plx-card)] hover:bg-[var(--plx-card)]/80 text-[var(--plx-text-muted)] border border-[var(--plx-border)]'
                        }`}
                      >
                        {cat.label}
                      </button>
                    ))}
                  </div>

                  {/* Preset Cards Grid */}
                  <div className="grid grid-cols-2 gap-2">
                    {filteredPresets.map((preset) => {
                      const isSelected =
                        draftKit.primaryColor?.toLowerCase() === preset.primaryColor.toLowerCase() &&
                        draftKit.customBgColor?.toLowerCase() === preset.customBgColor.toLowerCase();

                      return (
                        <div
                          key={preset.id}
                          onClick={() => handleApplyPreset(preset)}
                          className={`p-2.5 rounded-xl border text-left flex flex-col justify-between gap-2 transition-all cursor-pointer relative group ${
                            isSelected
                              ? 'bg-[var(--plx-card)] border-[var(--prism-primary)] ring-1 ring-[var(--prism-primary)]/50 shadow-md'
                              : 'bg-[var(--plx-card)]/50 hover:bg-[var(--plx-card)] border-[var(--plx-border)] hover:border-[var(--prism-primary)]/40'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-1">
                            <div>
                              <div className="font-semibold text-xs text-[var(--plx-text)] flex items-center gap-1.5">
                                <span>{preset.name}</span>
                              </div>
                              <span className="text-[9px] font-mono uppercase px-1 py-0.2 rounded bg-white/5 text-[var(--plx-text-muted)]">
                                {preset.category}
                              </span>
                            </div>
                            {isSelected && (
                              <div className="w-4 h-4 rounded-full bg-[var(--prism-primary)] text-black flex items-center justify-center shrink-0">
                                <Check className="w-2.5 h-2.5" />
                              </div>
                            )}
                          </div>

                          <p className="text-[10px] text-[var(--plx-text-muted)] leading-relaxed line-clamp-2">
                            {preset.description}
                          </p>

                          {/* Swatches Bar */}
                          <div className="flex items-center gap-1.5 pt-1 border-t border-[var(--plx-border)]/40">
                            <div
                              className="w-4 h-4 rounded-full border border-black/40 shadow-xs"
                              style={{ backgroundColor: preset.primaryColor }}
                              title={`Primary: ${preset.primaryColor}`}
                            />
                            <div
                              className="w-4 h-4 rounded-full border border-black/40 shadow-xs"
                              style={{ backgroundColor: preset.accentColor }}
                              title={`Accent: ${preset.accentColor}`}
                            />
                            <div
                              className="w-4 h-4 rounded-full border border-white/20 shadow-xs"
                              style={{ backgroundColor: preset.customBgColor }}
                              title={`Background: ${preset.customBgColor}`}
                            />
                            {preset.cardBgColor && (
                              <div
                                className="w-4 h-4 rounded-full border border-white/20 shadow-xs"
                                style={{ backgroundColor: preset.cardBgColor }}
                                title={`Card: ${preset.cardBgColor}`}
                              />
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* TAB 2: CUSTOM FINE-TUNING */}
              {activeTab === 'custom' && (
                <div className="space-y-4">
                  {/* Primary & Accent Color Pickers */}
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1.5">
                      <label className="text-[11px] font-bold uppercase tracking-wider text-[var(--plx-text-muted)] block">
                        Primary Brand Color
                      </label>
                      <div className="flex items-center gap-2 p-2 rounded-xl bg-[var(--plx-card)] border border-[var(--plx-border)]">
                        <input
                          type="color"
                          value={draftKit.primaryColor || '#38bdf8'}
                          onChange={(e) => updateDraft({ primaryColor: e.target.value })}
                          className="w-7 h-7 rounded-lg cursor-pointer border-0 bg-transparent p-0"
                        />
                        <input
                          type="text"
                          value={draftKit.primaryColor || '#38bdf8'}
                          onChange={(e) => updateDraft({ primaryColor: e.target.value })}
                          className="w-full bg-transparent text-xs font-mono text-[var(--plx-text)] uppercase focus:outline-none"
                        />
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-[11px] font-bold uppercase tracking-wider text-[var(--plx-text-muted)] block">
                        Secondary Accent
                      </label>
                      <div className="flex items-center gap-2 p-2 rounded-xl bg-[var(--plx-card)] border border-[var(--plx-border)]">
                        <input
                          type="color"
                          value={draftKit.accentColor || '#818cf8'}
                          onChange={(e) => updateDraft({ accentColor: e.target.value })}
                          className="w-7 h-7 rounded-lg cursor-pointer border-0 bg-transparent p-0"
                        />
                        <input
                          type="text"
                          value={draftKit.accentColor || '#818cf8'}
                          onChange={(e) => updateDraft({ accentColor: e.target.value })}
                          className="w-full bg-transparent text-xs font-mono text-[var(--plx-text)] uppercase focus:outline-none"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Canvas Background Style Mode */}
                  <div className="space-y-2">
                    <label className="text-[11px] font-bold uppercase tracking-wider text-[var(--plx-text-muted)] flex items-center gap-1.5">
                      <FileText className="w-3.5 h-3.5 text-[var(--prism-primary)]" />
                      <span>Canvas Background Mode</span>
                    </label>

                    <div className="grid grid-cols-4 gap-1.5">
                      {[
                        { id: 'midnight', label: 'Midnight', hex: '#0b0c10' },
                        { id: 'dark', label: 'Obsidian', hex: '#12141a' },
                        { id: 'light', label: 'Crisp Light', hex: '#f8fafc' },
                        { id: 'custom', label: 'Custom Hex', hex: draftKit.customBgColor || '#181414' },
                      ].map((mode) => (
                        <button
                          key={mode.id}
                          onClick={() => {
                            const isLight = mode.id === 'light';
                            updateDraft({
                              backgroundStyle: mode.id as any,
                              customBgColor: mode.hex,
                              cardBgColor: isLight
                                ? (!isColorDark(draftKit.cardBgColor) ? draftKit.cardBgColor : '#ffffff')
                                : (isColorDark(draftKit.cardBgColor) ? draftKit.cardBgColor : (mode.id === 'midnight' ? '#12141a' : '#181b22')),
                              cardBorderColor: isLight
                                ? (!isColorDark(draftKit.cardBorderColor) ? draftKit.cardBorderColor : '#e2e8f0')
                                : (isColorDark(draftKit.cardBorderColor) ? draftKit.cardBorderColor : (mode.id === 'midnight' ? 'rgba(56, 189, 248, 0.25)' : 'rgba(255, 255, 255, 0.08)')),
                            });
                            setPreviewThemeToggle(isLight ? 'light' : 'dark');
                          }}
                          className={`py-2 px-1 rounded-xl text-[10px] font-medium border text-center transition-all cursor-pointer ${
                            draftKit.backgroundStyle === mode.id
                              ? 'bg-[var(--prism-primary)]/15 border-[var(--prism-primary)] text-[var(--prism-primary)] font-bold shadow-xs'
                              : 'bg-[var(--plx-card)] hover:bg-[var(--plx-card)]/80 border-[var(--plx-border)] text-[var(--plx-text-muted)]'
                          }`}
                        >
                          {mode.label}
                        </button>
                      ))}
                    </div>

                    {draftKit.backgroundStyle === 'custom' && (
                      <div className="flex items-center gap-2 p-2 rounded-xl bg-[var(--plx-card)] border border-[var(--plx-border)] mt-2">
                        <span className="text-[10px] font-mono text-[var(--plx-text-muted)] shrink-0">
                          Custom Base Hex:
                        </span>
                        <input
                          type="color"
                          value={draftKit.customBgColor || '#181414'}
                          onChange={(e) => updateDraft({ customBgColor: e.target.value })}
                          className="w-6 h-6 rounded cursor-pointer border-0 bg-transparent p-0"
                        />
                        <input
                          type="text"
                          value={draftKit.customBgColor || '#181414'}
                          onChange={(e) => updateDraft({ customBgColor: e.target.value })}
                          className="w-full bg-transparent text-xs font-mono text-[var(--plx-text)] uppercase focus:outline-none"
                        />
                      </div>
                    )}
                  </div>

                  {/* Card Surface & Border Styling */}
                  <div className="grid grid-cols-2 gap-3 pt-1">
                    <div className="space-y-1.5">
                      <label className="text-[11px] font-bold uppercase tracking-wider text-[var(--plx-text-muted)] block">
                        Card Surface Fill
                      </label>
                      <div className="flex items-center gap-2 p-2 rounded-xl bg-[var(--plx-card)] border border-[var(--plx-border)]">
                        <input
                          type="color"
                          value={draftKit.cardBgColor?.startsWith('#') ? draftKit.cardBgColor : '#181b22'}
                          onChange={(e) => updateDraft({ cardBgColor: e.target.value })}
                          className="w-6 h-6 rounded cursor-pointer border-0 bg-transparent p-0"
                        />
                        <input
                          type="text"
                          value={draftKit.cardBgColor || '#181b22'}
                          onChange={(e) => updateDraft({ cardBgColor: e.target.value })}
                          placeholder="#181b22"
                          className="w-full bg-transparent text-xs font-mono text-[var(--plx-text)] focus:outline-none"
                        />
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-[11px] font-bold uppercase tracking-wider text-[var(--plx-text-muted)] block">
                        Card Border Tone
                      </label>
                      <div className="flex items-center gap-2 p-2 rounded-xl bg-[var(--plx-card)] border border-[var(--plx-border)]">
                        <input
                          type="color"
                          value={draftKit.cardBorderColor?.startsWith('#') ? draftKit.cardBorderColor : '#262a35'}
                          onChange={(e) => updateDraft({ cardBorderColor: e.target.value })}
                          className="w-6 h-6 rounded cursor-pointer border-0 bg-transparent p-0"
                        />
                        <input
                          type="text"
                          value={draftKit.cardBorderColor || '#262a35'}
                          onChange={(e) => updateDraft({ cardBorderColor: e.target.value })}
                          placeholder="#262a35"
                          className="w-full bg-transparent text-xs font-mono text-[var(--plx-text)] focus:outline-none"
                        />
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 3: BRAND IDENTITY & LOGO */}
              {activeTab === 'identity' && (
                <div className="space-y-4">
                  {/* Logo Upload Box */}
                  <div className="space-y-2">
                    <label className="text-[11px] font-bold uppercase tracking-wider text-[var(--plx-text-muted)] flex items-center gap-1.5">
                      <ImageIcon className="w-3.5 h-3.5 text-[var(--prism-primary)]" />
                      <span>Corporate Logo</span>
                    </label>

                    {draftKit.logoBase64 ? (
                      <div className="p-3 rounded-xl bg-[var(--plx-card)] border border-[var(--plx-border)] flex items-center justify-between gap-3 shadow-xs">
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="w-12 h-12 rounded-lg bg-black/40 border border-white/10 p-1 flex items-center justify-center shrink-0 overflow-hidden">
                            <img
                              src={draftKit.logoBase64}
                              alt="Uploaded Logo"
                              className="max-w-full max-h-full object-contain"
                            />
                          </div>
                          <div className="min-w-0">
                            <div className="font-semibold text-xs text-[var(--plx-text)] truncate">
                              {draftKit.logoFileName || 'Corporate Logo'}
                            </div>
                            <div className="text-[10px] text-[var(--prism-success)] font-mono flex items-center gap-1">
                              <Check className="w-3 h-3" />
                              <span>Embedded (Offline Ready)</span>
                            </div>
                          </div>
                        </div>

                        <button
                          onClick={handleRemoveLogo}
                          title="Remove Logo"
                          className="p-2 rounded-lg hover:bg-rose-500/15 text-rose-400 transition-colors shrink-0 cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    ) : (
                      <div
                        onDragOver={(e) => e.preventDefault()}
                        onDrop={handleFileDrop}
                        onClick={() => fileInputRef.current?.click()}
                        className="border-2 border-dashed border-[var(--plx-border-hover)] hover:border-[var(--prism-primary)] rounded-xl p-4 text-center cursor-pointer bg-[var(--plx-card)]/50 hover:bg-[var(--plx-card)] transition-all group"
                      >
                        <input
                          ref={fileInputRef}
                          type="file"
                          accept="image/png,image/svg+xml,image/jpeg,image/webp"
                          className="hidden"
                          onChange={(e) => {
                            if (e.target.files && e.target.files[0]) {
                              handleFileUpload(e.target.files[0]);
                            }
                          }}
                        />
                        <Upload className="w-6 h-6 mx-auto mb-2 text-[var(--plx-text-muted)] group-hover:text-[var(--prism-primary)] group-hover:scale-110 transition-all" />
                        <div className="font-semibold text-xs text-[var(--plx-text)]">
                          Click or Drag Corporate Logo Here
                        </div>
                        <div className="text-[10px] text-[var(--plx-text-muted)] mt-1 font-mono">
                          PNG, SVG, JPG, or WebP • Embedded offline
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Header Titles */}
                  <div className="space-y-2.5">
                    <div>
                      <span className="text-[10px] font-mono text-[var(--plx-text-muted)] block mb-1">
                        Client / Company Name
                      </span>
                      <input
                        type="text"
                        value={draftKit.clientName || ''}
                        onChange={(e) => updateDraft({ clientName: e.target.value })}
                        placeholder="e.g., Acme Global Enterprises"
                        className="w-full px-3 py-1.5 rounded-lg bg-[var(--plx-card)] border border-[var(--plx-border)] text-xs text-[var(--plx-text)] placeholder-[var(--plx-text-muted)] focus:outline-none focus:ring-1 focus:ring-[var(--prism-primary)]"
                      />
                    </div>

                    <div>
                      <span className="text-[10px] font-mono text-[var(--plx-text-muted)] block mb-1">
                        Report Title
                      </span>
                      <input
                        type="text"
                        value={draftKit.reportTitle || ''}
                        onChange={(e) => updateDraft({ reportTitle: e.target.value })}
                        placeholder="Executive Analytics & Operations Dossier"
                        className="w-full px-3 py-1.5 rounded-lg bg-[var(--plx-card)] border border-[var(--plx-border)] text-xs text-[var(--plx-text)] placeholder-[var(--plx-text-muted)] focus:outline-none focus:ring-1 focus:ring-[var(--prism-primary)]"
                      />
                    </div>

                    <div>
                      <span className="text-[10px] font-mono text-[var(--plx-text-muted)] block mb-1">
                        Subtitle / Classification
                      </span>
                      <input
                        type="text"
                        value={draftKit.reportSubtitle || ''}
                        onChange={(e) => updateDraft({ reportSubtitle: e.target.value })}
                        placeholder="Board of Directors • Strategic Telemetry"
                        className="w-full px-3 py-1.5 rounded-lg bg-[var(--plx-card)] border border-[var(--plx-border)] text-xs text-[var(--plx-text)] placeholder-[var(--plx-text-muted)] focus:outline-none focus:ring-1 focus:ring-[var(--prism-primary)]"
                      />
                    </div>
                  </div>

                  {/* Legal Footer */}
                  <div className="space-y-2 pt-1 border-t border-[var(--plx-border)]/50">
                    <label className="text-[11px] font-bold uppercase tracking-wider text-[var(--plx-text-muted)] flex items-center gap-1.5">
                      <Shield className="w-3.5 h-3.5 text-[var(--prism-secondary)]" />
                      <span>Deliverable Footer Disclaimer</span>
                    </label>

                    <textarea
                      value={draftKit.footerDisclaimer || ''}
                      onChange={(e) => updateDraft({ footerDisclaimer: e.target.value })}
                      placeholder="Confidential & Proprietary • Parallax Analytics Platform"
                      rows={2}
                      className="w-full px-3 py-2 rounded-lg bg-[var(--plx-card)] border border-[var(--plx-border)] text-xs text-[var(--plx-text)] placeholder-[var(--plx-text-muted)] resize-none focus:outline-none focus:ring-1 focus:ring-[var(--prism-primary)] font-mono leading-relaxed"
                    />

                    <label className="flex items-center gap-2 pt-1 cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={draftKit.showParallaxBadge !== false}
                        onChange={(e) => updateDraft({ showParallaxBadge: e.target.checked })}
                        className="rounded bg-[var(--plx-card)] border-[var(--plx-border)] text-[var(--prism-primary)] focus:ring-0"
                      />
                      <span className="text-[11px] text-[var(--plx-text)]/90">
                        Display subtle "Powered by Parallax" badge in deliverables
                      </span>
                    </label>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* RIGHT PANE: REAL-TIME LIVE DELIVERABLE PREVIEW */}
          <div className="w-[52%] flex flex-col bg-black/40 min-w-0">
            {/* Live Viewport Top Bar */}
            <div className="h-10 px-4 border-b border-[var(--plx-border)] bg-[var(--plx-card-header)] flex items-center justify-between shrink-0 select-none">
              <div className="flex items-center gap-2">
                <Eye className="w-3.5 h-3.5 text-[var(--prism-primary)]" />
                <span className="text-xs font-semibold text-[var(--plx-text)] font-display">
                  Live Deliverable View
                </span>
                <span className="flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-[var(--prism-success)]/15 border border-[var(--prism-success)]/30 text-[var(--prism-success)] text-[9px] font-mono">
                  <span className="w-1.5 h-1.5 rounded-full bg-[var(--prism-success)] animate-pulse" />
                  <span>Real-time</span>
                </span>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  onClick={() => setPreviewThemeToggle(isLightPreview ? 'dark' : 'light')}
                  title="Toggle Light / Dark Preview"
                  className="p-1 rounded-md text-[var(--plx-text-muted)] hover:text-[var(--plx-text)] hover:bg-[var(--plx-card)] transition-colors cursor-pointer"
                >
                  {isLightPreview ? <Moon className="w-3.5 h-3.5" /> : <Sun className="w-3.5 h-3.5 text-amber-400" />}
                </button>

                <div className="flex items-center gap-0.5 p-0.5 rounded-md bg-[var(--plx-card)] border border-[var(--plx-border)]">
                  <button
                    onClick={() => setPreviewScaleMode('fit')}
                    className={`px-1.5 py-0.5 rounded text-[9px] font-mono transition-all cursor-pointer ${
                      previewScaleMode === 'fit'
                        ? 'bg-[var(--prism-primary)] text-black font-semibold'
                        : 'text-[var(--plx-text-muted)] hover:text-[var(--plx-text)]'
                    }`}
                  >
                    Fit
                  </button>
                  <button
                    onClick={() => setPreviewScaleMode('100%')}
                    className={`px-1.5 py-0.5 rounded text-[9px] font-mono transition-all cursor-pointer ${
                      previewScaleMode === '100%'
                        ? 'bg-[var(--prism-primary)] text-black font-semibold'
                        : 'text-[var(--plx-text-muted)] hover:text-[var(--plx-text)]'
                    }`}
                  >
                    100%
                  </button>
                </div>
              </div>
            </div>

            {/* Live Interactive Deliverable Canvas */}
            <div className="flex-1 overflow-auto custom-scrollbar p-3.5 flex items-start justify-center bg-[var(--plx-surface)]/30">
              <div
                style={{
                  backgroundColor: previewBg,
                  color: previewText,
                  borderColor: previewCardBorder,
                  transform: previewScaleMode === 'fit' ? 'scale(0.92)' : 'none',
                  transformOrigin: 'top center',
                }}
                className="w-full max-w-[700px] rounded-xl border shadow-2xl overflow-hidden flex flex-col transition-all duration-200"
              >
                {/* Simulated Browser Chrome Bar */}
                <div
                  style={{
                    backgroundColor: isLightPreview ? '#f1f5f9' : '#0f1117',
                    borderBottomColor: previewCardBorder,
                  }}
                  className="h-7 px-3 border-b flex items-center justify-between text-[10px] font-mono opacity-80"
                >
                  <div className="flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-rose-500/80 inline-block" />
                    <span className="w-2.5 h-2.5 rounded-full bg-amber-500/80 inline-block" />
                    <span className="w-2.5 h-2.5 rounded-full bg-emerald-500/80 inline-block" />
                  </div>
                  <span className="text-[9px] truncate max-w-[240px] opacity-70">
                    standalone://report.html
                  </span>
                  <span className="text-[9px] opacity-70">DuckDB-WASM</span>
                </div>

                {/* Branded Header */}
                <div
                  style={{
                    borderBottomColor: isLightPreview ? '#e2e8f0' : `${primaryCol}30`,
                    backgroundColor: isLightPreview ? '#ffffff' : 'rgba(255, 255, 255, 0.02)',
                  }}
                  className="px-4 py-2.5 border-b flex items-center justify-between transition-colors"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    {draftKit.logoBase64 ? (
                      <div className="h-7 max-w-[80px] flex items-center shrink-0">
                        <img
                          src={draftKit.logoBase64}
                          alt="Brand Logo"
                          className="max-h-full max-w-full object-contain"
                        />
                      </div>
                    ) : (
                      <div
                        style={{ borderColor: previewCardBorder }}
                        className="w-6 h-6 rounded-md bg-[var(--plx-card)] border flex items-center justify-center shrink-0"
                      >
                        <PrismLogo size={14} />
                      </div>
                    )}

                    <div className="flex flex-col min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="font-display font-bold text-xs truncate" style={{ color: previewText }}>
                          {draftKit.reportTitle || 'Executive Analytics & Operations Dossier'}
                        </span>
                        {draftKit.clientName && (
                          <span
                            style={{
                              backgroundColor: `${primaryCol}18`,
                              borderColor: `${primaryCol}40`,
                              color: primaryCol,
                            }}
                            className="text-[8px] px-1.5 py-0.2 rounded-full font-mono font-medium border shrink-0"
                          >
                            {draftKit.clientName}
                          </span>
                        )}
                      </div>
                      {draftKit.reportSubtitle && (
                        <span
                          style={{ color: previewTextMuted }}
                          className="text-[9px] font-mono truncate"
                        >
                          {draftKit.reportSubtitle}
                        </span>
                      )}
                    </div>
                  </div>

                  <span
                    style={{ borderColor: isLightPreview ? '#cbd5e1' : previewCardBorder, color: previewTextMuted }}
                    className="text-[8px] font-mono px-1.5 py-0.5 rounded border shrink-0 hidden sm:inline"
                  >
                    CONFIDENTIAL
                  </span>
                </div>

                {/* Simulated Canvas Layout with Draft Styling */}
                <div className="p-3.5 space-y-3">
                  {/* Row 1: Section Divider & Callout */}
                  <div className="grid grid-cols-12 gap-2.5">
                    {/* Section Divider Box */}
                    <div className="col-span-7 flex flex-col justify-center py-1">
                      <div className="flex items-center gap-1 text-[11px] font-bold font-display" style={{ color: previewText }}>
                        <Bookmark className="w-3 h-3 shrink-0" style={{ color: primaryCol }} />
                        <span>01. Executive Overview & Metrics</span>
                      </div>
                      <p style={{ color: previewTextMuted }} className="text-[9px] font-mono mt-0.5">
                        Strategic telemetry and operational KPI performance across reporting periods
                      </p>
                      <div
                        style={{
                          background: `linear-gradient(90deg, ${primaryCol}, ${accentCol}, transparent)`,
                        }}
                        className="h-[2px] w-full mt-1.5 rounded-full opacity-80"
                      />
                    </div>

                    {/* Callout Card */}
                    <div
                      style={{
                        backgroundColor: isLightPreview ? '#fef3c7' : 'rgba(245, 158, 11, 0.08)',
                        borderColor: isLightPreview ? '#f59e0b' : 'rgba(245, 158, 11, 0.35)',
                      }}
                      className="col-span-5 p-2 rounded-lg border flex flex-col justify-between text-[9px]"
                    >
                      <div className={`flex items-center gap-1 font-semibold ${isLightPreview ? 'text-amber-800' : 'text-amber-400'}`}>
                        <AlertTriangle className="w-3 h-3 shrink-0" />
                        <span>Attention Required</span>
                      </div>
                      <p className={`text-[8px] my-1 leading-snug line-clamp-2 ${isLightPreview ? 'text-amber-950/90' : 'text-amber-200/90'}`}>
                        Target SLA thresholds maintained at 99.8% across primary endpoints.
                      </p>
                      <div className={`flex justify-between text-[7px] font-mono ${isLightPreview ? 'text-amber-800/80' : 'opacity-70'}`}>
                        <span>ACTIVE OBSERVATION</span>
                        <span>WARNING</span>
                      </div>
                    </div>
                  </div>

                  {/* Row 2: KPI & Bar Chart */}
                  <div className="grid grid-cols-12 gap-2.5">
                    {/* KPI Metric Card */}
                    <div
                      style={{
                        backgroundColor: previewCardBg,
                        borderColor: previewCardBorder,
                        boxShadow: previewCardShadow,
                      }}
                      className="col-span-5 p-2.5 rounded-xl border flex flex-col justify-between h-28"
                    >
                      <div>
                        <div className="flex items-center justify-between">
                          <span style={{ color: previewTextMuted }} className="text-[9px] font-mono uppercase">
                            Total Amount
                          </span>
                          <span
                            style={{ color: primaryCol, backgroundColor: `${primaryCol}15`, borderColor: `${primaryCol}30` }}
                            className="text-[8px] font-mono px-1 py-0.2 rounded border"
                          >
                            KPI
                          </span>
                        </div>
                        <div className="text-xl font-display font-bold mt-1" style={{ color: previewText }}>
                          $22,930
                        </div>
                      </div>

                      {/* Sparkline in Primary Color */}
                      <div className="h-8 w-full mt-1">
                        <svg className="w-full h-full overflow-visible" viewBox="0 0 100 24" preserveAspectRatio="none">
                          <defs>
                            <linearGradient id="kpi-spark-grad" x1="0" y1="0" x2="0" y2="1">
                              <stop offset="0%" stopColor={primaryCol} stopOpacity={isLightPreview ? 0.25 : 0.4} />
                              <stop offset="100%" stopColor={primaryCol} stopOpacity="0.0" />
                            </linearGradient>
                          </defs>
                          <path
                            d="M 0 20 Q 25 18 50 12 T 100 4 L 100 24 L 0 24 Z"
                            fill="url(#kpi-spark-grad)"
                          />
                          <path
                            d="M 0 20 Q 25 18 50 12 T 100 4"
                            fill="none"
                            stroke={primaryCol}
                            strokeWidth="2"
                          />
                        </svg>
                      </div>
                    </div>

                    {/* Bar Chart Card */}
                    <div
                      style={{
                        backgroundColor: previewCardBg,
                        borderColor: previewCardBorder,
                        boxShadow: previewCardShadow,
                      }}
                      className="col-span-7 p-2.5 rounded-xl border flex flex-col justify-between h-28"
                    >
                      <div className="flex items-center justify-between">
                        <span style={{ color: previewTextMuted }} className="text-[9px] font-mono uppercase">
                          Order Breakdown
                        </span>
                        <span style={{ color: accentCol }} className="text-[8px] font-mono">
                          5 series
                        </span>
                      </div>

                      {/* Mini Bars */}
                      <div className="flex items-end justify-between gap-1.5 h-14 mt-1 px-1">
                        {[40, 65, 55, 95, 25, 80, 50].map((h, i) => (
                          <div key={i} className="flex-1 flex flex-col items-center gap-1 h-full justify-end">
                            <div
                              style={{
                                height: `${h}%`,
                                backgroundColor: i % 2 === 0 ? primaryCol : accentCol,
                              }}
                              className="w-full rounded-xs transition-all duration-300 opacity-90 hover:opacity-100"
                            />
                            <span style={{ color: previewTextMuted }} className="text-[7px] font-mono">
                              {1001 + i}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Row 3: Data Table Miniature */}
                  <div
                    style={{
                      backgroundColor: previewCardBg,
                      borderColor: previewCardBorder,
                      boxShadow: previewCardShadow,
                    }}
                    className="p-2.5 rounded-xl border text-[9px] font-mono"
                  >
                    <div className="flex items-center justify-between pb-1.5 border-b" style={{ borderColor: isLightPreview ? '#f1f5f9' : previewCardBorder }}>
                      <span className="font-semibold" style={{ color: previewText }}>dim_order_dates Data Stream</span>
                      <span style={{ color: previewTextMuted }} className="text-[8px]">
                        DuckDB OLAP Table
                      </span>
                    </div>

                    <div className="mt-1 space-y-1">
                      <div className="flex justify-between font-bold text-[8px]" style={{ color: previewTextMuted }}>
                        <span>ORDER ID</span>
                        <span>DATE</span>
                        <span>QUANTITY</span>
                        <span>TOTAL</span>
                      </div>
                      {[
                        { id: 1001, d: 'Jan 14', q: 5, t: '$980' },
                        { id: 1002, d: 'Jan 15', q: 10, t: '$1,260' },
                        { id: 1003, d: 'Jan 16', q: 2, t: '$1,360' },
                      ].map((r) => (
                        <div
                          key={r.id}
                          className="flex justify-between text-[8px] border-t pt-0.5"
                          style={{
                            color: previewText,
                            borderColor: isLightPreview ? '#f1f5f9' : `${previewCardBorder}40`
                          }}
                        >
                          <span>{r.id}</span>
                          <span>{r.d}</span>
                          <span>{r.q}</span>
                          <span style={{ color: primaryCol }} className="font-semibold">{r.t}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Branded Deliverable Footer */}
                <div
                  style={{
                    backgroundColor: isLightPreview ? '#ffffff' : 'rgba(255, 255, 255, 0.02)',
                    borderTopColor: isLightPreview ? '#e2e8f0' : previewCardBorder,
                    color: previewTextMuted,
                  }}
                  className="px-4 py-1.5 border-t flex items-center justify-between text-[8px] font-mono"
                >
                  <span className="truncate max-w-[65%]">
                    {draftKit.footerDisclaimer || 'Confidential & Proprietary • Parallax Analytics Platform'}
                  </span>
                  {draftKit.showParallaxBadge !== false && (
                    <span className="flex items-center gap-1 opacity-80 shrink-0">
                      <Sparkles className="w-2.5 h-2.5" style={{ color: primaryCol }} />
                      <span>POWERED BY PARALLAX</span>
                    </span>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* 3. Modal Footer Actions */}
        <div className="h-14 px-5 border-t border-[var(--plx-border)] bg-[var(--plx-card-header)] flex items-center justify-between shrink-0 select-none">
          {/* Left: Reset to Default */}
          <button
            onClick={handleResetToDefault}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[var(--plx-border)] hover:bg-[var(--plx-card)] text-xs text-[var(--plx-text-muted)] hover:text-[var(--plx-text)] transition-colors cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset to Default</span>
          </button>

          {/* Center: Esc note */}
          <span className="text-[10px] font-mono text-[var(--plx-text-muted)] hidden md:inline">
            Press <kbd className="px-1 py-0.5 rounded bg-[var(--plx-card)] text-[var(--plx-text)] border border-[var(--plx-border)]">Esc</kbd> or click Cancel to discard changes without applying.
          </span>

          {/* Right: Cancel (Exit without applying) and Apply */}
          <div className="flex items-center gap-2">
            <button
              onClick={handleDiscard}
              className="px-4 py-1.5 rounded-lg border border-[var(--plx-border)] hover:bg-[var(--plx-card)] text-xs text-[var(--plx-text)] font-medium transition-colors cursor-pointer"
            >
              Cancel / Discard
            </button>

            <button
              onClick={handleApply}
              className="flex items-center gap-1.5 px-5 py-1.5 rounded-lg bg-[var(--prism-primary)] text-black font-semibold text-xs shadow-md hover:brightness-110 transition-all cursor-pointer"
            >
              <Check className="w-3.5 h-3.5" />
              <span>Apply to Deliverables</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
