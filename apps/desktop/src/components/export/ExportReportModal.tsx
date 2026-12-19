import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import {
  X,
  FileText,
  Image as ImageIcon,
  FileSpreadsheet,
  Globe,
  Download,
  CheckCircle,
  Layers,
  Sparkles,
  Sun,
  Moon,
  Loader2,
} from 'lucide-react';
import { exportExecutiveReport, ExportReportOptions } from '../../services/reportExportService';
import { useCanvasStore } from '../../store/canvasStore';
import { useCatalogStore } from '../../store/catalogStore';
import { useThemeStore } from '../../store/themeStore';

interface ExportReportModalProps {
  isOpen: boolean;
  onClose: () => void;
  defaultProjectName?: string;
}

export const ExportReportModal: React.FC<ExportReportModalProps> = ({
  isOpen,
  onClose,
  defaultProjectName = 'Parallax_Executive_Report',
}) => {
  const { pages, activePageId } = useCanvasStore();
  const { tables } = useCatalogStore();
  const { setToast } = useThemeStore();

  const activePage = pages.find((p) => p.id === activePageId) || pages[0];

  // Derive initial human-readable dashboard title (clean without underscores or forced "Parallax" brand)
  const getInitialTitle = () => {
    if (activePage?.title && !/^Page \d+$/i.test(activePage.title.trim())) {
      return activePage.title;
    }
    const clean = defaultProjectName.replace(/_/g, ' ').replace(/^Parallax\s*/i, '').trim();
    return clean || 'Executive Analytics';
  };

  const [dashboardTitle, setDashboardTitle] = useState(getInitialTitle);
  const [subtitle, setSubtitle] = useState('');
  const [format, setFormat] = useState<'html' | 'pdf' | 'png' | 'xlsx'>('html');
  const [scope, setScope] = useState<'current' | 'all_pages'>('current');
  const [resolutionScale, setResolutionScale] = useState<1 | 2 | 3>(2);
  const [includeHeader, setIncludeHeader] = useState(true);
  const [themeMode, setThemeMode] = useState<'dark' | 'light'>('dark');

  const [isExporting, setIsExporting] = useState(false);
  const [progressMsg, setProgressMsg] = useState('');
  const [progressPercent, setProgressPercent] = useState(0);

  if (!isOpen) return null;

  const handleExport = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsExporting(true);
    setProgressMsg('Initializing export engine...');
    setProgressPercent(10);

    try {
      const cleanFilename = (dashboardTitle.trim() || 'Analytics_Report')
        .replace(/[^a-zA-Z0-9_-]/g, '_');

      const opts: ExportReportOptions = {
        projectName: cleanFilename,
        dashboardTitle: dashboardTitle.trim() || 'Executive Analytics',
        subtitle: subtitle.trim() || undefined,
        format,
        scope,
        resolutionScale,
        includeHeader,
        themeMode,
        onProgress: (p) => {
          const pct = Math.round((p.current / Math.max(1, p.total)) * 90) + 10;
          setProgressPercent(pct);
          setProgressMsg(p.message);
        },
      };

      const result = await exportExecutiveReport(opts);
      if (result.success) {
        setToast(`Exported "${result.filename}" successfully.`);
        onClose();
      } else {
        setToast(`Export failed: ${result.error}`);
      }
    } catch (err: any) {
      setToast(`Export error: ${err.message || err}`);
    } finally {
      setIsExporting(false);
      setProgressMsg('');
      setProgressPercent(0);
    }
  };

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-150 overflow-y-auto">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="export-report-modal-title"
        className="w-full max-w-lg max-h-[95vh] my-auto rounded-2xl bg-[var(--plx-surface)] border border-[var(--plx-border)] shadow-2xl overflow-hidden font-display flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-3.5 border-b border-[var(--plx-border)] flex items-center justify-between bg-[var(--plx-card)]/50 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-[var(--prism-primary)]/10 text-[var(--prism-primary)] border border-[var(--prism-primary)]/20">
              <Download className="w-5 h-5" />
            </div>
            <div>
              <h2 id="export-report-modal-title" className="text-base font-bold text-[var(--plx-text)] tracking-tight">
                Export Executive Report
              </h2>
              <p className="text-xs text-[var(--plx-text-muted)] font-mono">
                Publication-ready deliverable generator
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            disabled={isExporting}
            aria-label="Close export modal"
            className="p-1.5 rounded-lg text-[var(--plx-text-muted)] hover:text-[var(--plx-text)] hover:bg-[var(--plx-card)] transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Modal Form */}
        <form
          id="export-report-form"
          onSubmit={handleExport}
          className="p-4 sm:p-5 flex-1 overflow-y-auto custom-scrollbar flex flex-col gap-3.5"
        >
          {/* 1. Format Switcher Tabs */}
          <div>
            <label className="block text-xs font-mono uppercase text-[var(--plx-text-muted)] tracking-wider mb-2">
              Deliverable Format
            </label>
            <div className="grid grid-cols-4 gap-1.5 p-1 rounded-xl bg-[var(--plx-bg)] border border-[var(--plx-border)]">
              <button
                type="button"
                onClick={() => setFormat('html')}
                className={`flex flex-col items-center gap-1.5 p-2 rounded-lg text-xs font-medium transition-all cursor-pointer ${
                  format === 'html'
                    ? 'bg-[var(--plx-card)] text-[var(--prism-primary)] border border-[var(--prism-primary)]/40 shadow-sm'
                    : 'text-[var(--plx-text-muted)] hover:text-[var(--plx-text)]'
                }`}
              >
                <Globe className="w-4 h-4" />
                <span className="truncate">Web App (.html)</span>
              </button>

              <button
                type="button"
                onClick={() => setFormat('pdf')}
                className={`flex flex-col items-center gap-1.5 p-2 rounded-lg text-xs font-medium transition-all cursor-pointer ${
                  format === 'pdf'
                    ? 'bg-[var(--plx-card)] text-[var(--prism-primary)] border border-[var(--prism-primary)]/40 shadow-sm'
                    : 'text-[var(--plx-text-muted)] hover:text-[var(--plx-text)]'
                }`}
              >
                <FileText className="w-4 h-4" />
                <span className="truncate">Executive PDF</span>
              </button>

              <button
                type="button"
                onClick={() => setFormat('png')}
                className={`flex flex-col items-center gap-1.5 p-2 rounded-lg text-xs font-medium transition-all cursor-pointer ${
                  format === 'png'
                    ? 'bg-[var(--plx-card)] text-[var(--prism-primary)] border border-[var(--prism-primary)]/40 shadow-sm'
                    : 'text-[var(--plx-text-muted)] hover:text-[var(--plx-text)]'
                }`}
              >
                <ImageIcon className="w-4 h-4" />
                <span className="truncate">High-Res PNG</span>
              </button>

              <button
                type="button"
                onClick={() => setFormat('xlsx')}
                className={`flex flex-col items-center gap-1.5 p-2 rounded-lg text-xs font-medium transition-all cursor-pointer ${
                  format === 'xlsx'
                    ? 'bg-[var(--plx-card)] text-[var(--prism-primary)] border border-[var(--prism-primary)]/40 shadow-sm'
                    : 'text-[var(--plx-text-muted)] hover:text-[var(--plx-text)]'
                }`}
              >
                <FileSpreadsheet className="w-4 h-4" />
                <span className="truncate">Excel Data</span>
              </button>
            </div>
          </div>

          {/* Dashboard Title & Subtitle Input */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-mono uppercase text-[var(--plx-text-muted)] tracking-wider mb-2">
                {format === 'html' ? 'Dashboard Title' : 'Report Title'}
              </label>
              <input
                type="text"
                value={dashboardTitle}
                onChange={(e) => setDashboardTitle(e.target.value)}
                placeholder="e.g. Executive Sales Overview"
                className="w-full px-3.5 py-2 rounded-xl bg-[var(--plx-bg)] border border-[var(--plx-border)] focus:border-[var(--prism-primary)] text-xs text-[var(--plx-text)] outline-none font-sans transition-colors shadow-inner"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-mono uppercase text-[var(--plx-text-muted)] tracking-wider mb-2">
                Subtitle / Org (Optional)
              </label>
              <input
                type="text"
                value={subtitle}
                onChange={(e) => setSubtitle(e.target.value)}
                placeholder="e.g. Enterprise Operations or Acme Corp"
                className="w-full px-3.5 py-2 rounded-xl bg-[var(--plx-bg)] border border-[var(--plx-border)] focus:border-[var(--prism-primary)] text-xs text-[var(--plx-text)] outline-none font-sans transition-colors shadow-inner"
              />
            </div>
          </div>

          {/* Format-Specific Configuration Panels */}
          {format === 'html' ? (
            /* Standalone HTML Web App Options */
            <div className="flex flex-col gap-4">
              {/* Pages Scope (if multi-page) */}
              {pages.length > 1 && (
                <div>
                  <label className="block text-xs font-mono uppercase text-[var(--plx-text-muted)] tracking-wider mb-2">
                    Pages Scope
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setScope('current')}
                      className={`flex items-center gap-2 p-2.5 rounded-xl border text-xs text-left transition-all cursor-pointer ${
                        scope === 'current'
                          ? 'bg-[var(--prism-primary)]/10 border-[var(--prism-primary)] text-[var(--plx-text)]'
                          : 'bg-[var(--plx-card)] border-[var(--plx-border)] text-[var(--plx-text-muted)] hover:border-[var(--plx-border-hover)]'
                      }`}
                    >
                      <Sparkles className="w-3.5 h-3.5 text-[var(--prism-primary)]" />
                      <div>
                        <div className="font-semibold text-xs text-[var(--plx-text)]">Current Page</div>
                        <div className="text-[10px] text-[var(--plx-text-muted)] truncate max-w-[160px]">
                          {activePage?.title || 'Active Canvas'}
                        </div>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => setScope('all_pages')}
                      className={`flex items-center gap-2 p-2.5 rounded-xl border text-xs text-left transition-all cursor-pointer ${
                        scope === 'all_pages'
                          ? 'bg-[var(--prism-primary)]/10 border-[var(--prism-primary)] text-[var(--plx-text)]'
                          : 'bg-[var(--plx-card)] border-[var(--plx-border)] text-[var(--plx-text-muted)] hover:border-[var(--plx-border-hover)]'
                      }`}
                    >
                      <Layers className="w-3.5 h-3.5 text-[var(--prism-secondary)]" />
                      <div>
                        <div className="font-semibold text-xs text-[var(--plx-text)]">All Pages</div>
                        <div className="text-[10px] text-[var(--plx-text-muted)]">
                          {pages.length} Pages with Tabbed Navigation
                        </div>
                      </div>
                    </button>
                  </div>
                </div>
              )}

              {/* Theme & Header Toggles */}
              <div className="grid grid-cols-2 gap-2 pt-1">
                <div className="flex items-center justify-between p-2.5 rounded-xl bg-[var(--plx-card)] border border-[var(--plx-border)]">
                  <span className="text-xs text-[var(--plx-text)] font-medium">Colorway</span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => setThemeMode('dark')}
                      className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                        themeMode === 'dark'
                          ? 'bg-[var(--prism-primary)]/20 text-[var(--prism-primary)] border border-[var(--prism-primary)]/40'
                          : 'text-[var(--plx-text-muted)] hover:text-[var(--plx-text)]'
                      }`}
                      title="Obsidian Dark Canvas"
                    >
                      <Moon className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setThemeMode('light')}
                      className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                        themeMode === 'light'
                          ? 'bg-[var(--prism-primary)]/20 text-[var(--prism-primary)] border border-[var(--prism-primary)]/40'
                          : 'text-[var(--plx-text-muted)] hover:text-[var(--plx-text)]'
                      }`}
                      title="Clean Light Canvas"
                    >
                      <Sun className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <label className="flex items-center justify-between p-2.5 rounded-xl bg-[var(--plx-card)] border border-[var(--plx-border)] cursor-pointer select-none">
                  <span className="text-xs text-[var(--plx-text)] font-medium">Executive Header</span>
                  <input
                    type="checkbox"
                    checked={includeHeader}
                    onChange={(e) => setIncludeHeader(e.target.checked)}
                    className="accent-[var(--prism-primary)] w-4 h-4 rounded cursor-pointer"
                  />
                </label>
              </div>

              {/* Standalone Capabilities Banner */}
              <div className="p-3.5 rounded-xl bg-[var(--prism-primary)]/5 border border-[var(--prism-primary)]/20 text-xs">
                <div className="flex items-center gap-2 text-[var(--prism-primary)] font-semibold text-[11px] uppercase tracking-wider mb-1">
                  <Globe className="w-3.5 h-3.5" />
                  <span>Interactive Standalone Web Dashboard</span>
                </div>
                <p className="text-[11px] text-[var(--plx-text-muted)] leading-relaxed">
                  Generates a single self-contained <code className="text-[var(--prism-primary)]">.html</code> file with embedded datasets and live client-side query execution. Anyone can open and interact with slicers, tabs, and charts in their browser with zero server dependencies or cloud accounts.
                </p>
              </div>
            </div>
          ) : format !== 'xlsx' ? (
            <div className="flex flex-col gap-4">
              {/* Scope (Only for PDF) */}
              {format === 'pdf' && (
                <div>
                  <label className="block text-xs font-mono uppercase text-[var(--plx-text-muted)] tracking-wider mb-2">
                    Pages Scope
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setScope('current')}
                      className={`flex items-center gap-2 p-2.5 rounded-xl border text-xs text-left transition-all ${
                        scope === 'current'
                          ? 'bg-[var(--prism-primary)]/10 border-[var(--prism-primary)] text-[var(--plx-text)]'
                          : 'bg-[var(--plx-card)] border-[var(--plx-border)] text-[var(--plx-text-muted)] hover:border-[var(--plx-border-hover)]'
                      }`}
                    >
                      <Sparkles className="w-3.5 h-3.5 text-[var(--prism-primary)]" />
                      <div>
                        <div className="font-semibold text-xs text-[var(--plx-text)]">Current Page</div>
                        <div className="text-[10px] text-[var(--plx-text-muted)] truncate max-w-[160px]">
                          {activePage?.title || 'Active Canvas'}
                        </div>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => setScope('all_pages')}
                      className={`flex items-center gap-2 p-2.5 rounded-xl border text-xs text-left transition-all ${
                        scope === 'all_pages'
                          ? 'bg-[var(--prism-primary)]/10 border-[var(--prism-primary)] text-[var(--plx-text)]'
                          : 'bg-[var(--plx-card)] border-[var(--plx-border)] text-[var(--plx-text-muted)] hover:border-[var(--plx-border-hover)]'
                      }`}
                    >
                      <Layers className="w-3.5 h-3.5 text-[var(--prism-secondary)]" />
                      <div>
                        <div className="font-semibold text-xs text-[var(--plx-text)]">All Pages</div>
                        <div className="text-[10px] text-[var(--plx-text-muted)]">
                          {pages.length} {pages.length === 1 ? 'Page' : 'Pages'} Multi-Page PDF
                        </div>
                      </div>
                    </button>
                  </div>
                </div>
              )}

              {/* Resolution & Scale */}
              <div>
                <label className="block text-xs font-mono uppercase text-[var(--plx-text-muted)] tracking-wider mb-2">
                  Resolution & Fidelity
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { scale: 1 as const, label: '1x Standard', desc: 'Fast, web size' },
                    { scale: 2 as const, label: '2x Retina HD', desc: 'Crisp presentation' },
                    { scale: 3 as const, label: '3x Ultra Print', desc: '300 DPI high-res' },
                  ].map((res) => (
                    <button
                      key={res.scale}
                      type="button"
                      onClick={() => setResolutionScale(res.scale)}
                      className={`p-2 rounded-xl border text-left transition-all ${
                        resolutionScale === res.scale
                          ? 'bg-[var(--prism-primary)]/10 border-[var(--prism-primary)] text-[var(--prism-primary)]'
                          : 'bg-[var(--plx-card)] border-[var(--plx-border)] text-[var(--plx-text-muted)] hover:border-[var(--plx-border-hover)]'
                      }`}
                    >
                      <div className="font-bold text-xs">{res.label}</div>
                      <div className="text-[10px] opacity-75">{res.desc}</div>
                    </button>
                  ))}
                </div>
              </div>

              {/* Theme & Header Toggles */}
              <div className="grid grid-cols-2 gap-2 pt-1">
                {/* Visual Theme Selection */}
                <div className="flex items-center justify-between p-2.5 rounded-xl bg-[var(--plx-card)] border border-[var(--plx-border)]">
                  <span className="text-xs text-[var(--plx-text)] font-medium">Colorway</span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => setThemeMode('dark')}
                      className={`p-1.5 rounded-lg transition-colors ${
                        themeMode === 'dark'
                          ? 'bg-[var(--prism-primary)]/20 text-[var(--prism-primary)] border border-[var(--prism-primary)]/40'
                          : 'text-[var(--plx-text-muted)] hover:text-[var(--plx-text)]'
                      }`}
                      title="Obsidian Dark Canvas"
                    >
                      <Moon className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setThemeMode('light')}
                      className={`p-1.5 rounded-lg transition-colors ${
                        themeMode === 'light'
                          ? 'bg-[var(--prism-primary)]/20 text-[var(--prism-primary)] border border-[var(--prism-primary)]/40'
                          : 'text-[var(--plx-text-muted)] hover:text-[var(--plx-text)]'
                      }`}
                      title="Clean Light Canvas"
                    >
                      <Sun className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {/* Header Toggle */}
                <label className="flex items-center justify-between p-2.5 rounded-xl bg-[var(--plx-card)] border border-[var(--plx-border)] cursor-pointer select-none">
                  <span className="text-xs text-[var(--plx-text)] font-medium">Executive Header</span>
                  <input
                    type="checkbox"
                    checked={includeHeader}
                    onChange={(e) => setIncludeHeader(e.target.checked)}
                    className="accent-[var(--prism-primary)] w-4 h-4 rounded cursor-pointer"
                  />
                </label>
              </div>
            </div>
          ) : (
            /* Excel Workbook Summary */
            <div className="p-4 rounded-xl bg-[var(--plx-card)] border border-[var(--plx-border)] flex flex-col gap-2 font-mono text-xs">
              <div className="flex items-center gap-2 text-[var(--prism-primary)] font-semibold text-[11px] uppercase tracking-wider">
                <FileSpreadsheet className="w-3.5 h-3.5" />
                <span>Multi-Sheet Excel Workbook</span>
              </div>
              <p className="text-[11px] text-[var(--plx-text-muted)]">
                Directly extracts complete relational tables from DuckDB into individual Excel worksheets:
              </p>
              <div className="flex flex-wrap gap-1.5 pt-1">
                {tables.map((t) => (
                  <span
                    key={t.name}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-[var(--plx-bg)] border border-[var(--plx-border)] text-[10px] text-[var(--plx-text)]"
                  >
                    <CheckCircle className="w-2.5 h-2.5 text-[var(--prism-success)]" />
                    <span>{t.name} ({t.rowCount} rows)</span>
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Progress Indicator */}
          {isExporting && (
            <div className="p-3.5 rounded-xl bg-[var(--plx-card)] border border-[var(--prism-primary)]/40 flex flex-col gap-2 font-mono text-xs">
              <div className="flex items-center justify-between text-[11px]">
                <div className="flex items-center gap-2 text-[var(--prism-primary)]">
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>{progressMsg}</span>
                </div>
                <span className="text-[var(--plx-text-muted)]">{progressPercent}%</span>
              </div>
              <div className="w-full h-1.5 rounded-full bg-[var(--plx-bg)] overflow-hidden">
                <div
                  className="h-full bg-[var(--prism-primary)] transition-all duration-200"
                  style={{ width: `${progressPercent}%` }}
                />
              </div>
            </div>
          )}

        </form>

        {/* Footer Actions */}
        <div className="flex items-center justify-end gap-3 px-5 py-3 border-t border-[var(--plx-border)] bg-[var(--plx-card)]/30 shrink-0">
          <button
            type="button"
            onClick={onClose}
            disabled={isExporting}
            className="px-4 py-1.5 rounded-lg text-xs font-medium text-[var(--plx-text-muted)] hover:text-[var(--plx-text)] hover:bg-[var(--plx-card)] transition-colors cursor-pointer"
          >
            Cancel
          </button>
          <button
            form="export-report-form"
            type="submit"
            disabled={isExporting || !dashboardTitle.trim()}
            className="flex items-center gap-2 px-5 py-2 rounded-lg bg-[var(--prism-primary)] text-[var(--plx-bg)] text-xs font-bold hover:opacity-95 disabled:opacity-50 transition-all cursor-pointer shadow-md"
          >
            {isExporting ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                <span>Generating Deliverable...</span>
              </>
            ) : (
              <>
                <Download className="w-3.5 h-3.5" />
                <span>
                  Export {format.toUpperCase()}{' '}
                  {format === 'pdf' && scope === 'all_pages' ? `(${pages.length} Pages)` : ''}
                </span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
};

