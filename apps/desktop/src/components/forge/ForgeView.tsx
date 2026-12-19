import React, { useState, useRef, useEffect } from 'react';
import {
  Database,
  Table,
  Plus,
  ChevronDown,
  Sparkles,
  FileSpreadsheet,
  HardDrive,
  MoreVertical,
  Trash2,
  FileCode,
  LayoutGrid,
  Search,
  Anchor,
  CircleDot,
  Cpu,
  FolderOpen,
  GitFork,
} from 'lucide-react';
import { useCatalogStore, TableSummary } from '../../store/catalogStore';
import { useThemeStore } from '../../store/themeStore';
import { useCanvasStore } from '../../store/canvasStore';
import { useWorkspaceStore } from '../../store/workspaceStore';
import { DataPreviewGrid } from './DataPreviewGrid';
import { SchemaInspector } from './SchemaInspector';
import { FileDropzone } from './FileDropzone';
import { ComputedColumnModal } from './ComputedColumnModal';
import { ExtractDimensionModal } from './ExtractDimensionModal';

export const ForgeView: React.FC = () => {
  const {
    tables,
    selectedTableName,
    activeInspectorView,
    filterQuery,
    selectTable,
    setInspectorView,
    setFilterQuery,
    unloadTable,
    loadSampleDataset,
    registerUploadedFile,
  } = useCatalogStore();

  const { setToast } = useThemeStore();
  const { generateDashboardForTable } = useCanvasStore();
  const { setActiveWorkspace } = useWorkspaceStore();

  const [isAddSourceOpen, setIsAddSourceOpen] = useState(false);
  const [activeContextMenu, setActiveContextMenu] = useState<string | null>(null);
  const [isDropzoneModalOpen, setIsDropzoneModalOpen] = useState(false);
  const [computedModalTable, setComputedModalTable] = useState<string | null>(null);
  const [extractModalTable, setExtractModalTable] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const apogeeInputRef = useRef<HTMLInputElement>(null);
  const addSourceDropdownRef = useRef<HTMLDivElement>(null);

  // Close dropdowns when clicking outside
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (addSourceDropdownRef.current && !addSourceDropdownRef.current.contains(e.target as Node)) {
        setIsAddSourceOpen(false);
      }
      if (activeContextMenu) {
        setActiveContextMenu(null);
      }
    };
    document.addEventListener('click', handleClickOutside);
    return () => document.removeEventListener('click', handleClickOutside);
  }, [activeContextMenu]);

  const selectedTable = tables.find((t) => t.name === selectedTableName) || tables[0] || null;

  // Filtered tables for catalog tree
  const filteredTables = tables.filter((t) =>
    t.name.toLowerCase().includes(filterQuery.toLowerCase())
  );

  const factTables = filteredTables.filter((t) => t.type === 'fact');
  const dimTables = filteredTables.filter((t) => t.type === 'dimension');

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      const file = e.target.files[0];
      setToast(`Ingesting ${file.name} into DuckDB catalog...`);
      const res = await registerUploadedFile(file);
      if (res.success) {
        setToast(`Mounted '${res.tableName}' in DuckDB catalog`);
      } else {
        setToast(`Error: ${res.error}`);
      }
      e.target.value = '';
    }
  };

  return (
    <div className="h-[calc(100vh-3.5rem)] w-full flex bg-[var(--plx-bg)] select-none text-[var(--plx-text)] overflow-hidden p-3.5 gap-3.5">
      {/* Hidden File Inputs */}
      <input
        ref={fileInputRef}
        type="file"
        accept=".xlsx,.xls,.parquet,.csv,.arrow,.json"
        onChange={handleFileUpload}
        className="hidden"
      />
      <input
        ref={apogeeInputRef}
        type="file"
        accept=".apogee,.json"
        onChange={handleFileUpload}
        className="hidden"
      />

      {/* LEFT RAIL: Elevated Catalog Island (w-80) */}
      <div className="w-80 rounded-2xl border border-[var(--plx-border)] bg-[var(--plx-surface)]/80 backdrop-blur-md flex flex-col shrink-0 shadow-xl overflow-hidden">
        {/* Catalog Header */}
        <div className="p-3.5 border-b border-[var(--plx-border)] flex items-center justify-between bg-[var(--plx-card-header)]/70">
          <div className="flex items-center gap-2">
            <div className="w-6 h-6 rounded-md bg-[var(--prism-primary)]/15 border border-[var(--prism-primary)]/30 flex items-center justify-center">
              <Database className="w-3.5 h-3.5 text-[var(--prism-primary)]" />
            </div>
            <div>
              <span className="font-display font-semibold text-xs tracking-wide">Forge Catalog</span>
              <div className="font-mono text-[9px] text-[var(--plx-text-muted)]">DuckDB Engine Session</div>
            </div>
          </div>
          <span className="text-[9px] font-mono px-2 py-0.5 rounded bg-[var(--prism-success)]/15 text-[var(--prism-success)] border border-[var(--prism-success)]/30 flex items-center gap-1">
            <span className="w-1.5 h-1.5 rounded-full bg-[var(--prism-success)] animate-pulse" />
            READY
          </span>
        </div>

        {/* Ingestion Action Bar */}
        <div className="p-3 border-b border-[var(--plx-border)] bg-[var(--plx-card)]/40 flex items-center justify-between gap-2 relative">
          <div className="relative flex-1" ref={addSourceDropdownRef}>
            <button
              onClick={(e) => {
                e.stopPropagation();
                setIsAddSourceOpen(!isAddSourceOpen);
              }}
              className="w-full flex items-center justify-between px-3 py-1.5 rounded-lg bg-[var(--prism-primary)] text-[var(--plx-bg)] hover:opacity-90 font-mono text-xs font-semibold shadow-sm transition-all active:scale-95"
            >
              <div className="flex items-center gap-1.5">
                <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
                <span>Add Source</span>
              </div>
              <ChevronDown className={`w-3.5 h-3.5 transition-transform duration-200 ${isAddSourceOpen ? 'rotate-180' : ''}`} />
            </button>

            {/* Ingestion Dropdown Menu */}
            {isAddSourceOpen && (
              <div className="absolute left-0 top-full mt-1.5 w-64 rounded-xl border border-[var(--plx-border)] bg-[var(--plx-surface)] shadow-2xl p-1.5 z-30 font-mono text-xs animate-in fade-in slide-in-from-top-1 duration-150">
                <button
                  onClick={() => {
                    setIsAddSourceOpen(false);
                    fileInputRef.current?.click();
                  }}
                  className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg hover:bg-[var(--plx-card)] text-left text-[var(--plx-text)] transition-colors"
                >
                  <FileSpreadsheet className="w-4 h-4 text-[var(--prism-primary)]" />
                  <div>
                    <div className="font-medium text-[11px]">Local File</div>
                    <div className="text-[9px] text-[var(--plx-text-muted)]">.parquet, .csv, .arrow, .json</div>
                  </div>
                </button>

                <button
                  onClick={() => {
                    setIsAddSourceOpen(false);
                    apogeeInputRef.current?.click();
                  }}
                  className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg hover:bg-[var(--plx-card)] text-left text-[var(--plx-text)] transition-colors"
                >
                  <Database className="w-4 h-4 text-[var(--prism-secondary)]" />
                  <div>
                    <div className="font-medium text-[11px]">Apogee Workspace Bridge</div>
                    <div className="text-[9px] text-[var(--plx-text-muted)]">.apogee or JSON workspace</div>
                  </div>
                </button>

                <button
                  onClick={() => {
                    setIsAddSourceOpen(false);
                    setIsDropzoneModalOpen(true);
                  }}
                  className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg hover:bg-[var(--plx-card)] text-left text-[var(--plx-text)] transition-colors"
                >
                  <FolderOpen className="w-4 h-4 text-[var(--prism-success)]" />
                  <div>
                    <div className="font-medium text-[11px]">Dropzone Modal</div>
                    <div className="text-[9px] text-[var(--plx-text-muted)]">Visual drag & drop canvas</div>
                  </div>
                </button>

                <div className="my-1 border-t border-[var(--plx-border)]" />

                <button
                  onClick={() => {
                    setIsAddSourceOpen(false);
                    loadSampleDataset();
                    setToast('Loaded sample Apogee dataset into DuckDB');
                  }}
                  className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg hover:bg-[var(--plx-card)] text-left text-[var(--prism-primary)] transition-colors"
                >
                  <Sparkles className="w-4 h-4 text-[var(--prism-primary)]" />
                  <div>
                    <div className="font-medium text-[11px]">Reset Sample Dataset</div>
                    <div className="text-[9px] text-[var(--plx-text-muted)]">fact_tasks, dim_projects, dim_dates</div>
                  </div>
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Catalog Search Filter */}
        <div className="p-2 border-b border-[var(--plx-border)]">
          <div className="relative">
            <Search className="w-3 h-3 text-[var(--plx-text-muted)] absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={filterQuery}
              onChange={(e) => setFilterQuery(e.target.value)}
              placeholder="Filter catalog tables..."
              className="w-full pl-7 pr-2.5 py-1 bg-[var(--plx-card)] font-mono text-[11px] text-[var(--plx-text)] rounded-md border border-[var(--plx-border)] focus:border-[var(--plx-border-focus)] outline-none"
            />
          </div>
        </div>

        {/* Catalog Tree View */}
        <div className="flex-1 overflow-y-auto p-2 space-y-4">
          {factTables.length > 0 && dimTables.length > 0 ? (
            <>
              {/* Fact Tables (Anchors) */}
              <div>
                <div className="px-2 mb-1.5 flex items-center justify-between text-[10px] font-mono text-[var(--plx-text-muted)] uppercase tracking-wider">
                  <div className="flex items-center gap-1.5 text-[var(--prism-primary)]">
                    <Anchor className="w-3 h-3" />
                    <span className="font-bold">Fact Tables (Anchors)</span>
                  </div>
                  <span>{factTables.length}</span>
                </div>

                <div className="space-y-1">
                  {factTables.map((tbl) => (
                    <TableTreeItem
                      key={tbl.name}
                      table={tbl}
                      isSelected={selectedTableName === tbl.name}
                      isContextMenuOpen={activeContextMenu === tbl.name}
                      onSelect={() => selectTable(tbl.name)}
                      onToggleContextMenu={(e) => {
                        e.stopPropagation();
                        setActiveContextMenu(activeContextMenu === tbl.name ? null : tbl.name);
                      }}
                      onProfile={() => {
                        selectTable(tbl.name);
                        setInspectorView('data');
                        setActiveContextMenu(null);
                      }}
                      onInspectSchema={() => {
                        selectTable(tbl.name);
                        setInspectorView('schema');
                        setActiveContextMenu(null);
                      }}
                      onCreateComputed={() => {
                        setComputedModalTable(tbl.name);
                        setActiveContextMenu(null);
                      }}
                      onExtractDimension={() => {
                        setExtractModalTable(tbl.name);
                        setActiveContextMenu(null);
                      }}
                      onUnload={() => {
                        unloadTable(tbl.name);
                        setToast(`Unloaded table '${tbl.name}' from DuckDB`);
                        setActiveContextMenu(null);
                      }}
                    />
                  ))}
                </div>
              </div>

              {/* Dimension Tables (Satellites) */}
              <div>
                <div className="px-2 mb-1.5 flex items-center justify-between text-[10px] font-mono text-[var(--plx-text-muted)] uppercase tracking-wider">
                  <div className="flex items-center gap-1.5 text-[var(--prism-secondary)]">
                    <CircleDot className="w-3 h-3" />
                    <span className="font-bold">Dimension Tables (Satellites)</span>
                  </div>
                  <span>{dimTables.length}</span>
                </div>

                <div className="space-y-1">
                  {dimTables.map((tbl) => (
                    <TableTreeItem
                      key={tbl.name}
                      table={tbl}
                      isSelected={selectedTableName === tbl.name}
                      isContextMenuOpen={activeContextMenu === tbl.name}
                      onSelect={() => selectTable(tbl.name)}
                      onToggleContextMenu={(e) => {
                        e.stopPropagation();
                        setActiveContextMenu(activeContextMenu === tbl.name ? null : tbl.name);
                      }}
                      onProfile={() => {
                        selectTable(tbl.name);
                        setInspectorView('data');
                        setActiveContextMenu(null);
                      }}
                      onInspectSchema={() => {
                        selectTable(tbl.name);
                        setInspectorView('schema');
                        setActiveContextMenu(null);
                      }}
                      onCreateComputed={() => {
                        setComputedModalTable(tbl.name);
                        setActiveContextMenu(null);
                      }}
                      onExtractDimension={() => {
                        setExtractModalTable(tbl.name);
                        setActiveContextMenu(null);
                      }}
                      onUnload={() => {
                        unloadTable(tbl.name);
                        setToast(`Unloaded table '${tbl.name}' from DuckDB`);
                        setActiveContextMenu(null);
                      }}
                    />
                  ))}
                </div>
              </div>
            </>
          ) : (
            <div>
              <div className="px-2 mb-1.5 flex items-center justify-between text-[10px] font-mono text-[var(--plx-text-muted)] uppercase tracking-wider">
                <div className="flex items-center gap-1.5 text-[var(--prism-primary)]">
                  <Table className="w-3 h-3" />
                  <span className="font-bold">Data Tables (Flat Mode)</span>
                </div>
                <span>{filteredTables.length}</span>
              </div>

              <div className="space-y-1">
                {filteredTables.length === 0 ? (
                  <div className="px-3 py-2 text-[10px] font-mono text-[var(--plx-text-muted)]/60 italic">
                    No tables mounted in DuckDB
                  </div>
                ) : (
                  filteredTables.map((tbl) => (
                    <TableTreeItem
                      key={tbl.name}
                      table={tbl}
                      isSelected={selectedTableName === tbl.name}
                      isContextMenuOpen={activeContextMenu === tbl.name}
                      onSelect={() => selectTable(tbl.name)}
                      onToggleContextMenu={(e) => {
                        e.stopPropagation();
                        setActiveContextMenu(activeContextMenu === tbl.name ? null : tbl.name);
                      }}
                      onProfile={() => {
                        selectTable(tbl.name);
                        setInspectorView('data');
                        setActiveContextMenu(null);
                      }}
                      onInspectSchema={() => {
                        selectTable(tbl.name);
                        setInspectorView('schema');
                        setActiveContextMenu(null);
                      }}
                      onCreateComputed={() => {
                        setComputedModalTable(tbl.name);
                        setActiveContextMenu(null);
                      }}
                      onExtractDimension={() => {
                        setExtractModalTable(tbl.name);
                        setActiveContextMenu(null);
                      }}
                      onUnload={() => {
                        unloadTable(tbl.name);
                        setToast(`Unloaded table '${tbl.name}' from DuckDB`);
                        setActiveContextMenu(null);
                      }}
                    />
                  ))
                )}
              </div>
            </div>
          )}
        </div>

        {/* Engine Hardware Telemetry Footnote */}
        <div className="p-3 border-t border-[var(--plx-border)] bg-[var(--plx-surface)] text-[11px] font-mono text-[var(--plx-text-muted)] flex items-center justify-between">
          <div className="flex items-center gap-1.5">
            <Cpu className="w-3.5 h-3.5 text-[var(--prism-secondary)]" />
            <span>DuckDB: In-Memory</span>
          </div>
          <div className="flex items-center gap-1.5">
            <HardDrive className="w-3.5 h-3.5 text-[var(--prism-primary)]" />
            <span>Tables: {tables.length}</span>
          </div>
        </div>
      </div>

      {/* MAIN STAGE: Interactive Data & Schema Inspector */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {selectedTable ? (
          <div className="flex-1 flex flex-col min-w-0 rounded-2xl border border-[var(--plx-border)] bg-[var(--plx-surface)] shadow-2xl overflow-hidden">
            {/* Table Header Summary */}
            <div className="h-14 border-b border-[var(--plx-border)] px-5 flex items-center justify-between bg-[var(--plx-card-header)]/80 backdrop-blur-md shrink-0">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-8 h-8 rounded-lg bg-[var(--plx-card)] border border-[var(--plx-border)] flex items-center justify-center shrink-0">
                  <Table className="w-4 h-4 text-[var(--prism-primary)]" />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <h2 className="font-mono text-sm font-bold text-[var(--plx-text)] truncate">
                      {selectedTable.name}
                    </h2>
                    <span className="font-mono text-[9px] px-1.5 py-0.2 rounded uppercase tracking-wider bg-[var(--plx-card)] border border-[var(--plx-border)] text-[var(--plx-text-muted)]">
                      {selectedTable.format}
                    </span>
                  </div>
                  <div className="font-mono text-[10px] text-[var(--plx-text-muted)] truncate flex items-center gap-2">
                    <span>{selectedTable.sourceFile}</span>
                    <span>•</span>
                    <span className="text-[var(--plx-text)]">{selectedTable.rowCount.toLocaleString()} rows</span>
                    <span>•</span>
                    <span>{selectedTable.columnCount} columns</span>
                    <span>•</span>
                    <span className="text-[var(--prism-primary)]">{selectedTable.memorySize}</span>
                  </div>
                </div>
              </div>

              {/* View Toggle & Actions */}
              <div className="flex items-center gap-3">
                {/* Toggle between Data View and Schema View */}
                <div className="flex items-center p-0.5 rounded-lg bg-[var(--plx-surface)] border border-[var(--plx-border)]">
                  <button
                    onClick={() => setInspectorView('data')}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md font-mono text-xs transition-all ${
                      activeInspectorView === 'data'
                        ? 'bg-[var(--plx-card)] text-[var(--prism-primary)] font-semibold shadow-sm border border-[var(--plx-border)]'
                        : 'text-[var(--plx-text-muted)] hover:text-[var(--plx-text)]'
                    }`}
                  >
                    <LayoutGrid className="w-3.5 h-3.5" />
                    <span>Data View</span>
                  </button>

                  <button
                    onClick={() => setInspectorView('schema')}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md font-mono text-xs transition-all ${
                      activeInspectorView === 'schema'
                        ? 'bg-[var(--plx-card)] text-[var(--prism-secondary)] font-semibold shadow-sm border border-[var(--plx-border)]'
                        : 'text-[var(--plx-text-muted)] hover:text-[var(--plx-text)]'
                    }`}
                  >
                    <FileCode className="w-3.5 h-3.5" />
                    <span>Schema View</span>
                  </button>
                </div>

                {/* Extract Dimension / Star Schema Splitter Button */}
                <button
                  onClick={() => setExtractModalTable(selectedTable.name)}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[var(--prism-secondary)]/15 hover:bg-[var(--prism-secondary)]/25 border border-[var(--prism-secondary)]/40 hover:border-[var(--prism-secondary)] text-xs font-mono text-[var(--prism-secondary)] font-medium transition-colors shadow-sm cursor-pointer"
                  title="Decompose flat table into star-schema dimension satellites"
                >
                  <GitFork className="w-3.5 h-3.5 rotate-90" />
                  <span>Extract Dimension</span>
                </button>

                {/* Add Computed Column Shortcut Button */}
                <button
                  onClick={() => setComputedModalTable(selectedTable.name)}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[var(--plx-card)] hover:bg-[var(--plx-surface)] border border-[var(--plx-border)] hover:border-[var(--prism-primary)] text-xs font-mono text-[var(--plx-text)] transition-colors shadow-sm"
                >
                  <Plus className="w-3.5 h-3.5 text-[var(--prism-primary)]" />
                  <span>Computed Column</span>
                </button>

                {/* Auto-Generate Dashboard Button */}
                <button
                  onClick={() => {
                    generateDashboardForTable(selectedTable);
                    setActiveWorkspace('lens');
                    setToast(`Auto-generated 4-widget executive dashboard for '${selectedTable.name}'`);
                  }}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[var(--prism-primary)] hover:opacity-90 text-black font-semibold text-xs font-mono transition-opacity shadow-sm cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Auto-Dashboard</span>
                </button>
              </div>
            </div>

            {/* Small Business Flat Table Guidance Banner */}
            {(dimTables.length === 0 || tables.length <= 2) && (
              <div className="mx-6 mt-3 p-3 rounded-xl bg-[var(--prism-primary)]/10 border border-[var(--prism-primary)]/25 flex items-center justify-between font-mono animate-in fade-in shrink-0">
                <div className="flex items-center gap-3">
                  <div className="w-7 h-7 rounded-lg bg-[var(--prism-primary)]/20 border border-[var(--prism-primary)]/30 flex items-center justify-center shrink-0">
                    <Sparkles className="w-3.5 h-3.5 text-[var(--prism-primary)]" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold text-[var(--prism-primary)]">Flat Table Mode Active</span>
                      <span className="text-[10px] px-1.5 py-0.2 rounded bg-[var(--prism-primary)]/20 text-[var(--prism-primary)] font-semibold">Zero Star-Schema Complexity</span>
                    </div>
                    <p className="text-[11px] text-[var(--plx-text-muted)] mt-0.5">
                      Your spreadsheet is mounted in DuckDB-WASM. Build reports directly, or extract dimension satellites into a full Star Schema.
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    onClick={() => setExtractModalTable(selectedTable.name)}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[var(--prism-secondary)]/15 hover:bg-[var(--prism-secondary)]/25 border border-[var(--prism-secondary)]/40 text-[var(--prism-secondary)] font-semibold text-xs transition-colors cursor-pointer shadow-sm"
                    title="Split flat table into normalized star-schema dimensions"
                  >
                    <GitFork className="w-3.5 h-3.5 rotate-90" />
                    <span>Extract Star Schema</span>
                  </button>
                  <button
                    onClick={() => {
                      generateDashboardForTable(selectedTable);
                      setActiveWorkspace('lens');
                      setToast(`Auto-generated 4-widget executive dashboard for '${selectedTable.name}'`);
                    }}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[var(--prism-primary)] text-black font-bold text-xs hover:opacity-90 transition-opacity cursor-pointer shadow-sm"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>Generate Dashboard</span>
                  </button>
                  <button
                    onClick={() => setActiveWorkspace('lens')}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[var(--plx-card)] border border-[var(--plx-border)] text-xs text-[var(--plx-text)] hover:border-[var(--plx-border-hover)] transition-colors cursor-pointer"
                  >
                    <span>Open Canvas</span>
                  </button>
                </div>
              </div>
            )}

            {/* Inspector Body */}
            <div className="flex-1 overflow-hidden">
              {activeInspectorView === 'data' ? (
                <DataPreviewGrid table={selectedTable} />
              ) : (
                <SchemaInspector
                  table={selectedTable}
                  onOpenComputedColumnModal={() => setComputedModalTable(selectedTable.name)}
                />
              )}
            </div>
          </div>
        ) : (
          /* Empty State Dropzone when no table exists */
          <div className="flex-1 flex flex-col min-w-0 rounded-2xl border border-[var(--plx-border)] bg-[var(--plx-surface)] shadow-2xl overflow-hidden">
            <FileDropzone />
          </div>
        )}
      </div>

      {/* Modal Dropzone Dialog */}
      {isDropzoneModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-150">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="forge-dropzone-modal-title"
            className="w-full max-w-2xl rounded-2xl border border-[var(--plx-border)] bg-[var(--plx-surface)] shadow-2xl overflow-hidden relative"
          >
            <div className="px-6 py-4 border-b border-[var(--plx-border)] bg-[var(--plx-card-header)] flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Database className="w-4 h-4 text-[var(--prism-primary)]" />
                <h3 id="forge-dropzone-modal-title" className="font-display font-semibold text-sm text-[var(--plx-text)]">
                  Mount Analytical Data Source in DuckDB
                </h3>
              </div>
              <button
                onClick={() => setIsDropzoneModalOpen(false)}
                className="text-[var(--plx-text-muted)] hover:text-[var(--plx-text)] font-mono text-xs px-2 py-1 rounded hover:bg-[var(--plx-card)]"
              >
                Close
              </button>
            </div>
            <FileDropzone isModal onClose={() => setIsDropzoneModalOpen(false)} />
          </div>
        </div>
      )}

      {/* Computed Column Modal */}
      {computedModalTable && (
        <ComputedColumnModal
          tableName={computedModalTable}
          onClose={() => setComputedModalTable(null)}
        />
      )}

      {/* Extract Dimension / Star Schema Splitter Modal */}
      {extractModalTable && (
        <ExtractDimensionModal
          tableName={extractModalTable}
          onClose={() => setExtractModalTable(null)}
        />
      )}
    </div>
  );
};

