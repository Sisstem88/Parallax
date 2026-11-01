import React, { useState, useRef, useEffect } from 'react';
import {
  Database,
  GitFork,
  LayoutDashboard,
  Palette,
  Calculator,
  FolderOpen,
  Compass,
  Sparkles,
  Plus,
  ChevronDown,
  TrendingUp,
  PieChart,
  X,
  Calendar,
  Filter,
  BarChart2,
  Layers,
  Save,
  Download,
  FileCode,
  RotateCcw,
} from 'lucide-react';
import { useWorkspaceStore, WorkspaceId } from '../store/workspaceStore';
import { useThemeStore } from '../store/themeStore';
import { useMeasureStore } from '../store/measureStore';
import { useCatalogStore } from '../store/catalogStore';
import { useCanvasStore } from '../store/canvasStore';
import { pickDataFile, syncApogeeWorkspace } from '../services/desktopBridge';
import { exportProjectToFile, openProjectFileDialog } from '../services/projectService';
import { SaveProjectModal } from './project/SaveProjectModal';
import { ExportReportModal } from './export/ExportReportModal';
import { PrismLogo } from './PrismLogo';
import { ParallaxEngine } from '@parallax/query-client';

interface WindowHeaderProps {
  onExportClick?: () => void;
}

export const WindowHeader: React.FC<WindowHeaderProps> = ({ onExportClick }) => {
  const { activeWorkspace, setActiveWorkspace } = useWorkspaceStore();
  const { openThemeStudio, activeTokens, setToast } = useThemeStore();
  const { measures, isDrawerOpen, setDrawerOpen } = useMeasureStore();
  const { registerUploadedFile, tables } = useCatalogStore();
  const {
    applyPresetTemplate,
    generateDashboardForTable,
    clearWidgets,
    addWidget,
    widgets,
  } = useCanvasStore();

  const [isSyncingApogee, setIsSyncingApogee] = useState(false);
  const [isTemplateMenuOpen, setIsTemplateMenuOpen] = useState(false);
  const [isAddWidgetMenuOpen, setIsAddWidgetMenuOpen] = useState(false);
  const [isProjectMenuOpen, setIsProjectMenuOpen] = useState(false);
  const [isSaveProjectModalOpen, setIsSaveProjectModalOpen] = useState(false);
  const [isExportModalOpen, setIsExportModalOpen] = useState(false);
  const [projectName, setProjectName] = useState('Parallax_Analytics');
  const [engineStats, setEngineStats] = useState<{
    engineType: string;
    version: string;
    is64Bit: boolean;
    threads?: number;
    memoryLimit?: string;
  } | null>(null);

  useEffect(() => {
    ParallaxEngine.getInstance().getEngineStats().then(setEngineStats).catch(() => {});
  }, []);

  const templateMenuRef = useRef<HTMLDivElement>(null);
  const addWidgetMenuRef = useRef<HTMLDivElement>(null);
  const projectMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (templateMenuRef.current && !templateMenuRef.current.contains(e.target as Node)) {
        setIsTemplateMenuOpen(false);
      }
      if (addWidgetMenuRef.current && !addWidgetMenuRef.current.contains(e.target as Node)) {
        setIsAddWidgetMenuOpen(false);
      }
      if (projectMenuRef.current && !projectMenuRef.current.contains(e.target as Node)) {
        setIsProjectMenuOpen(false);
      }
    };
    document.addEventListener('click', handleClickOutside);
    return () => document.removeEventListener('click', handleClickOutside);
  }, []);

  // Global Ctrl+S / Cmd+S Quick-Save Shortcut
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        exportProjectToFile(projectName).then((res) => {
          if (res.success) {
            setToast(`Quick-saved project "${res.fileName}"`);
          }
        });
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [projectName, setToast]);

  const handleAddWidget = () => {
    const firstTable = tables.find((t) => !['fact_tasks', 'dim_projects'].includes(t.name)) || tables[0];
    const numCol = firstTable?.columns.find((c) => (c.type === 'INT' || c.type === 'FLOAT') && !/id$|_id$/i.test(c.name))?.name;
    const strCol = firstTable?.columns.find((c) => (c.type === 'VARCHAR' || c.type === 'BOOLEAN') && !/id$|_id$/i.test(c.name))?.name;

    addWidget({
      title: `Visual Chart #${widgets.length + 1}`,
      config: {
        chartType: 'bar',
        table: firstTable?.name || 'fact_tasks',
        dimensionField: strCol || 'category',
        metricField: numCol || 'id',
        aggregation: 'COUNT',
      },
    });
    setToast('New chart added to canvas.');
  };

  const handleAddDateSlicer = () => {
    const firstTable = tables.find((t) => !['fact_tasks', 'dim_projects'].includes(t.name)) || tables[0];
    const dateCol = firstTable?.columns.find(
      (c) => (c.type === 'TIMESTAMP' || /date|time|created|day|month|year/i.test(c.name)) && !/id$|_id$/i.test(c.name)
    )?.name || firstTable?.columns[0]?.name || 'order_date';

    addWidget({
      title: `${dateCol.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())} Slicer`,
      width: 440,
      height: 230,
      config: {
        chartType: 'slicer_date',
        table: firstTable?.name || 'sample_sales_data',
        dimensionField: dateCol,
      },
    });
    setToast(`Added Date Range Slicer for '${firstTable?.name || 'table'}'`);
  };

  const handleAddCategorySlicer = () => {
    const firstTable = tables.find((t) => !['fact_tasks', 'dim_projects'].includes(t.name)) || tables[0];
    const catCol = firstTable?.columns.find(
      (c) => (c.type === 'VARCHAR' || c.type === 'BOOLEAN') && !/id$|_id$/i.test(c.name)
    )?.name || firstTable?.columns[0]?.name || 'category';

    addWidget({
      title: `${catCol.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())} Slicer`,
      width: 320,
      height: 320,
      config: {
        chartType: 'slicer_category',
        table: firstTable?.name || 'sample_sales_data',
        dimensionField: catCol,
      },
    });
    setToast(`Added Category Filter Slicer for '${firstTable?.name || 'table'}'`);
  };

  const handleAddPivotMatrix = () => {
    const firstTable = tables.find((t) => !['fact_tasks', 'dim_projects'].includes(t.name)) || tables[0];
    const strCols = (firstTable?.columns || [])
      .filter((c) => (c.type === 'VARCHAR' || c.type === 'BOOLEAN') && !/id$|_id$/i.test(c.name))
      .map((c) => c.name);
    const numCol = (firstTable?.columns || []).find(
      (c) => ['INT', 'BIGINT', 'FLOAT', 'DOUBLE'].includes(c.type.toUpperCase()) && !/id$|_id$/i.test(c.name)
    )?.name || 'total_amount';

    const row1 = strCols[0] || 'product_category';
    const row2 = strCols[1] || 'product_name';
    const pivotCol = strCols.length > 2 ? strCols[2] : undefined;

    addWidget({
      title: `${row1.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())} Pivot Matrix`,
      width: 620,
      height: 380,
      config: {
        chartType: 'pivot_matrix',
        table: firstTable?.name || 'sample_sales_data',
        rowFields: [row1, row2].filter(Boolean),
        columnPivotField: pivotCol,
        metricField: numCol,
        aggregation: 'SUM',
        showSubtotals: true,
        showGrandTotals: true,
        showHeatmap: true,
      },
    });
    setToast(`Added Hierarchical Pivot Matrix for '${firstTable?.name || 'table'}'`);
  };

  const handleOpenFile = async () => {
    try {
      const file = await pickDataFile();
      if (!file) return;
      setToast(`Ingesting ${file.name} into DuckDB...`);
      const res = await registerUploadedFile(file);
      if (res.success) {
        setToast(`Mounted '${res.tableName}' in DuckDB catalog`);
      } else {
        setToast(`Error: ${res.error}`);
      }
    } catch (err: any) {
      setToast(`Failed to open file: ${err.message || err}`);
    }
  };

  const handleSyncApogee = async () => {
    setIsSyncingApogee(true);
    setToast('Locating Apogee workspace file...');
    try {
      const syncResult = await syncApogeeWorkspace();
      if (syncResult && syncResult.file) {
        setToast(`Ingesting Apogee workspace from ${syncResult.path}...`);
        const res = await registerUploadedFile(syncResult.file);
        if (res.success) {
          applyPresetTemplate('apogee');
          setActiveWorkspace('lens');
          setToast(`Synced Apogee workspace! Loaded tasks & cores into DuckDB.`);
        } else {
          setToast(`Apogee sync error: ${res.error}`);
        }
      } else {
        setToast('No Apogee workspace selected.');
      }
    } catch (err: any) {
      setToast(`Apogee sync failed: ${err.message || err}`);
    } finally {
      setIsSyncingApogee(false);
    }
  };

  const handleExport = () => {
    if (onExportClick) {
      onExportClick();
    } else {
      setIsExportModalOpen(true);
    }
  };

  const handleQuickSave = async () => {
    try {
      const res = await exportProjectToFile(projectName);
      if (res.success) {
        setToast(`Saved project file "${res.fileName}"`);
      } else {
        setToast(`Save failed: ${res.error}`);
      }
    } catch (err: any) {
      setToast(`Error saving project: ${err.message || err}`);
    }
  };

  const handleOpenProject = async () => {
    try {
      setToast('Opening project picker...');
      const res = await openProjectFileDialog();
      if (res.success) {
        if (res.projectName) setProjectName(res.projectName);
      } else if (res.error && res.error !== 'No file selected') {
        setToast(`Error: ${res.error}`);
      }
    } catch (err: any) {
      setToast(`Failed to open project: ${err.message || err}`);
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
      <div className="flex items-center gap-2.5">
        <div className="w-8 h-8 rounded-lg bg-[var(--plx-card)] border border-[var(--plx-border)] shadow-inner flex items-center justify-center shrink-0">
          <PrismLogo size={20} />
        </div>
        <span className="font-display font-bold tracking-wider text-base text-[var(--plx-text)] leading-none select-none">
          PARALLAX
        </span>

        {/* Dynamic Engine Architecture Indicator */}
        {engineStats?.is64Bit ? (
          <span
            data-testid="engine-badge-native"
            title={`Native 64-bit DuckDB Rust Engine (Multi-Threaded: ${engineStats.threads ?? 4} threads, Memory Limit: ${engineStats.memoryLimit ?? 'Host RAM'}) • Bypasses 4GB WASM Ceiling`}
            className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[9px] font-mono bg-[var(--prism-primary)]/15 text-[var(--prism-primary)] border border-[var(--prism-primary)]/40 font-semibold tracking-wider select-none shadow-sm shadow-[var(--prism-primary)]/10"
          >
            <span className="w-1.5 h-1.5 rounded-full bg-[var(--prism-primary)] animate-pulse" />
            NATIVE 64-BIT DUCKDB
          </span>
        ) : (
          <span
            data-testid="engine-badge-wasm"
            title="In-Process DuckDB-WASM OLAP Engine • 100% Offline with Zero Network Egress"
            className="hidden sm:inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[9px] font-mono bg-[var(--prism-success)]/10 text-[var(--prism-success)] border border-[var(--prism-success)]/30 font-semibold tracking-wider select-none"
          >
            <span className="w-1.5 h-1.5 rounded-full bg-[var(--prism-success)] animate-pulse" />
            OFFLINE WASM
          </span>
        )}

        {/* Apogee Companion Live Sync Pill */}
        <button
          onClick={handleSyncApogee}
          disabled={isSyncingApogee}
          title="Direct Sync with Apogee Workspace (.apogee)"
          className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[var(--prism-primary)]/10 border border-[var(--prism-primary)]/30 text-[var(--prism-primary)] hover:bg-[var(--prism-primary)]/20 text-xs font-mono transition-colors cursor-pointer"
        >
          <Compass className={`w-3.5 h-3.5 ${isSyncingApogee ? 'animate-spin' : ''}`} />
          <span className="font-semibold hidden md:inline">Sync Apogee</span>
          <span className="w-1.5 h-1.5 rounded-full bg-[var(--prism-primary)] animate-pulse" />
        </button>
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
      <div className="flex items-center gap-2">
        {/* Workspace-Specific Controls for The Lens Only */}
        {activeWorkspace === 'lens' && (
          <div className="flex items-center gap-2 pr-2 border-r border-[var(--plx-border)] animate-in fade-in duration-150">
            {/* Dashboard Starter Templates Dropdown */}
            <div ref={templateMenuRef} className="relative">
              <button
                onClick={() => setIsTemplateMenuOpen((prev) => !prev)}
                title="Load Pre-Built Small Business Dashboard Templates"
                className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-medium transition-colors cursor-pointer ${
                  isTemplateMenuOpen
                    ? 'bg-[var(--prism-primary)]/15 border-[var(--prism-primary)] text-[var(--prism-primary)]'
                    : 'bg-[var(--plx-card)] border-[var(--plx-border)] text-[var(--plx-text)] hover:border-[var(--prism-primary)]/60'
                }`}
              >
                <Sparkles className="w-3.5 h-3.5 text-[var(--prism-primary)]" />
                <span className="hidden sm:inline font-display">Templates</span>
                <ChevronDown className="w-3 h-3 text-[var(--plx-text-muted)]" />
              </button>

              {isTemplateMenuOpen && (
                <div className="absolute right-0 top-full mt-2 w-72 p-2 rounded-xl bg-[var(--plx-surface)] border border-[var(--plx-border)] shadow-2xl z-50 flex flex-col gap-1 animate-in fade-in zoom-in-95 duration-100 font-mono text-xs">
                  <div className="px-2 py-1 text-[10px] font-mono uppercase text-[var(--plx-text-muted)] tracking-wider">
                    1-Click Executive Templates
                  </div>

                  {tables.length > 0 && (
                    <button
                      onClick={() => {
                        generateDashboardForTable(tables[0]);
                        setIsTemplateMenuOpen(false);
                        setToast(`Auto-generated dashboard for '${tables[0].name}'`);
                      }}
                      className="flex items-start gap-2.5 p-2 rounded-lg text-left hover:bg-[var(--plx-card)] border border-transparent hover:border-[var(--prism-primary)]/30 transition-colors cursor-pointer group"
                    >
                      <Sparkles className="w-4 h-4 text-[var(--prism-primary)] shrink-0 mt-0.5 group-hover:scale-110 transition-transform" />
                      <div>
                        <div className="text-xs font-semibold text-[var(--prism-primary)]">
                          Auto-Generate for {tables[0].name}
                        </div>
                        <div className="text-[10px] text-[var(--plx-text-muted)]">
                          Detects metrics, dates, and dimensions automatically.
                        </div>
                      </div>
                    </button>
                  )}

                  <button
                    onClick={() => {
                      applyPresetTemplate('sales', tables[0]?.name);
                      setIsTemplateMenuOpen(false);
                      setToast('Applied Sales & Invoicing Dashboard Template');
                    }}
                    className="flex items-start gap-2.5 p-2 rounded-lg text-left hover:bg-[var(--plx-card)] border border-transparent hover:border-[var(--prism-secondary)]/30 transition-colors cursor-pointer group"
                  >
                    <TrendingUp className="w-4 h-4 text-[var(--prism-secondary)] shrink-0 mt-0.5 group-hover:scale-110 transition-transform" />
                    <div>
                      <div className="text-xs font-semibold text-[var(--plx-text)]">
                        Sales & Revenue Overview
                      </div>
                      <div className="text-[10px] text-[var(--plx-text-muted)]">
                        Revenue KPI, monthly timeline trend, and categorical bar chart.
                      </div>
                    </div>
                  </button>

                  <button
                    onClick={() => {
                      applyPresetTemplate('apogee', tables[0]?.name);
                      setIsTemplateMenuOpen(false);
                      setToast('Applied Apogee Sprint & Task Health Template');
                    }}
                    className="flex items-start gap-2.5 p-2 rounded-lg text-left hover:bg-[var(--plx-card)] border border-transparent hover:border-[var(--prism-primary)]/30 transition-colors cursor-pointer group"
                  >
                    <Compass className="w-4 h-4 text-[var(--prism-primary)] shrink-0 mt-0.5 group-hover:scale-110 transition-transform" />
                    <div>
                      <div className="text-xs font-semibold text-[var(--plx-text)]">
                        Apogee Project & Sprint Health
                      </div>
                      <div className="text-[10px] text-[var(--plx-text-muted)]">
                        Task velocity, status distribution donut, and core backlog.
                      </div>
                    </div>
                  </button>

                  <button
                    onClick={() => {
                      applyPresetTemplate('expenses', tables[0]?.name);
                      setIsTemplateMenuOpen(false);
                      setToast('Applied Expense & Operations Template');
                    }}
                    className="flex items-start gap-2.5 p-2 rounded-lg text-left hover:bg-[var(--plx-card)] border border-transparent hover:border-[var(--prism-warning)]/30 transition-colors cursor-pointer group"
                  >
                    <PieChart className="w-4 h-4 text-[var(--prism-warning)] shrink-0 mt-0.5 group-hover:scale-110 transition-transform" />
                    <div>
                      <div className="text-xs font-semibold text-[var(--plx-text)]">
                        Expense & Operations Breakdown
                      </div>
                      <div className="text-[10px] text-[var(--plx-text-muted)]">
                        Department spend donut, monthly burn rate, and ledger grid.
                      </div>
                    </div>
                  </button>

                  <div className="my-1 border-t border-[var(--plx-border)]" />

                  <button
                    onClick={() => {
                      clearWidgets();
                      setIsTemplateMenuOpen(false);
                      setToast('Cleared all widgets for blank canvas');
                    }}
                    className="flex items-center gap-2 px-2 py-1.5 rounded-lg text-left hover:bg-[var(--plx-card)] text-[11px] text-[var(--plx-text-muted)] hover:text-[var(--plx-text)] transition-colors cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5 text-[var(--prism-warning)]" />
                    <span>Clear All (Blank Canvas)</span>
                  </button>
                </div>
              )}
            </div>

            {/* Add Widget Split Button */}
            <div className="relative flex items-center">
              <button
                onClick={handleAddWidget}
                title="Add custom visual chart widget"
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-l-lg bg-[var(--prism-primary)] text-[var(--plx-bg)] text-xs font-semibold hover:opacity-90 transition-opacity cursor-pointer shadow-sm"
              >
                <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
                <span className="font-display">Add Widget</span>
              </button>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  setIsAddWidgetMenuOpen((prev) => !prev);
                }}
                title="Choose Widget Type to Add"
                className="px-1.5 py-1.5 rounded-r-lg bg-[var(--prism-primary)]/90 hover:bg-[var(--prism-primary)] text-[var(--plx-bg)] text-xs font-semibold border-l border-black/20 transition-colors cursor-pointer"
              >
                <ChevronDown className="w-3.5 h-3.5" />
              </button>

              {isAddWidgetMenuOpen && (
                <div
                  ref={addWidgetMenuRef}
                  className="absolute right-0 top-full mt-2 w-56 p-1.5 rounded-xl bg-[var(--plx-surface)] border border-[var(--plx-border)] shadow-2xl z-50 flex flex-col gap-1 font-mono text-xs"
                >
                  <button
                    onClick={() => {
                      handleAddWidget();
                      setIsAddWidgetMenuOpen(false);
                    }}
                    className="flex items-center gap-2 p-2 rounded-lg hover:bg-[var(--plx-card)] text-left text-[var(--plx-text)] transition-colors cursor-pointer"
                  >
                    <BarChart2 className="w-4 h-4 text-[var(--prism-primary)] shrink-0" />
                    <div>
                      <div className="font-semibold text-xs">Visual Chart</div>
                      <div className="text-[10px] text-[var(--plx-text-muted)]">Bar, Line, Donut, KPI, Table</div>
                    </div>
                  </button>

                  <button
                    onClick={() => {
                      handleAddPivotMatrix();
                      setIsAddWidgetMenuOpen(false);
                    }}
                    className="flex items-center gap-2 p-2 rounded-lg hover:bg-[var(--plx-card)] text-left text-[var(--plx-text)] transition-colors cursor-pointer"
                  >
                    <Layers className="w-4 h-4 text-[var(--prism-primary)] shrink-0" />
                    <div>
                      <div className="font-semibold text-xs text-[var(--prism-primary)]">Pivot Matrix</div>
                      <div className="text-[10px] text-[var(--plx-text-muted)]">Row groups, column pivot & subtotals</div>
                    </div>
                  </button>

                  <button
                    onClick={() => {
                      handleAddDateSlicer();
                      setIsAddWidgetMenuOpen(false);
                    }}
                    className="flex items-center gap-2 p-2 rounded-lg hover:bg-[var(--plx-card)] text-left text-[var(--plx-text)] transition-colors cursor-pointer"
                  >
                    <Calendar className="w-4 h-4 text-[var(--prism-primary)] shrink-0" />
                    <div>
                      <div className="font-semibold text-xs text-[var(--prism-primary)]">Date Range Slicer</div>
                      <div className="text-[10px] text-[var(--plx-text-muted)]">Timeline range slider filter</div>
                    </div>
                  </button>

                  <button
                    onClick={() => {
                      handleAddCategorySlicer();
                      setIsAddWidgetMenuOpen(false);
                    }}
                    className="flex items-center gap-2 p-2 rounded-lg hover:bg-[var(--plx-card)] text-left text-[var(--plx-text)] transition-colors cursor-pointer"
                  >
                    <Filter className="w-4 h-4 text-[var(--prism-primary)] shrink-0" />
                    <div>
                      <div className="font-semibold text-xs text-[var(--prism-primary)]">Category Slicer</div>
                      <div className="text-[10px] text-[var(--plx-text-muted)]">Multi-select checkbox filter</div>
                    </div>
                  </button>
                </div>
              )}
            </div>
          </div>
        )}

        {/* .plx Project Management Menu */}
        <div ref={projectMenuRef} className="relative flex items-center">
          <button
            onClick={handleQuickSave}
            title={`Quick-Save Project as ${projectName}.plx (Ctrl+S / Cmd+S)`}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-l-lg bg-[var(--plx-card)] hover:bg-[var(--plx-surface)] text-[var(--plx-text)] border border-[var(--plx-border)] hover:border-[var(--prism-primary)]/60 text-xs font-medium transition-all group cursor-pointer"
          >
            <Save className="w-3.5 h-3.5 text-[var(--prism-primary)] transition-transform group-hover:scale-110" />
            <span className="hidden sm:inline font-display">Project</span>
          </button>
          <button
            onClick={(e) => {
              e.stopPropagation();
              setIsProjectMenuOpen((prev) => !prev);
            }}
            title="Project Options (.plx Save / Open / Reset)"
            className="px-1.5 py-1.5 rounded-r-lg bg-[var(--plx-card)] hover:bg-[var(--plx-surface)] text-[var(--plx-text)] border-y border-r border-[var(--plx-border)] hover:border-[var(--prism-primary)]/60 text-xs transition-colors cursor-pointer"
          >
            <ChevronDown className="w-3.5 h-3.5 text-[var(--plx-text-muted)]" />
          </button>

          {isProjectMenuOpen && (
            <div className="absolute right-0 top-full mt-2 w-64 p-2 rounded-xl bg-[var(--plx-surface)] border border-[var(--plx-border)] shadow-2xl z-50 flex flex-col gap-1 font-mono text-xs animate-in fade-in zoom-in-95 duration-100">
              <div className="px-2 py-1 text-[10px] uppercase text-[var(--plx-text-muted)] tracking-wider">
                Parallax Project (.plx)
              </div>

              <button
                onClick={() => {
                  handleQuickSave();
                  setIsProjectMenuOpen(false);
                }}
                className="flex items-center justify-between p-2 rounded-lg hover:bg-[var(--plx-card)] text-left text-[var(--plx-text)] transition-colors cursor-pointer group"
              >
                <div className="flex items-center gap-2">
                  <Save className="w-4 h-4 text-[var(--prism-primary)]" />
                  <div>
                    <div className="font-semibold text-xs text-[var(--plx-text)]">Save Project</div>
                    <div className="text-[10px] text-[var(--plx-text-muted)]">{projectName}.plx</div>
                  </div>
                </div>
                <span className="text-[10px] text-[var(--plx-text-muted)] opacity-60">Ctrl+S</span>
              </button>

              <button
                onClick={() => {
                  setIsProjectMenuOpen(false);
                  setIsSaveProjectModalOpen(true);
                }}
                className="flex items-center gap-2 p-2 rounded-lg hover:bg-[var(--plx-card)] text-left text-[var(--plx-text)] transition-colors cursor-pointer"
              >
                <FileCode className="w-4 h-4 text-[var(--prism-secondary)]" />
                <div>
                  <div className="font-semibold text-xs text-[var(--plx-text)]">Save Project As...</div>
                  <div className="text-[10px] text-[var(--plx-text-muted)]">Custom name & package preview</div>
                </div>
              </button>

              <button
                onClick={() => {
                  setIsProjectMenuOpen(false);
                  handleOpenProject();
                }}
                className="flex items-center gap-2 p-2 rounded-lg hover:bg-[var(--plx-card)] text-left text-[var(--plx-text)] transition-colors cursor-pointer"
              >
                <FolderOpen className="w-4 h-4 text-[var(--prism-primary)]" />
                <div>
                  <div className="font-semibold text-xs text-[var(--plx-text)]">Open Project (.plx)</div>
                  <div className="text-[10px] text-[var(--plx-text-muted)]">Load dashboard, models & data</div>
                </div>
              </button>

              <div className="my-1 border-t border-[var(--plx-border)]" />

              <button
                onClick={() => {
                  setIsProjectMenuOpen(false);
                  clearWidgets();
                  setToast('Cleared canvas for blank project.');
                }}
                className="flex items-center gap-2 p-2 rounded-lg hover:bg-[var(--plx-card)] text-left text-[var(--prism-warning)] transition-colors cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span className="text-xs">New Blank Project</span>
              </button>
            </div>
          )}
        </div>

        {/* Native File Open Button */}
        <button
          onClick={handleOpenFile}
          title="Open Data File (.xlsx, .csv, .apogee, .parquet, .json)"
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[var(--plx-card)] hover:bg-[var(--plx-surface)] text-[var(--plx-text)] border border-[var(--plx-border)] hover:border-[var(--prism-primary)]/60 text-xs font-medium transition-all duration-150 group cursor-pointer"
        >
          <FolderOpen className="w-3.5 h-3.5 text-[var(--prism-primary)] transition-transform group-hover:scale-110" />
          <span className="hidden sm:inline font-display">Open Data</span>
        </button>

        {/* Metric Vault Button */}
        <button
          onClick={() => setDrawerOpen(!isDrawerOpen)}
          title="Toggle The Vault (Metric & Measure Catalog)"
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-medium transition-all duration-150 group cursor-pointer ${
            isDrawerOpen
              ? 'bg-[var(--prism-primary)]/20 border-[var(--prism-primary)] text-[var(--prism-primary)] shadow-[0_0_12px_rgba(56,189,248,0.25)]'
              : 'bg-[var(--plx-card)] hover:bg-[var(--plx-surface)] text-[var(--plx-text)] border-[var(--plx-border)] hover:border-[var(--prism-primary)]/60'
          }`}
        >
          <Calculator className={`w-3.5 h-3.5 transition-transform group-hover:scale-110 ${isDrawerOpen ? 'text-[var(--prism-primary)]' : 'text-[var(--prism-primary)]'}`} />
          <span className="hidden sm:inline font-display">The Vault</span>
          <span className="text-[10px] font-mono px-1.5 py-0.2 rounded bg-[var(--plx-surface)] border border-[var(--plx-border)] text-[var(--prism-primary)] font-bold">
            {Object.keys(measures).length}
          </span>
        </button>

        {/* Executive Deliverable Export Button */}
        <button
          onClick={handleExport}
          title="Export Executive Deliverable (PDF, High-Res PNG, Excel)"
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[var(--plx-card)] hover:bg-[var(--plx-surface)] text-[var(--plx-text)] border border-[var(--plx-border)] hover:border-[var(--prism-primary)]/60 text-xs font-medium transition-all duration-150 group cursor-pointer"
        >
          <Download className="w-3.5 h-3.5 text-[var(--plx-text-muted)] group-hover:text-[var(--prism-primary)] transition-colors" />
          <span className="hidden sm:inline font-display">Export</span>
        </button>

        {/* Quick-Access Theme Studio Button */}
        <button
          onClick={openThemeStudio}
          title="Open Theme Studio & Palette Inspector"
          className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[var(--plx-card)] hover:bg-[var(--plx-surface)] text-[var(--plx-text)] border border-[var(--plx-border)] hover:border-[var(--prism-primary)]/60 text-xs font-medium transition-all duration-150 group relative overflow-hidden cursor-pointer"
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

      {/* Save Project Modal */}
      <SaveProjectModal
        isOpen={isSaveProjectModalOpen}
        onClose={() => setIsSaveProjectModalOpen(false)}
        defaultName={projectName}
        onSaved={(name) => setProjectName(name)}
      />

      {/* Export Report Modal */}
      <ExportReportModal
        isOpen={isExportModalOpen}
        onClose={() => setIsExportModalOpen(false)}
        defaultProjectName={projectName}
      />
    </header>
  );
};
