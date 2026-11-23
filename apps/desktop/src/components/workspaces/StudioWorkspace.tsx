import React, { useState } from 'react';
import { Sparkles } from 'lucide-react';
import { MagneticCanvas } from '../canvas/MagneticCanvas';
import { StudioBrandKitModal } from '../studio/StudioBrandKitModal';
import { ExportReportModal } from '../export/ExportReportModal';
import { useBrandKitStore } from '../../store/brandKitStore';

export const StudioWorkspace: React.FC = () => {
  const { brandKit } = useBrandKitStore();
  const [isExportModalOpen, setIsExportModalOpen] = useState(false);

  return (
    <div className="w-full h-full flex flex-col overflow-hidden bg-[var(--plx-bg)] text-[var(--plx-text)] select-none relative">
      {/* =========================================================================
          INTERACTIVE MAGNETIC CANVAS VIEWPORT (100% Full Height & Clean Canvas)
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
