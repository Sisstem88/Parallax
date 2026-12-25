import { create } from 'zustand';
import { ParallaxEngine } from '@parallax/query-client';
import { useCatalogStore } from '../store/catalogStore';
import { useCanvasStore } from '../store/canvasStore';
import { useBrandKitStore, BRAND_PRESETS } from '../store/brandKitStore';
import { useWorkspaceStore } from '../store/workspaceStore';
import { useThemeStore } from '../store/themeStore';
import { useRelationshipStore } from '../store/relationshipStore';
import { useMeasureStore } from '../store/measureStore';

const STORAGE_PORT_KEY = 'parallax_mcp_bridge_port';
const STORAGE_TOKEN_KEY = 'parallax_mcp_bridge_token';
const STORAGE_ENABLED_KEY = 'parallax_mcp_bridge_enabled';

function safeStorageGet(key: string): string | null {
  try {
    return typeof localStorage !== 'undefined' ? localStorage.getItem(key) : null;
  } catch {
    return null;
  }
}

function safeStorageSet(key: string, value: string): void {
  try {
    if (typeof localStorage !== 'undefined') localStorage.setItem(key, value);
  } catch {
    // Ignore storage quota / SSR errors
  }
}

interface McpState {
  isEnabled: boolean;
  isConnected: boolean;
  isConnecting: boolean;
  isModalOpen: boolean;
  lastAction: string | null;
  authError: string | null;
  serverPort: number;
  bridgeToken: string;
  setModalOpen: (open: boolean) => void;
  setConnected: (connected: boolean) => void;
  setConnecting: (connecting: boolean) => void;
  setEnabled: (enabled: boolean) => void;
  setAuthError: (error: string | null) => void;
  setLastAction: (action: string) => void;
  setBridgeConfig: (port: number, token: string) => void;
  generateToken: () => string;
  connectBridge: (port?: number, token?: string) => void;
  disconnectBridge: () => void;
}

function createRandomBridgeToken(): string {
  const bytes = new Uint8Array(24);
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i++) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

function loadOrCreateBridgeToken(): string {
  const saved = safeStorageGet(STORAGE_TOKEN_KEY)?.trim();
  if (saved) return saved;
  const fresh = createRandomBridgeToken();
  safeStorageSet(STORAGE_TOKEN_KEY, fresh);
  return fresh;
}

function loadBridgePort(): number {
  const parsed = parseInt(safeStorageGet(STORAGE_PORT_KEY) || '', 10);
  return Number.isFinite(parsed) && parsed >= 1024 && parsed <= 65535 ? parsed : 7979;
}

export const useMcpStore = create<McpState>((set, get) => ({
  isEnabled: safeStorageGet(STORAGE_ENABLED_KEY) === 'true',
  isConnected: false,
  isConnecting: false,
  isModalOpen: false,
  lastAction: null,
  authError: null,
  serverPort: loadBridgePort(),
  bridgeToken: loadOrCreateBridgeToken(),
  setModalOpen: (open) => set({ isModalOpen: open }),
  setConnected: (connected) => set({ isConnected: connected }),
  setConnecting: (connecting) => set({ isConnecting: connecting }),
  setEnabled: (enabled) => {
    safeStorageSet(STORAGE_ENABLED_KEY, enabled ? 'true' : 'false');
    set({ isEnabled: enabled });
  },
  setAuthError: (error) => set({ authError: error }),
  setLastAction: (action) => set({ lastAction: action }),
  setBridgeConfig: (port, token) => {
    safeStorageSet(STORAGE_PORT_KEY, String(port));
    safeStorageSet(STORAGE_TOKEN_KEY, token);
    set({ serverPort: port, bridgeToken: token });
  },
  generateToken: () => {
    const token = createRandomBridgeToken();
    safeStorageSet(STORAGE_TOKEN_KEY, token);
    set({ bridgeToken: token, authError: null });
    return token;
  },
  connectBridge: (port, token) => {
    const nextPort = port ?? get().serverPort;
    const nextToken = (token ?? get().bridgeToken).trim();
    if (!nextToken) {
      set({ authError: 'A bridge authentication token is required before connecting.' });
      return;
    }
    safeStorageSet(STORAGE_PORT_KEY, String(nextPort));
    safeStorageSet(STORAGE_TOKEN_KEY, nextToken);
    safeStorageSet(STORAGE_ENABLED_KEY, 'true');
    set({ serverPort: nextPort, bridgeToken: nextToken, isEnabled: true, authError: null });
    parallaxMcpBridge.connectWithAuth(nextPort, nextToken);
  },
  disconnectBridge: () => {
    safeStorageSet(STORAGE_ENABLED_KEY, 'false');
    set({ isEnabled: false, isConnected: false, isConnecting: false, authError: null });
    parallaxMcpBridge.disconnect();
  },
}));

