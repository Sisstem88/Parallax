import React, { useState, useEffect, useRef, useCallback } from 'react';
import { WidgetBounds, SnapGuide } from './canvasTypes';
import { useMagneticSnapping } from './useMagneticSnapping';
import { SnapGuidelines } from './SnapGuidelines';
import { WidgetContainer } from './WidgetContainer';
import {
  ZoomIn,
  ZoomOut,
  Maximize,
  Zap,
  Activity,
  Table,
  Filter,
  Compass,
  Calendar,
  Bookmark,
  FileText,
  AlertTriangle,
  Layers,
  Copy,
  Trash2,
  Magnet,
} from 'lucide-react';
import { isIntersecting, calculateGroupMove } from '../../store/canvasSelectionLogic';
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
import { GlobalFilterBar } from './GlobalFilterBar';
import { CanvasPageTabBar } from './CanvasPageTabBar';
import { FirstRunWelcomeOverlay } from '../onboarding/FirstRunWelcomeOverlay';
import { useThemeStore } from '../../store/themeStore';
import { useCanvasStore, DEFAULT_WIDGETS } from '../../store/canvasStore';
import { useCatalogStore } from '../../store/catalogStore';
import { useMeasureStore } from '../../store/measureStore';
import { useWorkspaceStore } from '../../store/workspaceStore';

export interface MagneticCanvasProps {
  containerId?: string;
}

