import { create } from 'zustand';
import { ParallaxEngine } from '@parallax/query-client';
import { useCatalogStore } from '../store/catalogStore';
import { useCanvasStore } from '../store/canvasStore';
import { useBrandKitStore, BRAND_PRESETS } from '../store/brandKitStore';
import { useWorkspaceStore } from '../store/workspaceStore';
import { useThemeStore } from '../store/themeStore';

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

export const useMcpStore = create<McpState>((set, get) => ({
  isEnabled: false,
  isConnected: false,
  isConnecting: false,
  isModalOpen: false,
  lastAction: null,
  authError: null,
  serverPort: 7979,
  bridgeToken: createRandomBridgeToken(),
  setModalOpen: (open) => set({ isModalOpen: open }),
  setConnected: (connected) => set({ isConnected: connected }),
  setConnecting: (connecting) => set({ isConnecting: connecting }),
  setEnabled: (enabled) => set({ isEnabled: enabled }),
  setAuthError: (error) => set({ authError: error }),
  setLastAction: (action) => set({ lastAction: action }),
  setBridgeConfig: (port, token) => set({ serverPort: port, bridgeToken: token }),
  generateToken: () => {
    const token = createRandomBridgeToken();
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
    set({ serverPort: nextPort, bridgeToken: nextToken, isEnabled: true, authError: null });
    parallaxMcpBridge.connectWithAuth(nextPort, nextToken);
  },
  disconnectBridge: () => {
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

    const activePreset = BRAND_PRESETS.find(
      (p) =>
        p.primaryColor.toLowerCase() === (brandKit.primaryColor || '').toLowerCase() &&
        p.customBgColor.toLowerCase() === (brandKit.customBgColor || '').toLowerCase()
    );

    const payload = {
      activeWorkspace,
      tables: catalogTables.map((t) => ({
        name: t.name,
        rowCount: t.rowCount,
        columns: (t.columns || []).map((c) => ({ name: c.name, type: c.type })),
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
