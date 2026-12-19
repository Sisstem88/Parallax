import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
  ListResourcesRequestSchema,
  ReadResourceRequestSchema,
} from '@modelcontextprotocol/sdk/types.js';
import { ParallaxBridgeServer } from './bridge.js';

export function createParallaxMcpServer(bridge: ParallaxBridgeServer) {
  const server = new Server(
    {
      name: 'parallax-mcp-server',
      version: '0.2.1',
    },
    {
      capabilities: {
        tools: {},
        resources: {},
      },
    }
  );

  // 1. List Available Tools
  server.setRequestHandler(ListToolsRequestSchema, async () => {
    return {
      tools: [
        {
          name: 'parallax_get_status',
          description:
            'Check connection status with Parallax Desktop application and get an overview of active workspace, loaded tables, and canvas widgets.',
          inputSchema: {
            type: 'object',
            properties: {},
          },
        },
        {
          name: 'parallax_list_tables',
          description:
            'List all active data tables loaded in the Parallax DuckDB engine, with column names and schema types.',
          inputSchema: {
            type: 'object',
            properties: {},
          },
        },
        {
          name: 'parallax_describe_table',
          description:
            'Get detailed schema columns and column types for a specific table in Parallax.',
          inputSchema: {
            type: 'object',
            properties: {
              tableName: {
                type: 'string',
                description: 'The name of the table to inspect',
              },
            },
            required: ['tableName'],
          },
        },
        {
          name: 'parallax_run_sql',
          description:
            'Execute an analytical OLAP SQL query against in-memory DuckDB tables in Parallax and return formatted JSON rows.',
          inputSchema: {
            type: 'object',
            properties: {
              sql: {
                type: 'string',
                description: 'DuckDB SQL query to execute (e.g. SELECT category, SUM(amount) FROM sales GROUP BY 1)',
              },
            },
            required: ['sql'],
          },
        },
        {
          name: 'parallax_add_widget',
          description:
            'Create and place a visual analytical card directly onto the active Parallax canvas in real-time.',
          inputSchema: {
            type: 'object',
            properties: {
              chartType: {
                type: 'string',
                enum: ['bar', 'line', 'area', 'donut', 'kpi', 'table', 'pivot_matrix'],
                description: 'Type of visualization to render',
              },
              title: {
                type: 'string',
                description: 'Card title (e.g. "Revenue by Region", "Mission Velocity")',
              },
              table: {
                type: 'string',
                description: 'Source table name registered in Parallax catalog',
              },
              dimension: {
                type: 'string',
                description: 'Categorical or temporal column for X-axis / grouping',
              },
              measure: {
                type: 'string',
                description: 'Measure formula or column for Y-axis (e.g. "SUM(revenue)", "COUNT(order_id)")',
              },
              x: {
                type: 'number',
                description: 'Optional canvas X coordinate in pixels',
              },
              y: {
                type: 'number',
                description: 'Optional canvas Y coordinate in pixels',
              },
              width: {
                type: 'number',
                description: 'Optional card width in pixels (defaults to 380-520)',
              },
              height: {
                type: 'number',
                description: 'Optional card height in pixels (defaults to 230-320)',
              },
            },
            required: ['chartType', 'title', 'table'],
          },
        },
        {
          name: 'parallax_add_narrative',
          description:
            'Place an editorial Markdown Text Box or Callout card on the Parallax canvas (for executive summaries, analytical findings, or operational alerts).',
          inputSchema: {
            type: 'object',
            properties: {
              type: {
                type: 'string',
                enum: ['text', 'callout'],
                description: '"text" for markdown narrative box, "callout" for highlighted operational alert card',
              },
              title: {
                type: 'string',
                description: 'Title of the narrative block',
              },
              content: {
                type: 'string',
                description: 'Markdown text content or bullet points',
              },
              calloutType: {
                type: 'string',
                enum: ['warning', 'info', 'success'],
                description: 'Style tone for callout card (defaults to warning)',
              },
            },
            required: ['type', 'title', 'content'],
          },
        },
        {
          name: 'parallax_arrange_canvas',
          description:
            'Adjust the canvas framing or trigger "Zoom to Fit" so all placed widgets fit comfortably on screen.',
          inputSchema: {
            type: 'object',
            properties: {
              action: {
                type: 'string',
                enum: ['zoom_to_fit', 'reset_zoom', 'clear'],
                description: 'Arrangement action to execute',
              },
            },
            required: ['action'],
          },
        },
        {
          name: 'parallax_switch_workspace',
          description:
            'Switch active Parallax workspace tab ("forge" for data catalog, "constellation" for relationships, "lens" for interactive canvas, "studio" for deliverable white-labeling).',
          inputSchema: {
            type: 'object',
            properties: {
              workspace: {
                type: 'string',
                enum: ['forge', 'constellation', 'lens', 'studio'],
                description: 'Target workspace to display',
              },
            },
            required: ['workspace'],
          },
        },
        {
          name: 'parallax_apply_brand_theme',
          description:
            'Apply a corporate colorway preset to Parallax deliverables and canvas cards.',
          inputSchema: {
            type: 'object',
            properties: {
              presetName: {
                type: 'string',
                description:
                  'Preset name, e.g. "Cosmic Cyan", "Ristretto", "Catppuccin Mocha", "Nord Arctic", "Gruvbox Dark", "Everforest", "Emerald Horizon", "Royal Sovereign", "Crimson Vanguard", "Executive White"',
              },
            },
            required: ['presetName'],
          },
        },
        {
          name: 'parallax_show_toast',
          description:
            'Display an interactive toast banner on the user desktop window to communicate progress or findings.',
          inputSchema: {
            type: 'object',
            properties: {
              message: {
                type: 'string',
                description: 'Notification message to display',
              },
            },
            required: ['message'],
          },
        },
      ],
    };
  });

  // 2. Handle Tool Calls
  server.setRequestHandler(CallToolRequestSchema, async (request) => {
    const { name, arguments: args = {} } = request.params;

    // A. parallax_get_status
    if (name === 'parallax_get_status') {
      const isConnected = bridge.isConnected();
      const state = bridge.getState();
      return {
        content: [
          {
            type: 'text',
            text: JSON.stringify(
              {
                connected: isConnected,
                mode: isConnected ? 'Live Desktop Connected' : 'Standalone / Headless Ready',
                activeWorkspace: state.activeWorkspace,
                tablesLoaded: state.tables.length,
                tables: state.tables.map((t) => t.name),
                widgetsOnCanvas: state.widgets.length,
                activeBrandPreset: state.activeBrandPreset || 'Cosmic Cyan',
                bridgePort: bridge.getPort(),
              },
              null,
              2
            ),
          },
        ],
      };
    }

    // B. parallax_list_tables
    if (name === 'parallax_list_tables') {
      if (!bridge.isConnected()) {
        return {
          content: [
            {
              type: 'text',
              text: 'Parallax Desktop is not connected. Please open the Parallax application to inspect loaded tables.',
            },
          ],
        };
      }
      const tables = bridge.getState().tables;
      return {
        content: [
          {
            type: 'text',
            text: JSON.stringify(tables, null, 2),
          },
        ],
      };
    }

    // C. parallax_describe_table
    if (name === 'parallax_describe_table') {
      const { tableName } = args as { tableName: string };
      const tables = bridge.getState().tables;
      const target = tables.find((t) => t.name.toLowerCase() === tableName.toLowerCase());
      if (!target) {
        return {
          isError: true,
          content: [
            {
              type: 'text',
              text: `Table "${tableName}" not found in active Parallax catalog. Available tables: ${tables
                .map((t) => t.name)
                .join(', ')}`,
            },
          ],
        };
      }
      return {
        content: [
          {
            type: 'text',
            text: JSON.stringify(target, null, 2),
          },
        ],
      };
    }

    // D. parallax_run_sql
    if (name === 'parallax_run_sql') {
      const { sql } = args as { sql: string };
      if (!bridge.isConnected()) {
        return {
          isError: true,
          content: [
            {
              type: 'text',
              text: 'Parallax Desktop is not connected. Open Parallax Desktop to execute live queries.',
            },
          ],
        };
      }

      try {
        const rows = await bridge.sendCommand('EXECUTE_SQL', { sql });
        return {
          content: [
            {
              type: 'text',
              text: JSON.stringify(rows, null, 2),
            },
          ],
        };
      } catch (err: any) {
        return {
          isError: true,
          content: [
            {
              type: 'text',
              text: `SQL execution error in DuckDB: ${err.message || err}`,
            },
          ],
        };
      }
    }

    // E. parallax_add_widget
    if (name === 'parallax_add_widget') {
      try {
        const res = await bridge.sendCommand('ADD_WIDGET', args);
        return {
          content: [
            {
              type: 'text',
              text: `Successfully created and placed "${args.title}" (${args.chartType}) on the Parallax canvas. Widget ID: ${res?.id || 'widget-placed'}.`,
            },
          ],
        };
      } catch (err: any) {
        return {
          isError: true,
          content: [{ type: 'text', text: `Failed to add widget: ${err.message || err}` }],
        };
      }
    }

    // F. parallax_add_narrative
    if (name === 'parallax_add_narrative') {
      try {
        const res = await bridge.sendCommand('ADD_NARRATIVE', args);
        return {
          content: [
            {
              type: 'text',
              text: `Successfully placed editorial ${args.type} box "${args.title}" onto canvas.`,
            },
          ],
        };
      } catch (err: any) {
        return {
          isError: true,
          content: [{ type: 'text', text: `Failed to add narrative: ${err.message || err}` }],
        };
      }
    }

    // G. parallax_arrange_canvas
    if (name === 'parallax_arrange_canvas') {
      const { action } = args as { action: string };
      try {
        await bridge.sendCommand('ARRANGE_CANVAS', { action });
        return {
          content: [
            {
              type: 'text',
              text: `Executed canvas action "${action}" successfully.`,
            },
          ],
        };
      } catch (err: any) {
        return {
          isError: true,
          content: [{ type: 'text', text: `Failed to arrange canvas: ${err.message || err}` }],
        };
      }
    }

    // H. parallax_switch_workspace
    if (name === 'parallax_switch_workspace') {
      const { workspace } = args as { workspace: string };
      try {
        await bridge.sendCommand('SET_WORKSPACE', { workspace });
        return {
          content: [
            {
              type: 'text',
              text: `Switched Parallax view to "${workspace}" workspace.`,
            },
          ],
        };
      } catch (err: any) {
        return {
          isError: true,
          content: [{ type: 'text', text: `Failed to switch workspace: ${err.message || err}` }],
        };
      }
    }

    // I. parallax_apply_brand_theme
    if (name === 'parallax_apply_brand_theme') {
      const { presetName } = args as { presetName: string };
      try {
        await bridge.sendCommand('SET_THEME', { presetName });
        return {
          content: [
            {
              type: 'text',
              text: `Applied brand theme "${presetName}" to Parallax.`,
            },
          ],
        };
      } catch (err: any) {
        return {
          isError: true,
          content: [{ type: 'text', text: `Failed to apply theme: ${err.message || err}` }],
        };
      }
    }

    // J. parallax_show_toast
    if (name === 'parallax_show_toast') {
      const { message } = args as { message: string };
      try {
        await bridge.sendCommand('SHOW_TOAST', { message });
        return {
          content: [
            {
              type: 'text',
              text: `Displayed toast "${message}" in Parallax.`,
            },
          ],
        };
      } catch (err: any) {
        return {
          isError: true,
          content: [{ type: 'text', text: `Failed to show toast: ${err.message || err}` }],
        };
      }
    }

    throw new Error(`Unknown Parallax MCP tool: ${name}`);
  });

  // 3. List Resources
  server.setRequestHandler(ListResourcesRequestSchema, async () => {
    return {
      resources: [
        {
          uri: 'parallax://catalog/tables',
          name: 'Parallax Loaded Data Tables',
          mimeType: 'application/json',
          description: 'Active database tables loaded in Parallax DuckDB engine with schemas',
        },
        {
          uri: 'parallax://canvas/widgets',
          name: 'Parallax Canvas Widgets',
          mimeType: 'application/json',
          description: 'Active visual cards currently positioned on the Parallax canvas',
        },
      ],
    };
  });

  // 4. Read Resource
  server.setRequestHandler(ReadResourceRequestSchema, async (request) => {
    const { uri } = request.params;
    const state = bridge.getState();

    if (uri === 'parallax://catalog/tables') {
      return {
        contents: [
          {
            uri,
            mimeType: 'application/json',
            text: JSON.stringify(state.tables, null, 2),
          },
        ],
      };
    }

    if (uri === 'parallax://canvas/widgets') {
      return {
        contents: [
          {
            uri,
            mimeType: 'application/json',
            text: JSON.stringify(state.widgets, null, 2),
          },
        ],
      };
    }

    throw new Error(`Resource not found: ${uri}`);
  });

  return server;
}