class ParallaxMcpClientBridge {
  private ws: WebSocket | null = null;
  private reconnectTimer: any = null;
  private isDestroyed = false;
  private isAuthenticated = false;
  private subscriptionsAttached = false;
  private port = 7979;
  private token = '';

  public connectWithAuth(port: number = 7979, token: string = '') {
    const cleanToken = token.trim();
    if (!cleanToken) {
      useMcpStore.getState().setAuthError('Bridge authentication token is required.');
      return;
    }

    this.isDestroyed = false;
    this.port = port;
    this.token = cleanToken;

    if (!this.subscriptionsAttached) {
      this.subscriptionsAttached = true;
      useCatalogStore.subscribe(() => this.syncState());
      useCanvasStore.subscribe(() => this.syncState());
      useWorkspaceStore.subscribe(() => this.syncState());
      useBrandKitStore.subscribe(() => this.syncState());
      useRelationshipStore.subscribe(() => this.syncState());
      useMeasureStore.subscribe(() => this.syncState());
    }

    this.disconnectSocketOnly();
    this.connect();
  }

  public disconnect() {
    this.isDestroyed = true;
    this.token = '';
    this.disconnectSocketOnly();
  }

  private disconnectSocketOnly() {
    this.isAuthenticated = false;
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.ws) {
      try {
        this.ws.close();
      } catch {}
      this.ws = null;
    }
    useMcpStore.getState().setConnected(false);
    useMcpStore.getState().setConnecting(false);
  }

  private connect() {
    if (this.isDestroyed || !useMcpStore.getState().isEnabled || !this.token) return;

    useMcpStore.getState().setConnecting(true);
    try {
      this.ws = new WebSocket(`ws://127.0.0.1:${this.port}`);

      this.ws.onopen = () => {
        if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;
        this.isAuthenticated = false;
        this.ws.send(JSON.stringify({ type: 'HELLO', token: this.token }));
      };

      this.ws.onmessage = async (event) => {
        try {
          const msg = JSON.parse(event.data);
          if (msg.type === 'HELLO_ACK' && msg.authenticated) {
            this.isAuthenticated = true;
            useMcpStore.getState().setConnecting(false);
            useMcpStore.getState().setConnected(true);
            useMcpStore.getState().setAuthError(null);
            this.syncState();
            return;
          }

          if (msg.type === 'AUTH_ERROR') {
            this.isAuthenticated = false;
            useMcpStore.getState().setAuthError(msg.error || 'Authentication failed');
            useMcpStore.getState().setEnabled(false);
            this.disconnectSocketOnly();
            return;
          }

          if (!this.isAuthenticated || !useMcpStore.getState().isEnabled) {
            return;
          }

          if (msg.id && msg.action) {
            await this.handleAction(msg.id, msg.action, msg.params || {});
          }
        } catch (err) {
          console.warn('[Parallax MCP Bridge] Error handling message:', err);
        }
      };

      this.ws.onclose = (evt) => {
        this.isAuthenticated = false;
        useMcpStore.getState().setConnected(false);
        useMcpStore.getState().setConnecting(false);
        if (evt.code === 4001) {
          useMcpStore.getState().setEnabled(false);
          if (!useMcpStore.getState().authError) {
            useMcpStore.getState().setAuthError('Bridge rejected authentication token.');
          }
          return;
        }
        if (useMcpStore.getState().isEnabled) {
          this.scheduleReconnect();
        }
      };

      this.ws.onerror = () => {
        // Ignored: expected when MCP server is not currently running
      };
    } catch {
      useMcpStore.getState().setConnecting(false);
      if (useMcpStore.getState().isEnabled) {
        this.scheduleReconnect();
      }
    }
  }

  private scheduleReconnect() {
    if (this.isDestroyed || this.reconnectTimer || !useMcpStore.getState().isEnabled) return;
    this.reconnectTimer = setTimeout(() => {
      this.reconnectTimer = null;
      this.connect();
    }, 3000);
  }

  public syncState() {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN || !this.isAuthenticated) return;

    const catalogTables = useCatalogStore.getState().tables;
    const canvasWidgets = useCanvasStore.getState().widgets;
    const activeWorkspace = useWorkspaceStore.getState().activeWorkspace;
    const brandKit = useBrandKitStore.getState().brandKit;
    const relationships = useRelationshipStore.getState().relationships;
    const measures = Object.values(useMeasureStore.getState().measures);

    const activePreset = BRAND_PRESETS.find(
      (p) =>
        p.primaryColor.toLowerCase() === (brandKit.primaryColor || '').toLowerCase() &&
        p.customBgColor.toLowerCase() === (brandKit.customBgColor || '').toLowerCase()
    );

    const payload = {
      activeWorkspace,
      tables: catalogTables.map((t) => ({
        name: t.name,
        type: t.type,
        rowCount: t.rowCount,
        columns: (t.columns || []).map((c) => ({
          name: c.name,
          type: c.type,
          isPrimaryKey: c.isPrimaryKey,
          isForeignKey: c.isForeignKey,
          fkTarget: c.fkTarget,
        })),
      })),
      relationships,
      measures: measures.map((m) => ({
        id: m.id,
        name: m.name,
        category: m.category,
        type: m.type,
        baseTable: m.baseTable,
        column: m.column,
        aggregation: m.aggregation,
        sqlExpression: m.sqlExpression,
        description: m.description,
      })),
      widgets: canvasWidgets.map((w) => ({
        id: w.id,
        title: w.title,
        chartType: w.config?.chartType || 'bar',
        table: w.config?.table,
        x: w.x,
        y: w.y,
        width: w.width,
        height: w.height,
      })),
      activeBrandPreset: activePreset ? activePreset.name : 'Custom',
      brandKit: {
        primaryColor: brandKit.primaryColor,
        accentColor: brandKit.accentColor,
        reportTitle: brandKit.reportTitle,
        clientName: brandKit.clientName,
      },
    };

    this.ws.send(JSON.stringify({ type: 'PARALLAX_STATE_SYNC', payload }));
  }

  private async handleAction(id: string, action: string, params: Record<string, any>) {
    useMcpStore.getState().setLastAction(action);

    try {
      let data: any = null;

      switch (action) {
        case 'EXECUTE_SQL': {
          const engine = ParallaxEngine.getInstance();
          await engine.init();
          const result = await engine.rawQuery(params.sql);
          data = result.rows || [];
          break;
        }

        case 'ADD_WIDGET': {
          const { addWidget, widgets } = useCanvasStore.getState();
          const offset = (widgets.length % 5) * 40;
          const isKpi = params.chartType === 'kpi';
          const defaultW = isKpi ? 380 : 520;
          const defaultH = isKpi ? 230 : 290;

          const widgetId = addWidget({
            title: params.title || 'Analytical Visual',
            width: params.width || defaultW,
            height: params.height || defaultH,
            x: params.x !== undefined ? params.x : 60 + offset,
            y: params.y !== undefined ? params.y : 60 + offset,
            config: {
              chartType: params.chartType || 'bar',
              table: params.table || '',
              dimensionField: params.dimension,
              metricField: params.measure,
              aggregation: params.aggregation || 'SUM',
            },
          });

          useWorkspaceStore.getState().setActiveWorkspace('lens');
          useThemeStore.getState().setToast(`AI added "${params.title}" to canvas`);
          data = { id: widgetId };
          break;
        }

        case 'ADD_NARRATIVE': {
          const { addWidget, widgets } = useCanvasStore.getState();
          const offset = (widgets.length % 5) * 40;
          const isCallout = params.type === 'callout';

          const widgetId = addWidget({
            title: params.title || (isCallout ? 'Attention Required' : 'Executive Summary'),
            width: isCallout ? 420 : 500,
            height: isCallout ? 130 : 180,
            x: params.x !== undefined ? params.x : 80 + offset,
            y: params.y !== undefined ? params.y : 80 + offset,
            config: {
              chartType: isCallout ? 'annotation_callout' : 'annotation_text',
              table: '',
              calloutType: params.calloutType || 'warning',
              textContent: params.content,
            },
          });

          useWorkspaceStore.getState().setActiveWorkspace('lens');
          useThemeStore.getState().setToast(`AI added ${params.type} block to canvas`);
          data = { id: widgetId };
          break;
        }

        case 'REMOVE_WIDGET': {
          if (params.id) {
            useCanvasStore.getState().removeWidget(params.id);
            data = { removed: params.id };
          }
          break;
        }

        case 'CLEAR_CANVAS': {
          useCanvasStore.getState().clearWidgets();
          useThemeStore.getState().setToast('AI cleared the canvas');
          data = { cleared: true };
          break;
        }

        case 'ARRANGE_CANVAS': {
          if (params.action === 'zoom_to_fit') {
            const container = document.querySelector('.parallax-canvas-container');
            const w = container?.clientWidth || window.innerWidth;
            const h = container?.clientHeight || window.innerHeight - 100;
            useCanvasStore.getState().zoomToFit(w, h);
            useThemeStore.getState().setToast('AI adjusted canvas zoom to fit');
          } else if (params.action === 'reset_zoom') {
            useCanvasStore.getState().setZoom(1.0);
            useCanvasStore.getState().setPan({ x: 0, y: 0 });
          } else if (params.action === 'clear') {
            useCanvasStore.getState().clearWidgets();
          }
          data = { action: params.action, success: true };
          break;
        }

        case 'SET_WORKSPACE': {
          if (params.workspace) {
            useWorkspaceStore.getState().setActiveWorkspace(params.workspace);
            data = { workspace: params.workspace };
          }
          break;
        }

        case 'SET_THEME': {
          if (params.presetName) {
            const found = BRAND_PRESETS.find(
              (p) => p.name.toLowerCase() === params.presetName.toLowerCase()
            );
            if (found) {
              useBrandKitStore.getState().updateBrandKit({
                primaryColor: found.primaryColor,
                accentColor: found.accentColor,
                customBgColor: found.customBgColor,
                cardBgColor: found.cardBgColor,
                cardBorderColor: found.cardBorderColor,
              });
              useThemeStore.getState().setToast(`AI applied theme "${found.name}"`);
              data = { applied: found.name };
            } else {
              throw new Error(`Theme preset "${params.presetName}" not found.`);
            }
          }
          break;
        }

        case 'SHOW_TOAST': {
          if (params.message) {
            useThemeStore.getState().setToast(params.message);
            data = { displayed: true };
          }
          break;
        }

        case 'UPDATE_BRAND_KIT': {
          const patch: Record<string, any> = {};
          if (typeof params.reportTitle === 'string') patch.reportTitle = params.reportTitle;
          if (typeof params.clientName === 'string') patch.clientName = params.clientName;
          if (typeof params.footerDisclaimer === 'string') patch.footerDisclaimer = params.footerDisclaimer;
          if (typeof params.primaryColor === 'string') patch.primaryColor = params.primaryColor;
          if (typeof params.accentColor === 'string') patch.accentColor = params.accentColor;
          useBrandKitStore.getState().updateBrandKit(patch);
          useThemeStore.getState().setToast('AI updated Parallax Brand Kit');
          data = { updated: patch };
          break;
        }

        case 'LOAD_SAMPLE_DATASET': {
          const dsId = params.datasetId === 'sales' ? 'sales' : 'apogee';
          await useCatalogStore.getState().loadSampleDataset(dsId);
          const tables = useCatalogStore.getState().tables.map((t) => ({
            name: t.name,
            type: t.type,
            rowCount: t.rowCount,
          }));
          useThemeStore.getState().setToast(`AI loaded "${dsId}" sample dataset`);
          data = { datasetId: dsId, tables };
          break;
        }

        case 'EXTRACT_DIMENSION': {
          const res = await useCatalogStore.getState().extractDimension({
            sourceTableName: String(params.sourceTableName || ''),
            dimensionTableName: String(params.dimensionTableName || ''),
            primaryKey: String(params.primaryKey || ''),
            selectedColumns: Array.isArray(params.selectedColumns)
              ? params.selectedColumns.map(String)
              : [],
            removeFromSource: params.removeFromSource !== false,
            autoWire: true,
          });
          if (!res.success) {
            throw new Error(res.error || 'Failed to extract dimension table');
          }
          const tableList = useCatalogStore
            .getState()
            .tables.map((t) => ({ name: t.name, type: t.type }));
          useRelationshipStore.getState().ensureNodesExist(tableList);
          useRelationshipStore.getState().addRelationship({
            fromTable: String(params.sourceTableName),
            fromColumn: String(params.primaryKey),
            toTable: String(params.dimensionTableName),
            toColumn: String(params.primaryKey),
            cardinality: 'N:1',
            joinType: 'LEFT',
          });
          useRelationshipStore.getState().autoLayoutStarSchema(tableList);
          useThemeStore
            .getState()
            .setToast(`AI extracted dimension "${params.dimensionTableName}"`);
          data = res;
          break;
        }

        case 'CREATE_COMPUTED_COLUMN': {
          await useCatalogStore
            .getState()
            .createComputedColumn(
              String(params.tableName),
              String(params.columnName),
              String(params.sqlExpression)
            );
          useThemeStore
            .getState()
            .setToast(`AI added column "${params.columnName}" to ${params.tableName}`);
          data = { tableName: params.tableName, columnName: params.columnName };
          break;
        }

        case 'UNLOAD_TABLE': {
          useCatalogStore.getState().unloadTable(String(params.tableName));
          useRelationshipStore
            .getState()
            .pruneOrphanedRelationships(useCatalogStore.getState().tables);
          data = { unloaded: params.tableName };
          break;
        }

        case 'GET_STAR_SCHEMA': {
          const tables = useCatalogStore.getState().tables;
          const tableList = tables.map((t) => ({ name: t.name, type: t.type }));
          const relStore = useRelationshipStore.getState();
          relStore.ensureNodesExist(tableList);
          data = {
            tables: tables.map((t) => ({
              name: t.name,
              type: t.type,
              rowCount: t.rowCount,
              columns: t.columns.map((c) => ({
                name: c.name,
                type: c.type,
                isPrimaryKey: c.isPrimaryKey,
                isForeignKey: c.isForeignKey,
                fkTarget: c.fkTarget,
              })),
            })),
            relationships: relStore.relationships,
            validation: relStore.validateSchema(tableList),
          };
          break;
        }

        case 'BUILD_STAR_SCHEMA': {
          const tables = useCatalogStore.getState().tables;
          const tableList = tables.map((t) => ({ name: t.name, type: t.type }));
          const relStore = useRelationshipStore.getState();
          relStore.ensureNodesExist(tableList);

          let autoDetected = 0;
          if (params.autoDetect || (!Array.isArray(params.relationships) || params.relationships.length === 0)) {
            autoDetected = relStore.autoDetectRelationships(tables);
          }

          const explicitAdded: any[] = [];
          if (Array.isArray(params.relationships)) {
            for (const rel of params.relationships) {
              const created = relStore.addRelationship({
                fromTable: String(rel.fromTable),
                fromColumn: String(rel.fromColumn),
                toTable: String(rel.toTable),
                toColumn: String(rel.toColumn),
                cardinality: (rel.cardinality as '1:1' | '1:N' | 'N:1') || 'N:1',
                joinType: (rel.joinType as 'LEFT' | 'INNER') || 'LEFT',
              });
              explicitAdded.push(created);
            }
          }

          if (params.autoLayout !== false) {
            relStore.autoLayoutStarSchema(tableList);
          }
          if (params.switchToConstellation) {
            useWorkspaceStore.getState().setActiveWorkspace('constellation');
          }

          const updatedRelStore = useRelationshipStore.getState();
          const validation = updatedRelStore.validateSchema(tableList);
          useThemeStore
            .getState()
            .setToast(`AI updated Star Schema (${updatedRelStore.relationships.length} joins)`);
          data = {
            autoDetected,
            explicitAddedCount: explicitAdded.length,
            relationships: updatedRelStore.relationships,
            validation,
          };
          break;
        }

        case 'REMOVE_RELATIONSHIP': {
          useRelationshipStore.getState().removeRelationship(String(params.relationshipId));
          data = { removed: params.relationshipId };
          break;
        }

        case 'LIST_MEASURES': {
          data = Object.values(useMeasureStore.getState().measures);
          break;
        }

        case 'CREATE_MEASURE': {
          const id = `m_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`;
          const measure = {
            id,
            name: String(params.name),
            category: String(params.category || 'AI Measures'),
            type: (params.type === 'sql' ? 'sql' : 'visual') as 'visual' | 'sql',
            baseTable: String(params.baseTable),
            column: params.column ? String(params.column) : undefined,
            aggregation: (params.aggregation || 'SUM') as any,
            sliceCondition: params.sliceCondition ? String(params.sliceCondition) : undefined,
            sqlExpression: params.sqlExpression ? String(params.sqlExpression) : undefined,
            format: {
              type: (params.formatType || 'number') as any,
              precision: typeof params.precision === 'number' ? params.precision : 1,
              ...(params.currencySymbol ? { currencySymbol: String(params.currencySymbol) } : {}),
            },
            description: params.description ? String(params.description) : undefined,
          };
          useMeasureStore.getState().addMeasure(measure);
          useThemeStore.getState().setToast(`AI added measure "${measure.name}" to Vault`);
          data = measure;
          break;
        }

        case 'DELETE_MEASURE': {
          useMeasureStore.getState().deleteMeasure(String(params.measureId));
          data = { deleted: params.measureId };
          break;
        }

        default:
          throw new Error(`Unsupported action: ${action}`);
      }

      this.sendResponse(id, true, data);
      this.syncState();
    } catch (err: any) {
      console.error(`[Parallax MCP Bridge] Error handling action "${action}":`, err);
      this.sendResponse(id, false, null, err.message || String(err));
    }
  }

  private sendResponse(id: string, success: boolean, data?: any, error?: string) {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;
    this.ws.send(JSON.stringify({ id, success, data, error }));
  }

  public destroy() {
    this.isDestroyed = true;
    if (this.reconnectTimer) clearTimeout(this.reconnectTimer);
    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }
  }
}

export const parallaxMcpBridge = new ParallaxMcpClientBridge();

// Auto-reconnect on startup if the user previously enabled the authenticated local MCP bridge
if (typeof window !== 'undefined' && useMcpStore.getState().isEnabled) {
  const { serverPort, bridgeToken } = useMcpStore.getState();
  if (bridgeToken) {
    parallaxMcpBridge.connectWithAuth(serverPort, bridgeToken);
  }
}
