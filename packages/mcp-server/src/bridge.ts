import crypto from 'node:crypto';
import { WebSocketServer, WebSocket } from 'ws';
import type {
  ParallaxDesktopState,
  BridgeMessageRequest,
} from './types.js';

const DEFAULT_ALLOWED_ORIGINS = [
  'tauri://localhost',
  'http://tauri.localhost',
  'https://tauri.localhost',
  'http://localhost:5173',
  'http://127.0.0.1:5173',
];

export interface ParallaxBridgeOptions {
  token?: string;
  allowedOrigins?: string[];
}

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
  private token: string;
  private allowedOrigins: Set<string>;

  constructor(port: number = 7979, options: ParallaxBridgeOptions = {}) {
    this.port = port;
    const envToken = process.env.PARALLAX_BRIDGE_TOKEN?.trim();
    this.token = options.token?.trim() || envToken || crypto.randomBytes(24).toString('hex');

    const envOrigins = (process.env.PARALLAX_ALLOWED_ORIGINS || '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    this.allowedOrigins = new Set(
      options.allowedOrigins ?? [...DEFAULT_ALLOWED_ORIGINS, ...envOrigins]
    );
  }

  public getPort(): number {
    return this.port;
  }

  public getToken(): string {
    return this.token;
  }

  private verifyToken(candidate: unknown): boolean {
    if (typeof candidate !== 'string' || !candidate) return false;
    const expected = Buffer.from(this.token, 'utf8');
    const actual = Buffer.from(candidate, 'utf8');
    if (expected.length !== actual.length) return false;
    return crypto.timingSafeEqual(expected, actual);
  }

  private isOriginAllowed(originHeader: string | undefined): boolean {
    // Non-browser clients (e.g. Node.js/CLI) do not send an Origin header
    if (!originHeader) return true;
    return this.allowedOrigins.has(originHeader);
  }

  public start(): Promise<void> {
    return new Promise((resolve, reject) => {
      try {
        this.wss = new WebSocketServer({
          host: '127.0.0.1',
          port: this.port,
          verifyClient: (info, done) => {
            const origin = info.origin || info.req.headers.origin;
            if (!this.isOriginAllowed(typeof origin === 'string' ? origin : undefined)) {
              console.warn(`[Parallax Bridge] Rejected WebSocket upgrade from disallowed Origin: ${origin}`);
              done(false, 403, 'Forbidden Origin');
              return;
            }
            done(true);
          },
        });

        this.wss.on('listening', () => {
          resolve();
        });

        this.wss.on('error', (err) => {
          console.error(`[Parallax Bridge] WebSocket error on port ${this.port}:`, err.message);
          reject(err);
        });

        this.wss.on('connection', (ws) => {
          let isAuthenticated = false;
          const authTimeout = setTimeout(() => {
            if (!isAuthenticated && ws.readyState === WebSocket.OPEN) {
              ws.send(JSON.stringify({ type: 'AUTH_ERROR', error: 'Authentication timeout' }));
              ws.close(4001, 'Authentication timeout');
            }
          }, 5000);

          ws.on('message', (data) => {
            try {
              const msg = JSON.parse(data.toString());

              if (!isAuthenticated) {
                if ((msg.type === 'HELLO' || msg.type === 'AUTH') && this.verifyToken(msg.token)) {
                  isAuthenticated = true;
                  clearTimeout(authTimeout);
                  if (this.activeSocket && this.activeSocket !== ws && this.activeSocket.readyState === WebSocket.OPEN) {
                    this.activeSocket.close(4000, 'Replaced by new authenticated session');
                  }
                  this.activeSocket = ws;
                  ws.send(JSON.stringify({ type: 'HELLO_ACK', authenticated: true }));
                  return;
                }

                clearTimeout(authTimeout);
                ws.send(
                  JSON.stringify({
                    type: 'AUTH_ERROR',
                    error: 'Unauthorized: invalid or missing bridge token',
                  })
                );
                ws.close(4001, 'Unauthorized');
                return;
              }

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
              if (!isAuthenticated) {
                clearTimeout(authTimeout);
                ws.close(4001, 'Invalid handshake');
              }
            }
          });

          ws.on('close', () => {
            clearTimeout(authTimeout);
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
