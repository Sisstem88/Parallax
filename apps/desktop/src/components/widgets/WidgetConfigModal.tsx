import React, { useState, useEffect, useMemo } from 'react';
import {
  X,
  BarChart3,
  TrendingUp,
  PieChart,
  Zap,
  Table as TableIcon,
  Check,
  Sliders,
  Database,
  Sparkles,
  Calendar,
  Filter,
  Layers,
  FileEdit,
  Bookmark,
  FileText,
  AlertTriangle,
  AlignLeft,
  AlignCenter,
  AlignRight,
} from 'lucide-react';
import type { ChartType, DateTruncInterval } from '../canvas/canvasTypes';
import { useCatalogStore } from '../../store/catalogStore';
import { useCanvasStore } from '../../store/canvasStore';
import { useThemeStore } from '../../store/themeStore';
import { RichTextEditor } from './editorial/RichTextEditor';

interface WidgetConfigModalProps {
  isOpen: boolean;
  widgetId: string | null;
  onClose: () => void;
}

export const WidgetConfigModal: React.FC<WidgetConfigModalProps> = ({
  isOpen,
  widgetId,
  onClose,
}) => {
  const { widgets, updateWidgetConfig, updateWidgetTitle, updateWidgetBounds } = useCanvasStore();
  const { tables } = useCatalogStore();
  const { setToast } = useThemeStore();

  const activeWidget = useMemo(
    () => widgets.find((w) => w.id === widgetId) || null,
    [widgets, widgetId]
  );

  const [title, setTitle] = useState('');
  const [chartType, setChartType] = useState<ChartType>('bar');
  const [selectedTable, setSelectedTable] = useState('');
  const [dimensionField, setDimensionField] = useState('');
  const [metricField, setMetricField] = useState('');
  const [dateTrunc, setDateTrunc] = useState<DateTruncInterval | undefined>(undefined);
  const [aggregation, setAggregation] = useState<'SUM' | 'AVG' | 'COUNT' | 'MIN' | 'MAX' | 'COUNT_DISTINCT'>('SUM');
  const [format, setFormat] = useState<'number' | 'currency' | 'percentage' | 'duration'>('number');
  const [sortDirection, setSortDirection] = useState<'ASC' | 'DESC'>('DESC');
  const [limit, setLimit] = useState<number>(20);

  // Editorial state
  const isEditorial = Boolean(
    activeWidget?.config?.chartType?.startsWith('annotation_')
  );
  const [editorialType, setEditorialType] = useState<
    'annotation_divider' | 'annotation_text' | 'annotation_callout'
  >('annotation_text');
  const [editorialTitle, setEditorialTitle] = useState('');
  const [dividerSubtitle, setDividerSubtitle] = useState('');
  const [calloutType, setCalloutType] = useState<'info' | 'warning' | 'success' | 'note'>('info');
  const [fontSize, setFontSize] = useState<'sm' | 'base' | 'lg' | 'xl'>('base');
  const [textAlignment, setTextAlignment] = useState<'left' | 'center' | 'right'>('left');
  const [textContent, setTextContent] = useState('');
  const [autoFitBounds, setAutoFitBounds] = useState(false);

  // Pivot Matrix visual state
  const [primaryRowField, setPrimaryRowField] = useState('');
  const [secondaryRowField, setSecondaryRowField] = useState('');
  const [columnPivotField, setColumnPivotField] = useState('');
  const [showSubtotals, setShowSubtotals] = useState(true);
  const [showGrandTotals, setShowGrandTotals] = useState(true);
  const [showHeatmap, setShowHeatmap] = useState(true);

  // Sync state when active widget changes
  useEffect(() => {
    if (!activeWidget) return;
    setTitle(activeWidget.title);

    const cfg = activeWidget.config;
    if (cfg?.chartType?.startsWith('annotation_')) {
      const etype = cfg.chartType as
        | 'annotation_divider'
        | 'annotation_text'
        | 'annotation_callout';
      setEditorialType(etype);
      setEditorialTitle(
        activeWidget.title ||
          (etype === 'annotation_divider'
            ? cfg.dividerTitle || '01. Executive Overview & Metrics'
            : etype === 'annotation_callout'
            ? 'Attention Required'
            : 'Executive Summary')
      );
      setDividerSubtitle(cfg.dividerSubtitle || '');
      setCalloutType(cfg.calloutType || 'warning');
      setFontSize(cfg.fontSize || 'base');
      setTextAlignment(cfg.textAlignment || 'left');
      setTextContent(cfg.textContent || '');
      setAutoFitBounds(false);
      return;
    }

    if (cfg) {
      setChartType(cfg.chartType || 'bar');
      setSelectedTable(cfg.table || tables[0]?.name || '');
      setDimensionField(cfg.dimensionField || '');
      setDateTrunc(cfg.dateTrunc);
      setMetricField(cfg.metricField || '');
      setAggregation(cfg.aggregation || 'SUM');
      setFormat(cfg.format || 'number');
      setSortDirection(cfg.sortDirection || 'DESC');
      setLimit(cfg.limit || 20);

      // Pivot fields
      setPrimaryRowField(cfg.rowFields?.[0] || cfg.dimensionField || '');
      setSecondaryRowField(cfg.rowFields?.[1] || '');
      setColumnPivotField(cfg.columnPivotField || '');
      setShowSubtotals(cfg.showSubtotals ?? true);
      setShowGrandTotals(cfg.showGrandTotals ?? true);
      setShowHeatmap(cfg.showHeatmap ?? true);
    } else {
      // Smart defaults from table
      const firstTable = tables[0];
      setSelectedTable(firstTable?.name || '');
      const numCol = firstTable?.columns.find((c) => c.type === 'INT' || c.type === 'FLOAT')?.name;
      const strCol = firstTable?.columns.find((c) => c.type === 'VARCHAR')?.name;
      setMetricField(numCol || firstTable?.columns[0]?.name || 'id');
      setDimensionField(strCol || firstTable?.columns[1]?.name || 'category');
      setDateTrunc(undefined);

      setPrimaryRowField(strCol || firstTable?.columns[0]?.name || '');
      setSecondaryRowField('');
      setColumnPivotField('');
      setShowSubtotals(true);
      setShowGrandTotals(true);
      setShowHeatmap(true);
    }
  }, [activeWidget, tables]);

  // Current table's columns
  const currentTableColumns = useMemo(() => {
    const table = tables.find((t) => t.name === selectedTable);
    return table ? table.columns : [];
  }, [tables, selectedTable]);

  const selectedCol = currentTableColumns.find((c) => c.name === dimensionField);
  const isDateColumn = selectedCol?.type === 'TIMESTAMP' || /date|time|created|day|month|year/i.test(dimensionField);

  const isPivot = chartType === 'pivot_matrix';
  const isSlicer = chartType === 'slicer_date' || chartType === 'slicer_category';

  if (!isOpen || !activeWidget) return null;

  const handleApply = () => {
    if (isEditorial) {
      const cleanTitle = editorialTitle.trim() || 'Editorial Artifact';
      updateWidgetTitle(activeWidget.id, cleanTitle);
      updateWidgetConfig(activeWidget.id, {
        chartType: editorialType,
        table: '',
        dividerTitle: editorialType === 'annotation_divider' ? cleanTitle : undefined,
        dividerSubtitle: editorialType === 'annotation_divider' ? dividerSubtitle : undefined,
        calloutType: editorialType === 'annotation_callout' ? calloutType : undefined,
        fontSize: editorialType === 'annotation_text' ? fontSize : undefined,
        textAlignment: editorialType === 'annotation_text' ? textAlignment : undefined,
        textContent,
      });
      if (autoFitBounds) {
        if (editorialType === 'annotation_callout') {
          const w = activeWidget.width || 380;
          const charsPerLine = Math.max(18, Math.floor((w - 56) / 7.2));
          const lines = (textContent || '').split('\n').reduce((acc, l) => acc + Math.max(1, Math.ceil(l.length / charsPerLine)), 0);
          const naturalHeight = Math.max(100, Math.min(360, 92 + lines * 20));
          updateWidgetBounds(activeWidget.id, activeWidget.width, naturalHeight, activeWidget.x, activeWidget.y);
        } else if (editorialType === 'annotation_text') {
          const w = activeWidget.width || 500;
          const charsPerLine = Math.max(22, Math.floor((w - 48) / 7.8));
          const lines = (textContent || '').split('\n').reduce((acc, l) => acc + Math.max(1, Math.ceil(l.length / charsPerLine)), 0);
          const naturalHeight = Math.max(120, Math.min(500, 84 + lines * 22));
          updateWidgetBounds(activeWidget.id, activeWidget.width, naturalHeight, activeWidget.x, activeWidget.y);
        }
      }

      setToast(`Updated editorial content for "${cleanTitle}"`);
      onClose();
      return;
    }

    const rowFields = [primaryRowField, secondaryRowField].filter(Boolean);

    updateWidgetTitle(
      activeWidget.id,
      title.trim() ||
        (isSlicer ? 'Interactive Filter Slicer' : isPivot ? 'Hierarchical Pivot Matrix' : 'Custom Chart')
    );
    updateWidgetConfig(activeWidget.id, {
      chartType,
      table: selectedTable,
      dimensionField: chartType === 'table' ? undefined : (isPivot ? primaryRowField : dimensionField),
      dateTrunc: (chartType !== 'table' && chartType !== 'kpi' && !isSlicer && !isPivot) ? dateTrunc : undefined,
      metricField: (chartType === 'table' || isSlicer) ? undefined : metricField,
      aggregation: isSlicer ? undefined : aggregation,
      format: isSlicer ? undefined : format,
      sortDirection: isSlicer ? undefined : sortDirection,
      limit: isSlicer ? 100 : isPivot ? 1000 : limit,
      rowFields: isPivot ? rowFields : undefined,
      columnPivotField: isPivot ? columnPivotField || undefined : undefined,
      showSubtotals: isPivot ? showSubtotals : undefined,
      showGrandTotals: isPivot ? showGrandTotals : undefined,
      showHeatmap: isPivot ? showHeatmap : undefined,
    });

    setToast(`Updated configuration for "${title || 'Widget'}"`);
    onClose();
  };

  if (isEditorial) {
    const editorialTypes = [
      {
        type: 'annotation_divider' as const,
        label: 'Section Divider',
        desc: 'Chapter banner with subtitle',
        icon: Bookmark,
      },
      {
        type: 'annotation_text' as const,
        label: 'Narrative Text Box',
        desc: 'Rich takeaways & bulleted insights',
        icon: FileText,
      },
      {
        type: 'annotation_callout' as const,
        label: 'Callout Card',
        desc: 'Status badge & highlighted note',
        icon: AlertTriangle,
      },
    ];

    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs font-sans select-none animate-in fade-in duration-150">
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="editorial-config-modal-title"
          className="relative w-full max-w-xl bg-[var(--plx-surface)] border border-[var(--plx-border)] rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]"
        >
          {/* Header */}
          <div className="p-4 border-b border-[var(--plx-border)] bg-[var(--plx-card-header)] flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-7 h-7 rounded-lg bg-[var(--prism-primary)]/15 border border-[var(--prism-primary)]/40 flex items-center justify-center text-[var(--prism-primary)]">
                <FileEdit className="w-4 h-4" />
              </div>
              <div>
                <h3 id="editorial-config-modal-title" className="font-display font-semibold text-sm text-[var(--plx-text)] tracking-wide">
                  Configure Editorial Content
                </h3>
                <p className="text-[11px] text-[var(--plx-text-muted)] font-mono">
                  Refine rich narrative copy, status levels, typography, and styling
                </p>
              </div>
            </div>
            <button
              onClick={onClose}
              aria-label="Close editorial configuration modal"
              className="p-1.5 rounded-lg text-[var(--plx-text-muted)] hover:text-[var(--plx-text)] hover:bg-[var(--plx-card)] transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Body */}
          <div className="p-5 flex flex-col gap-4 overflow-y-auto flex-1 custom-scrollbar">
            {/* 1. Artifact Type Switcher */}
            <div>
              <label className="block text-xs font-semibold text-[var(--plx-text-muted)] mb-1.5 font-mono">
                EDITORIAL ARTIFACT TYPE
              </label>
              <div className="grid grid-cols-3 gap-2">
                {editorialTypes.map(({ type, label, desc, icon: EIcon }) => (
                  <button
                    key={type}
                    type="button"
                    onClick={() => setEditorialType(type)}
                    className={`flex flex-col items-center gap-1.5 p-3 rounded-xl border text-center transition-all ${
                      editorialType === type
                        ? 'bg-[var(--prism-primary)]/15 border-[var(--prism-primary)] text-[var(--prism-primary)] shadow-sm'
                        : 'bg-[var(--plx-card)] border-[var(--plx-border)] text-[var(--plx-text-muted)] hover:text-[var(--plx-text)] hover:border-[var(--plx-border-hover)]'
                    }`}
                  >
                    <EIcon className="w-5 h-5 shrink-0" />
                    <div>
                      <div className="text-xs font-semibold font-display">{label}</div>
                      <div className="text-[9px] text-[var(--plx-text-muted)] font-mono leading-tight mt-0.5">
                        {desc}
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            </div>

            {/* 2. Artifact Title */}
            <div>
              <label className="block text-xs font-semibold text-[var(--plx-text-muted)] mb-1.5 font-mono">
                {editorialType === 'annotation_divider'
                  ? 'SECTION BANNER TITLE'
                  : editorialType === 'annotation_callout'
                  ? 'CALLOUT TITLE'
                  : 'NARRATIVE TITLE'}
              </label>
              <input
                type="text"
                value={editorialTitle}
                onChange={(e) => setEditorialTitle(e.target.value)}
                placeholder="e.g., 01. Strategic Executive Summary"
                style={{
                  backgroundColor: 'var(--plx-card, #12141a)',
                  color: 'var(--plx-text, #f0f2f5)',
                  borderColor: 'var(--plx-border)',
                }}
                className="w-full px-3 py-2 rounded-lg border text-xs focus:border-[var(--prism-primary)] outline-none transition-colors"
              />
            </div>

            {/* 3. Type-Specific Controls */}
            {editorialType === 'annotation_divider' && (
              <div className="flex flex-col gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[var(--plx-text-muted)] mb-1.5 font-mono">
                    SECTION SUBTITLE / CONTEXT
                  </label>
                  <input
                    type="text"
                    value={dividerSubtitle}
                    onChange={(e) => setDividerSubtitle(e.target.value)}
                    placeholder="e.g., Cross-functional telemetry and operational performance indicators"
                    style={{
                      backgroundColor: 'var(--plx-card, #12141a)',
                      color: 'var(--plx-text, #f0f2f5)',
                      borderColor: 'var(--plx-border)',
                    }}
                    className="w-full px-3 py-2 rounded-lg border text-xs focus:border-[var(--prism-primary)] outline-none transition-colors"
                  />
                </div>

                {/* Live Divider Preview */}
                <div className="p-3.5 rounded-xl border border-[var(--plx-border)] bg-[var(--plx-card)]">
                  <div className="text-[10px] font-mono text-[var(--plx-text-muted)] uppercase tracking-wider mb-2">
                    Live Banner Preview
                  </div>
                  <div className="flex items-center gap-2">
                    <Bookmark className="w-4 h-4 text-[var(--prism-primary)]" />
                    <div>
                      <div className="text-sm font-bold text-[var(--plx-text)] font-display">
                        {editorialTitle || 'Section Title'}
                      </div>
                      {dividerSubtitle && (
                        <div className="text-xs text-[var(--plx-text-muted)] font-mono">
                          {dividerSubtitle}
                        </div>
                      )}
                    </div>
                  </div>
                  <div className="w-full h-[2px] bg-gradient-to-r from-[var(--prism-primary)] via-[var(--prism-secondary)] to-transparent opacity-80 mt-2.5" />
                </div>
              </div>
            )}

            {editorialType === 'annotation_callout' && (
              <div className="flex flex-col gap-3">
                {/* Callout Status Variant Pills */}
                <div>
                  <label className="block text-xs font-semibold text-[var(--plx-text-muted)] mb-1.5 font-mono">
                    STATUS ALERT LEVEL
                  </label>
                  <div className="grid grid-cols-4 gap-2">
                    {[
                      { type: 'info' as const, label: 'Information', color: 'text-sky-400 border-sky-500/40' },
                      { type: 'warning' as const, label: 'Warning', color: 'text-amber-400 border-amber-500/40' },
                      { type: 'success' as const, label: 'Success', color: 'text-emerald-400 border-emerald-500/40' },
                      { type: 'note' as const, label: 'Executive Note', color: 'text-indigo-400 border-indigo-500/40' },
                    ].map((opt) => (
                      <button
                        key={opt.type}
                        type="button"
                        onClick={() => setCalloutType(opt.type)}
                        className={`p-2 rounded-lg border text-xs font-medium font-mono text-center transition-all ${
                          calloutType === opt.type
                            ? `bg-[var(--plx-card)] ${opt.color} shadow-sm ring-1 ring-[var(--prism-primary)] font-bold`
                            : 'bg-[var(--plx-card)] border-[var(--plx-border)] text-[var(--plx-text-muted)] hover:text-[var(--plx-text)]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Callout Message Rich Editor */}
                <div>
                  <label className="block text-xs font-semibold text-[var(--plx-text-muted)] mb-1.5 font-mono">
                    CALLOUT MESSAGE (RICH TEXT)
                  </label>
                  <RichTextEditor
                    value={textContent}
                    onChange={setTextContent}
                    compact={true}
                    minRows={3}
                    placeholder="Type key takeaway (# heading, **bold**, ==highlight==)..."
                  />
                </div>
              </div>
            )}

            {editorialType === 'annotation_text' && (
              <div className="flex flex-col gap-3">
                {/* Typography Controls */}
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-[var(--plx-text-muted)] mb-1.5 font-mono">
                      FONT SIZE
                    </label>
                    <div className="grid grid-cols-4 gap-1 p-0.5 rounded-lg bg-[var(--plx-card)] border border-[var(--plx-border)]">
                      {(['sm', 'base', 'lg', 'xl'] as const).map((sz) => (
                        <button
                          key={sz}
                          type="button"
                          onClick={() => setFontSize(sz)}
                          className={`py-1 text-[11px] font-mono rounded uppercase transition-colors ${
                            fontSize === sz
                              ? 'bg-[var(--plx-surface)] text-[var(--prism-primary)] font-bold border border-[var(--plx-border)]'
                              : 'text-[var(--plx-text-muted)] hover:text-[var(--plx-text)]'
                          }`}
                        >
                          {sz}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[var(--plx-text-muted)] mb-1.5 font-mono">
                      TEXT ALIGNMENT
                    </label>
                    <div className="grid grid-cols-3 gap-1 p-0.5 rounded-lg bg-[var(--plx-card)] border border-[var(--plx-border)]">
                      {[
                        { align: 'left' as const, icon: AlignLeft },
                        { align: 'center' as const, icon: AlignCenter },
                        { align: 'right' as const, icon: AlignRight },
                      ].map(({ align, icon: AIcon }) => (
                        <button
                          key={align}
                          type="button"
                          onClick={() => setTextAlignment(align)}
                          className={`py-1 flex items-center justify-center rounded transition-colors ${
                            textAlignment === align
                              ? 'bg-[var(--plx-surface)] text-[var(--prism-primary)] font-bold border border-[var(--plx-border)]'
                              : 'text-[var(--plx-text-muted)] hover:text-[var(--plx-text)]'
                          }`}
                        >
                          <AIcon className="w-3.5 h-3.5" />
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Narrative Copy Rich Editor */}
                <div>
                  <label className="block text-xs font-semibold text-[var(--plx-text-muted)] mb-1.5 font-mono">
                    NARRATIVE COPY (RICH TEXT)
                  </label>
                  <RichTextEditor
                    value={textContent}
                    onChange={setTextContent}
                    minRows={6}
                    placeholder="Type executive takeaways (# title, • bullet points, > quotes)..."
                  />
                </div>
              </div>
            )}
          </div>

          {/* Footer */}
          <div className="p-4 border-t border-[var(--plx-border)] bg-[var(--plx-card-header)] flex items-center justify-between gap-2.5">
            <label className="flex items-center gap-2 cursor-pointer text-xs font-mono text-[var(--plx-text-muted)] hover:text-[var(--plx-text)] transition-colors select-none">
              <input
                type="checkbox"
                checked={autoFitBounds}
                onChange={(e) => setAutoFitBounds(e.target.checked)}
                className="rounded border-[var(--plx-border)] text-[var(--prism-primary)] focus:ring-0 cursor-pointer"
              />
              <span>Auto-fit card height to content</span>
              <span className="text-[10px] text-[var(--plx-text-muted)] hidden sm:inline">
                (Unchecked preserves your exact canvas card shape)
              </span>
            </label>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-xl border border-[var(--plx-border)] text-xs text-[var(--plx-text-muted)] hover:text-[var(--plx-text)] hover:bg-[var(--plx-card)] transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleApply}
                className="px-4 py-2 rounded-xl bg-[var(--prism-primary)] text-[var(--plx-bg)] font-semibold text-xs hover:opacity-90 active:scale-95 transition-all shadow-md flex items-center gap-1.5 cursor-pointer"
              >
                <Check className="w-4 h-4 stroke-[2.5]" />
                Apply Changes
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const chartTypes: { type: ChartType; label: string; icon: React.FC<{ className?: string }> }[] = [
    { type: 'bar', label: 'Bar Chart', icon: BarChart3 },
    { type: 'line', label: 'Line Chart', icon: TrendingUp },
    { type: 'area', label: 'Area Chart', icon: Sparkles },
    { type: 'donut', label: 'Donut Chart', icon: PieChart },
    { type: 'kpi', label: 'KPI Metric', icon: Zap },
    { type: 'table', label: 'Data Grid', icon: TableIcon },
    { type: 'pivot_matrix', label: 'Pivot Matrix', icon: Layers },
    { type: 'slicer_date', label: 'Date Slicer', icon: Calendar },
    { type: 'slicer_category', label: 'Category Slicer', icon: Filter },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs font-mono select-none animate-in fade-in duration-150">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="widget-config-modal-title"
        className="relative w-full max-w-lg bg-[var(--plx-surface)] border border-[var(--plx-border)] rounded-2xl shadow-2xl overflow-hidden flex flex-col"
      >
        {/* Header */}
        <div className="p-4 border-b border-[var(--plx-border)] bg-[var(--plx-card-header)] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Sliders className="w-4 h-4 text-[var(--prism-primary)]" />
            <h3 id="widget-config-modal-title" className="font-display font-semibold text-sm text-[var(--plx-text)] tracking-wide">
              Configure Visual Widget
            </h3>
          </div>
          <button
            onClick={onClose}
            aria-label="Close widget configuration modal"
            className="p-1 rounded-lg text-[var(--plx-text-muted)] hover:text-[var(--plx-text)] hover:bg-[var(--plx-card)] transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Content Body */}
        <div className="p-5 flex flex-col gap-4 overflow-y-auto max-h-[75vh]">
          {/* 1. Widget Title */}
          <div>
            <label className="block text-xs font-semibold text-[var(--plx-text-muted)] mb-1.5">
              Widget Title
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Monthly Revenue by Region"
              className="w-full px-3 py-2 rounded-lg bg-[var(--plx-card)] border border-[var(--plx-border)] text-xs text-[var(--plx-text)] focus:border-[var(--prism-primary)] outline-hidden transition-colors"
            />
          </div>

          {/* 2. Chart Type Picker */}
          <div>
            <label className="block text-xs font-semibold text-[var(--plx-text-muted)] mb-1.5">
              Visualisation Type
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {chartTypes.map(({ type, label, icon: Icon }) => (
                <button
                  key={type}
                  type="button"
                  onClick={() => setChartType(type)}
                  className={`flex flex-col items-center gap-1.5 p-2.5 rounded-xl border text-xs transition-all ${
                    chartType === type
                      ? 'bg-[var(--prism-primary)]/15 border-[var(--prism-primary)] text-[var(--prism-primary)] shadow-sm'
                      : 'bg-[var(--plx-card)] border-[var(--plx-border)] text-[var(--plx-text-muted)] hover:text-[var(--plx-text)] hover:border-[var(--plx-border-hover)]'
                  }`}
                >
                  <Icon className="w-5 h-5" />
                  <span className="text-[11px] font-semibold text-center">{label}</span>
                </button>
              ))}
            </div>
          </div>

          {/* 3. Data Source Table */}
          <div>
            <label className="block text-xs font-semibold text-[var(--plx-text-muted)] mb-1.5">
              Target Data Source Table
            </label>
            <div className="relative">
              <select
                value={selectedTable}
                onChange={(e) => {
                  setSelectedTable(e.target.value);
                  const tbl = tables.find((t) => t.name === e.target.value);
                  if (tbl && tbl.columns.length > 0) {
                    setMetricField(tbl.columns[0].name);
                    setDimensionField(tbl.columns[1]?.name || tbl.columns[0].name);
                  }
                }}
                className="w-full px-3 py-2 rounded-lg bg-[var(--plx-card)] border border-[var(--plx-border)] text-xs text-[var(--plx-text)] focus:border-[var(--prism-primary)] outline-hidden transition-colors cursor-pointer appearance-none"
              >
                {tables.map((t) => (
                  <option key={t.name} value={t.name}>
                    {t.name} ({t.format.toUpperCase()} • {t.rowCount} rows)
                  </option>
                ))}
              </select>
              <Database className="w-3.5 h-3.5 text-[var(--plx-text-muted)] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>
          </div>

          {/* 4. Slicer Target Column Well */}
          {isSlicer && (
            <div className="p-3.5 rounded-xl bg-[var(--prism-primary)]/10 border border-[var(--prism-primary)]/25 flex flex-col gap-2 animate-in fade-in">
              <label className="text-xs font-semibold text-[var(--prism-primary)] flex items-center gap-1.5">
                {chartType === 'slicer_date' ? (
                  <>
                    <Calendar className="w-4 h-4" />
                    <span>Target Date / Time Column to Filter (Timeline)</span>
                  </>
                ) : (
                  <>
                    <Filter className="w-4 h-4" />
                    <span>Target Category Column to Filter (Multi-Select)</span>
                  </>
                )}
              </label>
              <select
                value={dimensionField}
                onChange={(e) => setDimensionField(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-[var(--plx-card)] border border-[var(--plx-border)] text-xs text-[var(--plx-text)] focus:border-[var(--prism-primary)] outline-hidden transition-colors cursor-pointer"
              >
                {currentTableColumns.map((col) => (
                  <option key={col.name} value={col.name}>
                    {col.name} ({col.type})
                  </option>
                ))}
              </select>
              <div className="text-[10px] text-[var(--plx-text-muted)] font-mono">
                {chartType === 'slicer_date'
                  ? 'Controls all connected canvas charts via interactive date range slider (BETWEEN filter).'
                  : 'Controls all connected canvas charts via multi-select checklist (IN filter).'}
              </div>
            </div>
          )}

          {/* 4. Pivot Matrix Configuration Well */}
          {isPivot && (
            <div className="p-3.5 rounded-xl bg-[var(--plx-card)] border border-[var(--prism-primary)]/40 flex flex-col gap-3 animate-in fade-in">
              <div className="flex items-center justify-between pb-2 border-b border-[var(--plx-border)]">
                <span className="text-xs font-semibold text-[var(--prism-primary)] flex items-center gap-1.5">
                  <Layers className="w-4 h-4" />
                  Pivot Matrix Hierarchy & Aggregations
                </span>
                <span className="text-[10px] text-[var(--plx-text-muted)]">Power BI Matrix Model</span>
              </div>

              {/* Row Hierarchy: Level 1 & Level 2 */}
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[11px] font-semibold text-[var(--plx-text-muted)] mb-1">
                    Row Group Level 1 (Primary)
                  </label>
                  <select
                    value={primaryRowField}
                    onChange={(e) => setPrimaryRowField(e.target.value)}
                    className="w-full px-2.5 py-1.5 rounded-lg bg-[var(--plx-surface)] border border-[var(--plx-border)] text-xs text-[var(--plx-text)] focus:border-[var(--prism-primary)] outline-hidden cursor-pointer"
                  >
                    {currentTableColumns.map((col) => (
                      <option key={col.name} value={col.name}>
                        {col.name} ({col.type})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-[var(--plx-text-muted)] mb-1">
                    Row Group Level 2 (Sub-Group)
                  </label>
                  <select
                    value={secondaryRowField}
                    onChange={(e) => setSecondaryRowField(e.target.value)}
                    className="w-full px-2.5 py-1.5 rounded-lg bg-[var(--plx-surface)] border border-[var(--plx-border)] text-xs text-[var(--plx-text)] focus:border-[var(--prism-primary)] outline-hidden cursor-pointer"
                  >
                    <option value="">(None - 1 Level)</option>
                    {currentTableColumns
                      .filter((c) => c.name !== primaryRowField)
                      .map((col) => (
                        <option key={col.name} value={col.name}>
                          {col.name} ({col.type})
                        </option>
                      ))}
                  </select>
                </div>
              </div>

              {/* Column Pivot Field */}
              <div>
                <label className="block text-[11px] font-semibold text-[var(--plx-text-muted)] mb-1">
                  Transposed Column Pivot (Horizontal)
                </label>
                <select
                  value={columnPivotField}
                  onChange={(e) => setColumnPivotField(e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded-lg bg-[var(--plx-surface)] border border-[var(--plx-border)] text-xs text-[var(--plx-text)] focus:border-[var(--prism-primary)] outline-hidden cursor-pointer"
                >
                  <option value="">(None - Single Total Column)</option>
                  {currentTableColumns
                    .filter((c) => c.name !== primaryRowField && c.name !== secondaryRowField)
                    .map((col) => (
                      <option key={col.name} value={col.name}>
                        {col.name} ({col.type})
                      </option>
                    ))}
                </select>
              </div>

              {/* Metric & Aggregation */}
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[11px] font-semibold text-[var(--plx-text-muted)] mb-1">
                    Value Measure Column
                  </label>
                  <select
                    value={metricField}
                    onChange={(e) => setMetricField(e.target.value)}
                    className="w-full px-2.5 py-1.5 rounded-lg bg-[var(--plx-surface)] border border-[var(--plx-border)] text-xs text-[var(--plx-text)] focus:border-[var(--prism-primary)] outline-hidden cursor-pointer"
                  >
                    {currentTableColumns.map((col) => (
                      <option key={col.name} value={col.name}>
                        {col.name} ({col.type})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-[var(--plx-text-muted)] mb-1">
                    Aggregation
                  </label>
                  <select
                    value={aggregation}
                    onChange={(e) => setAggregation(e.target.value as any)}
                    className="w-full px-2.5 py-1.5 rounded-lg bg-[var(--plx-surface)] border border-[var(--plx-border)] text-xs text-[var(--plx-text)] focus:border-[var(--prism-primary)] outline-hidden cursor-pointer"
                  >
                    <option value="SUM">SUM (Total)</option>
                    <option value="AVG">AVG (Average)</option>
                    <option value="COUNT">COUNT (Rows)</option>
                    <option value="MIN">MIN (Minimum)</option>
                    <option value="MAX">MAX (Maximum)</option>
                    <option value="COUNT_DISTINCT">COUNT DISTINCT</option>
                  </select>
                </div>
              </div>

              {/* Toggles */}
              <div className="flex items-center justify-between pt-2 border-t border-[var(--plx-border)] text-[11px] text-[var(--plx-text)]">
                <label className="flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={showSubtotals}
                    onChange={(e) => setShowSubtotals(e.target.checked)}
                    className="rounded accent-[var(--prism-primary)]"
                  />
                  <span>Subtotals</span>
                </label>

                <label className="flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={showGrandTotals}
                    onChange={(e) => setShowGrandTotals(e.target.checked)}
                    className="rounded accent-[var(--prism-primary)]"
                  />
                  <span>Grand Totals</span>
                </label>

                <label className="flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={showHeatmap}
                    onChange={(e) => setShowHeatmap(e.target.checked)}
                    className="rounded accent-[var(--prism-primary)]"
                  />
                  <span>Heatmap Glow</span>
                </label>
              </div>
            </div>
          )}

          {/* Standard Dimension & Metric Wells (if not Table, not Slicer, not Pivot) */}
          {chartType !== 'table' && !isSlicer && !isPivot && (
            <div className="grid grid-cols-2 gap-3">
              {/* Category / Dimension (X-Axis) */}
              {chartType !== 'kpi' && (
                <div>
                  <label className="block text-xs font-semibold text-[var(--plx-text-muted)] mb-1.5">
                    Category (X-Axis Dimension)
                  </label>
                  <select
                    value={dimensionField}
                    onChange={(e) => {
                      const val = e.target.value;
                      setDimensionField(val);
                      const col = currentTableColumns.find((c) => c.name === val);
                      if (col?.type === 'TIMESTAMP' || /date|time|created|day|month|year/i.test(val)) {
                        setDateTrunc('MONTH');
                      } else {
                        setDateTrunc(undefined);
                      }
                    }}
                    className="w-full px-3 py-2 rounded-lg bg-[var(--plx-card)] border border-[var(--plx-border)] text-xs text-[var(--plx-text)] focus:border-[var(--prism-primary)] outline-hidden transition-colors cursor-pointer"
                  >
                    {currentTableColumns.map((col) => (
                      <option key={col.name} value={col.name}>
                        {col.name} ({col.type})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {/* Auto-Date Grouping (Temporal Bucketing) */}
              {chartType !== 'kpi' && (isDateColumn || dateTrunc) && (
                <div className="col-span-2 p-3 rounded-xl bg-[var(--prism-primary)]/10 border border-[var(--prism-primary)]/25 animate-in fade-in">
                  <div className="flex items-center justify-between mb-2">
                    <label className="text-[11px] font-semibold text-[var(--prism-primary)] flex items-center gap-1.5">
                      <Calendar className="w-3.5 h-3.5" />
                      Auto-Date Grouping (Temporal Hierarchy)
                    </label>
                    <span className="text-[10px] font-mono text-[var(--plx-text-muted)]">Automatic OLAP bucket</span>
                  </div>
                  <div className="grid grid-cols-6 gap-1.5">
                    {[
                      { id: undefined, label: 'Raw' },
                      { id: 'DAY', label: 'Day' },
                      { id: 'WEEK', label: 'Week' },
                      { id: 'MONTH', label: 'Month' },
                      { id: 'QUARTER', label: 'Quarter' },
                      { id: 'YEAR', label: 'Year' },
                    ].map((opt) => (
                      <button
                        key={opt.label}
                        type="button"
                        onClick={() => setDateTrunc(opt.id as any)}
                        className={`px-2 py-1.5 text-center rounded text-[11px] font-mono font-medium border transition-colors ${
                          dateTrunc === opt.id
                            ? 'bg-[var(--prism-primary)] text-black font-bold border-[var(--prism-primary)] shadow-xs'
                            : 'bg-[var(--plx-card)] border-[var(--plx-border)] text-[var(--plx-text-muted)] hover:text-[var(--plx-text)]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Metric / Value (Y-Axis) */}
              <div className={chartType === 'kpi' ? 'col-span-2' : ''}>
                <label className="block text-xs font-semibold text-[var(--plx-text-muted)] mb-1.5">
                  Metric Field (Y-Axis Value)
                </label>
                <select
                  value={metricField}
                  onChange={(e) => setMetricField(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-[var(--plx-card)] border border-[var(--plx-border)] text-xs text-[var(--plx-text)] focus:border-[var(--prism-primary)] outline-hidden transition-colors cursor-pointer"
                >
                  {currentTableColumns.map((col) => (
                    <option key={col.name} value={col.name}>
                      {col.name} ({col.type})
                    </option>
                  ))}
                </select>
              </div>

              {/* Aggregation Function */}
              <div>
                <label className="block text-xs font-semibold text-[var(--plx-text-muted)] mb-1.5">
                  Aggregation Function
                </label>
                <select
                  value={aggregation}
                  onChange={(e) => setAggregation(e.target.value as any)}
                  className="w-full px-3 py-2 rounded-lg bg-[var(--plx-card)] border border-[var(--plx-border)] text-xs text-[var(--plx-text)] focus:border-[var(--prism-primary)] outline-hidden transition-colors cursor-pointer"
                >
                  <option value="SUM">SUM (Total)</option>
                  <option value="AVG">AVG (Average)</option>
                  <option value="COUNT">COUNT (Rows)</option>
                  <option value="COUNT_DISTINCT">COUNT DISTINCT</option>
                  <option value="MIN">MIN (Smallest)</option>
                  <option value="MAX">MAX (Largest)</option>
                </select>
              </div>

              {/* Number Formatting */}
              <div>
                <label className="block text-xs font-semibold text-[var(--plx-text-muted)] mb-1.5">
                  Format
                </label>
                <select
                  value={format}
                  onChange={(e) => setFormat(e.target.value as any)}
                  className="w-full px-3 py-2 rounded-lg bg-[var(--plx-card)] border border-[var(--plx-border)] text-xs text-[var(--plx-text)] focus:border-[var(--prism-primary)] outline-hidden transition-colors cursor-pointer"
                >
                  <option value="number">Number (1,234.5)</option>
                  <option value="currency">Currency ($1,234.5)</option>
                  <option value="percentage">Percentage (12.5%)</option>
                  <option value="duration">Duration (e.g. 14.5s)</option>
                </select>
              </div>
            </div>
          )}

          {/* 5. Sort Order & Limit (Only for standard charts) */}
          {!isSlicer && !isPivot && (
            <div className="grid grid-cols-2 gap-3 pt-1 border-t border-[var(--plx-border)]">
              <div>
                <label className="block text-xs font-semibold text-[var(--plx-text-muted)] mb-1.5">
                  Sort Order
                </label>
                <select
                  value={sortDirection}
                  onChange={(e) => setSortDirection(e.target.value as any)}
                  className="w-full px-3 py-2 rounded-lg bg-[var(--plx-card)] border border-[var(--plx-border)] text-xs text-[var(--plx-text)] focus:border-[var(--prism-primary)] outline-hidden transition-colors cursor-pointer"
                >
                  <option value="DESC">Descending (Highest first)</option>
                  <option value="ASC">Ascending (Lowest first)</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[var(--plx-text-muted)] mb-1.5">
                  Max Records
                </label>
                <select
                  value={limit}
                  onChange={(e) => setLimit(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-lg bg-[var(--plx-card)] border border-[var(--plx-border)] text-xs text-[var(--plx-text)] focus:border-[var(--prism-primary)] outline-hidden transition-colors cursor-pointer"
                >
                  <option value={10}>Top 10</option>
                  <option value={20}>Top 20</option>
                  <option value={50}>Top 50</option>
                  <option value={100}>Top 100</option>
                </select>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-[var(--plx-border)] bg-[var(--plx-card-header)] flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl border border-[var(--plx-border)] text-xs text-[var(--plx-text-muted)] hover:text-[var(--plx-text)] hover:bg-[var(--plx-card)] transition-colors"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleApply}
            className="px-4 py-2 rounded-xl bg-[var(--prism-primary)] text-[var(--plx-bg)] font-semibold text-xs hover:opacity-90 active:scale-95 transition-all shadow-md flex items-center gap-1.5"
          >
            <Check className="w-4 h-4 stroke-[2.5]" />
            Apply Changes
          </button>
        </div>
      </div>
    </div>
  );
};
