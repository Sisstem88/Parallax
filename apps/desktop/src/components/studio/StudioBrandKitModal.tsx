import React, { useState, useEffect, useRef, useMemo } from 'react';
import { createPortal } from 'react-dom';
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
import { useCanvasStore } from '../../store/canvasStore';
import { UniversalChartRenderer } from '../widgets/UniversalChartRenderer';
import { useThemeStore } from '../../store/themeStore';
import { PrismLogo } from '../PrismLogo';
import type { BrandKitConfig, WidgetBounds } from '../canvas/canvasTypes';

interface LayoutRow {
  y: number;
  height: number;
  items: { widget: WidgetBounds; colSpan: number; height: number }[];
}

function computePageRowLayouts(widgets: WidgetBounds[]): LayoutRow[] {
  if (!widgets || widgets.length === 0) return [];

  // 1. Initial sort by Y
  const list = widgets.slice().sort((a, b) => (a.y || 0) - (b.y || 0));
  const rawRows: { y: number; height: number; items: WidgetBounds[] }[] = [];

  for (const item of list) {
    const iy = item.y || 0;
    const ih = item.height || 200;
    const ix = item.x || 0;
    const iw = item.width || 400;

    let matchedRow: { y: number; height: number; items: WidgetBounds[] } | null = null;
    let minDistance = Infinity;

    for (const r of rawRows) {
      const overlap = Math.min(iy + ih, r.y + r.height) - Math.max(iy, r.y);
      const minH = Math.min(ih, r.height);
      const yDiff = Math.abs(iy - r.y);

      // Check if this item horizontally overlaps heavily with an existing item in the row
      const hasHorizConflict = r.items.some((existing) => {
        const ex = existing.x || 0;
        const ew = existing.width || 400;
        const overlapX = Math.min(ix + iw, ex + ew) - Math.max(ix, ex);
        return overlapX > 0.4 * Math.min(iw, ew);
      });

      if (!hasHorizConflict && (overlap > minH * 0.3 || yDiff < 75)) {
        if (yDiff < minDistance) {
          minDistance = yDiff;
          matchedRow = r;
        }
      }
    }

    if (matchedRow) {
      matchedRow.items.push(item);
      const minY = Math.min(matchedRow.y, iy);
      const maxY = Math.max(matchedRow.y + matchedRow.height, iy + ih);
      matchedRow.y = minY;
      matchedRow.height = maxY - minY;
    } else {
      rawRows.push({
        y: iy,
        height: ih,
        items: [item],
      });
    }
  }

  // 2. Sort rows top-to-bottom
  rawRows.sort((a, b) => a.y - b.y);

  // 3. Within each row, sort left-to-right and assign proportional column spans
  const formattedRows: LayoutRow[] = [];

  for (const row of rawRows) {
    row.items.sort((a, b) => (a.x || 0) - (b.x || 0));
    const count = row.items.length;

    const getBaseHeight = (w: WidgetBounds) => {
      const ct = w.config?.chartType || (w.id.startsWith('kpi') ? 'kpi' : w.id.startsWith('radar') ? 'radar' : w.id.startsWith('table') || w.id === 'grid' ? 'table' : 'bar');
      if (ct === 'annotation_divider') return 65;
      if (ct === 'annotation_callout') {
        const text = w.config?.textContent || '';
        const lineEst = Math.ceil((text.length || 1) / 44) || 1;
        return Math.max(80, Math.min(220, 56 + lineEst * 18));
      }
      if (ct === 'annotation_text') {
        const text = w.config?.textContent || '';
        const lines = text.split('\n').length;
        return Math.max(120, Math.min(300, 50 + lines * 20));
      }
      if (ct === 'kpi') return 165;
      if (ct === 'table') return 195;
      if (ct === 'radar') return 240;
      return 185; // bar, line, area, donut
    };

    if (count === 1) {
      const w = row.items[0];
      const ct = w.config?.chartType || (w.id.startsWith('kpi') ? 'kpi' : w.id.startsWith('radar') ? 'radar' : w.id.startsWith('table') || w.id === 'grid' ? 'table' : 'bar');
      const colSpan = (ct === 'kpi' && (w.width && w.width < 380)) ? 5 : 12;
      const h = (ct === 'annotation_divider') ? 65 : getBaseHeight(w);
      formattedRows.push({
        y: row.y,
        height: h,
        items: [{ widget: w, colSpan, height: h }],
      });
    } else if (count === 2) {
      const w1 = row.items[0];
      const w2 = row.items[1];
      const width1 = w1.width || 500;
      const width2 = w2.width || 500;
      const totalW = width1 + width2;
      let span1 = Math.round((width1 / totalW) * 12);
      span1 = Math.max(3, Math.min(9, span1));
      const span2 = 12 - span1;

      const h1 = getBaseHeight(w1);
      const h2 = getBaseHeight(w2);
      const hasDivider = (w1.config?.chartType === 'annotation_divider' || w2.config?.chartType === 'annotation_divider');
      const rowH = hasDivider ? Math.max(70, Math.min(125, Math.max(h1, h2))) : Math.max(h1, h2);

      formattedRows.push({
        y: row.y,
        height: rowH,
        items: [
          { widget: w1, colSpan: span1, height: rowH },
          { widget: w2, colSpan: span2, height: rowH },
        ],
      });
    } else if (count === 3) {
      const widths = row.items.map((w) => w.width || 400);
      const totalW = widths.reduce((a, b) => a + b, 0);
      const spans = widths.map((w) => Math.max(2, Math.min(8, Math.round((w / totalW) * 12))));
      const sum = spans.reduce((a, b) => a + b, 0);
      spans[2] += (12 - sum);

      const maxH = Math.max(...row.items.map(getBaseHeight));
      formattedRows.push({
        y: row.y,
        height: maxH,
        items: row.items.map((w, idx) => ({
          widget: w,
          colSpan: spans[idx],
          height: maxH,
        })),
      });
    } else {
      const baseSpan = Math.max(2, Math.floor(12 / count));
      const maxH = Math.max(...row.items.map(getBaseHeight));
      formattedRows.push({
        y: row.y,
        height: maxH,
        items: row.items.map((w, idx) => {
          const span = (idx === count - 1) ? (12 - baseSpan * (count - 1)) : baseSpan;
          return {
            widget: w,
            colSpan: Math.max(2, span),
            height: maxH,
          };
        }),
      });
    }
  }

  return formattedRows;
}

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

  // Read actual live canvas widgets from useCanvasStore
  const { widgets: canvasWidgets } = useCanvasStore();
  const layoutRows = useMemo(() => computePageRowLayouts(canvasWidgets), [canvasWidgets]);

  // Dynamic Fit-to-Screen Calculation for Deliverable Preview
  const previewContainerRef = useRef<HTMLDivElement>(null);
  const deliverableCardRef = useRef<HTMLDivElement>(null);
  const [fitScale, setFitScale] = useState(1);
  const [measuredCardHeight, setMeasuredCardHeight] = useState(720);

  useEffect(() => {
    if (!previewContainerRef.current) return;

    const computeFitScale = () => {
      const container = previewContainerRef.current;
      const card = deliverableCardRef.current;
      if (!container) return;

      const availW = container.clientWidth - 24;
      const availH = container.clientHeight - 24;
      const cardW = 680;
      const cardH = card?.scrollHeight || measuredCardHeight;

      if (card && card.scrollHeight && card.scrollHeight !== measuredCardHeight) {
        setMeasuredCardHeight(card.scrollHeight);
      }

      if (availW > 40 && availH > 40 && cardW > 40 && cardH > 40) {
        const sX = availW / cardW;
        const sY = availH / cardH;
        const targetScale = Math.min(1.0, Math.min(sX, sY));
        setFitScale(Math.max(0.2, parseFloat(targetScale.toFixed(3))));
      }
    };

    computeFitScale();
    const ro = new ResizeObserver(() => computeFitScale());
    ro.observe(previewContainerRef.current);
    if (deliverableCardRef.current) ro.observe(deliverableCardRef.current);
    return () => ro.disconnect();
  }, [canvasWidgets, draftKit, activeTab, previewThemeToggle, measuredCardHeight]);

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

  return createPortal(
    <div
      onClick={handleDiscard}
      className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-black/80 backdrop-blur-md animate-in fade-in duration-150 select-none font-sans overflow-y-auto"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="studio-brand-kit-modal-title"
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-6xl h-[95vh] sm:h-[92vh] max-h-[860px] my-auto flex flex-col rounded-xl sm:rounded-2xl border border-[var(--plx-border)] bg-[var(--plx-surface)] shadow-2xl overflow-hidden text-[var(--plx-text)]"
      >
        {/* 1. Modal Header */}
        <div className="h-11 sm:h-13 px-3 sm:px-5 border-b border-[var(--plx-border)] bg-[var(--plx-card-header)] flex items-center justify-between shrink-0 select-none">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-7 h-7 sm:w-8 h-8 rounded-lg sm:rounded-xl bg-[var(--prism-primary)]/15 border border-[var(--prism-primary)]/30 flex items-center justify-center text-[var(--prism-primary)] shadow-xs shrink-0">
              <Palette className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 sm:gap-2">
                <h2 id="studio-brand-kit-modal-title" className="text-xs sm:text-sm font-bold text-[var(--plx-text)] tracking-tight font-display truncate">
                  Corporate Brand Kit & Theme Studio
                </h2>
                <span className="text-[9px] sm:text-[10px] font-mono px-2 py-0.5 rounded-full bg-[var(--prism-primary)]/15 text-[var(--prism-primary)] border border-[var(--prism-primary)]/30 font-medium shrink-0">
                  {activePreset ? activePreset.name : 'Custom Tuning'}
                </span>
                {draftKit.clientName && (
                  <span className="text-[9px] sm:text-[10px] font-mono px-2 py-0.5 rounded-full bg-[var(--plx-card)] text-[var(--plx-text-muted)] border border-[var(--plx-border)] hidden md:inline shrink-0">
                    {draftKit.clientName}
                  </span>
                )}
              </div>
              <p className="text-[10px] sm:text-[11px] text-[var(--plx-text-muted)] font-mono truncate hidden xs:block">
                Corporate White-Labeling, Omarchy Presets, Fine-Tuning & Live Deliverable Preview
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={handleDiscard}
              aria-label="Close Brand Kit Studio"
              title="Close without saving (Esc)"
              className="p-1 sm:p-1.5 rounded-lg text-[var(--plx-text-muted)] hover:text-[var(--plx-text)] hover:bg-[var(--plx-card)] border border-transparent hover:border-[var(--plx-border)] transition-colors cursor-pointer"
            >
              <X className="w-4 h-4 sm:w-5 sm:h-5" />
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
                          role="button"
                          tabIndex={0}
                          onClick={() => handleApplyPreset(preset)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              handleApplyPreset(preset);
                            }
                          }}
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
                          aria-label="Remove Logo"
                          title="Remove Logo"
                          className="p-2 rounded-lg hover:bg-rose-500/15 text-rose-400 transition-colors shrink-0 cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    ) : (
                      <div
                        role="button"
                        tabIndex={0}
                        aria-label="Upload corporate logo"
                        onDragOver={(e) => e.preventDefault()}
                        onDrop={handleFileDrop}
                        onClick={() => fileInputRef.current?.click()}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            fileInputRef.current?.click();
                          }
                        }}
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
            <div className="h-9 sm:h-10 px-3 sm:px-4 border-b border-[var(--plx-border)] bg-[var(--plx-card-header)] flex items-center justify-between shrink-0 select-none">
              <div className="flex items-center gap-2 min-w-0">
                <Eye className="w-3.5 h-3.5 text-[var(--prism-primary)] shrink-0" />
                <span className="text-xs font-semibold text-[var(--plx-text)] font-display truncate">
                  Live Deliverable View
                </span>
                <span className="items-center gap-1 px-1.5 py-0.5 rounded-full bg-[var(--prism-success)]/15 border border-[var(--prism-success)]/30 text-[var(--prism-success)] text-[9px] font-mono hidden sm:inline-flex shrink-0">
                  <span className="w-1.5 h-1.5 rounded-full bg-[var(--prism-success)] animate-pulse" />
                  <span>Real-time</span>
                </span>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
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
                    title="Scale deliverable dynamically to fit visible viewport"
                    className={`px-1.5 py-0.5 rounded text-[9px] font-mono transition-all cursor-pointer ${
                      previewScaleMode === 'fit'
                        ? 'bg-[var(--prism-primary)] text-black font-semibold'
                        : 'text-[var(--plx-text-muted)] hover:text-[var(--plx-text)]'
                    }`}
                  >
                    Fit {previewScaleMode === 'fit' && fitScale < 0.95 ? `(${Math.round(fitScale * 100)}%)` : ''}
                  </button>
                  <button
                    onClick={() => setPreviewScaleMode('100%')}
                    title="Render deliverable at 100% full scale"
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
            <div
              ref={previewContainerRef}
              className="flex-1 overflow-auto custom-scrollbar p-2 sm:p-3.5 flex items-start justify-center bg-[var(--plx-surface)]/30"
            >
              <div
                style={{
                  width: previewScaleMode === 'fit' ? `${Math.round(680 * fitScale)}px` : '680px',
                  height: previewScaleMode === 'fit' ? `${Math.round(measuredCardHeight * fitScale)}px` : 'auto',
                  transition: 'width 0.15s ease, height 0.15s ease',
                }}
                className="flex items-start justify-center shrink-0 origin-top"
              >
                <div
                  ref={deliverableCardRef}
                  style={{
                    width: '680px',
                    backgroundColor: previewBg,
                    color: previewText,
                    borderColor: previewCardBorder,
                    transform: previewScaleMode === 'fit' ? `scale(${fitScale})` : 'none',
                    transformOrigin: 'top center',
                    ['--prism-primary' as any]: primaryCol,
                    ['--prism-secondary' as any]: accentCol,
                    ['--plx-bg' as any]: previewBg,
                    ['--plx-surface' as any]: previewCardBg,
                    ['--plx-card' as any]: previewCardBg,
                    ['--plx-border' as any]: previewCardBorder,
                    ['--plx-text' as any]: previewText,
                    ['--plx-text-muted' as any]: previewTextMuted,
                  }}
                  className="rounded-xl border shadow-2xl overflow-hidden flex flex-col transition-transform duration-200 shrink-0"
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

                {/* Dynamic Deliverable Canvas Layout based on ACTUAL Canvas Widgets */}
                <div className="p-3.5 space-y-3">
                  {layoutRows.length === 0 ? (
                    <div className="p-8 text-center text-xs font-mono" style={{ color: previewTextMuted }}>
                      <div
                        className="w-10 h-10 rounded-full mx-auto mb-2.5 flex items-center justify-center border"
                        style={{ borderColor: previewCardBorder, backgroundColor: previewCardBg }}
                      >
                        <Sparkles className="w-5 h-5" style={{ color: primaryCol }} />
                      </div>
                      <p className="font-semibold" style={{ color: previewText }}>No Widgets on Active Canvas</p>
                      <p className="text-[10px] mt-1 opacity-70">Add cards in Lens or Studio to preview your live deliverable.</p>
                    </div>
                  ) : (
                    layoutRows.map((row, rowIdx) => (
                      <div key={rowIdx} className="grid grid-cols-12 gap-2.5">
                        {row.items.map(({ widget, colSpan, height }) => {
                          const chartType =
                            widget.config?.chartType ||
                            (widget.id.startsWith('kpi')
                              ? 'kpi'
                              : widget.id.startsWith('radar')
                              ? 'radar'
                              : widget.id.startsWith('table') || widget.id === 'grid'
                              ? 'table'
                              : 'bar');

                          if (chartType === 'annotation_divider') {
                            return (
                              <div
                                key={widget.id}
                                style={{ gridColumn: `span ${colSpan}` }}
                                className="flex flex-col justify-center py-1"
                              >
                                <div className="flex items-center gap-1.5 text-xs font-bold font-display" style={{ color: previewText }}>
                                  <Bookmark className="w-3.5 h-3.5 shrink-0" style={{ color: primaryCol }} />
                                  <span>{widget.config?.dividerTitle || widget.title || '01. Section Chapter'}</span>
                                </div>
                                {widget.config?.dividerSubtitle && (
                                  <p style={{ color: previewTextMuted }} className="text-[9px] font-mono mt-0.5">
                                    {widget.config.dividerSubtitle}
                                  </p>
                                )}
                                <div
                                  style={{ background: `linear-gradient(90deg, ${primaryCol}, ${accentCol}, transparent)` }}
                                  className="h-[2px] w-full mt-1.5 rounded-full opacity-80"
                                />
                              </div>
                            );
                          }

                          if (chartType === 'annotation_callout') {
                            const type = widget.config?.calloutType || 'info';
                            const title =
                              widget.title ||
                              (type === 'warning'
                                ? 'Attention Required'
                                : type === 'success'
                                ? 'Key Achievement'
                                : type === 'note'
                                ? 'Executive Note'
                                : 'Information');
                            const text = widget.config?.textContent || '';
                            const isWarning = type === 'warning';
                            const isSuccess = type === 'success';
                            const isNote = type === 'note';

                            const calloutBg = isLightPreview
                              ? isWarning ? '#fef3c7' : isSuccess ? '#f0fdf4' : isNote ? '#eef2ff' : '#f0f9ff'
                              : isWarning ? 'rgba(245, 158, 11, 0.08)' : isSuccess ? 'rgba(16, 185, 129, 0.08)' : isNote ? 'rgba(99, 102, 241, 0.08)' : 'rgba(56, 189, 248, 0.08)';
                            const calloutBorder = isLightPreview
                              ? isWarning ? '#f59e0b' : isSuccess ? '#10b981' : isNote ? '#6366f1' : '#0284c7'
                              : isWarning ? 'rgba(245, 158, 11, 0.35)' : isSuccess ? 'rgba(16, 185, 129, 0.35)' : isNote ? 'rgba(99, 102, 241, 0.35)' : 'rgba(56, 189, 248, 0.35)';
                            const calloutText = isLightPreview
                              ? isWarning ? 'text-amber-800' : isSuccess ? 'text-emerald-800' : isNote ? 'text-indigo-800' : 'text-sky-800'
                              : isWarning ? 'text-amber-400' : isSuccess ? 'text-emerald-400' : isNote ? 'text-indigo-400' : 'text-sky-400';
                            const calloutBody = isLightPreview
                              ? isWarning ? 'text-amber-950/90' : isSuccess ? 'text-emerald-950/90' : isNote ? 'text-indigo-950/90' : 'text-sky-950/90'
                              : isWarning ? 'text-amber-200/90' : isSuccess ? 'text-emerald-200/90' : isNote ? 'text-indigo-200/90' : 'text-sky-200/90';

                            return (
                              <div
                                key={widget.id}
                                style={{
                                  gridColumn: `span ${colSpan}`,
                                  backgroundColor: calloutBg,
                                  borderColor: calloutBorder,
                                  borderLeftWidth: '4px',
                                }}
                                className="p-2.5 rounded-xl border flex flex-col justify-between text-[9px] shadow-xs"
                              >
                                <div>
                                  <div className={`flex items-center gap-1.5 font-semibold text-[10px] ${calloutText}`}>
                                    <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                                    <span>{title}</span>
                                  </div>
                                  <p className={`text-[8.5px] my-1 leading-snug line-clamp-3 font-mono ${calloutBody}`}>
                                    {text}
                                  </p>
                                </div>
                                <div
                                  className={`flex justify-between text-[7px] font-mono pt-1 border-t opacity-70 ${calloutText}`}
                                  style={{ borderColor: isLightPreview ? '#e2e8f0' : 'rgba(255, 255, 255, 0.1)' }}
                                >
                                  <span>STATUS: ACTIVE OBSERVATION</span>
                                  <span className="uppercase">{type}</span>
                                </div>
                              </div>
                            );
                          }

                          if (chartType === 'annotation_text') {
                            const text = widget.config?.textContent || '';
                            const lines = text.split('\n');
                            return (
                              <div
                                key={widget.id}
                                style={{
                                  gridColumn: `span ${colSpan}`,
                                  backgroundColor: previewCardBg,
                                  borderColor: previewCardBorder,
                                  boxShadow: previewCardShadow,
                                  minHeight: `${height}px`,
                                }}
                                className="p-3 rounded-xl border flex flex-col justify-between text-[9px] font-mono overflow-hidden"
                              >
                                <div>
                                  <div className="flex items-center gap-1.5 mb-1.5 font-bold text-[10.5px] font-display" style={{ color: previewText }}>
                                    <FileText className="w-3.5 h-3.5 shrink-0" style={{ color: primaryCol }} />
                                    <span>{widget.title || 'Executive Summary'}</span>
                                  </div>
                                  <div className="space-y-1 text-[8.5px] leading-relaxed overflow-y-auto max-h-[220px]" style={{ color: previewText }}>
                                    {lines.map((line, idx) => {
                                      const trimmed = line.trim();
                                      if (!trimmed) return <div key={idx} className="h-1" />;
                                      if (trimmed.startsWith('# ')) {
                                        return <div key={idx} className="font-bold text-[10.5px] mt-1" style={{ color: previewText }}>{trimmed.slice(2)}</div>;
                                      }
                                      if (trimmed.startsWith('## ') || trimmed.startsWith('### ')) {
                                        return <div key={idx} className="font-semibold text-[9.5px] mt-1" style={{ color: previewText }}>{trimmed.replace(/^#+\s*/, '')}</div>;
                                      }
                                      if (trimmed.startsWith('• ') || trimmed.startsWith('- ') || trimmed.startsWith('* ')) {
                                        return (
                                          <div key={idx} className="flex items-start gap-1 pl-1">
                                            <span className="shrink-0" style={{ color: primaryCol }}>•</span>
                                            <span>{trimmed.slice(2)}</span>
                                          </div>
                                        );
                                      }
                                      return <p key={idx}>{line}</p>;
                                    })}
                                  </div>
                                </div>
                              </div>
                            );
                          }

                          return (
                            <div
                              key={widget.id}
                              style={{
                                gridColumn: `span ${colSpan}`,
                                backgroundColor: previewCardBg,
                                borderColor: previewCardBorder,
                                boxShadow: previewCardShadow,
                                height: `${height}px`,
                              }}
                              className="p-2.5 rounded-xl border flex flex-col justify-between overflow-hidden"
                            >
                              <div
                                className="flex items-center justify-between pb-1 mb-1 border-b shrink-0 select-none"
                                style={{ borderColor: isLightPreview ? '#f1f5f9' : `${previewCardBorder}60` }}
                              >
                                <div className="flex items-center gap-1.5 min-w-0">
                                  <span className="text-[9px] font-mono tracking-tighter opacity-50 select-none">:::</span>
                                  <span className="font-semibold text-[10px] truncate" style={{ color: previewText }}>
                                    {widget.title}
                                  </span>
                                  {widget.badge && (
                                    <span
                                      className="px-1.5 py-0.2 rounded text-[7px] font-mono uppercase font-bold border shrink-0"
                                      style={{
                                        color: primaryCol,
                                        borderColor: `${primaryCol}40`,
                                        backgroundColor: `${primaryCol}14`,
                                      }}
                                    >
                                      {widget.badge}
                                    </span>
                                  )}
                                </div>
                                {widget.config?.table && (
                                  <span className="text-[7.5px] font-mono shrink-0" style={{ color: previewTextMuted }}>
                                    {widget.config.table}
                                  </span>
                                )}
                              </div>
                              <div className="flex-1 min-h-0 w-full overflow-hidden">
                                <UniversalChartRenderer widget={widget} />
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    ))
                  )}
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
        </div>

        {/* 3. Modal Footer Actions */}
        <div className="h-11 sm:h-13 px-3 sm:px-5 border-t border-[var(--plx-border)] bg-[var(--plx-card-header)] flex items-center justify-between shrink-0 select-none">
          {/* Left: Reset to Default */}
          <button
            onClick={handleResetToDefault}
            className="flex items-center gap-1.5 px-2.5 sm:px-3 py-1 sm:py-1.5 rounded-lg border border-[var(--plx-border)] hover:bg-[var(--plx-card)] text-xs text-[var(--plx-text-muted)] hover:text-[var(--plx-text)] transition-colors cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Reset to Default</span>
            <span className="sm:hidden">Reset</span>
          </button>

          {/* Center: Esc note */}
          <span className="text-[10px] font-mono text-[var(--plx-text-muted)] hidden md:inline">
            Press <kbd className="px-1 py-0.5 rounded bg-[var(--plx-card)] text-[var(--plx-text)] border border-[var(--plx-border)]">Esc</kbd> or click Cancel to discard changes without applying.
          </span>

          {/* Right: Cancel (Exit without applying) and Apply */}
          <div className="flex items-center gap-2">
            <button
              onClick={handleDiscard}
              className="px-3 sm:px-4 py-1 sm:py-1.5 rounded-lg border border-[var(--plx-border)] hover:bg-[var(--plx-card)] text-xs text-[var(--plx-text)] font-medium transition-colors cursor-pointer"
            >
              Cancel / Discard
            </button>

            <button
              onClick={handleApply}
              className="flex items-center gap-1.5 px-3.5 sm:px-5 py-1 sm:py-1.5 rounded-lg bg-[var(--prism-primary)] text-black font-semibold text-xs shadow-md hover:brightness-110 transition-all cursor-pointer"
            >
              <Check className="w-3.5 h-3.5" />
              <span>Apply to Deliverables</span>
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
};
