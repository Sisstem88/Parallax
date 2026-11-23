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
  Sliders,
  Bot,
  FileText,
  AlertTriangle,
  Bookmark,
} from 'lucide-react';
import { useWorkspaceStore, WorkspaceId } from '../store/workspaceStore';
import { useThemeStore } from '../store/themeStore';
import { useMeasureStore } from '../store/measureStore';
import { useCatalogStore } from '../store/catalogStore';
import { useCanvasStore } from '../store/canvasStore';
import { useBrandKitStore } from '../store/brandKitStore';
import { useMcpStore } from '../services/mcpBridge';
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
  const { measures, setDrawerOpen } = useMeasureStore();
  const { isConnected: isMcpConnected, setModalOpen: setMcpModalOpen } = useMcpStore();
  const { registerUploadedFile, tables } = useCatalogStore();
  const {
    applyPresetTemplate,
    generateDashboardForTable,
    clearWidgets,
    addWidget,
    widgets,
  } = useCanvasStore();
  const { brandKit, isDrawerOpen: isBrandKitDrawerOpen, setDrawerOpen: setBrandKitDrawerOpen } = useBrandKitStore();

  const [isSyncingApogee, setIsSyncingApogee] = useState(false);
  const [isAddWidgetMenuOpen, setIsAddWidgetMenuOpen] = useState(false);
  const [isInsertMenuOpen, setIsInsertMenuOpen] = useState(false);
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

  const addWidgetMenuRef = useRef<HTMLDivElement>(null);
  const insertMenuRef = useRef<HTMLDivElement>(null);
  const projectMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (addWidgetMenuRef.current && !addWidgetMenuRef.current.contains(e.target as Node)) {
        setIsAddWidgetMenuOpen(false);
      }
      if (insertMenuRef.current && !insertMenuRef.current.contains(e.target as Node)) {
        setIsInsertMenuOpen(false);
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
    setActiveWorkspace('lens');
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
    setActiveWorkspace('lens');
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
    setActiveWorkspace('lens');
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

  const handleAddParameterSlider = () => {
    setActiveWorkspace('lens');
    addWidget({
      title: 'Growth Multiplier',
      width: 340,
      height: 200,
      config: {
        chartType: 'slider_parameter',
        table: tables[0]?.name || 'fact_tasks',
        paramName: 'growth_rate',
        paramMin: 0.5,
        paramMax: 2.5,
        paramStep: 0.05,
        paramDefault: 1.0,
        paramUnit: 'x',
      },
    });
    setToast('Added 60 FPS What-If Parameter Slider: {{growth_rate}}');
  };

  const handleAddPivotMatrix = () => {
    setActiveWorkspace('lens');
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

  // Helper to add editorial widgets in Studio mode
  const getNextStudioPosition = () => {
    const offset = (widgets.length % 5) * 40;
    return {
      x: 80 + offset,
      y: 60 + offset,
    };
  };

  const handleAddTextBox = () => {
    setActiveWorkspace('studio');
    const id = `text-${Date.now().toString().slice(-4)}`;
    const { x, y } = getNextStudioPosition();
    addWidget({
      id,
      title: 'Executive Summary',
      x,
      y,
      width: 500,
      height: 175,
      config: {
        chartType: 'annotation_text',
        table: '',
        textContent: `## Executive Summary & Findings\n• Operational velocity expanded 24% following the rollout of core optimizations.\n• Resource allocation remains disciplined with minimal variance against baseline benchmarks.\n• Strategic recommendation: Maintain current trajectory for upcoming reporting periods.`,
        fontSize: 'base',
        textAlignment: 'left',
      },
    });
    setToast('Added Narrative Text Box to Studio canvas');
  };

  const handleAddCallout = () => {
    setActiveWorkspace('studio');
    const id = `callout-${Date.now().toString().slice(-4)}`;
    const { x, y } = getNextStudioPosition();
    addWidget({
      id,
      title: 'Attention Required',
      x,
      y,
      width: 380,
      height: 125,
      config: {
        chartType: 'annotation_callout',
        table: '',
        calloutType: 'warning',
        textContent:
          'Cadence variance detected in cluster secondary workflows. Immediate telemetry review recommended.',
      },
    });
    setToast('Added Callout Card to Studio canvas');
  };

  const handleAddDivider = () => {
    setActiveWorkspace('studio');
    const id = `divider-${Date.now().toString().slice(-4)}`;
    const { x, y } = getNextStudioPosition();
    addWidget({
      id,
      title: '01. Executive Overview & Metrics',
      x,
      y,
      width: 840,
      height: 90,
      config: {
        chartType: 'annotation_divider',
        table: '',
        dividerTitle: '01. Executive Overview & Metrics',
        dividerSubtitle:
          'Strategic telemetry and operational KPI performance across reporting periods',
      },
    });
    setToast('Added Section Divider banner to Studio canvas');
  };

  const tabs: { id: WorkspaceId; label: string; icon: React.FC<{ className?: string }> }[] = [
    { id: 'forge', label: 'Forge', icon: Database },
    { id: 'constellation', label: 'Constellation', icon: GitFork },
    { id: 'lens', label: 'Lens', icon: LayoutDashboard },
    { id: 'studio', label: 'Studio', icon: Palette },
  ];

  return (
    <header className="h-14 border-b border-[var(--plx-border)] bg-[var(--plx-surface)] px-4 flex items-center justify-between select-none relative z-30 transition-colors duration-200">
      {/* Left: Brand Identity */}
      <div
        className="flex items-center gap-2.5 select-none cursor-default shrink-0 z-10"
        title={
          engineStats?.is64Bit
            ? `Parallax • Native 64-bit DuckDB Rust Engine (${engineStats.threads ?? 4} threads, RAM Limit: ${engineStats.memoryLimit ?? 'Host RAM'})`
            : `Parallax • In-Process DuckDB-WASM OLAP Engine (100% Offline)`
        }
      >
        <div className="w-8 h-8 rounded-lg bg-[var(--plx-card)] border border-[var(--plx-border)] shadow-inner flex items-center justify-center shrink-0">
          <PrismLogo size={20} />
        </div>
        <span className="font-display font-bold tracking-wider text-base text-[var(--plx-text)] leading-none">
          PARALLAX
        </span>
      </div>

      {/* Center: Segmented Tab Switcher (Rock-Solid Dead-Center Anchor) */}
      <div className="absolute left-1/2 -translate-x-1/2 top-1/2 -translate-y-1/2 flex items-center p-0.5 sm:p-1 rounded-xl bg-[var(--plx-bg)]/80 border border-[var(--plx-border)] shadow-inner z-10 pointer-events-auto">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeWorkspace === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveWorkspace(tab.id)}
              className={`flex items-center gap-1.5 px-2.5 sm:px-3 py-1 sm:py-1.5 rounded-lg text-xs font-medium transition-all duration-150 cursor-pointer ${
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
              <span
                className={`w-1.5 h-1.5 rounded-full bg-[var(--prism-primary)] transition-opacity duration-150 ${
                  isActive ? 'opacity-100 animate-pulse' : 'opacity-0 pointer-events-none'
                }`}
              />
            </button>
          );
        })}
      </div>

      {/* Right: Utility Cluster */}
      <div className="flex items-center gap-1.5 ml-auto z-10">
        {/* Workspace-Specific Authoring Controls: Lens Only */}
        {activeWorkspace === 'lens' && (
          <div ref={addWidgetMenuRef} className="relative animate-in fade-in duration-150">
            <button
              onClick={() => setIsAddWidgetMenuOpen((prev) => !prev)}
              title="Add Visuals or Load Dashboard Starter Templates"
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer shadow-sm ${
                isAddWidgetMenuOpen
                  ? 'bg-[var(--prism-primary)] text-[var(--plx-bg)] shadow-[0_0_12px_rgba(56,189,248,0.35)]'
                  : 'bg-[var(--prism-primary)] text-[var(--plx-bg)] hover:opacity-90'
              }`}
            >
              <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
              <span className="font-display">Add Widget</span>
              <ChevronDown className={`w-3.5 h-3.5 opacity-80 transition-transform duration-150 ${isAddWidgetMenuOpen ? 'rotate-180' : ''}`} />
            </button>

            {isAddWidgetMenuOpen && (
              <div className="absolute right-0 top-full mt-2 w-72 p-2 rounded-xl bg-[var(--plx-surface)] border border-[var(--plx-border)] shadow-2xl z-50 flex flex-col gap-1 font-mono text-xs animate-in fade-in zoom-in-95 duration-100">
                {/* Section: Visual Widgets */}
                <div className="px-2 py-1 text-[10px] uppercase font-bold text-[var(--plx-text-muted)] tracking-wider flex items-center justify-between">
                  <span>Visual Widgets</span>
                  <span className="text-[9px] font-normal text-[var(--prism-primary)]">Interactive</span>
                </div>

                <button
                  onClick={() => {
                    handleAddWidget();
                    setIsAddWidgetMenuOpen(false);
                  }}
                  className="flex items-center gap-2.5 p-2 rounded-lg hover:bg-[var(--plx-card)] text-left text-[var(--plx-text)] transition-colors cursor-pointer group"
                >
                  <BarChart2 className="w-4 h-4 text-[var(--prism-primary)] shrink-0 group-hover:scale-110 transition-transform" />
                  <div>
                    <div className="font-semibold text-xs text-[var(--plx-text)]">Visual Chart</div>
                    <div className="text-[10px] text-[var(--plx-text-muted)]">Bar, Line, Donut, KPI, Table</div>
                  </div>
                </button>

                <button
                  onClick={() => {
                    handleAddPivotMatrix();
                    setIsAddWidgetMenuOpen(false);
                  }}
                  className="flex items-center gap-2.5 p-2 rounded-lg hover:bg-[var(--plx-card)] text-left text-[var(--plx-text)] transition-colors cursor-pointer group"
                >
                  <Layers className="w-4 h-4 text-[var(--prism-primary)] shrink-0 group-hover:scale-110 transition-transform" />
                  <div>
                    <div className="font-semibold text-xs text-[var(--plx-text)]">Pivot Matrix</div>
                    <div className="text-[10px] text-[var(--plx-text-muted)]">Row groups, column pivot & subtotals</div>
                  </div>
                </button>

                <button
                  onClick={() => {
                    handleAddDateSlicer();
                    setIsAddWidgetMenuOpen(false);
                  }}
                  className="flex items-center gap-2.5 p-2 rounded-lg hover:bg-[var(--plx-card)] text-left text-[var(--plx-text)] transition-colors cursor-pointer group"
                >
                  <Calendar className="w-4 h-4 text-[var(--prism-primary)] shrink-0 group-hover:scale-110 transition-transform" />
                  <div>
                    <div className="font-semibold text-xs text-[var(--plx-text)]">Date Range Slicer</div>
                    <div className="text-[10px] text-[var(--plx-text-muted)]">Timeline range slider filter</div>
                  </div>
                </button>

                <button
                  onClick={() => {
                    handleAddCategorySlicer();
                    setIsAddWidgetMenuOpen(false);
                  }}
                  className="flex items-center gap-2.5 p-2 rounded-lg hover:bg-[var(--plx-card)] text-left text-[var(--plx-text)] transition-colors cursor-pointer group"
                >
                  <Filter className="w-4 h-4 text-[var(--prism-primary)] shrink-0 group-hover:scale-110 transition-transform" />
                  <div>
                    <div className="font-semibold text-xs text-[var(--plx-text)]">Category Slicer</div>
                    <div className="text-[10px] text-[var(--plx-text-muted)]">Multi-select checkbox filter</div>
                  </div>
                </button>

                <button
                  onClick={() => {
                    handleAddParameterSlider();
                    setIsAddWidgetMenuOpen(false);
                  }}
                  className="flex items-center gap-2.5 p-2 rounded-lg hover:bg-[var(--plx-card)] text-left text-[var(--plx-text)] transition-colors cursor-pointer group"
                >
                  <Sliders className="w-4 h-4 text-[var(--prism-warning)] shrink-0 group-hover:scale-110 transition-transform" />
                  <div>
                    <div className="font-semibold text-xs text-[var(--plx-text)] flex items-center gap-1.5">
                      <span>Parameter Slider</span>
                      <span className="text-[9px] px-1 rounded bg-[var(--prism-warning)]/15 text-[var(--prism-warning)] font-mono">60 FPS</span>
                    </div>
                    <div className="text-[10px] text-[var(--plx-text-muted)]">What-If dynamic query multiplier</div>
                  </div>
                </button>

                <div className="my-1 border-t border-[var(--plx-border)]/50" />

                {/* Section: Dashboard Templates */}
                <div className="px-2 py-1 text-[10px] uppercase font-bold text-[var(--plx-text-muted)] tracking-wider flex items-center justify-between">
                  <span>Starter Templates</span>
                  <Sparkles className="w-3 h-3 text-[var(--prism-secondary)]" />
                </div>

                {/* Showcase Dashboard (Lens Default) */}
                <button
                  onClick={() => {
                    applyPresetTemplate('apogee');
                    setIsAddWidgetMenuOpen(false);
                    setToast('Loaded Showcase Dashboard (Mission Velocity, Orbital Radar, Throughput & Task Stream)');
                  }}
                  className="flex items-start gap-2.5 p-2 rounded-lg text-left hover:bg-[var(--plx-card)] border border-[var(--prism-primary)]/40 bg-[var(--prism-primary)]/10 transition-colors cursor-pointer group"
                >
                  <Compass className="w-4 h-4 text-[var(--prism-primary)] shrink-0 mt-0.5 group-hover:scale-110 transition-transform" />
                  <div>
                    <div className="text-xs font-semibold text-[var(--prism-primary)]">
                      Showcase Dashboard (Lens)
                    </div>
                    <div className="text-[10px] text-[var(--plx-text-muted)]">
                      Mission Velocity, Orbital Radar, Throughput & Task Stream
                    </div>
                  </div>
                </button>

                {tables.length > 0 && (
                  <button
                    onClick={() => {
                      generateDashboardForTable(tables[0]);
                      setIsAddWidgetMenuOpen(false);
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
                        Detects metrics, dates & dims
                      </div>
                    </div>
                  </button>
                )}

                <button
                  onClick={() => {
                    applyPresetTemplate('sales', tables[0]?.name);
                    setIsAddWidgetMenuOpen(false);
                    setToast('Applied Sales & Revenue Overview Template');
                  }}
                  className="flex items-start gap-2.5 p-2 rounded-lg text-left hover:bg-[var(--plx-card)] transition-colors cursor-pointer group"
                >
                  <TrendingUp className="w-4 h-4 text-[var(--prism-secondary)] shrink-0 mt-0.5 group-hover:scale-110 transition-transform" />
                  <div>
                    <div className="text-xs font-semibold text-[var(--plx-text)]">Sales & Revenue Overview</div>
                    <div className="text-[10px] text-[var(--plx-text-muted)]">Revenue KPI, timeline & bar chart</div>
                  </div>
                </button>

                <button
                  onClick={() => {
                    applyPresetTemplate('apogee', tables[0]?.name);
                    setIsAddWidgetMenuOpen(false);
                    setToast('Applied Apogee Sprint & Project Health Template');
                  }}
                  className="flex items-start gap-2.5 p-2 rounded-lg text-left hover:bg-[var(--plx-card)] transition-colors cursor-pointer group"
                >
                  <Compass className="w-4 h-4 text-[var(--prism-primary)] shrink-0 mt-0.5 group-hover:scale-110 transition-transform" />
                  <div>
                    <div className="text-xs font-semibold text-[var(--plx-text)]">Sprint & Task Health</div>
                    <div className="text-[10px] text-[var(--plx-text-muted)]">Velocity, status donut & backlog</div>
                  </div>
                </button>

                <button
                  onClick={() => {
                    applyPresetTemplate('expenses', tables[0]?.name);
                    setIsAddWidgetMenuOpen(false);
                    setToast('Applied Expense & Operations Breakdown Template');
                  }}
                  className="flex items-start gap-2.5 p-2 rounded-lg text-left hover:bg-[var(--plx-card)] transition-colors cursor-pointer group"
                >
                  <PieChart className="w-4 h-4 text-[var(--prism-warning)] shrink-0 mt-0.5 group-hover:scale-110 transition-transform" />
                  <div>
                    <div className="text-xs font-semibold text-[var(--plx-text)]">Expense & Operations</div>
                    <div className="text-[10px] text-[var(--plx-text-muted)]">Department spend donut & ledger</div>
                  </div>
                </button>

                <div className="my-1 border-t border-[var(--plx-border)]/50" />

                <button
                  onClick={() => {
                    clearWidgets();
                    setIsAddWidgetMenuOpen(false);
                    setToast('Cleared all widgets for blank canvas');
                  }}
                  className="flex items-center gap-2 px-2 py-1.5 rounded-lg text-left hover:bg-[var(--plx-card)] text-[11px] text-[var(--prism-warning)] transition-colors cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                  <span>Clear Canvas (Blank)</span>
                </button>
              </div>
            )}
          </div>
        )}

        {/* Workspace-Specific Authoring Controls: Studio Only */}
        {activeWorkspace === 'studio' && (
          <div className="flex items-center gap-2 animate-in fade-in duration-150">
            {/* 1. Insert Editorial Dropdown */}
            <div ref={insertMenuRef} className="relative">
              <button
                onClick={() => setIsInsertMenuOpen((prev) => !prev)}
                title="Insert Editorial Cards (Text Box, Callout, Section Divider)"
                className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer shadow-sm ${
                  isInsertMenuOpen
                    ? 'bg-[var(--prism-primary)] text-[var(--plx-bg)] shadow-[0_0_12px_rgba(56,189,248,0.35)]'
                    : 'bg-[var(--prism-primary)] text-[var(--plx-bg)] hover:opacity-90'
                }`}
              >
                <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
                <span className="font-display">Insert</span>
                <ChevronDown className={`w-3.5 h-3.5 opacity-80 transition-transform duration-150 ${isInsertMenuOpen ? 'rotate-180' : ''}`} />
              </button>

              {isInsertMenuOpen && (
                <div className="absolute right-0 top-full mt-2 w-72 p-2 rounded-xl bg-[var(--plx-surface)] border border-[var(--plx-border)] shadow-2xl z-50 flex flex-col gap-1 font-mono text-xs animate-in fade-in zoom-in-95 duration-100">
                  <div className="px-2 py-1 text-[10px] uppercase font-bold text-[var(--plx-text-muted)] tracking-wider flex items-center justify-between">
                    <span>Editorial Cards</span>
                    <span className="text-[9px] font-normal text-[var(--prism-primary)]">Presentations</span>
                  </div>

                  {/* Text Box */}
                  <button
                    onClick={() => {
                      handleAddTextBox();
                      setIsInsertMenuOpen(false);
                    }}
                    className="flex items-start gap-2.5 p-2 rounded-lg text-left hover:bg-[var(--plx-card)] border border-transparent hover:border-[var(--prism-primary)]/30 transition-colors cursor-pointer group"
                  >
                    <FileText className="w-4 h-4 text-[var(--prism-primary)] shrink-0 mt-0.5 group-hover:scale-110 transition-transform" />
                    <div>
                      <div className="text-xs font-semibold text-[var(--plx-text)]">Narrative Text Box</div>
                      <div className="text-[10px] text-[var(--plx-text-muted)]">Executive findings, markdown & bullet points</div>
                    </div>
                  </button>

                  {/* Callout Card */}
                  <button
                    onClick={() => {
                      handleAddCallout();
                      setIsInsertMenuOpen(false);
                    }}
                    className="flex items-start gap-2.5 p-2 rounded-lg text-left hover:bg-[var(--plx-card)] border border-transparent hover:border-[var(--prism-warning)]/30 transition-colors cursor-pointer group"
                  >
                    <AlertTriangle className="w-4 h-4 text-[var(--prism-warning)] shrink-0 mt-0.5 group-hover:scale-110 transition-transform" />
                    <div>
                      <div className="text-xs font-semibold text-[var(--plx-text)]">Callout Card</div>
                      <div className="text-[10px] text-[var(--plx-text-muted)]">Attention alerts, key takeaways & risks</div>
                    </div>
                  </button>

                  {/* Section Divider */}
                  <button
                    onClick={() => {
                      handleAddDivider();
                      setIsInsertMenuOpen(false);
                    }}
                    className="flex items-start gap-2.5 p-2 rounded-lg text-left hover:bg-[var(--plx-card)] border border-transparent hover:border-[var(--prism-secondary)]/30 transition-colors cursor-pointer group"
                  >
                    <Bookmark className="w-4 h-4 text-[var(--prism-secondary)] shrink-0 mt-0.5 group-hover:scale-110 transition-transform" />
                    <div>
                      <div className="text-xs font-semibold text-[var(--plx-text)]">Section Divider</div>
                      <div className="text-[10px] text-[var(--plx-text-muted)]">Chapter breaks & strategic titles</div>
                    </div>
                  </button>
                </div>
              )}
            </div>

            {/* 2. Brand Kit Trigger */}
            <button
              onClick={() => setBrandKitDrawerOpen(true)}
              title="Configure Corporate Logo, Palettes & White-Labeling"
              className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-medium transition-all cursor-pointer ${
                isBrandKitDrawerOpen
                  ? 'bg-[var(--prism-primary)]/15 border-[var(--prism-primary)] text-[var(--prism-primary)] shadow-sm'
                  : 'bg-[var(--plx-card)] hover:bg-[var(--plx-surface)] text-[var(--plx-text)] border-[var(--plx-border)] hover:border-[var(--prism-primary)]/50'
              }`}
            >
              <Palette className="w-3.5 h-3.5 text-[var(--prism-primary)]" />
              <span className="font-display hidden 2xl:inline">Brand Kit</span>
              <div className="flex items-center -space-x-1 ml-0.5">
                <span
                  className="w-2 h-2 rounded-full border border-black/40 shadow-xs"
                  style={{ backgroundColor: brandKit.primaryColor || '#38bdf8' }}
                />
                <span
                  className="w-2 h-2 rounded-full border border-black/40 shadow-xs"
                  style={{ backgroundColor: brandKit.accentColor || '#818cf8' }}
                />
              </div>
            </button>

            {/* 3. Export Deliverable Trigger */}
            <button
              onClick={() => setIsExportModalOpen(true)}
              title="Export Branded Standalone Living HTML, PDF, PNG, or Excel"
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[var(--plx-card)] hover:bg-[var(--plx-surface)] border border-[var(--prism-primary)]/40 hover:border-[var(--prism-primary)] text-[var(--prism-primary)] text-xs font-semibold shadow-xs hover:shadow-sm active:scale-95 transition-all cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span className="font-display hidden 2xl:inline">Export</span>
            </button>
          </div>
        )}

        {/* AI MCP Bridge Status Pill */}
        <button
          onClick={() => setMcpModalOpen(true)}
          className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-mono transition-all cursor-pointer ${
            isMcpConnected
              ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400 hover:bg-emerald-500/20 shadow-[0_0_10px_rgba(16,185,129,0.15)]'
              : 'bg-[var(--plx-card)] border-[var(--plx-border)] text-[var(--plx-text-muted)] hover:text-[var(--plx-text)] hover:border-[var(--plx-border-hover)]'
          }`}
          title="Parallax AI Bridge (MCP) - Connect Claude, Antigravity, or Cursor to control Parallax"
        >
          <Bot className={`w-3.5 h-3.5 shrink-0 ${isMcpConnected ? 'text-emerald-400' : 'text-[var(--prism-primary)]'}`} />
          <span className="hidden sm:inline font-sans text-xs font-medium">AI Bridge</span>
          <span
            className={`w-1.5 h-1.5 rounded-full ${
              isMcpConnected ? 'bg-emerald-400 animate-pulse' : 'bg-zinc-500'
            }`}
          />
        </button>

        {/* Unified Project & Workspace Menu (Consolidates Project, Open Data, Vault, Export, Theme) */}
        <div ref={projectMenuRef} className="relative">
          <button
            onClick={() => setIsProjectMenuOpen((prev) => !prev)}
            title="Project & Workspace Menu (.plx, Data, Export, Vault, Theme)"
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-medium transition-all cursor-pointer ${
              isProjectMenuOpen
                ? 'bg-[var(--prism-primary)]/15 border-[var(--prism-primary)] text-[var(--prism-primary)] shadow-[0_0_12px_rgba(56,189,248,0.2)]'
                : 'bg-[var(--plx-card)] hover:bg-[var(--plx-surface)] text-[var(--plx-text)] border-[var(--plx-border)] hover:border-[var(--prism-primary)]/60'
            }`}
          >
            <Save className="w-3.5 h-3.5 text-[var(--prism-primary)]" />
            <span className="font-display">Project</span>
            <ChevronDown className={`w-3.5 h-3.5 text-[var(--plx-text-muted)] transition-transform duration-150 ${isProjectMenuOpen ? 'rotate-180' : ''}`} />
          </button>

          {isProjectMenuOpen && (
            <div className="absolute right-0 top-full mt-2 w-72 p-2 rounded-xl bg-[var(--plx-surface)] border border-[var(--plx-border)] shadow-2xl z-50 flex flex-col gap-1 font-mono text-xs animate-in fade-in zoom-in-95 duration-100">
              {/* Header: Project Name */}
              <div className="px-2 py-1 text-[10px] uppercase font-bold text-[var(--plx-text-muted)] tracking-wider flex items-center justify-between">
                <span>Parallax Project</span>
                <span className="text-[9px] font-normal text-[var(--prism-primary)]">{projectName}.plx</span>
              </div>

              {/* Quick Save */}
              <button
                onClick={() => {
                  handleQuickSave();
                  setIsProjectMenuOpen(false);
                }}
                className="flex items-center justify-between p-2 rounded-lg hover:bg-[var(--plx-card)] text-left text-[var(--plx-text)] transition-colors cursor-pointer group"
              >
                <div className="flex items-center gap-2">
                  <Save className="w-4 h-4 text-[var(--prism-primary)] shrink-0 group-hover:scale-110 transition-transform" />
                  <div>
                    <div className="font-semibold text-xs text-[var(--plx-text)]">Save Project</div>
                    <div className="text-[10px] text-[var(--plx-text-muted)]">Save {projectName}.plx</div>
                  </div>
                </div>
                <span className="text-[10px] text-[var(--plx-text-muted)] opacity-60">Ctrl+S</span>
              </button>

              {/* Save Project As */}
              <button
                onClick={() => {
                  setIsProjectMenuOpen(false);
                  setIsSaveProjectModalOpen(true);
                }}
                className="flex items-center gap-2 p-2 rounded-lg hover:bg-[var(--plx-card)] text-left text-[var(--plx-text)] transition-colors cursor-pointer group"
              >
                <FileCode className="w-4 h-4 text-[var(--prism-secondary)] shrink-0 group-hover:scale-110 transition-transform" />
                <div>
                  <div className="font-semibold text-xs text-[var(--plx-text)]">Save Project As...</div>
                  <div className="text-[10px] text-[var(--plx-text-muted)]">Custom name & package preview</div>
                </div>
              </button>

              {/* Open Project */}
              <button
                onClick={() => {
                  setIsProjectMenuOpen(false);
                  handleOpenProject();
                }}
                className="flex items-center gap-2 p-2 rounded-lg hover:bg-[var(--plx-card)] text-left text-[var(--plx-text)] transition-colors cursor-pointer group"
              >
                <FolderOpen className="w-4 h-4 text-[var(--prism-primary)] shrink-0 group-hover:scale-110 transition-transform" />
                <div>
                  <div className="font-semibold text-xs text-[var(--plx-text)]">Open Project (.plx)</div>
                  <div className="text-[10px] text-[var(--plx-text-muted)]">Load dashboard, models & data</div>
                </div>
              </button>

              <div className="my-1 border-t border-[var(--plx-border)]/50" />

              {/* Section: Data & Deliverables */}
              <div className="px-2 py-1 text-[10px] uppercase font-bold text-[var(--plx-text-muted)] tracking-wider">
                Data & Deliverables
              </div>

              {/* Open Data File */}
              <button
                onClick={() => {
                  setIsProjectMenuOpen(false);
                  handleOpenFile();
                }}
                className="flex items-center gap-2 p-2 rounded-lg hover:bg-[var(--plx-card)] text-left text-[var(--plx-text)] transition-colors cursor-pointer group"
              >
                <FolderOpen className="w-4 h-4 text-[var(--prism-primary)] shrink-0 group-hover:scale-110 transition-transform" />
                <div>
                  <div className="font-semibold text-xs text-[var(--plx-text)]">Open Data File...</div>
                  <div className="text-[10px] text-[var(--plx-text-muted)]">.csv, .parquet, .xlsx, .sqlite</div>
                </div>
              </button>

              {/* Sync Apogee Workspace */}
              <button
                onClick={() => {
                  setIsProjectMenuOpen(false);
                  handleSyncApogee();
                }}
                disabled={isSyncingApogee}
                className="flex items-center gap-2 p-2 rounded-lg hover:bg-[var(--plx-card)] text-left text-[var(--plx-text)] transition-colors cursor-pointer group"
              >
                <Compass className={`w-4 h-4 text-[var(--prism-primary)] shrink-0 group-hover:scale-110 transition-transform ${isSyncingApogee ? 'animate-spin' : ''}`} />
                <div>
                  <div className="font-semibold text-xs text-[var(--plx-text)]">Sync Apogee Workspace...</div>
                  <div className="text-[10px] text-[var(--plx-text-muted)]">Direct import .apogee workspace</div>
                </div>
              </button>

              {/* Export Deliverable */}
              <button
                onClick={() => {
                  setIsProjectMenuOpen(false);
                  handleExport();
                }}
                className="flex items-center gap-2 p-2 rounded-lg hover:bg-[var(--plx-card)] text-left text-[var(--plx-text)] transition-colors cursor-pointer group"
              >
                <Download className="w-4 h-4 text-[var(--prism-secondary)] shrink-0 group-hover:scale-110 transition-transform" />
                <div>
                  <div className="font-semibold text-xs text-[var(--plx-text)]">Export Deliverable...</div>
                  <div className="text-[10px] text-[var(--plx-text-muted)]">PDF, Excel, Standalone HTML, PNG</div>
                </div>
              </button>

              <div className="my-1 border-t border-[var(--plx-border)]/50" />

              {/* Section: Workspace Tools */}
              <div className="px-2 py-1 text-[10px] uppercase font-bold text-[var(--plx-text-muted)] tracking-wider">
                Workspace Tools
              </div>

              {/* Vault */}
              <button
                onClick={() => {
                  setIsProjectMenuOpen(false);
                  setDrawerOpen(true);
                }}
                className="flex items-center justify-between p-2 rounded-lg hover:bg-[var(--plx-card)] text-left text-[var(--plx-text)] transition-colors cursor-pointer group"
              >
                <div className="flex items-center gap-2">
                  <Calculator className="w-4 h-4 text-[var(--prism-primary)] shrink-0 group-hover:scale-110 transition-transform" />
                  <div>
                    <div className="font-semibold text-xs text-[var(--plx-text)]">Vault</div>
                    <div className="text-[10px] text-[var(--plx-text-muted)]">Metric & measure catalog</div>
                  </div>
                </div>
                <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-[var(--plx-surface)] border border-[var(--plx-border)] text-[var(--prism-primary)] font-bold">
                  {Object.keys(measures).length}
                </span>
              </button>

              {/* Theme Studio */}
              <button
                onClick={() => {
                  setIsProjectMenuOpen(false);
                  openThemeStudio();
                }}
                className="flex items-center justify-between p-2 rounded-lg hover:bg-[var(--plx-card)] text-left text-[var(--plx-text)] transition-colors cursor-pointer group"
              >
                <div className="flex items-center gap-2">
                  <Palette className="w-4 h-4 text-[var(--prism-secondary)] shrink-0 group-hover:scale-110 transition-transform" />
                  <div>
                    <div className="font-semibold text-xs text-[var(--plx-text)]">Theme Studio</div>
                    <div className="text-[10px] text-[var(--plx-text-muted)]">Color palettes & styling</div>
                  </div>
                </div>
                <span
                  className="w-3 h-3 rounded-full border border-white/20 shadow-sm"
                  style={{ backgroundColor: activeTokens['--prism-primary'] || activeTokens['--plx-accent'] }}
                />
              </button>

              {/* Connect to AI (MCP) */}
              <button
                onClick={() => {
                  setIsProjectMenuOpen(false);
                  setMcpModalOpen(true);
                }}
                className="flex items-center justify-between p-2 rounded-lg hover:bg-[var(--plx-card)] text-left text-[var(--plx-text)] transition-colors cursor-pointer group"
              >
                <div className="flex items-center gap-2">
                  <Bot className="w-4 h-4 text-[var(--prism-primary)] shrink-0 group-hover:scale-110 transition-transform" />
                  <div>
                    <div className="font-semibold text-xs text-[var(--plx-text)]">Connect to AI (MCP)</div>
                    <div className="text-[10px] text-[var(--plx-text-muted)]">Claude, Antigravity, Cursor bridge</div>
                  </div>
                </div>
                <span
                  className={`text-[9px] font-mono px-1.5 py-0.5 rounded border uppercase font-bold ${
                    isMcpConnected
                      ? 'bg-emerald-500/20 border-emerald-500/30 text-emerald-400'
                      : 'bg-[var(--plx-surface)] border-[var(--plx-border)] text-[var(--plx-text-muted)]'
                  }`}
                >
                  {isMcpConnected ? 'Live' : 'Setup'}
                </span>
              </button>

              <div className="my-1 border-t border-[var(--plx-border)]/50" />

              {/* New Blank Project */}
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

              <div className="my-1 border-t border-[var(--plx-border)]/50" />

              {/* Engine Architecture & Offline Status Telemetry */}
              <div
                data-testid={engineStats?.is64Bit ? 'engine-badge-native' : 'engine-badge-wasm'}
                className="px-2.5 py-1.5 rounded-lg bg-[var(--plx-card)]/60 flex items-center justify-between text-[10px] font-mono text-[var(--plx-text-muted)]"
                title={
                  engineStats?.is64Bit
                    ? `Native 64-bit DuckDB Rust Engine (Multi-Threaded: ${engineStats.threads ?? 4} threads, Memory Limit: ${engineStats.memoryLimit ?? 'Host RAM'})`
                    : `In-Process DuckDB-WASM OLAP Engine • 100% Offline with Zero Network Egress`
                }
              >
                <div className="flex items-center gap-1.5">
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${
                      engineStats?.is64Bit ? 'bg-[var(--prism-primary)]' : 'bg-[var(--prism-success)]'
                    } animate-pulse`}
                  />
                  <span className="font-semibold text-[var(--plx-text)]">
                    {engineStats?.is64Bit ? 'Native 64-Bit DuckDB' : 'Offline DuckDB WASM'}
                  </span>
                </div>
                <span className="opacity-70 font-mono text-[9px] uppercase tracking-wider">
                  {engineStats?.version ? `v${engineStats.version}` : '100% Local'}
                </span>
              </div>
            </div>
          )}
        </div>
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
