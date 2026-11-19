import React, { useState, useEffect, useRef, useCallback } from 'react';
import { WidgetBounds, SnapGuide } from './canvasTypes';
import { useMagneticSnapping } from './useMagneticSnapping';
import { SnapGuidelines } from './SnapGuidelines';
import { WidgetContainer } from './WidgetContainer';
import {
  ZoomIn,
  ZoomOut,
  Maximize,
  RotateCcw,
  Magnet,
  Zap,
  Activity,
  Table,
  Filter,
  X,
  Compass,
  Calendar,
  Bookmark,
  FileText,
  AlertTriangle,
} from 'lucide-react';
import { OrbitalRadarWidget } from '../widgets/OrbitalRadarWidget';
import { VirtualDataTable } from '../widgets/VirtualDataTable';
import { UniversalChartRenderer } from '../widgets/UniversalChartRenderer';
import { WidgetConfigModal } from '../widgets/WidgetConfigModal';
import { DateRangeSlicer } from '../widgets/slicers/DateRangeSlicer';
import { CategorySlicer } from '../widgets/slicers/CategorySlicer';
import { ParameterSlider } from '../widgets/slicers/ParameterSlider';
import { PivotMatrixWidget } from '../widgets/PivotMatrixWidget';
import { StudioTextBoxWidget } from '../widgets/editorial/StudioTextBoxWidget';
import { StudioCalloutWidget } from '../widgets/editorial/StudioCalloutWidget';
import { StudioDividerWidget } from '../widgets/editorial/StudioDividerWidget';
import { CanvasPageTabBar } from './CanvasPageTabBar';
import { useThemeStore } from '../../store/themeStore';
import { useCanvasStore, DEFAULT_WIDGETS } from '../../store/canvasStore';
import { useFilterStore } from '../../store/filterStore';
import { useMeasureStore } from '../../store/measureStore';

export interface MagneticCanvasProps {
  containerId?: string;
}