interface TableTreeItemProps {
  table: TableSummary;
  isSelected: boolean;
  isContextMenuOpen: boolean;
  onSelect: () => void;
  onToggleContextMenu: (e: React.MouseEvent) => void;
  onProfile: () => void;
  onInspectSchema: () => void;
  onCreateComputed: () => void;
  onExtractDimension: () => void;
  onUnload: () => void;
}

const TableTreeItem: React.FC<TableTreeItemProps> = ({
  table,
  isSelected,
  isContextMenuOpen,
  onSelect,
  onToggleContextMenu,
  onProfile,
  onInspectSchema,
  onCreateComputed,
  onExtractDimension,
  onUnload,
}) => {
  return (
    <div className="relative group">
      <div
        role="button"
        tabIndex={0}
        onClick={onSelect}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onSelect();
          }
        }}
        className={`p-2.5 rounded-xl border transition-all cursor-pointer flex items-center justify-between relative overflow-hidden ${
          isSelected
            ? 'bg-[var(--plx-card)] border-[var(--plx-border)] shadow-md text-[var(--plx-text)] ring-1 ring-[var(--prism-primary)]/40'
            : 'border-[var(--plx-border)]/40 hover:border-[var(--plx-border)] bg-[var(--plx-surface)]/40 hover:bg-[var(--plx-card)]/50 text-[var(--plx-text-muted)] hover:text-[var(--plx-text)]'
        }`}
      >
        {isSelected && (
          <div className="absolute left-0 top-0 bottom-0 w-1 bg-[var(--prism-primary)] shadow-[0_0_8px_var(--prism-primary)]" />
        )}
        <div className="flex items-center gap-2 min-w-0 pl-1">
          <Table
            className={`w-3.5 h-3.5 shrink-0 ${
              isSelected ? 'text-[var(--prism-primary)]' : 'text-[var(--plx-text-muted)]'
            }`}
          />
          <div className="min-w-0">
            <div className="font-mono text-xs font-semibold text-[var(--plx-text)] truncate">
              {table.name}
            </div>
            <div className="font-mono text-[9px] text-[var(--plx-text-muted)] flex items-center gap-1.5">
              <span>{table.rowCount.toLocaleString()} rows</span>
              <span>•</span>
              <span>{table.columnCount} cols</span>
            </div>
          </div>
        </div>

        {/* 3-Dots Context Menu Trigger */}
        <button
          onClick={onToggleContextMenu}
          aria-label={`Table options for ${table.name}`}
          className="p-1 rounded hover:bg-[var(--plx-surface)] text-[var(--plx-text-muted)] hover:text-[var(--plx-text)] opacity-60 group-hover:opacity-100 transition-opacity"
        >
          <MoreVertical className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Context Menu Dropdown */}
      {isContextMenuOpen && (
        <div className="absolute right-2 top-full mt-1 w-48 rounded-xl border border-[var(--plx-border)] bg-[var(--plx-surface)] shadow-2xl p-1 z-30 font-mono text-xs animate-in fade-in duration-100">
          <button
            onClick={onProfile}
            className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-md hover:bg-[var(--plx-card)] text-left text-[var(--plx-text)]"
          >
            <LayoutGrid className="w-3.5 h-3.5 text-[var(--prism-primary)]" />
            <span>Profile Data</span>
          </button>

          <button
            onClick={onInspectSchema}
            className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-md hover:bg-[var(--plx-card)] text-left text-[var(--plx-text)]"
          >
            <FileCode className="w-3.5 h-3.5 text-[var(--prism-secondary)]" />
            <span>Inspect Schema</span>
          </button>

          <button
            onClick={onCreateComputed}
            className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-md hover:bg-[var(--plx-card)] text-left text-[var(--prism-tertiary)]"
          >
            <Plus className="w-3.5 h-3.5 text-[var(--prism-tertiary)]" />
            <span>Create Computed Col</span>
          </button>

          <button
            onClick={onExtractDimension}
            className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-md hover:bg-[var(--plx-card)] text-left text-[var(--prism-secondary)]"
          >
            <GitFork className="w-3.5 h-3.5 text-[var(--prism-secondary)] rotate-90" />
            <span>Extract Dimension</span>
          </button>

          <div className="my-1 border-t border-[var(--plx-border)]" />

          <button
            onClick={onUnload}
            className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-md hover:bg-[var(--prism-danger)]/15 text-left text-[var(--prism-danger)]"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Unload Table</span>
          </button>
        </div>
      )}
    </div>
  );
};

export const TheForgeView = ForgeView;
