import React from 'react';
import { Database, GitFork, LayoutDashboard, Palette, FileSpreadsheet, Calculator } from 'lucide-react';
import { useWorkspaceStore, WorkspaceId } from '../store/workspaceStore';
import { useThemeStore } from '../store/themeStore';
import { useMeasureStore } from '../store/measureStore';
import { PrismLogo } from './PrismLogo';

interface WindowHeaderProps {
  onExportClick?: () => void;
}

export const WindowHeader: React.FC<WindowHeaderProps> = ({ onExportClick }) => {
  const { activeWorkspace, setActiveWorkspace } = useWorkspaceStore();
  const { openThemeStudio, activeTokens, setToast } = useThemeStore();
  const { measures, setDrawerOpen } = useMeasureStore();

  const handleExport = () => {
    if (onExportClick) {
      onExportClick();
    } else {
      setToast('Exporting dashboard artifact to DuckDB Parquet / Arrow IPC...');
    }
  };

  const tabs: { id: WorkspaceId; label: string; icon: React.FC<{ className?: string }> }[] = [
    { id: 'forge', label: 'The Forge', icon: Database },
    { id: 'constellation', label: 'The Constellation', icon: GitFork },
    { id: 'lens', label: 'The Lens', icon: LayoutDashboard },
  ];

  return (
    <header className="h-14 border-b border-[var(--plx-border)] bg-[var(--plx-surface)] px-4 flex items-center justify-between select-none relative z-30 transition-colors duration-200">
      {/* Left: Brand Identity */}
      <div className="flex items-center gap-3">
        <div className="p-1.5 rounded-lg bg-[var(--plx-card)] border border-[var(--plx-border)] shadow-inner">
          <PrismLogo size={20} />
        </div>
        <span className="font-display font-bold tracking-wider text-base text-[var(--plx-text)]">
          PARALLAX
        </span>
      </div>

      {/* Center: Segmented Tab Switcher */}
      <div className="flex items-center p-1 rounded-xl bg-[var(--plx-bg)]/80 border border-[var(--plx-border)] shadow-inner">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeWorkspace === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveWorkspace(tab.id)}
              className={`flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-xs font-medium transition-all duration-150 ${
                isActive
                  ? 'bg-[var(--plx-card)] text-[var(--plx-text)] border border-[var(--plx-border)] shadow-sm'
                  : 'text-[var(--plx-text-muted)] hover:text-[var(--plx-text)] hover:bg-[var(--plx-surface)]/50'
              }`}
              style={{
                boxShadow: isActive ? '0 0 12px -2px var(--plx-accent-glow)' : undefined,
                borderColor: isActive ? 'var(--plx-border-hover)' : 'transparent',
              }}
            >
              <Icon
                className={`w-3.5 h-3.5 ${
                  isActive ? 'text-[var(--prism-primary)]' : 'text-[var(--plx-text-muted)]'
                }`}
              />
              <span className="font-display tracking-wide">{tab.label}</span>
              {isActive && (
                <span className="w-1.5 h-1.5 rounded-full bg-[var(--prism-primary)] animate-pulse" />
              )}
            </button>
          );
        })}
      </div>

      {/* Right: Utility Cluster */}
      <div className="flex items-center gap-2.5">
        {/* Metric Vault Button */}
        <button
          onClick={() => setDrawerOpen(true)}
          title="Open The Vault (Metric & Measure Catalog)"
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[var(--plx-card)] hover:bg-[var(--plx-surface)] text-[var(--plx-text)] border border-[var(--plx-border)] hover:border-[var(--prism-primary)]/60 text-xs font-medium transition-all duration-150 group"
        >
          <Calculator className="w-3.5 h-3.5 text-[var(--prism-primary)] transition-transform group-hover:scale-110" />
          <span className="hidden sm:inline font-display">The Vault</span>
          <span className="text-[10px] font-mono px-1.5 py-0.2 rounded bg-[var(--plx-surface)] border border-[var(--plx-border)] text-[var(--prism-primary)] font-bold">
            {Object.keys(measures).length}
          </span>
        </button>

        {/* Mock Export Button */}
        <button
          onClick={handleExport}
          title="Export Dashboard & Arrow Tables"
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[var(--plx-card)] hover:bg-[var(--plx-surface)] text-[var(--plx-text)] border border-[var(--plx-border)] hover:border-[var(--plx-border-hover)] text-xs font-medium transition-all duration-150 group"
        >
          <FileSpreadsheet className="w-3.5 h-3.5 text-[var(--plx-text-muted)] group-hover:text-[var(--prism-primary)] transition-colors" />
          <span className="hidden sm:inline font-display">Export</span>
        </button>

        {/* Quick-Access Theme Studio Button */}
        <button
          onClick={openThemeStudio}
          title="Open Theme Studio & Palette Inspector"
          className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[var(--plx-card)] hover:bg-[var(--plx-surface)] text-[var(--plx-text)] border border-[var(--plx-border)] hover:border-[var(--prism-primary)]/60 text-xs font-medium transition-all duration-150 group relative overflow-hidden"
        >
          <Palette className="w-3.5 h-3.5 text-[var(--prism-primary)] transition-transform group-hover:rotate-12" />
          <span className="font-display">Theme Studio</span>
          {/* Live Swatch Dot showing current accent */}
          <span
            className="w-2.5 h-2.5 rounded-full border border-white/20 shadow-sm transition-transform group-hover:scale-110"
            style={{ backgroundColor: activeTokens['--prism-primary'] || activeTokens['--plx-accent'] }}
          />
        </button>
      </div>
    </header>
  );
};
