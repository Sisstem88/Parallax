import { test, describe, before, after } from 'node:test';
import assert from 'node:assert';
import { WebSocket } from 'ws';
import { ParallaxBridgeServer, createParallaxMcpServer } from '../dist/index.js';
import {
  ListToolsRequestSchema,
  CallToolRequestSchema,
  ListResourcesRequestSchema,
  ReadResourceRequestSchema,
} from '@modelcontextprotocol/sdk/types.js';

describe('Parallax MCP Server & WebSocket Bridge', () => {
  const TEST_PORT = 7985;
  const TEST_TOKEN = 'test-bridge-secret-token';
  let bridge: ParallaxBridgeServer;
  let clientWs: WebSocket | null = null;

  before(async () => {
    bridge = new ParallaxBridgeServer(TEST_PORT, { token: TEST_TOKEN });
    await bridge.start();
  });

  after(async () => {
    if (clientWs && clientWs.readyState === WebSocket.OPEN) {
      clientWs.close();
    }
    await bridge.close();
  });

  test('reports offline status before desktop connects', async () => {
    assert.strictEqual(bridge.isConnected(), false);
    const server = createParallaxMcpServer(bridge);

    const handler = (server as any)._requestHandlers.get(CallToolRequestSchema.shape.method.value);
    const response: any = await handler({
      method: 'tools/call',
      params: { name: 'parallax_get_status', arguments: {} },
    });

    assert.ok(response.content[0].text.includes('Standalone / Headless Ready'));
  });

  test('exposes all required tools in ListToolsRequest', async () => {
    const server = createParallaxMcpServer(bridge);
    const handler = (server as any)._requestHandlers.get(ListToolsRequestSchema.shape.method.value);
    const result = await handler({
      method: 'tools/list',
      params: {},
    });

    const toolNames = result.tools.map((t: any) => t.name);
    assert.ok(toolNames.includes('parallax_get_status'));
    assert.ok(toolNames.includes('parallax_list_tables'));
    assert.ok(toolNames.includes('parallax_describe_table'));
    assert.ok(toolNames.includes('parallax_run_sql'));
    assert.ok(toolNames.includes('parallax_add_widget'));
    assert.ok(toolNames.includes('parallax_add_narrative'));
    assert.ok(toolNames.includes('parallax_arrange_canvas'));
    assert.ok(toolNames.includes('parallax_switch_workspace'));
    assert.ok(toolNames.includes('parallax_apply_brand_theme'));
    assert.ok(toolNames.includes('parallax_show_toast'));
    assert.ok(toolNames.includes('parallax_build_star_schema'));
    assert.ok(toolNames.includes('parallax_extract_dimension'));
    assert.ok(toolNames.includes('parallax_create_measure'));
  });

  test('rejects disallowed browser Origin headers on WebSocket upgrade (CSWSH protection)', async () => {
    const rejected = await new Promise<boolean>((resolve) => {
      const ws = new WebSocket(`ws://127.0.0.1:${TEST_PORT}`, {
        headers: { Origin: 'https://evil.example' },
      });
      ws.on('unexpected-response', (_req, res) => {
        resolve(res.statusCode === 403);
      });
      ws.on('error', () => {
        resolve(true);
      });
      ws.on('open', () => {
        ws.close();
        resolve(false);
      });
    });

    assert.strictEqual(rejected, true);
    assert.strictEqual(bridge.isConnected(), false);
  });

  test('rejects unauthenticated HELLO or invalid bridge token', async () => {
    const ws = new WebSocket(`ws://127.0.0.1:${TEST_PORT}`);
    await new Promise((resolve) => ws.on('open', resolve));

    const result = await new Promise<{ msg: any; code: number }>((resolve) => {
      let lastMsg: any = null;
      ws.on('message', (raw) => {
        lastMsg = JSON.parse(raw.toString());
      });
      ws.on('close', (code) => {
        resolve({ msg: lastMsg, code });
      });
      ws.send(JSON.stringify({ type: 'HELLO', token: 'wrong-token' }));
    });

    assert.strictEqual(result.code, 4001);
    assert.strictEqual(result.msg?.type, 'AUTH_ERROR');
    assert.strictEqual(bridge.isConnected(), false);
  });

  test('connects to mock Parallax desktop with valid HELLO token and syncs state', async () => {
    clientWs = new WebSocket(`ws://127.0.0.1:${TEST_PORT}`);
    await new Promise((resolve) => clientWs!.on('open', resolve));

    const ackPromise = new Promise<any>((resolve) => {
      clientWs!.once('message', (raw) => resolve(JSON.parse(raw.toString())));
    });
    clientWs.send(JSON.stringify({ type: 'HELLO', token: TEST_TOKEN }));
    const ack = await ackPromise;
    assert.strictEqual(ack.type, 'HELLO_ACK');
    assert.strictEqual(ack.authenticated, true);

    // Send state sync
    clientWs.send(
      JSON.stringify({
        type: 'PARALLAX_STATE_SYNC',
        payload: {
          activeWorkspace: 'lens',
          tables: [
            {
              name: 'fact_sales',
              rowCount: 1000,
              columns: [
                { name: 'order_id', type: 'INT' },
                { name: 'revenue', type: 'DOUBLE' },
                { name: 'region', type: 'VARCHAR' },
              ],
            },
          ],
          widgets: [
            {
              id: 'kpi-1',
              title: 'Total Revenue',
              chartType: 'kpi',
              x: 60,
              y: 60,
              width: 380,
              height: 230,
            },
          ],
          activeBrandPreset: 'Cosmic Cyan',
        },
      })
    );

    // Wait for message processing
    await new Promise((r) => setTimeout(r, 100));

    assert.strictEqual(bridge.isConnected(), true);
    const state = bridge.getState();
    assert.strictEqual(state.tables.length, 1);
    assert.strictEqual(state.tables[0].name, 'fact_sales');
    assert.strictEqual(state.widgets.length, 1);
  });

  test('dispatches SQL query to connected desktop client and receives result', async () => {
    // Setup client listener to handle EXECUTE_SQL
    clientWs!.on('message', (raw) => {
      const msg = JSON.parse(raw.toString());
      if (msg.action === 'EXECUTE_SQL') {
        clientWs!.send(
          JSON.stringify({
            id: msg.id,
            success: true,
            data: [
              { region: 'North America', revenue: 54000 },
              { region: 'Europe', revenue: 38000 },
            ],
          })
        );
      }
    });

    const server = createParallaxMcpServer(bridge);
    const callHandler = (server as any)._requestHandlers.get(CallToolRequestSchema.shape.method.value);

    const response = await callHandler({
      method: 'tools/call',
      params: {
        name: 'parallax_run_sql',
        arguments: { sql: 'SELECT region, SUM(revenue) FROM fact_sales GROUP BY 1' },
      },
    });

    const result = JSON.parse(response.content[0].text);
    assert.strictEqual(result.length, 2);
    assert.strictEqual(result[0].region, 'North America');
    assert.strictEqual(result[0].revenue, 54000);
  });

  test('dispatches ADD_WIDGET to desktop client and confirms placement', async () => {
    clientWs!.on('message', (raw) => {
      const msg = JSON.parse(raw.toString());
      if (msg.action === 'ADD_WIDGET') {
        clientWs!.send(
          JSON.stringify({
            id: msg.id,
            success: true,
            data: { id: 'widget-new-99' },
          })
        );
      }
    });

    const server = createParallaxMcpServer(bridge);
    const callHandler = (server as any)._requestHandlers.get(CallToolRequestSchema.shape.method.value);

    const response = await callHandler({
      method: 'tools/call',
      params: {
        name: 'parallax_add_widget',
        arguments: {
          chartType: 'bar',
          title: 'Regional Revenue',
          table: 'fact_sales',
          dimension: 'region',
          measure: 'SUM(revenue)',
        },
      },
    });

    assert.ok(response.content[0].text.includes('Regional Revenue'));
    assert.ok(response.content[0].text.includes('widget-new-99'));
  });

  test('exposes and reads Parallax resources', async () => {
    const server = createParallaxMcpServer(bridge);
    const listHandler = (server as any)._requestHandlers.get(ListResourcesRequestSchema.shape.method.value);
    const readHandler = (server as any)._requestHandlers.get(ReadResourceRequestSchema.shape.method.value);

    const resList = await listHandler({
      method: 'resources/list',
      params: {},
    });
    assert.strictEqual(resList.resources.length, 2);

    const readRes = await readHandler({
      method: 'resources/read',
      params: { uri: 'parallax://catalog/tables' },
    });

    const tables = JSON.parse(readRes.contents[0].text);
    assert.strictEqual(tables[0].name, 'fact_sales');
  });
});
