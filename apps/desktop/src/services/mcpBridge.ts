import { create } from 'zustand';
import { ParallaxEngine } from '@parallax/query-client';
import { useCatalogStore } from '../store/catalogStore';
import { useCanvasStore } from '../store/canvasStore';
import { useBrandKitStore, BRAND_PRESETS } from '../store/brandKitStore';
import { useWorkspaceStore } from '../store/workspaceStore';
import { useThemeStore } from '../store/themeStore';

interface McpState {
  isConnected: boolean;
  isModalOpen: boolean;
  lastAction: string | null;
  serverPort: number;
  setModalOpen: (open: boolean) => void;
  setConnected: (connected: boolean) => void;
  setLastAction: (action: string) => void;
}

export const useMcpStore = create<McpState>((set) => ({
  isConnected: false,
  isModalOpen: false,
  lastAction: null,
  serverPort: 7979,
  setModalOpen: (open) => set({ isModalOpen: open }),
  setConnected: (connected) => set({ isConnected: connected }),
  setLastAction: (action) => set({ lastAction: action }),
}));

class ParallaxMcpClientBridge {
  private ws: WebSocket | null = null;
  private reconnectTimer: any = null;
  private isDestroyed = false;
  private port = 7979;

  public init(port: number = 7979) {
    this.port = port;
    this.connect();

    // Subscribe to catalog and canvas changes to keep MCP server synced
    useCatalogStore.subscribe(() => this.syncState());
    useCanvasStore.subscribe(() => this.syncState());
    useWorkspaceStore.subscribe(() => this.syncState());
    useBrandKitStore.subscribe(() => this.syncState());
  }

  private connect() {
    if (this.isDestroyed) return;

    try {
      this.ws = new WebSocket(`ws://127.0.0.1:${this.port}`);

      this.ws.onopen = () => {
        useMcpStore.getState().setConnected(true);
        this.syncState();
      };

      this.ws.onmessage = async (event) => {
        try {
          const msg = JSON.parse(event.data);
          if (msg.id && msg.action) {
            await this.handleAction(msg.id, msg.action, msg.params || {});
          }
        } catch (err) {
          console.warn('[Parallax MCP Bridge] Error handling message:', err);
        }
      };

      this.ws.onclose = () => {
        useMcpStore.getState().setConnected(false);
        this.scheduleReconnect();
      };

      this.ws.onerror = () => {
        // Ignored: expected when MCP server is not currently running
      };
    } catch {
      this.scheduleReconnect();
    }
  }

  private scheduleReconnect() {
    if (this.isDestroyed || this.reconnectTimer) return;
    this.reconnectTimer = setTimeout(() => {
      this.reconnectTimer = null;
      this.connect();
    }, 3000);
  }

  public syncState() {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;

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