export const MagneticCanvas: React.FC<MagneticCanvasProps> = ({
  containerId = 'parallax-canvas-container',
}) => {
  const { setToast } = useThemeStore();
  const { activeFilters, clearFilter, clearAllFilters } = useFilterStore();
  const { measures } = useMeasureStore();

  const {
    widgets,
    setWidgets,
    selectedId,
    setSelectedId,
    configModalWidgetId,
    setConfigModalWidgetId,
    pan,
    setPan,
    zoom,
    setZoom,
    updateWidgetPosition,
    updateWidgetBounds,
    toggleLock,
    duplicateWidget,
    removeWidget,
    resetCanvas,
    zoomToFit,
    assignMeasureToWidget,
  } = useCanvasStore();

  const [guides, setGuides] = useState<SnapGuide[]>([]);

  // Modifiers
  const [isAltPressed, setIsAltPressed] = useState(false);
  const [isSpacePressed, setIsSpacePressed] = useState(false);
  const [isPanning, setIsPanning] = useState(false);

  const containerRef = useRef<HTMLDivElement>(null);
  const panStartRef = useRef<{ mouseX: number; mouseY: number; panX: number; panY: number }>({
    mouseX: 0,
    mouseY: 0,
    panX: 0,
    panY: 0,
  });

  const { computeSnap } = useMagneticSnapping({ snapThreshold: 8, gutters: [16, 24] });

  // 1. Keyboard Listeners for Alt (Bypass Snap) and Spacebar (Pan)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Alt') {
        setIsAltPressed(true);
      }
      if (
        e.code === 'Space' &&
        !e.repeat &&
        (e.target as HTMLElement).tagName !== 'INPUT' &&
        (e.target as HTMLElement).tagName !== 'TEXTAREA'
      ) {
        setIsSpacePressed(true);
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      if (e.key === 'Alt') {
        setIsAltPressed(false);
      }
      if (e.code === 'Space') {
        setIsSpacePressed(false);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, []);

  // 2. Canvas Pan Gesture (Middle-Click or Spacebar + Left Drag)
  const handlePointerDown = (e: React.PointerEvent) => {
    const isMiddleClick = e.button === 1;
    const isSpacePan = e.button === 0 && isSpacePressed;

    if (isMiddleClick || isSpacePan) {
      e.preventDefault();
      setIsPanning(true);
      panStartRef.current = {
        mouseX: e.clientX,
        mouseY: e.clientY,
        panX: pan.x,
        panY: pan.y,
      };

      const handlePointerMove = (moveEv: PointerEvent) => {
        const dx = moveEv.clientX - panStartRef.current.mouseX;
        const dy = moveEv.clientY - panStartRef.current.mouseY;
        setPan({
          x: panStartRef.current.panX + dx,
          y: panStartRef.current.panY + dy,
        });
      };

      const handlePointerUp = () => {
        setIsPanning(false);
        window.removeEventListener('pointermove', handlePointerMove);
        window.removeEventListener('pointerup', handlePointerUp);
      };

      window.addEventListener('pointermove', handlePointerMove);
      window.addEventListener('pointerup', handlePointerUp);
    } else if (e.button === 0 && e.target === containerRef.current) {
      setSelectedId(null);
    }
  };

  // 3. Mousewheel Zoom (0.5x to 2.0x) or Pan
  const handleWheel = (e: React.WheelEvent) => {
    // If the wheel event occurred over any widget card or scrollable table/list,
    // do not pan the canvas!
    const target = e.target as HTMLElement | null;
    const isInsideWidget = Boolean(target?.closest('[data-widget-container]'));
    const isInsideScrollable = Boolean(
      target?.closest('.overflow-auto, .overflow-y-auto, [data-scrollable="true"], table')
    );

    if (e.ctrlKey || e.metaKey || isSpacePressed) {
      e.preventDefault();
      const zoomFactor = e.deltaY < 0 ? 1.08 : 0.92;
      setZoom((prevZoom) => {
        const next = Math.min(2.0, Math.max(0.5, prevZoom * zoomFactor));
        return Math.round(next * 100) / 100;
      });
      return;
    }

    if (isInsideWidget || isInsideScrollable) {
      // Allow internal scrolling without panning the canvas!
      return;
    }

    // Normal trackpad / mouse scroll pans canvas only when hovering over canvas background
    setPan((prev) => ({
      x: prev.x - e.deltaX,
      y: prev.y - e.deltaY,
    }));
  };

  // 4. Snapping Drag Handler
  const handleWidgetDragMove = useCallback(
    (proposedX: number, proposedY: number, activeWidget: WidgetBounds) => {
      const stationary = widgets.filter((w) => w.id !== activeWidget.id);
      const snapResult = computeSnap(
        proposedX,
        proposedY,
        activeWidget,
        stationary,
        isAltPressed
      );

      updateWidgetPosition(activeWidget.id, snapResult.snappedX, snapResult.snappedY);
      setGuides(snapResult.guides);
    },
    [widgets, computeSnap, isAltPressed, updateWidgetPosition]
  );

  const handleWidgetDragEnd = useCallback(() => {
    setGuides([]);
  }, []);

  // 5. Widget Resize Handler
  const handleWidgetResize = useCallback(
    (id: string, width: number, height: number, x: number, y: number) => {
      updateWidgetBounds(id, width, height, x, y);
    },
    [updateWidgetBounds]
  );

  // 6. Widget Toolbar Actions
  const handleDuplicate = useCallback(
    (id: string) => {
      const target = widgets.find((w) => w.id === id);
      duplicateWidget(id);
      setToast(`Duplicated "${target?.title || 'Widget'}"`);
    },
    [widgets, duplicateWidget, setToast]
  );

  const handleRemove = useCallback(
    (id: string) => {
      removeWidget(id);
      setToast('Widget removed from canvas');
    },
    [removeWidget, setToast]
  );

  const handleResetPosition = useCallback(
    (id: string) => {
      const initial = DEFAULT_WIDGETS.find((w) => w.id === id);
      if (!initial) return;
      updateWidgetBounds(id, initial.width, initial.height, initial.x, initial.y);
    },
    [updateWidgetBounds]
  );

  // 7. Zoom to Fit
  const handleZoomToFit = useCallback(() => {
    if (!containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    if (rect.width <= 10 || rect.height <= 10) return;
    zoomToFit(rect.width, rect.height);
    setToast('Zoomed to fit all analytical widgets.');
  }, [zoomToFit, setToast]);

  // Render Widget Content by Widget definition
  const renderWidgetContent = (widget: WidgetBounds) => {
    if (widget.config?.chartType === 'pivot_matrix') {
      return (
        <PivotMatrixWidget
          widget={widget}
          onOpenConfig={(w) => setConfigModalWidgetId(w.id)}
        />
      );
    }
    if (widget.config?.chartType === 'slicer_date') {
      return (
        <DateRangeSlicer
          widget={widget}
          onOpenConfig={() => setConfigModalWidgetId(widget.id)}
        />
      );
    }
    if (widget.config?.chartType === 'slicer_category') {
      return (
        <CategorySlicer
          widget={widget}
          onOpenConfig={() => setConfigModalWidgetId(widget.id)}
        />
      );
    }
    if (widget.config?.chartType === 'slider_parameter') {
      return (
        <ParameterSlider
          widget={widget}
          onOpenConfig={() => setConfigModalWidgetId(widget.id)}
        />
      );
    }
    if (widget.config?.chartType === 'annotation_text') {
      return (
        <StudioTextBoxWidget
          widget={widget}
          onOpenConfig={() => setConfigModalWidgetId(widget.id)}
        />
      );
    }
    if (widget.config?.chartType === 'annotation_callout') {
      return (
        <StudioCalloutWidget
          widget={widget}
          onOpenConfig={() => setConfigModalWidgetId(widget.id)}
        />
      );
    }
    if (widget.config?.chartType === 'annotation_divider') {
      return (
        <StudioDividerWidget
          widget={widget}
          onOpenConfig={() => setConfigModalWidgetId(widget.id)}
        />
      );
    }
    if (widget.id === 'radar' && (!widget.config?.table || widget.config.table === 'fact_tasks')) {
      return <OrbitalRadarWidget />;
    }
    if (
      (widget.id === 'grid' || widget.id.startsWith('grid')) &&
      (!widget.config || widget.config.chartType === 'table') &&
      (!widget.config?.table || widget.config.table === 'fact_tasks')
    ) {
      return <VirtualDataTable />;
    }
    return (
      <UniversalChartRenderer
        widget={widget}
        onOpenConfig={(w) => setConfigModalWidgetId(w.id)}
      />
    );
  };

  const handleCanvasDragOver = (e: React.DragEvent) => {
    if (
      e.dataTransfer.types.includes('text/parallax-measure-id') ||
      e.dataTransfer.types.includes('text/plain')
    ) {
      e.preventDefault();
      e.dataTransfer.dropEffect = 'copy';
    }
  };

  const handleCanvasDrop = (e: React.DragEvent) => {
    const measureId = e.dataTransfer.getData('text/parallax-measure-id');
    if (measureId) {
      e.preventDefault();
      e.stopPropagation();
      const m = measures[measureId];
      const rect = containerRef.current?.getBoundingClientRect();
      const dropX = rect ? Math.round((e.clientX - rect.left - pan.x) / zoom) : 100;
      const dropY = rect ? Math.round((e.clientY - rect.top - pan.y) / zoom) : 100;

      const newId = `kpi-${Date.now().toString().slice(-4)}`;
      const isSql = m?.type === 'sql';
      const newW: WidgetBounds = {
        id: newId,
        title: m?.name || 'Assigned Metric',
        x: Math.max(20, dropX - 190),
        y: Math.max(20, dropY - 100),
        width: 380,
        height: 230,
        badge: isSql ? 'SQL MEASURE' : 'VISUAL MEASURE',
        badgeColor: 'var(--prism-primary)',
        measureId,
        config: {
          chartType: 'kpi',
          table: m?.baseTable || 'fact_tasks',
          metricField: m?.column || (isSql ? 'task_id' : 'burn_rate'),
          aggregation: (m?.aggregation as any) || 'SUM',
          format: m?.format?.type || 'number',
        },
      };
      setWidgets((prev) => [...prev, newW]);
      setSelectedId(newId);
      setToast(`Spawned metric card for "${m?.name || measureId}" on canvas`);
    }
  };

  const getWidgetIcon = (id: string) => {
    const w = widgets.find((item) => item.id === id);
    const chartType = w?.config?.chartType;
    if (chartType === 'annotation_divider') return Bookmark;
    if (chartType === 'annotation_callout') return AlertTriangle;
    if (chartType === 'annotation_text') return FileText;
    if (chartType === 'pivot_matrix') return Table;
    if (chartType === 'slicer_date') return Calendar;
    if (chartType === 'slicer_category') return Filter;
    if (chartType === 'bar' || chartType === 'line' || chartType === 'area') return Activity;
    if (chartType === 'donut') return Compass;
    if (chartType === 'kpi') return Zap;
    if (chartType === 'table') return Table;
    if (id.startsWith('kpi')) return Zap;
    if (id.startsWith('burndown')) return Activity;
    if (id.startsWith('radar')) return Compass;
    if (id.startsWith('grid') || id.startsWith('table')) return Table;
    return Activity;
  };

  return (
    <div
      id={containerId}
      data-export-container="true"
      ref={containerRef}
      onPointerDown={handlePointerDown}
      onWheel={handleWheel}
      onDragOver={handleCanvasDragOver}
      onDrop={handleCanvasDrop}
      className={`parallax-canvas-container relative w-full h-full overflow-hidden bg-[var(--plx-bg)] select-none ${
        isPanning ? 'cursor-grabbing' : isSpacePressed ? 'cursor-grab' : 'cursor-default'
      }`}
      style={{
        // Dotted grid that glides with panning and scales with zoom
        backgroundImage: `radial-gradient(circle at 1px 1px, var(--plx-grid-dot) 1.2px, transparent 0)`,
        backgroundSize: `${24 * zoom}px ${24 * zoom}px`,
        backgroundPosition: `${pan.x}px ${pan.y}px`,
      }}
    >
      {/* Zoomable & Pannable Transform Stage */}
      <div
        onDragOver={handleCanvasDragOver}
        onDrop={handleCanvasDrop}
        style={{
          transform: `translate3d(${pan.x}px, ${pan.y}px, 0) scale(${zoom})`,
          transformOrigin: '0 0',
        }}
        className="absolute inset-0 w-full h-full pointer-events-auto"
      >
        {/* Dynamic Laser Snap Guidelines Overlay */}
        <SnapGuidelines guides={guides} />

        {/* Widgets Layer */}
        {widgets.map((widget) => (
          <WidgetContainer
            key={widget.id}
            widget={widget}
            isSelected={selectedId === widget.id}
            canvasZoom={zoom}
            icon={getWidgetIcon(widget.id)}
            onSelect={(id) => setSelectedId(id)}
            onDragMove={handleWidgetDragMove}
            onDragEnd={handleWidgetDragEnd}
            onResize={handleWidgetResize}
            onLockToggle={toggleLock}
            onConfigure={(id) => setConfigModalWidgetId(id)}
            onDuplicate={handleDuplicate}
            onRemove={handleRemove}
            onResetPosition={handleResetPosition}
            onAssignMeasure={(wId, mId) => {
              assignMeasureToWidget(wId, mId);
              const m = measures[mId];
              setToast(`Assigned metric "${m?.name || mId}" to card`);
            }}
          >
            {renderWidgetContent(widget)}
          </WidgetContainer>
        ))}

        {/* Empty Canvas State Prompt */}
        {widgets.length === 0 && (
          <div
            style={{
              position: 'absolute',
              left: '50%',
              top: '50%',
              transform: 'translate(-50%, -50%)',
              pointerEvents: 'none',
            }}
            className="flex flex-col items-center justify-center select-none"
          >
            <div className="p-8 rounded-2xl border border-[var(--plx-border)] bg-[var(--plx-surface)]/80 backdrop-blur-md shadow-2xl text-center max-w-sm pointer-events-auto">
              <div className="w-12 h-12 rounded-xl bg-[var(--prism-primary)]/15 border border-[var(--prism-primary)]/30 flex items-center justify-center mx-auto mb-3 text-[var(--prism-primary)]">
                <Compass className="w-6 h-6" />
              </div>
              <h3 className="font-display font-semibold text-sm text-[var(--plx-text)] mb-1">
                Your Canvas is Ready
              </h3>
              <p className="font-mono text-xs text-[var(--plx-text-muted)] leading-relaxed">
                Add a card using <strong className="text-[var(--prism-primary)]">+ Add Widget</strong> or choose an executive layout from <strong className="text-[var(--prism-secondary)]">Templates</strong> above.
              </p>
            </div>
          </div>
        )}
      </div>

      {/* Active Cross-Filters Top Banner */}
      {Object.keys(activeFilters).length > 0 && (
        <div className="absolute top-4 left-6 z-40 flex items-center gap-2 p-1.5 px-3 rounded-xl bg-[var(--plx-card)]/90 backdrop-blur-md border border-[var(--prism-primary)]/40 shadow-xl text-xs font-mono animate-in fade-in slide-in-from-top-1 duration-150">
          <div className="flex items-center gap-1.5 text-[var(--prism-primary)] font-semibold border-r border-[var(--plx-border)] pr-2.5">
            <Filter className="w-3.5 h-3.5" />
            <span>Active Filters ({Object.keys(activeFilters).length})</span>
          </div>

          <div className="flex items-center gap-1.5 flex-wrap">
            {Object.entries(activeFilters).map(([key, filter]) => (
              <span
                key={key}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[var(--prism-primary)]/15 border border-[var(--prism-primary)]/40 text-[var(--prism-primary)] text-[10px]"
              >
                <span>{filter.column} = <strong>{filter.values.join(', ')}</strong></span>
                <button
                  onClick={() => clearFilter(key)}
                  className="hover:text-[var(--plx-text)] p-0.5 rounded"
                  title="Remove Filter"
                >
                  <X className="w-2.5 h-2.5" />
                </button>
              </span>
            ))}
          </div>

          <button
            onClick={() => {
              clearAllFilters();
              setToast('Cleared all active cross-filters');
            }}
            className="ml-2 px-2 py-0.5 rounded text-[10px] text-[var(--prism-warning)] hover:bg-[var(--prism-warning)]/15 transition-colors font-semibold"
          >
            Clear All
          </button>
        </div>
      )}

      {/* Top-Right Quick Canvas Controls */}
      <div
        data-export-ignore="true"
        className="canvas-quick-controls absolute top-4 right-6 z-20 flex items-center gap-2 p-1.5 rounded-xl bg-[var(--plx-card)]/85 backdrop-blur-md border border-[var(--plx-border)] shadow-xl text-xs font-mono"
      >
        <div className="flex items-center gap-1.5 px-2 py-1 text-[var(--plx-text-muted)] border-r border-[var(--plx-border)]">
          <Magnet className="w-3.5 h-3.5 text-[var(--prism-primary)]" />
          <span className="hidden sm:inline">Magnetic Snap</span>
          {isAltPressed && (
            <span className="px-1.5 py-0.5 rounded text-[9px] bg-[var(--prism-warning)]/20 text-[var(--prism-warning)] font-bold">
              ALT BYPASS
            </span>
          )}
        </div>

        <button
          onClick={() => {
            const res = resetCanvas();
            if (res?.tableName && res.tableName !== 'fact_tasks') {
              setToast(`Canvas reset to fresh dashboard for '${res.tableName}'.`);
            } else {
              setToast('Canvas reset to default configuration.');
            }
          }}
          title="Reset Dashboard for Current Data"
          className="px-2.5 py-1 rounded-lg text-[var(--plx-text-muted)] hover:text-[var(--plx-text)] hover:bg-[var(--plx-surface)] flex items-center gap-1.5 transition-colors cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>Reset</span>
        </button>
      </div>

      {/* Bottom-Right HUD: Zoom Controls & Fit */}
      <div
        data-export-ignore="true"
        className="canvas-quick-controls absolute bottom-5 right-6 z-40 flex items-center gap-2 p-1.5 rounded-xl bg-[var(--plx-surface)]/90 backdrop-blur-md border border-[var(--plx-border)] shadow-2xl text-xs font-mono text-[var(--plx-text)]"
      >
        {/* Zoom Out */}
        <button
          onClick={() => setZoom((prev) => Math.max(0.5, Math.round((prev - 0.1) * 10) / 10))}
          title="Zoom Out"
          className="p-1.5 rounded-lg hover:bg-[var(--plx-card)] text-[var(--plx-text-muted)] hover:text-[var(--plx-text)] transition-colors"
        >
          <ZoomOut className="w-3.5 h-3.5" />
        </button>

        {/* Current Zoom Percentage */}
        <button
          onClick={() => {
            setZoom(1.0);
            setPan({ x: 0, y: 0 });
          }}
          title="Reset Zoom to 100%"
          className="px-2 py-0.5 rounded hover:bg-[var(--plx-card)] text-xs font-mono font-medium text-[var(--prism-primary)] transition-colors"
        >
          {Math.round(zoom * 100)}%
        </button>

        {/* Zoom In */}
        <button
          onClick={() => setZoom((prev) => Math.min(2.0, Math.round((prev + 0.1) * 10) / 10))}
          title="Zoom In"
          className="p-1.5 rounded-lg hover:bg-[var(--plx-card)] text-[var(--plx-text-muted)] hover:text-[var(--plx-text)] transition-colors"
        >
          <ZoomIn className="w-3.5 h-3.5" />
        </button>

        <div className="h-4 w-px bg-[var(--plx-border)] mx-0.5" />

        {/* Zoom to Fit */}
        <button
          onClick={handleZoomToFit}
          title="Zoom to Fit All Widgets"
          className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[var(--plx-card)] hover:bg-[var(--plx-surface)] border border-[var(--plx-border)] text-xs transition-colors group"
        >
          <Maximize className="w-3.5 h-3.5 text-[var(--prism-secondary)] group-hover:text-[var(--prism-primary)] transition-colors" />
          <span className="hidden sm:inline">Zoom to Fit</span>
        </button>
      </div>

      {/* Multi-Page Workspaces Tab Bar */}
      <div data-export-ignore="true" className="canvas-tab-bar">
        <CanvasPageTabBar />
      </div>

      {/* Floating Bottom Center Helper Hint (fades on hover) */}
      <div
        data-export-ignore="true"
        className="absolute bottom-16 left-1/2 -translate-x-1/2 z-30 pointer-events-none opacity-50 hover:opacity-100 transition-opacity flex items-center gap-3 px-3 py-1 rounded-full bg-[var(--plx-surface)]/80 border border-[var(--plx-border)] text-[10px] font-mono text-[var(--plx-text-muted)]"
      >
        <span>Hold <kbd className="px-1 py-0.5 rounded bg-[var(--plx-card)] text-[var(--plx-text)]">Alt</kbd> for micro-snap bypass</span>
        <span>•</span>
        <span><kbd className="px-1 py-0.5 rounded bg-[var(--plx-card)] text-[var(--plx-text)]">Space</kbd> + Drag or Middle-Click to pan</span>
      </div>

      {/* Dynamic Widget Configuration Modal */}
      <WidgetConfigModal
        isOpen={Boolean(configModalWidgetId)}
        widgetId={configModalWidgetId}
        onClose={() => setConfigModalWidgetId(null)}
      />
    </div>
  );
};
