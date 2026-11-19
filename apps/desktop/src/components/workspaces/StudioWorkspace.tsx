import React, { useState, useEffect, useRef } from 'react';
import {
  Palette,
  FileText,
  AlertTriangle,
  Bookmark,
  Download,
  Building,
  Sparkles,
  Edit2,
  Check,
} from 'lucide-react';
import { MagneticCanvas } from '../canvas/MagneticCanvas';
import { StudioBrandKitModal } from '../studio/StudioBrandKitModal';
import { ExportReportModal } from '../export/ExportReportModal';
import { useBrandKitStore, BRAND_PRESETS } from '../../store/brandKitStore';
import { useCanvasStore } from '../../store/canvasStore';
import { useThemeStore } from '../../store/themeStore';
import { PrismLogo } from '../PrismLogo';
import type { WidgetBounds } from '../canvas/canvasTypes';

export const StudioWorkspace: React.FC = () => {
  const { brandKit, isDrawerOpen, setDrawerOpen, updateBrandKit } = useBrandKitStore();
  const { addWidget, widgets } = useCanvasStore();
  const { setToast } = useThemeStore();
  const [isExportModalOpen, setIsExportModalOpen] = useState(false);

  // Inline Title Editing state
  const [isEditingTitle, setIsEditingTitle] = useState(false);
  const titleInputRef = useRef<HTMLInputElement>(null);

  const primaryColor = brandKit.primaryColor || '#38bdf8';
  const displayTitle = brandKit.reportTitle || 'Executive Analytics & Operations Dossier';
  const displaySubtitle = brandKit.reportSubtitle || 'Board of Directors • Strategic Telemetry';

  const [titleInput, setTitleInput] = useState(displayTitle);

  useEffect(() => {
    setTitleInput(displayTitle);
  }, [displayTitle]);

  useEffect(() => {
    if (isEditingTitle && titleInputRef.current) {
      titleInputRef.current.focus();
      titleInputRef.current.select();
    }
  }, [isEditingTitle]);

  const handleTitleCommit = () => {
    setIsEditingTitle(false);
    const clean = titleInput.trim();
    if (clean && clean !== displayTitle) {
      updateBrandKit({ reportTitle: clean });
      setToast(`Updated deliverable title to "${clean}"`);
    } else {
      setTitleInput(displayTitle);
    }
  };

  // Compute active preset name for live badge
  const activePreset = BRAND_PRESETS.find(
    (p) =>
      p.primaryColor.toLowerCase() === (brandKit.primaryColor || '').toLowerCase() &&
      p.accentColor.toLowerCase() === (brandKit.accentColor || '').toLowerCase()
  );
  const activePresetName = activePreset ? activePreset.name : 'Custom Tuning';

  // Compute next staggered position so new items don't stack directly on top of each other
  const getNextPosition = () => {
    const offset = (widgets.length % 5) * 40;
    return {
      x: 80 + offset,
      y: 60 + offset,
    };
  };

  const handleAddTextBox = () => {
    const id = `text-${Date.now().toString().slice(-4)}`;
    const { x, y } = getNextPosition();
    const newWidget: WidgetBounds = {
      id,
      title: 'Executive Summary',
      x,
      y,
      width: 500,
      height: 175,
      badge: undefined,
      config: {
        chartType: 'annotation_text',
        table: '',
        textContent: `## Executive Summary & Findings
• Operational velocity expanded 24% following the rollout of core optimizations.
• Resource allocation remains disciplined with minimal variance against baseline benchmarks.
• Strategic recommendation: Maintain current trajectory for upcoming reporting periods.`,
        fontSize: 'base',
        textAlignment: 'left',
      },
    };
    addWidget(newWidget);
    setToast('Added Narrative Text Box to Studio canvas');
  };

  const handleAddCallout = () => {
    const id = `callout-${Date.now().toString().slice(-4)}`;
    const { x, y } = getNextPosition();
    const newWidget: WidgetBounds = {
      id,
      title: 'Attention Required',
      x,
      y,
      width: 380,
      height: 125,
      badge: undefined,
      config: {
        chartType: 'annotation_callout',
        table: '',
        calloutType: 'warning',
        textContent:
          'Cadence variance detected in cluster secondary workflows. Immediate telemetry review recommended.',
      },
    };
    addWidget(newWidget);
    setToast('Added Callout Card to Studio canvas');
  };

  const handleAddDivider = () => {
    const id = `divider-${Date.now().toString().slice(-4)}`;
    const { x, y } = getNextPosition();
    const newWidget: WidgetBounds = {
      id,
      title: '01. Executive Overview & Metrics',
      x,
      y,
      width: 840,
      height: 90,
      badge: undefined,
      config: {
        chartType: 'annotation_divider',
        table: '',
        dividerTitle: '01. Executive Overview & Metrics',
        dividerSubtitle:
          'Strategic telemetry and operational KPI performance across reporting periods',
      },
    };
    addWidget(newWidget);
    setToast('Added Section Divider banner to Studio canvas');
  };

  return (
    <div className="w-full h-full flex flex-col overflow-hidden bg-[var(--plx-bg)] text-[var(--plx-text)] select-none relative">
      {/* =========================================================================
          STUDIO EDITOR COMMAND PANEL (Unified Ribbon directly below main nav)
         ========================================================================= */}
      <div
        className="h-14 border-b border-[var(--plx-border)] bg-[var(--plx-surface)]/95 backdrop-blur-md px-4 flex items-center justify-between z-20 shrink-0 select-none shadow-xs transition-colors gap-2 overflow-x-auto custom-scrollbar"
      >
        {/* LEFT CLUSTER: Deliverable Identity & Context */}
        <div className="flex items-center gap-3 min-w-0">
          {/* Brand Mark Thumbnail */}
          <div
            onClick={() => setDrawerOpen(true)}
            title="Click to open Brand Kit & Logo Settings"
            className="cursor-pointer group flex items-center shrink-0"
          >
            {brandKit.logoBase64 ? (
              <div className="h-8 max-w-[110px] flex items-center p-0.5 rounded-lg bg-[var(--plx-card)] border border-[var(--plx-border)] group-hover:border-[var(--prism-primary)]/50 transition-colors">
                <img
                  src={brandKit.logoBase64}
                  alt="Brand Logo"
                  className="max-h-full max-w-full object-contain"
                />
              </div>
            ) : (
              <div className="w-8 h-8 rounded-xl bg-[var(--plx-card)] border border-[var(--plx-border)] group-hover:border-[var(--prism-primary)]/50 flex items-center justify-center shrink-0 shadow-inner transition-colors">
                <PrismLogo size={18} />
              </div>
            )}
          </div>

          {/* Document Title & Subtitle / Tag */}
          <div className="flex flex-col min-w-0">
            <div className="flex items-center gap-2">
              {isEditingTitle ? (
                <div className="flex items-center gap-1">
                  <input
                    ref={titleInputRef}
                    type="text"
                    value={titleInput}
                    onChange={(e) => setTitleInput(e.target.value)}
                    onBlur={handleTitleCommit}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') handleTitleCommit();
                      if (e.key === 'Escape') {
                        setTitleInput(displayTitle);
                        setIsEditingTitle(false);
                      }
                    }}
                    className="px-2 py-0.5 bg-[var(--plx-bg)] border border-[var(--prism-primary)] rounded text-xs font-semibold text-[var(--plx-text)] outline-none focus:ring-1 focus:ring-[var(--prism-primary)]"
                  />
                  <button
                    onClick={handleTitleCommit}
                    className="p-1 rounded hover:bg-[var(--plx-card)] text-[var(--prism-primary)]"
                  >
                    <Check className="w-3.5 h-3.5" />
                  </button>
                </div>
              ) : (
                <div
                  onClick={() => setIsEditingTitle(true)}
                  title="Click to rename deliverable"
                  className="group flex items-center gap-1.5 cursor-pointer max-w-[160px] sm:max-w-[240px] md:max-w-[320px]"
                >
                  <span className="font-display font-bold text-xs sm:text-sm text-[var(--plx-text)] tracking-tight truncate group-hover:text-[var(--prism-primary)] transition-colors">
                    {displayTitle}
                  </span>
                  <Edit2 className="w-3 h-3 text-[var(--plx-text-muted)] opacity-0 group-hover:opacity-100 transition-opacity shrink-0" />
                </div>
              )}

              {brandKit.clientName && (
                <span
                  onClick={() => setDrawerOpen(true)}
                  title="White-label client name (click to edit in Brand Kit)"
                  className="text-[9px] px-2 py-0.5 rounded-full font-mono font-medium border truncate max-w-[110px] sm:max-w-[130px] cursor-pointer hover:brightness-110 transition-all inline-flex items-center gap-1 shrink-0"
                  style={{
                    backgroundColor: `${primaryColor}15`,
                    borderColor: `${primaryColor}40`,
                    color: primaryColor,
                  }}
                >
                  <Building className="w-2.5 h-2.5 shrink-0" />
                  <span className="truncate">{brandKit.clientName}</span>
                </span>
              )}
            </div>

            {displaySubtitle && (
              <span className="text-[10px] text-[var(--plx-text-muted)] font-mono truncate max-w-[160px] sm:max-w-[240px] md:max-w-[320px]">
                {displaySubtitle}
              </span>
            )}
          </div>
        </div>

        {/* CENTER CLUSTER: Editorial Tools (Addable Widgets) */}
        <div className="flex items-center gap-1 p-1 rounded-xl bg-[var(--plx-bg)]/80 border border-[var(--plx-border)] shadow-inner">
          <span className="text-[9px] font-mono uppercase font-bold text-[var(--plx-text-muted)] px-2 tracking-wider hidden lg:inline select-none">
            Insert
          </span>

          {/* 1. Narrative Text Box */}
          <button
            onClick={handleAddTextBox}
            title="Insert Narrative Text Box (Bullet points, executive findings, markdown)"
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-[var(--plx-surface)]/80 hover:bg-[var(--plx-card)] border border-[var(--plx-border)]/50 hover:border-[var(--prism-primary)]/50 text-[var(--plx-text)] transition-all cursor-pointer shadow-2xs hover:shadow-sm group"
          >
            <FileText className="w-3.5 h-3.5 text-[var(--prism-primary)] group-hover:scale-110 transition-transform" />
            <span className="font-display text-xs">Text Box</span>
          </button>

          {/* 2. Callout Card */}
          <button
            onClick={handleAddCallout}
            title="Insert Callout Card (Attention, Warnings, Key Highlights)"
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-[var(--plx-surface)]/80 hover:bg-[var(--plx-card)] border border-[var(--plx-border)]/50 hover:border-[var(--prism-warning)]/50 text-[var(--plx-text)] transition-all cursor-pointer shadow-2xs hover:shadow-sm group"
          >
            <AlertTriangle className="w-3.5 h-3.5 text-[var(--prism-warning)] group-hover:scale-110 transition-transform" />
            <span className="font-display text-xs">Callout</span>
          </button>

          {/* 3. Section Divider */}
          <button
            onClick={handleAddDivider}
            title="Insert Section Divider Banner (Chapter breaks & contextual titles)"
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-[var(--plx-surface)]/80 hover:bg-[var(--plx-card)] border border-[var(--plx-border)]/50 hover:border-[var(--prism-secondary)]/50 text-[var(--plx-text)] transition-all cursor-pointer shadow-2xs hover:shadow-sm group"
          >
            <Bookmark className="w-3.5 h-3.5 text-[var(--prism-secondary)] group-hover:scale-110 transition-transform" />
            <span className="font-display text-xs">Section Divider</span>
          </button>
        </div>

        {/* RIGHT CLUSTER: Styling Suite & Publishing */}
        <div className="flex items-center gap-2">
          {/* Brand Kit Trigger */}
          <button
            onClick={() => setDrawerOpen(true)}
            title="Configure Corporate Logo, Palettes & White-Labeling"
            className={`flex items-center gap-2 px-3 py-1.5 rounded-xl border text-xs font-medium transition-all cursor-pointer shadow-xs ${
              isDrawerOpen
                ? 'bg-[var(--prism-primary)] text-black font-semibold border-[var(--prism-primary)] shadow-sm'
                : 'bg-[var(--plx-card)] hover:bg-[var(--plx-surface)] text-[var(--plx-text)] border-[var(--plx-border)] hover:border-[var(--prism-primary)]/50'
            }`}
          >
            <Palette className="w-4 h-4 text-[var(--prism-primary)]" />
            <span className="font-display">Brand Kit</span>
            <div className="flex items-center -space-x-1 ml-0.5">
              <span
                className="w-2.5 h-2.5 rounded-full border border-black/40 shadow-xs"
                style={{ backgroundColor: primaryColor }}
              />
              <span
                className="w-2.5 h-2.5 rounded-full border border-black/40 shadow-xs"
                style={{ backgroundColor: brandKit.accentColor || '#a855f7' }}
              />
            </div>
            <span className="text-[10px] font-mono text-[var(--plx-text-muted)] hidden xl:inline">
              {activePresetName}
            </span>
          </button>

          <div className="w-px h-5 bg-[var(--plx-border)] mx-0.5 hidden sm:block" />

          {/* Export Deliverable Trigger */}
          <button
            onClick={() => setIsExportModalOpen(true)}
            title="Export Branded Standalone Living HTML, PDF, PNG, or Excel"
            className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[var(--prism-primary)] text-black font-semibold text-xs shadow-md hover:brightness-110 active:scale-95 transition-all cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span className="font-display">Export Deliverable</span>
          </button>
        </div>
      </div>

      {/* =========================================================================
          INTERACTIVE MAGNETIC CANVAS VIEWPORT
         ========================================================================= */}
      <div className="flex-1 overflow-hidden relative">
        <MagneticCanvas containerId="parallax-studio-canvas" />
      </div>

      {/* =========================================================================
          DELIVERABLE FOOTER BAR PREVIEW
         ========================================================================= */}
      <div className="h-7 px-4 border-t border-[var(--plx-border)] bg-[var(--plx-surface)]/80 flex items-center justify-between shrink-0 text-[10px] font-mono text-[var(--plx-text-muted)] z-10 select-none">
        <span className="truncate max-w-[60%]">
          {brandKit.footerDisclaimer || 'Confidential & Proprietary • Parallax Analytics Platform'}
        </span>
        <div className="flex items-center gap-3 shrink-0">
          <span>GENERATED: {new Date().toISOString().slice(0, 10)}</span>
          {brandKit.showParallaxBadge !== false && (
            <span className="flex items-center gap-1 text-[var(--plx-text-muted)] opacity-80">
              <Sparkles className="w-2.5 h-2.5 text-[var(--prism-primary)]" />
              <span>POWERED BY PARALLAX</span>
            </span>
          )}
        </div>
      </div>

      {/* Brand Kit Popout Studio Modal */}
      <StudioBrandKitModal />

      {/* Export Deliverable Modal */}
      <ExportReportModal
        isOpen={isExportModalOpen}
        onClose={() => setIsExportModalOpen(false)}
        defaultProjectName={brandKit.clientName ? `${brandKit.clientName}_Analytics` : 'Parallax_Executive_Report'}
      />
    </div>
  );
};
