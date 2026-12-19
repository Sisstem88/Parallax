import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
  Sparkles,
  GitFork,
  ZoomIn,
  ZoomOut,
  Maximize2,
  ShieldCheck,
  AlertTriangle,
  X,
  CheckCircle2,
  RotateCcw,
  Link2,
} from 'lucide-react';
import { useCatalogStore } from '../../store/catalogStore';
import { useRelationshipStore } from '../../store/relationshipStore';
import { useThemeStore } from '../../store/themeStore';
import { useWorkspaceStore } from '../../store/workspaceStore';
import { ModelTableNode } from './ModelTableNode';
import { RelationshipEdge } from './RelationshipEdge';
import { RelationshipSettingsModal } from './RelationshipSettingsModal';

interface Point {
  x: number;
  y: number;
}

export const ConstellationView: React.FC = () => {
  const { tables } = useCatalogStore();
  const { setActiveWorkspace } = useWorkspaceStore();
  const {
    nodes,
    relationships,
    selectedEdgeId,
    updateNodePosition,
    addRelationship,
    removeRelationship,
    updateJoinType,
    setSelectedEdgeId,
    autoLayoutStarSchema,
    autoDetectRelationships,
    pruneOrphanedRelationships,
    validateSchema,
    ensureNodesExist,
    resetToDefaultStarSchema,
  } = useRelationshipStore();

  const { setToast } = useThemeStore();

  // Canvas pan and zoom state
  const [pan, setPan] = useState<Point>({ x: 50, y: 40 });
  const [zoom, setZoom] = useState(1.0);
  const [isPanning, setIsPanning] = useState(false);
  const panStartRef = useRef<{ clientX: number; clientY: number; panX: number; panY: number }>({
    clientX: 0,
    clientY: 0,
    panX: 50,
    panY: 40,
  });

  // Active wire drawing / connection state
  const [connectingSource, setConnectingSource] = useState<{
    tableName: string;
    columnName: string;
    side: 'left' | 'right';
    startX: number;
    startY: number;
  } | null>(null);

  const [mouseCanvasPos, setMouseCanvasPos] = useState<Point>({ x: 0, y: 0 });
  const [hoveredTargetPort, setHoveredTargetPort] = useState<{
    tableName: string;
    columnName: string;
    side: 'left' | 'right';
    x: number;
    y: number;
  } | null>(null);

  // Schema Validation Dialog State
  const [validationModal, setValidationModal] = useState<{
    isOpen: boolean;
    isValid: boolean;
    warnings: string[];
    errors: string[];
  }>({
    isOpen: false,
    isValid: true,
    warnings: [],
    errors: [],
  });

  const canvasRef = useRef<HTMLDivElement>(null);
  const portRefs = useRef<Map<string, HTMLDivElement>>(new Map());
  const { activeWorkspace } = useWorkspaceStore();
  const lastAutoDetectedKeyRef = useRef<string>('');

  // Ensure relationship settings popover is closed on load/mount so the schema is visible unobstructed
  useEffect(() => {
    setSelectedEdgeId(null);
  }, [setSelectedEdgeId]);

  // Ensure all loaded catalog tables exist in relationship nodes, prune orphaned relationships,
  // and automatically detect star-schema relationships on load if none exist or if new tables were added
  useEffect(() => {
    if (tables.length > 0) {
      ensureNodesExist(tables.map((t) => ({ name: t.name, type: t.type })));
      pruneOrphanedRelationships(tables);

      if (tables.length > 1) {
        const currentRels = useRelationshipStore.getState().relationships;
        const tableKey = tables.map((t) => t.name).sort().join(',');

        // Check if all dimensions have at least one relationship
        const hasUnlinkedDims = tables.some(
          (t) =>
            t.type !== 'fact' &&
            !t.name.startsWith('fact') &&
            !currentRels.some((r) => r.fromTable === t.name || r.toTable === t.name)
        );

        const needsAutoDetect =
          currentRels.length === 0 ||
          hasUnlinkedDims ||
          lastAutoDetectedKeyRef.current !== tableKey;

        if (needsAutoDetect && lastAutoDetectedKeyRef.current !== `${tableKey}:done`) {
          lastAutoDetectedKeyRef.current = `${tableKey}:done`;
          autoDetectRelationships(tables);
        }
      }
    }
  }, [tables, activeWorkspace, ensureNodesExist, pruneOrphanedRelationships, autoDetectRelationships]);

  // Convert screen coordinates to canvas coordinate space
  const screenToCanvas = useCallback(
    (clientX: number, clientY: number): Point => {
      if (!canvasRef.current) return { x: 0, y: 0 };
      const rect = canvasRef.current.getBoundingClientRect();
      return {
        x: (clientX - rect.left - pan.x) / zoom,
        y: (clientY - rect.top - pan.y) / zoom,
      };
    },
    [pan, zoom]
  );

  // Helper to compute deterministic port coordinates on a table node in local canvas space
  const getPortCoordinates = useCallback(
    (tableName: string, columnName: string, preferSide?: 'left' | 'right', otherNodeX?: number): Point | null => {
      const node = nodes[tableName];
      const tableObj = tables.find((t) => t.name === tableName);
      if (!node || !tableObj) return null;

      const colIndex = tableObj.columns.findIndex((c) => c.name === columnName);
      if (colIndex < 0) return null;

      // Pick cleanest horizontal port side
      let side: 'left' | 'right' = preferSide || 'right';
      if (otherNodeX !== undefined) {
        side = otherNodeX < node.x ? 'left' : 'right';
      }

      const portX = side === 'left' ? node.x : node.x + 256;
      // Header is 48px, p-1 padding is 4px, row height is 28px (h-7), center is 14px: 48 + 4 + 14 = 66
      const portY = node.y + 66 + colIndex * 28;

      return { x: portX, y: portY };
    },
    [nodes, tables]
  );

  // Form a new relationship between two table columns
  const finishConnection = useCallback(
    (srcTable: string, srcColName: string, tgtTable: string, tgtColName: string) => {
      if (srcTable === tgtTable) {
        setToast('Cannot create self-referencing relationship within the same table');
        return;
      }

      const srcTableObj = tables.find((t) => t.name === srcTable);
      const tgtTableObj = tables.find((t) => t.name === tgtTable);

      const srcCol = srcTableObj?.columns.find((c) => c.name === srcColName);
      const tgtCol = tgtTableObj?.columns.find((c) => c.name === tgtColName);

      // Automatic Cardinality Detection
      let cardinality: '1:1' | '1:N' | 'N:1' = 'N:1';
      if (srcCol?.isPrimaryKey && tgtCol?.isPrimaryKey) {
        cardinality = '1:1';
      } else if (tgtCol?.isPrimaryKey || tgtTableObj?.type === 'dimension') {
        cardinality = 'N:1';
      } else if (srcCol?.isPrimaryKey || srcTableObj?.type === 'dimension') {
        cardinality = '1:N';
      }

      addRelationship({
        fromTable: srcTable,
        fromColumn: srcColName,
        toTable: tgtTable,
        toColumn: tgtColName,
        cardinality,
        joinType: 'LEFT',
      });

      setToast(
        `Linked ${cardinality} star-join: ${srcTable}.${srcColName} &rarr; ${tgtTable}.${tgtColName}`
      );
    },
    [tables, addRelationship, setToast]
  );

  // Global window pointer listeners for drag-to-connect & magnetic snapping
  useEffect(() => {
    if (!connectingSource) return;

    let currentTargetPort: {
      tableName: string;
      columnName: string;
      side: 'left' | 'right';
      x: number;
      y: number;
    } | null = null;

    let hasDraggedDistance = false;
    const initialClientX = connectingSource.startX * zoom + pan.x;
    const initialClientY = connectingSource.startY * zoom + pan.y;

    const handleWindowPointerMove = (e: PointerEvent) => {
      const pt = screenToCanvas(e.clientX, e.clientY);
      setMouseCanvasPos(pt);

      if (
        !hasDraggedDistance &&
        (Math.abs(e.clientX - initialClientX) > 5 || Math.abs(e.clientY - initialClientY) > 5)
      ) {
        hasDraggedDistance = true;
      }

      // Proximity search across all ports of other tables (magnetic snap threshold: 45px)
      type ClosestPort = {
        tableName: string;
        columnName: string;
        side: 'left' | 'right';
        x: number;
        y: number;
        dist: number;
      };
      let closest: ClosestPort | null = null;

      for (const tbl of tables) {
        if (tbl.name === connectingSource.tableName) continue;
        const node = nodes[tbl.name];
        if (!node) continue;

        for (let idx = 0; idx < tbl.columns.length; idx++) {
          const col = tbl.columns[idx];
          const portY = node.y + 66 + idx * 28;

          // Check left port
          const leftX = node.x;
          const distL = Math.hypot(pt.x - leftX, pt.y - portY);
          if (distL < 45 && (!closest || distL < closest.dist)) {
            closest = {
              tableName: tbl.name,
              columnName: col.name,
              side: 'left',
              x: leftX,
              y: portY,
              dist: distL,
            };
          }

          // Check right port
          const rightX = node.x + 256;
          const distR = Math.hypot(pt.x - rightX, pt.y - portY);
          if (distR < 45 && (!closest || distR < closest.dist)) {
            closest = {
              tableName: tbl.name,
              columnName: col.name,
              side: 'right',
              x: rightX,
              y: portY,
              dist: distR,
            };
          }
        }
      }

      if (closest) {
        currentTargetPort = {
          tableName: closest.tableName,
          columnName: closest.columnName,
          side: closest.side,
          x: closest.x,
          y: closest.y,
        };
        setHoveredTargetPort(currentTargetPort);
      } else {
        currentTargetPort = null;
        setHoveredTargetPort(null);
      }
    };

    const handleWindowPointerUp = () => {
      // If user dragged to a target port, complete connection immediately
      if (hasDraggedDistance && currentTargetPort) {
        finishConnection(
          connectingSource.tableName,
          connectingSource.columnName,
          currentTargetPort.tableName,
          currentTargetPort.columnName
        );
        setConnectingSource(null);
        setHoveredTargetPort(null);
      } else if (!hasDraggedDistance) {
        // User clicked the port (enter click-to-connect mode)
        setToast(
          `Connection source active: ${connectingSource.tableName}.${connectingSource.columnName}. Click any target column port to link.`
        );
      } else {
        // Dragged into void
        setConnectingSource(null);
        setHoveredTargetPort(null);
      }
    };

    window.addEventListener('pointermove', handleWindowPointerMove);
    window.addEventListener('pointerup', handleWindowPointerUp);

    return () => {
      window.removeEventListener('pointermove', handleWindowPointerMove);
      window.removeEventListener('pointerup', handleWindowPointerUp);
    };
  }, [connectingSource, finishConnection, nodes, pan.x, pan.y, screenToCanvas, tables, setToast, zoom]);

  // Click-to-connect handler for ports
  const handlePortClick = (tableName: string, columnName: string, _side: 'left' | 'right') => {
    if (!connectingSource) {
      // First click: select as source
      const portPt = getPortCoordinates(tableName, columnName);
      if (!portPt) return;
      setConnectingSource({
        tableName,
        columnName,
        side: 'right',
        startX: portPt.x,
        startY: portPt.y,
      });
      setToast(`Selected ${tableName}.${columnName}. Click a column in another table to complete the join.`);
    } else {
      // Second click: target selected!
      if (connectingSource.tableName === tableName) {
        setToast('Cancelled connection or selected same table');
        setConnectingSource(null);
        setHoveredTargetPort(null);
      } else {
        finishConnection(connectingSource.tableName, connectingSource.columnName, tableName, columnName);
        setConnectingSource(null);
        setHoveredTargetPort(null);
      }
    }
  };

  // Start drag connection from a port
  const handleStartConnect = (
    tableName: string,
    columnName: string,
    side: 'left' | 'right',
    clientX: number,
    clientY: number
  ) => {
    const pt = screenToCanvas(clientX, clientY);
    const exactPortPt = getPortCoordinates(tableName, columnName, side);

    setConnectingSource({
      tableName,
      columnName,
      side,
      startX: exactPortPt?.x ?? pt.x,
      startY: exactPortPt?.y ?? pt.y,
    });
    setMouseCanvasPos(pt);
  };

  // Canvas background panning
  const handleCanvasPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    const target = e.target as HTMLElement | SVGElement | null;
    if (target?.closest?.('[data-edge-element], [data-no-pan], foreignObject, button, input')) {
      return;
    }
    if (connectingSource) {
      // Clicked on empty canvas while in connecting mode: cancel
      setConnectingSource(null);
      setHoveredTargetPort(null);
      return;
    }
    setIsPanning(true);
    setSelectedEdgeId(null);
    e.currentTarget.setPointerCapture(e.pointerId);

    panStartRef.current = {
      clientX: e.clientX,
      clientY: e.clientY,
      panX: pan.x,
      panY: pan.y,
    };
  };

  const handleCanvasPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (isPanning) {
      const deltaX = e.clientX - panStartRef.current.clientX;
      const deltaY = e.clientY - panStartRef.current.clientY;
      setPan({
        x: panStartRef.current.panX + deltaX,
        y: panStartRef.current.panY + deltaY,
      });
    }
  };

  const handleCanvasPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (isPanning) {
      setIsPanning(false);
      try {
        e.currentTarget.releasePointerCapture(e.pointerId);
      } catch {
        // ignore
      }
    }
  };

  // Smooth wheel zoom centered on cursor
  const handleWheel = (e: React.WheelEvent) => {
    e.preventDefault();
    if (!canvasRef.current) return;

    const zoomFactor = e.deltaY < 0 ? 1.08 : 0.92;
    const newZoom = Math.min(2.0, Math.max(0.4, parseFloat((zoom * zoomFactor).toFixed(3))));
    if (newZoom === zoom) return;

    const rect = canvasRef.current.getBoundingClientRect();
    const mouseX = e.clientX - rect.left;
    const mouseY = e.clientY - rect.top;

    const canvasX = (mouseX - pan.x) / zoom;
    const canvasY = (mouseY - pan.y) / zoom;

    setPan({
      x: mouseX - canvasX * newZoom,
      y: mouseY - canvasY * newZoom,
    });
    setZoom(newZoom);
  };

  const handleZoomIn = () => setZoom((prev) => Math.min(2.0, parseFloat((prev + 0.15).toFixed(2))));
  const handleZoomOut = () => setZoom((prev) => Math.max(0.4, parseFloat((prev - 0.15).toFixed(2))));
  const handleZoomFit = () => {
    setPan({ x: 50, y: 40 });
    setZoom(1.0);
    setToast('Reset Constellation canvas viewport to 100%');
  };

  // Auto-Layout & Auto-Wiring Execution
  const handleAutoLayoutAndWire = () => {
    // 1. Prune any stale/ghost relationships first
    pruneOrphanedRelationships(tables);

    // 2. Arrange nodes into a clean horizontal Star Schema layout
    autoLayoutStarSchema(tables.map((t) => ({ name: t.name, type: t.type })));

    // 3. Auto-detect any missing foreign key relationships
    const newRels = autoDetectRelationships(tables);

    // 4. Reset viewport to center the layout
    setPan({ x: 50, y: 40 });
    setZoom(0.95);

    setToast(
      `Auto Star-Schema: Aligned ${tables.length} tables and wired ${
        newRels > 0 ? `${newRels} new join path(s)` : `${relationships.length} active relationship(s)`
      }`
    );
  };

  // Auto-Detect Relationships only
  const handleAutoDetectOnly = () => {
    pruneOrphanedRelationships(tables);
    const added = autoDetectRelationships(tables);
    if (added > 0) {
      setToast(`Auto-detected and created ${added} new Star-Schema relationship(s)`);
    } else {
      setToast(`Schema analyzed: ${relationships.length} relationships already up-to-date`);
    }
  };

  // Validate Schema
  const handleValidateSchema = () => {
    const result = validateSchema(tables.map((t) => ({ name: t.name, type: t.type })));
    setValidationModal({
      isOpen: true,
      isValid: result.isValid,
      warnings: result.warnings,
      errors: result.errors,
    });
  };

  return (
    <div className="h-[calc(100vh-3.5rem)] w-full flex flex-col bg-[var(--plx-bg)] select-none text-[var(--plx-text)] overflow-hidden relative">
      {/* Constellation Top Toolbar */}
      <div className="h-11 border-b border-[var(--plx-border)] px-4 flex items-center justify-between bg-[var(--plx-surface)]/80 backdrop-blur-md z-20 shrink-0">
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2">
            <GitFork className="w-3.5 h-3.5 text-[var(--prism-primary)]" />
            <span className="font-display font-semibold text-xs tracking-wide text-[var(--plx-text)]">
              Constellation
            </span>
          </div>
          <span className="text-[var(--plx-border)] text-xs">/</span>
          <div className="font-mono text-[11px] text-[var(--plx-text-muted)] flex items-center gap-2">
            <span>
              <strong className="text-[var(--plx-text)]">{tables.length}</strong> tables
            </span>
            <span>·</span>
            <span>
              <strong className="text-[var(--prism-primary)]">{relationships.length}</strong> relationships
            </span>
          </div>
        </div>

        {/* Action Controls */}
        <div className="flex items-center gap-2">
          {/* Auto-Detect Relationships Button */}
          <button
            onClick={handleAutoDetectOnly}
            className="flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[var(--plx-card)] hover:bg-[var(--plx-surface)] border border-[var(--plx-border)] hover:border-[var(--prism-secondary)] font-mono text-[11px] text-[var(--plx-text)] transition-colors shadow-sm active:scale-95"
            title="Automatically detect FK references and match key columns"
          >
            <Link2 className="w-3 h-3 text-[var(--prism-secondary)]" />
            <span>Auto-Detect</span>
          </button>

          {/* Auto-Layout Star Schema Button */}
          <button
            onClick={handleAutoLayoutAndWire}
            className="flex items-center gap-1.5 px-3 py-1 rounded-md bg-[var(--prism-primary)] text-[var(--plx-bg)] font-mono text-[11px] font-semibold transition-all shadow-sm active:scale-95 hover:opacity-90"
            title="Automatically cluster Dimension tables around Fact tables and auto-wire joins"
          >
            <Sparkles className="w-3 h-3" />
            <span>Auto Star-Schema</span>
          </button>

          {/* Validate Schema Button */}
          <button
            onClick={handleValidateSchema}
            className="flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[var(--plx-card)] hover:bg-[var(--plx-surface)] border border-[var(--plx-border)] hover:border-[var(--prism-success)] font-mono text-[11px] text-[var(--plx-text)] transition-colors shadow-sm active:scale-95"
            title="Check for circular loops, duplicate join paths, and unlinked satellites"
          >
            <ShieldCheck className="w-3 h-3 text-[var(--prism-success)]" />
            <span>Validate</span>
          </button>

          {/* Reset Layout Button */}
          <button
            onClick={() => {
              resetToDefaultStarSchema(tables);
              setPan({ x: 50, y: 40 });
              setZoom(1.0);
              setToast('Reset to clean Star Schema layout for active data');
            }}
            aria-label="Reset Model to Clean Layout"
            className="p-1 rounded-md bg-[var(--plx-card)] hover:bg-[var(--plx-surface)] border border-[var(--plx-border)] text-[var(--plx-text-muted)] hover:text-[var(--plx-text)] transition-colors"
            title="Reset Model to Clean Layout"
          >
            <RotateCcw className="w-3 h-3" />
          </button>

          <div className="h-4 w-[1px] bg-[var(--plx-border)] mx-1" />

          {/* Zoom Controls */}
          <div className="flex items-center rounded-md bg-[var(--plx-card)] border border-[var(--plx-border)] p-0.5">
            <button
              onClick={handleZoomIn}
              aria-label="Zoom In"
              className="p-1 rounded text-[var(--plx-text-muted)] hover:text-[var(--plx-text)] hover:bg-[var(--plx-surface)] transition-colors"
              title="Zoom In"
            >
              <ZoomIn className="w-3 h-3" />
            </button>
            <button
              onClick={handleZoomOut}
              aria-label="Zoom Out"
              className="p-1 rounded text-[var(--plx-text-muted)] hover:text-[var(--plx-text)] hover:bg-[var(--plx-surface)] transition-colors"
              title="Zoom Out"
            >
              <ZoomOut className="w-3 h-3" />
            </button>
            <button
              onClick={handleZoomFit}
              className="p-1 rounded text-[var(--plx-text-muted)] hover:text-[var(--plx-text)] hover:bg-[var(--plx-surface)] transition-colors font-mono text-[10px] px-1.5"
              title="Reset Zoom to 100%"
            >
              {Math.round(zoom * 100)}%
            </button>
            <button
              onClick={handleZoomFit}
              aria-label="Zoom to Fit"
              className="p-1 rounded text-[var(--plx-text-muted)] hover:text-[var(--plx-text)] hover:bg-[var(--plx-surface)] transition-colors"
              title="Zoom to Fit"
            >
              <Maximize2 className="w-3 h-3" />
            </button>
          </div>
        </div>
      </div>

      {/* Interactive Helper Banner when Connection Mode is Active */}
      {connectingSource && (
        <div className="absolute top-14 left-1/2 -translate-x-1/2 z-30 px-4 py-1.5 rounded-full bg-[var(--prism-primary)] text-[var(--plx-bg)] font-mono text-xs font-semibold shadow-xl flex items-center gap-2 animate-in fade-in slide-in-from-top-2 duration-150">
          <span className="w-2 h-2 rounded-full bg-[var(--plx-bg)] animate-ping" />
          <span>
            Connecting from <strong>{connectingSource.tableName}.{connectingSource.columnName}</strong> — release or click on target column port
          </span>
          <button
            onClick={() => {
              setConnectingSource(null);
              setHoveredTargetPort(null);
            }}
            className="ml-2 px-1.5 py-0.5 rounded bg-[var(--plx-bg)]/20 hover:bg-[var(--plx-bg)]/30 text-[10px]"
          >
            Cancel
          </button>
        </div>
      )}

      {/* Main Infinite Panning & Zooming Canvas */}
      <div
        ref={canvasRef}
        onPointerDown={handleCanvasPointerDown}
        onPointerMove={handleCanvasPointerMove}
        onPointerUp={handleCanvasPointerUp}
        onWheel={handleWheel}
        className={`flex-1 w-full h-full relative overflow-hidden cursor-default ${
          isPanning ? 'cursor-grabbing' : ''
        }`}
        style={{
          backgroundColor: 'var(--plx-bg)',
          backgroundImage: `radial-gradient(circle, var(--plx-grid-dot) 1px, transparent 1px)`,
          backgroundSize: `${28 * zoom}px ${28 * zoom}px`,
          backgroundPosition: `${pan.x}px ${pan.y}px`,
        }}
      >
        {/* Scaled/Panned Graph Container */}
        <div
          style={{
            transform: `translate3d(${pan.x}px, ${pan.y}px, 0) scale(${zoom})`,
            transformOrigin: '0 0',
            width: '100%',
            height: '100%',
            position: 'absolute',
            left: 0,
            top: 0,
          }}
        >
          {/* SVG Connection Layer for Relationship Edges & Live Dragging Wire */}
          <svg className="w-full h-full absolute inset-0 pointer-events-none overflow-visible">
            <defs>
              {/* Directional Arrowhead pointing toward Anchor/Fact Table */}
              <marker
                id="constellation-arrow"
                viewBox="0 0 10 10"
                refX="8"
                refY="5"
                markerWidth="6"
                markerHeight="6"
                orient="auto-start-reverse"
              >
                <path d="M 0 1.5 L 8 5 L 0 8.5 z" fill="var(--prism-primary)" />
              </marker>

              <marker
                id="constellation-arrow-active"
                viewBox="0 0 10 10"
                refX="8"
                refY="5"
                markerWidth="8"
                markerHeight="8"
                orient="auto-start-reverse"
              >
                <path d="M 0 1 L 9 5 L 0 9 z" fill="var(--prism-primary)" />
              </marker>
            </defs>

            {/* Existing Star-Schema Relationships */}
            {relationships.map((rel) => {
              // 1. Both tables must exist in active catalog
              const fromTable = tables.find((t) => t.name === rel.fromTable);
              const toTable = tables.find((t) => t.name === rel.toTable);
              if (!fromTable || !toTable) return null;

              // 2. Both columns must exist in respective tables
              const fromCol = fromTable.columns.find((c) => c.name === rel.fromColumn);
              const toCol = toTable.columns.find((c) => c.name === rel.toColumn);
              if (!fromCol || !toCol) return null;

              // 3. Both nodes must have layout positions
              const fromNode = nodes[rel.fromTable];
              const toNode = nodes[rel.toTable];
              if (!fromNode || !toNode) return null;

              // 4. Compute ports; if either is null, never draw dangling ghost line
              const startPt = getPortCoordinates(rel.fromTable, rel.fromColumn, undefined, toNode.x);
              const endPt = getPortCoordinates(rel.toTable, rel.toColumn, undefined, fromNode.x);
              if (!startPt || !endPt) return null;

              return (
                <RelationshipEdge
                  key={rel.id}
                  relationship={rel}
                  startPoint={startPt}
                  endPoint={endPt}
                  isSelected={selectedEdgeId === rel.id}
                  onSelect={() => setSelectedEdgeId(selectedEdgeId === rel.id ? null : rel.id)}
                />
              );
            })}

            {/* Live Wire when actively dragging or clicking to connect ports */}
            {connectingSource && (() => {
              const targetPt = hoveredTargetPort
                ? { x: hoveredTargetPort.x, y: hoveredTargetPort.y }
                : mouseCanvasPos;

              const dx = Math.max(Math.abs(targetPt.x - connectingSource.startX) * 0.5, 40);
              const c1x = connectingSource.startX + (targetPt.x >= connectingSource.startX ? dx : -dx);
              const c2x = targetPt.x - (targetPt.x >= connectingSource.startX ? dx : -dx);

              return (
                <g>
                  {/* Outer laser glow */}
                  <path
                    d={`M ${connectingSource.startX} ${connectingSource.startY} C ${c1x} ${connectingSource.startY}, ${c2x} ${targetPt.y}, ${targetPt.x} ${targetPt.y}`}
                    fill="none"
                    stroke={hoveredTargetPort ? 'var(--prism-success)' : 'var(--prism-primary)'}
                    strokeWidth={8}
                    strokeOpacity={0.25}
                    className="blur-[2px]"
                  />

                  {/* Laser core wire */}
                  <path
                    d={`M ${connectingSource.startX} ${connectingSource.startY} C ${c1x} ${connectingSource.startY}, ${c2x} ${targetPt.y}, ${targetPt.x} ${targetPt.y}`}
                    fill="none"
                    stroke={hoveredTargetPort ? 'var(--prism-success)' : 'var(--prism-primary)'}
                    strokeWidth={hoveredTargetPort ? 3.5 : 2.5}
                    strokeDasharray={hoveredTargetPort ? 'none' : '5 3'}
                    markerEnd="url(#constellation-arrow-active)"
                  />

                  {/* Start port dot */}
                  <circle
                    cx={connectingSource.startX}
                    cy={connectingSource.startY}
                    r={6}
                    fill="var(--prism-primary)"
                  />

                  {/* End target dot / snap reticle */}
                  <circle
                    cx={targetPt.x}
                    cy={targetPt.y}
                    r={hoveredTargetPort ? 9 : 5}
                    fill={hoveredTargetPort ? 'var(--prism-success)' : 'var(--prism-primary)'}
                    className={hoveredTargetPort ? 'animate-pulse' : 'animate-ping'}
                  />

                  {/* Snap target text label */}
                  {hoveredTargetPort && (
                    <text
                      x={targetPt.x + (hoveredTargetPort.side === 'left' ? -12 : 12)}
                      y={targetPt.y - 12}
                      textAnchor={hoveredTargetPort.side === 'left' ? 'end' : 'start'}
                      className="fill-[var(--prism-success)] font-mono text-[10px] font-bold"
                    >
                      Snap to {hoveredTargetPort.columnName}
                    </text>
                  )}
                </g>
              );
            })()}
          </svg>

          {/* Table Model Nodes */}
          {tables.map((table) => {
            const nodePos = nodes[table.name] || {
              tableName: table.name,
              x: 540,
              y: 280,
              isFactTable: table.type === 'fact',
            };

            return (
              <ModelTableNode
                key={table.name}
                table={table}
                x={nodePos.x}
                y={nodePos.y}
                zoom={zoom}
                isFactTable={nodePos.isFactTable}
                isConnecting={Boolean(connectingSource)}
                connectingSource={connectingSource}
                hoveredTargetPort={hoveredTargetPort}
                onPositionChange={(newX, newY) => updateNodePosition(table.name, newX, newY)}
                onStartConnect={handleStartConnect}
                onPortClick={handlePortClick}
                registerPortElement={(tableName, columnName, side, el) => {
                  const key = `${tableName}:${columnName}:${side}`;
                  if (el) portRefs.current.set(key, el);
                  else portRefs.current.delete(key);
                }}
              />
            );
          })}

          {/* Floating Relationship Settings Popover (Top-level z-60 above all tables) */}
          {(() => {
            if (!selectedEdgeId) return null;
            const rel = relationships.find((r) => r.id === selectedEdgeId);
            if (!rel) return null;
            const fromTable = tables.find((t) => t.name === rel.fromTable);
            const toTable = tables.find((t) => t.name === rel.toTable);
            if (!fromTable || !toTable) return null;
            const fromNode = nodes[rel.fromTable];
            const toNode = nodes[rel.toTable];
            if (!fromNode || !toNode) return null;
            const startPt = getPortCoordinates(rel.fromTable, rel.fromColumn, undefined, toNode.x);
            const endPt = getPortCoordinates(rel.toTable, rel.toColumn, undefined, fromNode.x);
            if (!startPt || !endPt) return null;
            const midPoint = {
              x: (startPt.x + endPt.x) / 2,
              y: (startPt.y + endPt.y) / 2,
            };

            return (
              <RelationshipSettingsModal
                key={rel.id}
                relationship={rel}
                position={midPoint}
                onClose={() => setSelectedEdgeId(null)}
                onDelete={() => {
                  removeRelationship(rel.id);
                  setSelectedEdgeId(null);
                  setToast(`Deleted relationship between ${rel.fromTable} and ${rel.toTable}`);
                }}
                onChangeJoinType={(type) => {
                  updateJoinType(rel.id, type);
                  setToast(`Updated join type to ${type} JOIN`);
                }}
              />
            );
          })()}
        </div>
      </div>

      {/* Empty State Prompt when no tables exist */}
      {tables.length === 0 && (
        <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none select-none z-20">
          <div className="p-8 rounded-2xl border border-[var(--plx-border)] bg-[var(--plx-surface)]/90 backdrop-blur-md shadow-2xl text-center max-w-sm pointer-events-auto">
            <div className="w-12 h-12 rounded-xl bg-[var(--prism-secondary)]/15 border border-[var(--prism-secondary)]/30 flex items-center justify-center mx-auto mb-3 text-[var(--prism-secondary)]">
              <GitFork className="w-6 h-6 rotate-90" />
            </div>
            <h3 className="font-display font-semibold text-sm text-[var(--plx-text)] mb-1">
              Star-Schema Constellation
            </h3>
            <p className="font-mono text-xs text-[var(--plx-text-muted)] leading-relaxed mb-4">
              No relational tables mounted yet. Ingest your analytical data in <strong className="text-[var(--prism-primary)]">The Forge</strong> to model joins and visual relationships.
            </p>
            <button
              onClick={() => setActiveWorkspace('forge')}
              className="px-4 py-2 rounded-lg bg-[var(--prism-primary)] text-black font-mono font-bold text-xs hover:opacity-90 transition-opacity cursor-pointer shadow-sm"
            >
              Open Data Forge
            </button>
          </div>
        </div>
      )}

      {/* Schema Validation Dialog */}
      {validationModal.isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-150">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="schema-validation-modal-title"
            className="w-full max-w-lg rounded-2xl border border-[var(--plx-border)] bg-[var(--plx-surface)] shadow-2xl p-6 font-mono text-xs"
          >
            <div className="flex items-center justify-between pb-3 border-b border-[var(--plx-border)] mb-4">
              <div className="flex items-center gap-2">
                {validationModal.isValid ? (
                  <CheckCircle2 className="w-5 h-5 text-[var(--prism-success)]" />
                ) : (
                  <AlertTriangle className="w-5 h-5 text-[var(--prism-danger)]" />
                )}
                <h3 id="schema-validation-modal-title" className="font-display font-semibold text-sm text-[var(--plx-text)]">
                  Star-Schema Topology Validation
                </h3>
              </div>
              <button
                onClick={() => setValidationModal((prev) => ({ ...prev, isOpen: false }))}
                aria-label="Close schema validation modal"
                className="text-[var(--plx-text-muted)] hover:text-[var(--plx-text)] p-1 rounded hover:bg-[var(--plx-card)]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Validation Overview */}
            <div className="space-y-3 mb-6">
              <div
                className={`p-3 rounded-xl border flex items-center gap-3 ${
                  validationModal.isValid
                    ? 'bg-[var(--prism-success)]/10 border-[var(--prism-success)]/30 text-[var(--prism-success)]'
                    : 'bg-[var(--prism-danger)]/10 border-[var(--prism-danger)]/30 text-[var(--prism-danger)]'
                }`}
              >
                <ShieldCheck className="w-5 h-5 shrink-0" />
                <div>
                  <div className="font-bold text-xs">
                    {validationModal.isValid ? 'Valid DAG Star Schema' : 'Schema Topology Errors Detected'}
                  </div>
                  <div className="text-[10px] opacity-80">
                    {validationModal.isValid
                      ? 'No circular references found. Analytical queries can execute with deterministic filter cascades.'
                      : 'Circular join cycles or invalid topological loops were detected.'}
                  </div>
                </div>
              </div>

              {/* Errors List */}
              {validationModal.errors.length > 0 && (
                <div className="space-y-1.5">
                  <div className="text-[10px] uppercase font-bold text-[var(--prism-danger)]">
                    Critical Errors:
                  </div>
                  {validationModal.errors.map((err, i) => (
                    <div
                      key={i}
                      className="p-2 rounded-lg bg-[var(--prism-danger)]/15 text-[var(--prism-danger)] border border-[var(--prism-danger)]/30 text-[10px]"
                    >
                      {err}
                    </div>
                  ))}
                </div>
              )}

              {/* Warnings List */}
              {validationModal.warnings.length > 0 ? (
                <div className="space-y-1.5">
                  <div className="text-[10px] uppercase font-bold text-[var(--prism-warning)]">
                    Topology Warnings:
                  </div>
                  {validationModal.warnings.map((warn, i) => (
                    <div
                      key={i}
                      className="p-2 rounded-lg bg-[var(--prism-warning)]/15 text-[var(--prism-warning)] border border-[var(--prism-warning)]/30 text-[10px]"
                    >
                      {warn}
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-[10px] text-[var(--plx-text-muted)] flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 text-[var(--prism-success)]" />
                  <span>All satellite dimensions are connected to an anchor fact table.</span>
                </div>
              )}
            </div>

            <div className="flex items-center justify-end">
              <button
                onClick={() => setValidationModal((prev) => ({ ...prev, isOpen: false }))}
                className="px-4 py-2 rounded-lg bg-[var(--prism-primary)] text-[var(--plx-bg)] font-semibold text-xs hover:opacity-95 transition-opacity"
              >
                Acknowledge & Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export const TheConstellationView = ConstellationView;