export const MagneticCanvas: React.FC<MagneticCanvasProps> = ({
  containerId = 'parallax-canvas-container',
}) => {
  const { setToast } = useThemeStore();
  const { tables } = useCatalogStore();
  const { measures } = useMeasureStore();
  const { welcomeDismissed } = useWorkspaceStore();

  const {
    widgets,
    setWidgets,
    selectedIds,
    setSelectedId,
    setSelectedIds,
    toggleSelectWidget,
    clearSelection,
    moveWidgets,
    duplicateSelectedWidgets,
    removeSelectedWidgets,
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
    zoomToFit,
    assignMeasureToWidget,
    undo,
    redo,
    recordSnapshot,
  } = useCanvasStore();

  const [guides, setGuides] = useState<SnapGuide[]>([]);

  // Marquee selection state (in canvas world coordinates)
  const [marquee, setMarquee] = useState<{
    startX: number;
    startY: number;
    currentX: number;
    currentY: number;
  } | null>(null);

  // Group drag starting positions
  const dragStartPositionsRef = useRef<Record<string, { x: number; y: number }>>({});

  // Modifiers
  const [isAltPressed, setIsAltPressed] = useState(false);
  const [isSpacePressed, setIsSpacePressed] = useState(false);
  const [isPanning, setIsPanning] = useState(false);
  const [isSnapEnabled, setIsSnapEnabled] = useState(true);
  const [isZoomMenuOpen, setIsZoomMenuOpen] = useState(false);

  const containerRef = useRef<HTMLDivElement>(null);
  const panStartRef = useRef<{ mouseX: number; mouseY: number; panX: number; panY: number }>({
    mouseX: 0,
    mouseY: 0,
    panX: 0,
    panY: 0,
  });

  const { computeSnap } = useMagneticSnapping({ snapThreshold: 8, gutters: [16, 24] });

  // 1. Keyboard Listeners for Alt (Bypass Snap), Spacebar (Pan), and Undo / Redo
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isInput =
        target?.tagName === 'INPUT' ||
        target?.tagName === 'TEXTAREA' ||
        target?.isContentEditable ||
        Boolean(target?.closest('[contenteditable="true"]'));

      if (e.key === 'Alt') {
        setIsAltPressed(true);
      }
      if (e.code === 'Space' && !e.repeat && !isInput) {
        setIsSpacePressed(true);
      }

      // Global Undo / Redo keyboard shortcuts
      if (!isInput) {
        const isUndo = (e.ctrlKey || e.metaKey) && !e.shiftKey && (e.key === 'z' || e.key === 'Z');
        const isRedo =
          ((e.ctrlKey || e.metaKey) && (e.key === 'y' || e.key === 'Y')) ||
          ((e.ctrlKey || e.metaKey) && e.shiftKey && (e.key === 'z' || e.key === 'Z'));

        if (isUndo) {
          e.preventDefault();
          const undone = undo();
          if (undone) setToast('Undid canvas action');
        } else if (isRedo) {
          e.preventDefault();
          const redone = redo();
          if (redone) setToast('Redid canvas action');
        } else if (e.key === 'Escape') {
          clearSelection();
        } else if (e.key === 'Delete' || e.key === 'Backspace') {
          const currentSelected = useCanvasStore.getState().selectedIds;
          const targetCount =
            currentSelected.length > 0
              ? currentSelected.length
              : useCanvasStore.getState().selectedId
              ? 1
              : 0;
          if (targetCount > 0) {
            e.preventDefault();
            removeSelectedWidgets();
            setToast(`Removed ${targetCount} ${targetCount === 1 ? 'card' : 'cards'} from canvas`);
          }
        } else if ((e.ctrlKey || e.metaKey) && (e.key === 'd' || e.key === 'D')) {
          e.preventDefault();
          const currentSelected = useCanvasStore.getState().selectedIds;
          const targetCount =
            currentSelected.length > 0
              ? currentSelected.length
              : useCanvasStore.getState().selectedId
              ? 1
              : 0;
          if (targetCount > 0) {
            const clones = duplicateSelectedWidgets();
            setToast(`Duplicated ${clones.length} ${clones.length === 1 ? 'card' : 'cards'}`);
          }
        } else if ((e.ctrlKey || e.metaKey) && (e.key === '=' || e.key === '+')) {
          e.preventDefault();
          setZoom((prev) => Math.min(2.0, Math.round((prev + 0.1) * 10) / 10));
        } else if ((e.ctrlKey || e.metaKey) && (e.key === '-' || e.key === '_')) {
          e.preventDefault();
          setZoom((prev) => Math.max(0.4, Math.round((prev - 0.1) * 10) / 10));
        } else if ((e.ctrlKey || e.metaKey) && e.key === '0') {
          e.preventDefault();
          setZoom(1.0);
          setPan({ x: 0, y: 0 });
        } else if (e.shiftKey && (e.key === '!' || e.key === '1')) {
          e.preventDefault();
          handleZoomToFit();
        }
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
  }, [undo, redo, clearSelection, removeSelectedWidgets, duplicateSelectedWidgets, setToast]);

  // 2. Canvas Pan Gesture (Middle-Click or Spacebar + Left Drag) or Rubberband Marquee Selection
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
    } else if (
      e.button === 0 &&
      (e.target === containerRef.current || (e.target as HTMLElement)?.getAttribute('data-canvas-stage') === 'true')
    ) {
      // Left-click on empty canvas background -> rubberband / marquee selection
      const rect = containerRef.current?.getBoundingClientRect();
      if (!rect) return;
      const worldX = (e.clientX - rect.left - pan.x) / zoom;
      const worldY = (e.clientY - rect.top - pan.y) / zoom;

      const isMultiKey = e.shiftKey || e.ctrlKey || e.metaKey;
      const initialSelected = isMultiKey ? [...useCanvasStore.getState().selectedIds] : [];
      if (!isMultiKey) {
        clearSelection();
      }

      setMarquee({
        startX: worldX,
        startY: worldY,
        currentX: worldX,
        currentY: worldY,
      });

      const handleMarqueeMove = (moveEv: PointerEvent) => {
        const currWorldX = (moveEv.clientX - rect.left - pan.x) / zoom;
        const currWorldY = (moveEv.clientY - rect.top - pan.y) / zoom;

        setMarquee((prev) =>
          prev ? { ...prev, currentX: currWorldX, currentY: currWorldY } : null
        );

        const box = {
          startX: worldX,
          startY: worldY,
          endX: currWorldX,
          endY: currWorldY,
        };

        const currentWidgets = useCanvasStore.getState().widgets;
        const intersectingIds = currentWidgets
          .filter((w) => isIntersecting(w, box))
          .map((w) => w.id);

        const combined = Array.from(new Set([...initialSelected, ...intersectingIds]));
        setSelectedIds(combined);
      };

      const handleMarqueeUp = () => {
        setMarquee(null);
        window.removeEventListener('pointermove', handleMarqueeMove);
        window.removeEventListener('pointerup', handleMarqueeUp);
      };

      window.addEventListener('pointermove', handleMarqueeMove);
      window.addEventListener('pointerup', handleMarqueeUp);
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

  // 4. Snapping & Synchronized Multi-Drag Handlers
  const handleWidgetDragStart = useCallback(
    (activeWidget: WidgetBounds, isMultiKey = false) => {
      recordSnapshot();
      const currentSelected = useCanvasStore.getState().selectedIds;
      let targetIds: string[];

      if (currentSelected.includes(activeWidget.id)) {
        targetIds = currentSelected;
      } else {
        if (isMultiKey) {
          targetIds = [...currentSelected, activeWidget.id];
        } else {
          targetIds = [activeWidget.id];
        }
        setSelectedIds(targetIds);
      }

      const startPosMap: Record<string, { x: number; y: number }> = {};
      const allWidgets = useCanvasStore.getState().widgets;
      for (const w of allWidgets) {
        if (targetIds.includes(w.id)) {
          startPosMap[w.id] = { x: w.x, y: w.y };
        }
      }
      dragStartPositionsRef.current = startPosMap;
    },
    [recordSnapshot, setSelectedIds]
  );

  const handleWidgetDragMove = useCallback(
    (proposedX: number, proposedY: number, activeWidget: WidgetBounds) => {
      const currentSelected = useCanvasStore.getState().selectedIds;
      const isMultiDrag = currentSelected.length > 1 && currentSelected.includes(activeWidget.id);

      // Snap the active card against non-selected stationary cards
      const stationary = isMultiDrag
        ? widgets.filter((w) => !currentSelected.includes(w.id))
        : widgets.filter((w) => w.id !== activeWidget.id);

      const snapResult = computeSnap(
        proposedX,
        proposedY,
        activeWidget,
        stationary,
        !isSnapEnabled || isAltPressed
      );

      setGuides(snapResult.guides);

      if (isMultiDrag) {
        const activeStart = dragStartPositionsRef.current[activeWidget.id] || {
          x: activeWidget.x,
          y: activeWidget.y,
        };
        const deltaX = snapResult.snappedX - activeStart.x;
        const deltaY = snapResult.snappedY - activeStart.y;

        const newPositions = calculateGroupMove(dragStartPositionsRef.current, deltaX, deltaY);
        moveWidgets(newPositions);
      } else {
        updateWidgetPosition(activeWidget.id, snapResult.snappedX, snapResult.snappedY);
      }
    },
    [widgets, computeSnap, isAltPressed, isSnapEnabled, updateWidgetPosition, moveWidgets]
  );

  const handleWidgetDragEnd = useCallback(() => {
    setGuides([]);
    dragStartPositionsRef.current = {};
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
    <div className="w-full h-full flex flex-col overflow-hidden bg-[var(--plx-bg)] select-none">
      {/* 1. Main Interactive Canvas Viewport */}
      <div
        id={containerId}
        data-export-container="true"
        ref={containerRef}
        onPointerDown={handlePointerDown}
        onWheel={handleWheel}
        onDragOver={handleCanvasDragOver}
        onDrop={handleCanvasDrop}
        className={`parallax-canvas-container flex-1 relative w-full h-full overflow-hidden select-none ${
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
        data-canvas-stage="true"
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

        {/* Rubberband Marquee Selection Box */}
        {marquee && (
          <div
            style={{
              position: 'absolute',
              left: Math.min(marquee.startX, marquee.currentX),
              top: Math.min(marquee.startY, marquee.currentY),
              width: Math.abs(marquee.currentX - marquee.startX),
              height: Math.abs(marquee.currentY - marquee.startY),
              pointerEvents: 'none',
              border: '1.5px dashed var(--prism-primary)',
              backgroundColor: 'rgba(255, 107, 74, 0.08)',
              borderRadius: '4px',
              zIndex: 50,
            }}
          />
        )}

        {/* Widgets Layer */}
        {widgets.map((widget) => (
          <WidgetContainer
            key={widget.id}
            widget={widget}
            isSelected={selectedIds.includes(widget.id)}
            canvasZoom={zoom}
            icon={getWidgetIcon(widget.id)}
            onSelect={(id, isMulti, preserveIfSelected) => toggleSelectWidget(id, isMulti, preserveIfSelected)}
            onDragStart={handleWidgetDragStart}
            onDragMove={handleWidgetDragMove}
            onDragEnd={handleWidgetDragEnd}
            onResizeStart={() => recordSnapshot()}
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

        {/* First-Run Welcome Overlay when no tables exist in catalog and user has not skipped it */}
        {tables.length === 0 && !welcomeDismissed && <FirstRunWelcomeOverlay />}

        {/* Empty Canvas State Prompt (when tables exist but canvas has no widgets) */}
        {tables.length > 0 && widgets.length === 0 && (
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

      {/* Global Canvas Filter Bar (Date Slicer + Dimension Filters) */}
      <GlobalFilterBar />

      {/* Floating Multi-Select Action HUD Pill */}
      {selectedIds.length > 1 && (
        <div className="absolute bottom-6 left-1/2 -translate-x-1/2 z-40 flex items-center gap-3 px-3.5 py-1.5 rounded-xl bg-[var(--plx-card)]/95 border border-[var(--prism-primary)]/50 shadow-2xl backdrop-blur-md font-mono text-xs text-[var(--plx-text)] animate-in fade-in slide-in-from-bottom-2 duration-150 select-none">
          <span className="flex items-center gap-1.5 font-semibold text-[var(--prism-primary)]">
            <Layers className="w-3.5 h-3.5" />
            <span>{selectedIds.length} cards selected</span>
          </span>
          <div className="h-3.5 w-px bg-[var(--plx-border)]" />
          <button
            onClick={() => {
              const clones = duplicateSelectedWidgets();
              setToast(`Duplicated ${clones.length} cards`);
            }}
            className="flex items-center gap-1 text-[var(--plx-text-muted)] hover:text-[var(--plx-text)] transition-colors cursor-pointer"
            title="Duplicate selected cards (Ctrl+D)"
          >
            <Copy className="w-3 h-3" />
            <span>Duplicate</span>
          </button>
          <button
            onClick={() => {
              const count = selectedIds.length;
              removeSelectedWidgets();
              setToast(`Removed ${count} cards`);
            }}
            className="flex items-center gap-1 text-[var(--prism-danger,#ff5555)] hover:opacity-80 transition-opacity cursor-pointer"
            title="Delete selected cards (Del)"
          >
            <Trash2 className="w-3 h-3" />
            <span>Delete</span>
          </button>
          <div className="h-3.5 w-px bg-[var(--plx-border)]" />
          <button
            onClick={() => clearSelection()}
            className="text-[var(--plx-text-muted)] hover:text-[var(--plx-text)] transition-colors cursor-pointer"
          >
            Esc to deselect
          </button>
        </div>
      )}

      </div>

      {/* 2. Docked Bottom Status & Workspaces Footer Shelf (Off Canvas) */}
      <footer
        data-export-ignore="true"
        className="h-11 px-4 border-t border-[var(--plx-border)] bg-[var(--plx-surface)]/95 backdrop-blur-md flex items-center justify-between shrink-0 select-none z-30 font-mono text-xs"
      >
        {/* Left: Multi-Page Workspaces Tab Bar */}
        <div className="flex-1 min-w-0 pr-4">
          <CanvasPageTabBar />
        </div>

        {/* Right: Docked Zoom & Fit HUD */}
        <div className="flex items-center gap-1.5 p-1 rounded-xl bg-[var(--plx-card)]/80 border border-[var(--plx-border)] shadow-sm shrink-0">
          {/* Snap Guidelines Toggle */}
          <button
            onClick={() => {
              setIsSnapEnabled((prev) => !prev);
              setToast(!isSnapEnabled ? 'Magnetic snapping enabled' : 'Magnetic snapping disabled (free movement)');
            }}
            title="Toggle Magnetic Snap Guidelines (hold Alt to bypass)"
            className={`flex items-center gap-1 px-2 py-1 rounded-lg text-xs font-mono transition-colors cursor-pointer ${
              isSnapEnabled
                ? 'text-[var(--prism-primary)] bg-[var(--prism-primary)]/15 border border-[var(--prism-primary)]/30 font-semibold'
                : 'text-[var(--plx-text-muted)] hover:text-[var(--plx-text)] hover:bg-[var(--plx-surface)] border border-transparent'
            }`}
          >
            <Magnet className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Snap</span>
          </button>

          <div className="h-4 w-px bg-[var(--plx-border)] mx-0.5" />

          {/* Zoom Out */}
          <button
            onClick={() => setZoom((prev) => Math.max(0.4, Math.round((prev - 0.1) * 10) / 10))}
            title="Zoom Out (Ctrl -)"
            className="p-1 rounded-lg hover:bg-[var(--plx-surface)] text-[var(--plx-text-muted)] hover:text-[var(--plx-text)] transition-colors cursor-pointer"
          >
            <ZoomOut className="w-3.5 h-3.5" />
          </button>

          {/* Current Zoom Percentage Reset & Presets Popover */}
          <div className="relative">
            <button
              onClick={() => setIsZoomMenuOpen((prev) => !prev)}
              title="Zoom Presets (Ctrl 0 to reset)"
              className="px-2 py-0.5 rounded hover:bg-[var(--plx-surface)] text-xs font-mono font-medium text-[var(--prism-primary)] transition-colors cursor-pointer"
            >
              {Math.round(zoom * 100)}%
            </button>

            {isZoomMenuOpen && (
              <div className="absolute bottom-9 right-0 z-50 w-32 p-1.5 rounded-xl bg-[var(--plx-card)] border border-[var(--plx-border)] shadow-2xl backdrop-blur-md animate-in fade-in flex flex-col gap-0.5 text-xs font-mono">
                {[0.5, 0.75, 1.0, 1.25, 1.5].map((z) => (
                  <button
                    key={z}
                    onClick={() => {
                      setZoom(z);
                      if (z === 1.0) setPan({ x: 0, y: 0 });
                      setIsZoomMenuOpen(false);
                    }}
                    className={`w-full text-left px-2 py-1 rounded transition-colors cursor-pointer flex items-center justify-between ${
                      Math.abs(zoom - z) < 0.05
                        ? 'bg-[var(--prism-primary)]/15 text-[var(--prism-primary)] font-bold'
                        : 'text-[var(--plx-text-muted)] hover:text-[var(--plx-text)] hover:bg-[var(--plx-surface)]'
                    }`}
                  >
                    <span>{Math.round(z * 100)}%</span>
                    {z === 1.0 && <span className="text-[10px] opacity-60">Reset</span>}
                  </button>
                ))}
                <div className="h-px bg-[var(--plx-border)] my-1" />
                <button
                  onClick={() => {
                    handleZoomToFit();
                    setIsZoomMenuOpen(false);
                  }}
                  className="w-full text-left px-2 py-1 rounded text-[var(--prism-secondary)] hover:bg-[var(--prism-secondary)]/15 transition-colors cursor-pointer font-semibold flex items-center gap-1.5"
                >
                  <Maximize className="w-3 h-3" />
                  <span>Fit to Screen</span>
                </button>
              </div>
            )}
          </div>

          {/* Zoom In */}
          <button
            onClick={() => setZoom((prev) => Math.min(2.0, Math.round((prev + 0.1) * 10) / 10))}
            title="Zoom In (Ctrl +)"
            className="p-1 rounded-lg hover:bg-[var(--plx-surface)] text-[var(--plx-text-muted)] hover:text-[var(--plx-text)] transition-colors cursor-pointer"
          >
            <ZoomIn className="w-3.5 h-3.5" />
          </button>

          <div className="h-4 w-px bg-[var(--plx-border)] mx-0.5" />

          {/* Zoom to Fit */}
          <button
            onClick={handleZoomToFit}
            title="Zoom to Fit All Widgets (Shift 1)"
            className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg hover:bg-[var(--plx-surface)] border border-transparent hover:border-[var(--plx-border)] text-xs transition-colors cursor-pointer group"
          >
            <Maximize className="w-3.5 h-3.5 text-[var(--prism-secondary)] group-hover:text-[var(--prism-primary)] transition-colors" />
            <span className="hidden sm:inline">Fit</span>
          </button>
        </div>
      </footer>

      {/* Dynamic Widget Configuration Modal */}
      <WidgetConfigModal
        isOpen={Boolean(configModalWidgetId)}
        widgetId={configModalWidgetId}
        onClose={() => setConfigModalWidgetId(null)}
      />
    </div>
  );
};
