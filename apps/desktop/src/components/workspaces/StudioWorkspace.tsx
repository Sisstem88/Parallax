import React, { useState } from 'react';
import {
  Palette,
  FileText,
  AlertCircle,
  Bookmark,
  Download,
  Building,
  Sparkles,
} from 'lucide-react';
import { MagneticCanvas } from '../canvas/MagneticCanvas';
import { StudioBrandKitModal } from '../studio/StudioBrandKitModal';
import { ExportReportModal } from '../export/ExportReportModal';
import { useBrandKitStore } from '../../store/brandKitStore';
import { useCanvasStore } from '../../store/canvasStore';
import { useThemeStore } from '../../store/themeStore';
import { PrismLogo } from '../PrismLogo';
import type { WidgetBounds } from '../canvas/canvasTypes';

export const StudioWorkspace: React.FC = () => {
  const { brandKit, isDrawerOpen, setDrawerOpen } = useBrandKitStore();
  const { addWidget, widgets } = useCanvasStore();
  const { setToast } = useThemeStore();
  const [isExportModalOpen, setIsExportModalOpen] = useState(false);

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
    setToast('Added Narrative Text Box (Auto-Fit) to Studio canvas');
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
    setToast('Added Callout Card (Auto-Fit) to Studio canvas');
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

  const primaryColor = brandKit.primaryColor || '#38bdf8';
  const displayTitle = brandKit.reportTitle || 'Executive Analytics & Operations Dossier';
  const displaySubtitle = brandKit.reportSubtitle || 'Board of Directors • Strategic Telemetry';

  return (
    <div className="w-full h-full flex flex-col overflow-hidden bg-[var(--plx-bg)] text-[var(--plx-text)] select-none relative">
      {/* 1. Studio Editorial Action Toolbar */}
      <div className="h-11 border-b border-[var(--plx-border)] bg-[var(--plx-surface)]/90 px-4 flex items-center justify-between z-20 shrink-0 backdrop-blur">
        {/* Left: Studio Identity & Brand Status */}
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-[var(--prism-primary)]/15 border border-[var(--prism-primary)]/30 text-[var(--prism-primary)] text-xs font-semibold font-display">
            <Palette className="w-3.5 h-3.5" />
            <span>Studio</span>
          </div>
          <span className="text-[11px] font-mono text-[var(--plx-text-muted)] hidden sm:inline">
            Deliverable & White-Labeling Designer
          </span>

          {brandKit.clientName && (
            <div className="flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-[var(--plx-card)] border border-[var(--plx-border)] text-[10px] font-mono text-[var(--plx-text)]">
              <Building className="w-3 h-3 text-[var(--prism-secondary)]" />
              <span>{brandKit.clientName}</span>
            </div>
          )}
        </div>

        {/* Center: Quick Add Editorial Artifacts */}
        <div className="flex items-center gap-1.5 p-0.5 rounded-lg bg-[var(--plx-bg)]/80 border border-[var(--plx-border)]">
          <button
            onClick={handleAddTextBox}
            title="Add Formatted Executive Narrative / Text Box"
            className="flex items-center gap-1.5 px-2.5 py-1 rounded text-xs font-medium hover:bg-[var(--plx-card)] text-[var(--plx-text)] transition-colors cursor-pointer"
          >
            <FileText className="w-3.5 h-3.5 text-[var(--prism-primary)]" />
            <span>+ Text Box</span>
          </button>

          <button
            onClick={handleAddCallout}
            title="Add Highlight / Alert Callout Card"
            className="flex items-center gap-1.5 px-2.5 py-1 rounded text-xs font-medium hover:bg-[var(--plx-card)] text-[var(--plx-text)] transition-colors cursor-pointer"
          >
            <AlertCircle className="w-3.5 h-3.5 text-[var(--prism-warning)]" />
            <span>+ Callout</span>
          </button>

          <button
            onClick={handleAddDivider}
            title="Add Chapter / Section Divider Banner"
            className="flex items-center gap-1.5 px-2.5 py-1 rounded text-xs font-medium hover:bg-[var(--plx-card)] text-[var(--plx-text)] transition-colors cursor-pointer"
          >
            <Bookmark className="w-3.5 h-3.5 text-[var(--prism-secondary)]" />
            <span>+ Section Divider</span>
          </button>
        </div>

        {/* Right: Brand Kit & Export Triggers */}
        <div className="flex items-center gap-2">
          <button
            onClick={() => setDrawerOpen(true)}
            title="Configure Corporate Logo, Palettes & White-Labeling"
            className={`flex items-center gap-1.5 px-3 py-1 rounded-lg border text-xs font-medium transition-all cursor-pointer ${
              isDrawerOpen
                ? 'bg-[var(--prism-primary)] text-black font-semibold border-[var(--prism-primary)] shadow-sm'
                : 'bg-[var(--plx-card)] hover:bg-[var(--plx-card)]/80 text-[var(--plx-text)] border-[var(--plx-border)] hover:border-[var(--prism-primary)]/60'
            }`}
          >
            <Palette className="w-3.5 h-3.5" />
            <span>Brand Kit</span>
          </button>

          <button
            onClick={() => setIsExportModalOpen(true)}
            title="Export Branded Standalone Living HTML or PDF"
            className="flex items-center gap-1.5 px-3 py-1 rounded-lg bg-[var(--prism-primary)] text-black font-semibold text-xs shadow-md hover:brightness-110 transition-all cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export Deliverable</span>
          </button>
        </div>
      </div>

      {/* 2. Branded Deliverable Header Bar Preview */}
      <div
        className="px-6 py-2.5 border-b border-[var(--plx-border)] bg-[var(--plx-surface)]/60 flex items-center justify-between shrink-0 select-none z-10 transition-colors"
        style={{
          borderBottomColor: `${primaryColor}40`,
        }}
      >
        <div className="flex items-center gap-3">
          {brandKit.logoBase64 ? (
            <div className="h-8 max-w-[120px] flex items-center shrink-0">
              <img
                src={brandKit.logoBase64}
                alt="Brand Logo"
                className="max-h-full max-w-full object-contain"
              />
            </div>
          ) : (
            <div className="w-7 h-7 rounded-lg bg-[var(--plx-card)] border border-[var(--plx-border)] flex items-center justify-center shrink-0 shadow-inner">
              <PrismLogo size={18} />
            </div>
          )}

          <div className="flex flex-col">
            <div className="flex items-center gap-2">
              <span className="font-display font-bold text-sm text-[var(--plx-text)] tracking-tight">
                {displayTitle}
              </span>
              {brandKit.clientName && (
                <span
                  className="text-[10px] px-2 py-0.5 rounded-full font-mono font-medium border"
                  style={{
                    backgroundColor: `${primaryColor}15`,
                    borderColor: `${primaryColor}40`,
                    color: primaryColor,
                  }}
                >
                  {brandKit.clientName}
                </span>
              )}
            </div>
            {displaySubtitle && (
              <span className="text-[10px] text-[var(--plx-text-muted)] font-mono">
                {displaySubtitle}
              </span>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2 text-[10px] font-mono text-[var(--plx-text-muted)]">
          <span className="px-2 py-0.5 rounded bg-[var(--plx-card)] border border-[var(--plx-border)]">
            LIVE DELIVERABLE PREVIEW
          </span>
        </div>
      </div>

      {/* 3. Interactive Magnetic Canvas Viewport */}
      <div className="flex-1 overflow-hidden relative">
        <MagneticCanvas containerId="parallax-studio-canvas" />
      </div>

      {/* 4. Branded Deliverable Footer Bar Preview */}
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
