import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { ParallaxBridgeServer } from './bridge.js';
import { createParallaxMcpServer } from './server.js';

export * from './types.js';
export * from './bridge.js';
export * from './server.js';

export async function run() {
  const port = parseInt(process.env.PARALLAX_BRIDGE_PORT || '7979', 10);
  const bridge = new ParallaxBridgeServer(port);

  try {
    await bridge.start();
    // Use stderr for logging so stdout remains clean for MCP JSON-RPC protocol
    console.error(`[Parallax MCP] WebSocket Bridge listening on ws://127.0.0.1:${port}`);
  } catch (err: any) {
    console.error(`[Parallax MCP] Bridge server note: ${err.message}`);
  }

  const server = createParallaxMcpServer(bridge);
  const transport = new StdioServerTransport();

  await server.connect(transport);
  console.error('[Parallax MCP] Connected to stdio. Ready for AI queries.');
}
