import React, { useState, useRef, useEffect } from 'react';
import {
  Upload,
  Rocket,
  TrendingUp,
  ShieldCheck,
  FolderOpen,
  ArrowRight,
  Sparkles,
  X,
} from 'lucide-react';
import { useCatalogStore } from '../../store/catalogStore';
import { useCanvasStore } from '../../store/canvasStore';
import { useWorkspaceStore } from '../../store/workspaceStore';
import { useThemeStore } from '../../store/themeStore';
import { useRelationshipStore } from '../../store/relationshipStore';

export const FirstRunWelcomeOverlay: React.FC = () => {
  const { registerUploadedFile, loadSampleDataset, isIngesting } = useCatalogStore();
  const { generateDashboardForTable, applyPresetTemplate } = useCanvasStore();
  const { setActiveWorkspace, dismissWelcome } = useWorkspaceStore();
  const { setToast } = useThemeStore();

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        dismissWelcome();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [dismissWelcome]);

  const [isDragOver, setIsDragOver] = useState(false);
  const [loadingDataset, setLoadingDataset] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragOver(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragOver(false);
  };

  const processFile = async (file: File) => {
    const ext = file.name.split('.').pop()?.toLowerCase();
    const validExtensions = ['xlsx', 'xls', 'parquet', 'csv', 'arrow', 'json', 'apogee'];
    if (!ext || !validExtensions.includes(ext)) {
      setToast(`Unsupported file: .${ext || 'unknown'}. Allowed: ${validExtensions.join(', ')}`);
      return;
    }

    setToast(`Ingesting ${file.name} into in-process DuckDB...`);
    const res = await registerUploadedFile(file);
    if (res.success && res.tableName) {
      setToast(`Successfully mounted table '${res.tableName}' in DuckDB`);
      const targetTable = useCatalogStore.getState().tables.find((t) => t.name === res.tableName);
      if (targetTable) {
        generateDashboardForTable(targetTable);
      }
    } else {
      setToast(`Ingestion error: ${res.error || 'Failed to parse file'}`);
    }
  };

  const handleDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragOver(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      await processFile(e.dataTransfer.files[0]);
    }
  };

  const handleFileInputChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      await processFile(e.target.files[0]);
    }
  };

  const handleSelectStarter = async (datasetId: 'apogee' | 'sales') => {
    try {
      setLoadingDataset(datasetId);
      setToast(
        datasetId === 'sales'
          ? 'Loading B2B SaaS Revenue & Subscriptions dataset...'
          : 'Loading Apogee Mission Control telemetry dataset...'
      );

      await loadSampleDataset(datasetId);
      const tables = useCatalogStore.getState().tables;

      // Auto-detect star-schema relationships
      const relStore = useRelationshipStore.getState();
      relStore.ensureNodesExist(tables.map((t) => ({ name: t.name, type: t.type })));
      relStore.autoDetectRelationships(tables);

      if (datasetId === 'sales') {
        applyPresetTemplate('sales', 'sample_sales_data');
        setToast('Loaded B2B SaaS dataset: 4 relational tables and executive revenue dashboard active');
      } else {
        applyPresetTemplate('apogee', 'fact_tasks');
        setToast('Loaded Apogee dataset: 3 relational tables and mission telemetry dashboard active');
      }
    } catch (err: any) {
      console.error('Failed to load starter dataset:', err);
      setToast(`Error loading starter dataset: ${err?.message || 'Unknown error'}`);
    } finally {
      setLoadingDataset(null);
    }
  };

  return (
    <div
      style={{
        position: 'absolute',
        left: '50%',
        top: '50%',
        transform: 'translate(-50%, -50%)',
      }}
      className="w-full max-w-3xl px-4 py-6 pointer-events-auto select-none z-30 animate-in fade-in zoom-in-95 duration-200"
    >
      <input
        ref={fileInputRef}
        type="file"
        accept=".xlsx,.xls,.parquet,.csv,.arrow,.json,.apogee"
        onChange={handleFileInputChange}
        className="hidden"
      />

      <div
        role="dialog"
        aria-labelledby="parallax-welcome-title"
        className="rounded-3xl border border-[var(--plx-border)] bg-[var(--plx-surface)]/95 backdrop-blur-xl shadow-2xl p-7 md:p-9 overflow-hidden relative"
      >
        {/* Optical Background Sheen */}
        <div className="absolute top-0 right-0 w-96 h-96 bg-gradient-to-bl from-[var(--prism-primary)]/10 via-[var(--prism-secondary)]/5 to-transparent blur-3xl pointer-events-none" />

        {/* Skip / Close Button */}
        <button
          type="button"
          onClick={dismissWelcome}
          aria-label="Skip welcome tutorial"
          title="Skip tutorial (Esc)"
          className="absolute top-5 right-5 z-10 inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-[var(--plx-border)] bg-[var(--plx-card)]/80 hover:border-[var(--prism-primary)] hover:text-[var(--plx-text)] text-[var(--plx-text-muted)] text-[11px] font-mono transition-colors cursor-pointer"
        >
          <span>Skip</span>
          <X className="w-3.5 h-3.5" />
        </button>

        {/* Header Title */}
        <div className="text-center max-w-xl mx-auto mb-7">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[var(--prism-primary)]/15 border border-[var(--prism-primary)]/30 text-[var(--prism-primary)] font-mono text-[11px] mb-3">
            <Sparkles className="w-3.5 h-3.5" />
            <span>LOCAL-FIRST OLAP & BI STUDIO</span>
          </div>
          <h2 id="parallax-welcome-title" className="font-display font-bold text-2xl md:text-3xl text-[var(--plx-text)] tracking-tight">
            Welcome to Parallax
          </h2>
          <p className="font-mono text-xs text-[var(--plx-text-muted)] mt-2 leading-relaxed">
            Mount your analytical data into in-process DuckDB or explore with a 1-click relational starter workspace.
          </p>
        </div>

        {/* Section 1: Dropzone Box */}
        <div
          role="button"
          tabIndex={0}
          aria-label="Upload analytical data file"
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          onClick={() => fileInputRef.current?.click()}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              fileInputRef.current?.click();
            }
          }}
          className={`w-full rounded-2xl border-2 border-dashed p-6 text-center cursor-pointer transition-all flex flex-col items-center justify-center relative overflow-hidden group mb-6 ${
            isDragOver
              ? 'border-[var(--prism-primary)] bg-[var(--prism-primary)]/10 shadow-[0_0_24px_var(--prism-primary)] scale-[1.01]'
              : 'border-[var(--plx-border)] bg-[var(--plx-card)]/40 hover:border-[var(--prism-primary)]/60 hover:bg-[var(--plx-card)]/80'
          }`}
        >
          <div className="w-12 h-12 rounded-xl bg-[var(--prism-primary)]/15 border border-[var(--prism-primary)]/30 flex items-center justify-center text-[var(--prism-primary)] mb-3 group-hover:scale-110 transition-transform">
            <Upload className="w-6 h-6" />
          </div>
          <div className="font-display font-semibold text-sm text-[var(--plx-text)] mb-1">
            {isIngesting ? 'Mounting file into DuckDB...' : 'Drop your analytical data file here'}
          </div>
          <p className="font-mono text-xs text-[var(--plx-text-muted)] mb-3">
            Supports <strong className="text-[var(--plx-text)]">.parquet, .csv, .xlsx, .json, .arrow, .apogee</strong>
          </p>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              fileInputRef.current?.click();
            }}
            className="px-3.5 py-1.5 rounded-lg bg-[var(--plx-surface)] border border-[var(--plx-border)] hover:border-[var(--prism-primary)] text-xs font-mono font-medium text-[var(--plx-text)] flex items-center gap-1.5 transition-colors shadow-sm"
          >
            <FolderOpen className="w-3.5 h-3.5 text-[var(--prism-primary)]" />
            <span>Browse Local Files</span>
          </button>
        </div>

        {/* Section 2: 1-Click Starter Datasets */}
        <div className="mb-6">
          <div className="text-[10px] font-mono uppercase tracking-wider text-[var(--plx-text-muted)] font-semibold mb-3 px-1 flex items-center justify-between">
            <span>Or Explore with 1-Click Relational Starters</span>
            <span className="text-[var(--prism-secondary)]">Instant Setup</span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {/* Starter 1: Apogee Mission Telemetry */}
            <div
              role="button"
              tabIndex={0}
              onClick={() => handleSelectStarter('apogee')}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  handleSelectStarter('apogee');
                }
              }}
              className={`p-4 rounded-xl border border-[var(--plx-border)] bg-[var(--plx-card)]/50 hover:bg-[var(--plx-card)] hover:border-[var(--prism-primary)]/60 cursor-pointer transition-all flex flex-col justify-between group ${
                loadingDataset === 'apogee' ? 'opacity-50 pointer-events-none' : ''
              }`}
            >
              <div>
                <div className="flex items-center justify-between mb-2">
                  <div className="w-8 h-8 rounded-lg bg-[var(--prism-primary)]/15 border border-[var(--prism-primary)]/30 flex items-center justify-center text-[var(--prism-primary)]">
                    <Rocket className="w-4 h-4" />
                  </div>
                  <span className="font-mono text-[9px] px-2 py-0.5 rounded bg-[var(--plx-surface)] text-[var(--prism-primary)] border border-[var(--plx-border)]">
                    3 TABLES • STAR-SCHEMA
                  </span>
                </div>
                <h4 className="font-display font-semibold text-sm text-[var(--plx-text)] group-hover:text-[var(--prism-primary)] transition-colors">
                  Apogee Mission Control
                </h4>
                <p className="font-mono text-[11px] text-[var(--plx-text-muted)] mt-1 leading-relaxed">
                  1,420 tasks across 6 projects. Features orbital radar, burn rate velocity KPIs, and project throughput.
                </p>
              </div>
              <div className="mt-3.5 pt-2.5 border-t border-[var(--plx-border)]/50 flex items-center justify-between font-mono text-[10px] text-[var(--prism-primary)]">
                <span>Launch Telemetry Canvas</span>
                <ArrowRight className="w-3 h-3 group-hover:translate-x-1 transition-transform" />
              </div>
            </div>

            {/* Starter 2: B2B SaaS Subscriptions & Revenue */}
            <div
              role="button"
              tabIndex={0}
              onClick={() => handleSelectStarter('sales')}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  handleSelectStarter('sales');
                }
              }}
              className={`p-4 rounded-xl border border-[var(--plx-border)] bg-[var(--plx-card)]/50 hover:bg-[var(--plx-card)] hover:border-[var(--prism-secondary)]/60 cursor-pointer transition-all flex flex-col justify-between group ${
                loadingDataset === 'sales' ? 'opacity-50 pointer-events-none' : ''
              }`}
            >
              <div>
                <div className="flex items-center justify-between mb-2">
                  <div className="w-8 h-8 rounded-lg bg-[var(--prism-secondary)]/15 border border-[var(--prism-secondary)]/30 flex items-center justify-center text-[var(--prism-secondary)]">
                    <TrendingUp className="w-4 h-4" />
                  </div>
                  <span className="font-mono text-[9px] px-2 py-0.5 rounded bg-[var(--plx-surface)] text-[var(--prism-secondary)] border border-[var(--plx-border)]">
                    4 TABLES • REVENUE
                  </span>
                </div>
                <h4 className="font-display font-semibold text-sm text-[var(--plx-text)] group-hover:text-[var(--prism-secondary)] transition-colors">
                  B2B SaaS Revenue & Orders
                </h4>
                <p className="font-mono text-[11px] text-[var(--plx-text-muted)] mt-1 leading-relaxed">
                  2,450 orders across customer tiers and product categories. Includes revenue velocity and order distribution.
                </p>
              </div>
              <div className="mt-3.5 pt-2.5 border-t border-[var(--plx-border)]/50 flex items-center justify-between font-mono text-[10px] text-[var(--prism-secondary)]">
                <span>Launch Revenue Canvas</span>
                <ArrowRight className="w-3 h-3 group-hover:translate-x-1 transition-transform" />
              </div>
            </div>
          </div>
        </div>

        {/* Footer Guarantees */}
        <div className="pt-4 border-t border-[var(--plx-border)] flex flex-col sm:flex-row items-center justify-between gap-3 text-[11px] font-mono text-[var(--plx-text-muted)]">
          <div className="flex items-center gap-1.5 text-[var(--prism-success)]">
            <ShieldCheck className="w-4 h-4 shrink-0" />
            <span>100% In-Process DuckDB • Zero Data Egress • Local-First</span>
          </div>

          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={dismissWelcome}
              className="hover:text-[var(--plx-text)] transition-colors cursor-pointer"
            >
              Skip tutorial
            </button>

            <button
              type="button"
              onClick={() => setActiveWorkspace('forge')}
              className="hover:text-[var(--plx-text)] flex items-center gap-1 transition-colors cursor-pointer"
            >
              <span>Open Data Forge</span>
              <ArrowRight className="w-3 h-3" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
