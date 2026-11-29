import { WebSocketServer, WebSocket } from 'ws';
import type {
  ParallaxDesktopState,
  BridgeMessageRequest,
  BridgeMessageResponse,
} from './types.js';

export class ParallaxBridgeServer {
  private wss: WebSocketServer | null = null;
  private activeSocket: WebSocket | null = null;
  private pendingRequests = new Map<
    string,
    { resolve: (val: any) => void; reject: (err: Error) => void; timeout: NodeJS.Timeout }
  >();

  private latestState: ParallaxDesktopState = {
    activeWorkspace: 'lens',
    tables: [],
    widgets: [],
    lastUpdated: 0,
  };

  private port: number;

  constructor(port: number = 7979) {
    this.port = port;
  }

  public start(): Promise<void> {
    return new Promise((resolve, reject) => {
      try {
        this.wss = new WebSocketServer({ host: '127.0.0.1', port: this.port });

        this.wss.on('listening', () => {
          resolve();
        });

        this.wss.on('error', (err) => {
          // If port is already in use by another instance, log warning
          console.error(`[Parallax Bridge] WebSocket error on port ${this.port}:`, err.message);
          reject(err);
        });

        this.wss.on('connection', (ws) => {
          this.activeSocket = ws;

          ws.on('message', (data) => {
            try {
              const msg = JSON.parse(data.toString());

              // Handle state synchronization push from Parallax desktop
              if (msg.type === 'PARALLAX_STATE_SYNC' && msg.payload) {
                this.latestState = {
                  ...msg.payload,
                  lastUpdated: Date.now(),
                };
                return;
              }

              // Handle response to a dispatched action request
              if (msg.id && this.pendingRequests.has(msg.id)) {
                const req = this.pendingRequests.get(msg.id)!;
                clearTimeout(req.timeout);
                this.pendingRequests.delete(msg.id);

                if (msg.success) {
                  req.resolve(msg.data);
                } else {
                  req.reject(new Error(msg.error || 'Parallax command execution failed'));
                }
              }
            } catch (err: any) {
              console.error('[Parallax Bridge] Failed to parse incoming message:', err);
            }
          });

          ws.on('close', () => {
            if (this.activeSocket === ws) {
              this.activeSocket = null;
            }
          });
        });
      } catch (err) {
        reject(err);
      }
    });
  }

  public isConnected(): boolean {
    return (
      this.activeSocket !== null &&
      this.activeSocket.readyState === WebSocket.OPEN &&
      this.latestState.lastUpdated > 0
    );
  }

  public getState(): ParallaxDesktopState {
    return this.latestState;
  }

  public async sendCommand<T = any>(
    action: BridgeMessageRequest['action'],
    params: Record<string, any> = {},
    timeoutMs: number = 10000
  ): Promise<T> {
    if (!this.activeSocket || this.activeSocket.readyState !== WebSocket.OPEN) {
      throw new Error(
        'Parallax Desktop is not connected. Please open the Parallax application to execute visual canvas and active session commands.'
      );
    }

    const id = `req-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
    const message: BridgeMessageRequest = { id, action, params };

    return new Promise<T>((resolve, reject) => {
      const timeout = setTimeout(() => {
        this.pendingRequests.delete(id);
        reject(new Error(`Parallax command "${action}" timed out after ${timeoutMs}ms`));
      }, timeoutMs);

      this.pendingRequests.set(id, { resolve, reject, timeout });
      this.activeSocket!.send(JSON.stringify(message));
    });
  }

  public close(): Promise<void> {
    return new Promise((resolve) => {
      if (this.wss) {
        this.wss.close(() => resolve());
      } else {
        resolve();
      }
    });
  }
}
