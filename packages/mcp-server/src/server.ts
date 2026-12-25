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
        {
          name: 'parallax_load_sample_dataset',
          description:
            'Load a built-in Parallax sample dataset ("apogee" or "sales") into DuckDB and the catalog.',
          inputSchema: {
            type: 'object',
            properties: {
              datasetId: {
                type: 'string',
                enum: ['apogee', 'sales'],
                description: 'Sample dataset to load',
              },
            },
            required: ['datasetId'],
          },
        },
        {
          name: 'parallax_extract_dimension',
          description:
            'Normalise a flat table into a Star Schema by extracting distinct columns into a new dimension table linked by a primary/foreign key.',
          inputSchema: {
            type: 'object',
            properties: {
              sourceTableName: { type: 'string', description: 'Existing flat or fact table name' },
              dimensionTableName: { type: 'string', description: 'New dimension table name (e.g. "dim_customers")' },
              primaryKey: { type: 'string', description: 'Join key column linking fact to dimension' },
              selectedColumns: {
                type: 'array',
                items: { type: 'string' },
                description: 'Columns to move/copy into the dimension table',
              },
              removeFromSource: {
                type: 'boolean',
                description: 'Drop non-key extracted columns from source table (default true)',
              },
            },
            required: ['sourceTableName', 'dimensionTableName', 'primaryKey', 'selectedColumns'],
          },
        },
        {
          name: 'parallax_create_computed_column',
          description:
            'Add a new DuckDB SQL computed column directly onto an existing table in The Forge.',
          inputSchema: {
            type: 'object',
            properties: {
              tableName: { type: 'string' },
              columnName: { type: 'string' },
              sqlExpression: {
                type: 'string',
                description: 'DuckDB SQL expression (e.g. "revenue - cost")',
              },
            },
            required: ['tableName', 'columnName', 'sqlExpression'],
          },
        },
        {
          name: 'parallax_unload_table',
          description: 'Remove a table from the Parallax data catalog.',
          inputSchema: {
            type: 'object',
            properties: {
              tableName: { type: 'string' },
            },
            required: ['tableName'],
          },
        },
        {
          name: 'parallax_get_star_schema',
          description:
            'Inspect the Constellation star-schema ERD: tables (fact/dimension roles), foreign-key join relationships, and schema validation warnings/errors.',
          inputSchema: {
            type: 'object',
            properties: {},
          },
        },
        {
          name: 'parallax_build_star_schema',
          description:
            'Build and lay out a Star Schema in The Constellation: auto-detects FK relationships and/or adds explicit fact-to-dimension joins, arranges ERD nodes, syncs to the SQL compiler, and validates the schema.',
          inputSchema: {
            type: 'object',
            properties: {
              autoDetect: {
                type: 'boolean',
                description: 'Run automatic foreign-key relationship detection across loaded tables',
              },
              relationships: {
                type: 'array',
                description: 'Optional explicit relationships to create',
                items: {
                  type: 'object',
                  properties: {
                    fromTable: { type: 'string' },
                    fromColumn: { type: 'string' },
                    toTable: { type: 'string' },
                    toColumn: { type: 'string' },
                    cardinality: { type: 'string', enum: ['1:1', '1:N', 'N:1'] },
                    joinType: { type: 'string', enum: ['LEFT', 'INNER'] },
                  },
                  required: ['fromTable', 'fromColumn', 'toTable', 'toColumn'],
                },
              },
              autoLayout: {
                type: 'boolean',
                description: 'Arrange fact and dimension nodes into a clean star layout (default true)',
              },
              switchToConstellation: {
                type: 'boolean',
                description: 'Switch the UI view to the Constellation ERD tab',
              },
            },
          },
        },
        {
          name: 'parallax_remove_relationship',
          description: 'Remove a relationship edge from The Constellation star schema by ID.',
          inputSchema: {
            type: 'object',
            properties: {
              relationshipId: { type: 'string' },
            },
            required: ['relationshipId'],
          },
        },
        {
          name: 'parallax_list_measures',
          description: 'List all reusable semantic measures and KPIs stored in The Vault.',
          inputSchema: {
            type: 'object',
            properties: {},
          },
        },
        {
          name: 'parallax_create_measure',
          description:
            'Create a reusable semantic measure (visual aggregation or custom DuckDB SQL) in The Vault.',
          inputSchema: {
            type: 'object',
            properties: {
              name: { type: 'string', description: 'Measure display name (e.g. "Gross Margin %")' },
              category: { type: 'string', description: 'Vault category (e.g. "Finance", "Operations")' },
              baseTable: { type: 'string', description: 'Anchor fact table name' },
              type: { type: 'string', enum: ['visual', 'sql'] },
              column: { type: 'string', description: 'Column name when type="visual"' },
              aggregation: {
                type: 'string',
                enum: ['SUM', 'AVG', 'MIN', 'MAX', 'COUNT', 'COUNT_DISTINCT', 'MEDIAN'],
              },
              sliceCondition: { type: 'string', description: 'Optional SQL WHERE filter (e.g. "status = \'DONE\'")' },
              sqlExpression: { type: 'string', description: 'SQL expression when type="sql"' },
              formatType: { type: 'string', enum: ['number', 'currency', 'percentage', 'duration'] },
              precision: { type: 'number' },
              currencySymbol: { type: 'string' },
              description: { type: 'string' },
            },
            required: ['name', 'baseTable', 'type'],
          },
        },
        {
          name: 'parallax_delete_measure',
          description: 'Delete a reusable measure from The Vault by ID.',
          inputSchema: {
            type: 'object',
            properties: {
              measureId: { type: 'string' },
            },
            required: ['measureId'],
          },
        },
        {
          name: 'parallax_remove_widget',
          description: 'Remove a specific chart or narrative card from The Lens canvas by widget ID.',
          inputSchema: {
            type: 'object',
            properties: {
              widgetId: { type: 'string' },
            },
            required: ['widgetId'],
          },
        },
        {
          name: 'parallax_update_brand_kit',
          description:
            'Update deliverable white-label Brand Kit metadata (reportTitle, clientName, footerDisclaimer, primaryColor, accentColor) in The Studio.',
          inputSchema: {
            type: 'object',
            properties: {
              reportTitle: { type: 'string' },
              clientName: { type: 'string' },
              footerDisclaimer: { type: 'string' },
              primaryColor: { type: 'string' },
              accentColor: { type: 'string' },
            },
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

    // K. Forge & Data Prep Tools
    if (name === 'parallax_load_sample_dataset') {
      try {
        const res = await bridge.sendCommand('LOAD_SAMPLE_DATASET', args, 20000);
        return { content: [{ type: 'text', text: JSON.stringify(res, null, 2) }] };
      } catch (err: any) {
        return { isError: true, content: [{ type: 'text', text: `Failed to load sample dataset: ${err.message || err}` }] };
      }
    }

    if (name === 'parallax_extract_dimension') {
      try {
        const res = await bridge.sendCommand('EXTRACT_DIMENSION', args, 20000);
        return { content: [{ type: 'text', text: JSON.stringify(res, null, 2) }] };
      } catch (err: any) {
        return { isError: true, content: [{ type: 'text', text: `Failed to extract dimension: ${err.message || err}` }] };
      }
    }

    if (name === 'parallax_create_computed_column') {
      try {
        const res = await bridge.sendCommand('CREATE_COMPUTED_COLUMN', args, 15000);
        return { content: [{ type: 'text', text: JSON.stringify(res, null, 2) }] };
      } catch (err: any) {
        return { isError: true, content: [{ type: 'text', text: `Failed to create computed column: ${err.message || err}` }] };
      }
    }

    if (name === 'parallax_unload_table') {
      try {
        const res = await bridge.sendCommand('UNLOAD_TABLE', args);
        return { content: [{ type: 'text', text: JSON.stringify(res, null, 2) }] };
      } catch (err: any) {
        return { isError: true, content: [{ type: 'text', text: `Failed to unload table: ${err.message || err}` }] };
      }
    }

    // L. Constellation Star-Schema Tools
    if (name === 'parallax_get_star_schema') {
      try {
        const res = await bridge.sendCommand('GET_STAR_SCHEMA', {});
        return { content: [{ type: 'text', text: JSON.stringify(res, null, 2) }] };
      } catch (err: any) {
        return { isError: true, content: [{ type: 'text', text: `Failed to inspect star schema: ${err.message || err}` }] };
      }
    }

    if (name === 'parallax_build_star_schema') {
      try {
        const res = await bridge.sendCommand('BUILD_STAR_SCHEMA', args, 15000);
        return { content: [{ type: 'text', text: JSON.stringify(res, null, 2) }] };
      } catch (err: any) {
        return { isError: true, content: [{ type: 'text', text: `Failed to build star schema: ${err.message || err}` }] };
      }
    }

    if (name === 'parallax_remove_relationship') {
      try {
        const res = await bridge.sendCommand('REMOVE_RELATIONSHIP', args);
        return { content: [{ type: 'text', text: JSON.stringify(res, null, 2) }] };
      } catch (err: any) {
        return { isError: true, content: [{ type: 'text', text: `Failed to remove relationship: ${err.message || err}` }] };
      }
    }

    // M. Vault Semantic Measure Tools
    if (name === 'parallax_list_measures') {
      try {
        const res = await bridge.sendCommand('LIST_MEASURES', {});
        return { content: [{ type: 'text', text: JSON.stringify(res, null, 2) }] };
      } catch (err: any) {
        return { isError: true, content: [{ type: 'text', text: `Failed to list measures: ${err.message || err}` }] };
      }
    }

    if (name === 'parallax_create_measure') {
      try {
        const res = await bridge.sendCommand('CREATE_MEASURE', args);
        return { content: [{ type: 'text', text: JSON.stringify(res, null, 2) }] };
      } catch (err: any) {
        return { isError: true, content: [{ type: 'text', text: `Failed to create measure: ${err.message || err}` }] };
      }
    }

    if (name === 'parallax_delete_measure') {
      try {
        const res = await bridge.sendCommand('DELETE_MEASURE', args);
        return { content: [{ type: 'text', text: JSON.stringify(res, null, 2) }] };
      } catch (err: any) {
        return { isError: true, content: [{ type: 'text', text: `Failed to delete measure: ${err.message || err}` }] };
      }
    }

    // N. Lens & Studio Management Tools
    if (name === 'parallax_remove_widget') {
      const { widgetId } = args as { widgetId: string };
      try {
        const res = await bridge.sendCommand('REMOVE_WIDGET', { id: widgetId });
        return { content: [{ type: 'text', text: JSON.stringify(res, null, 2) }] };
      } catch (err: any) {
        return { isError: true, content: [{ type: 'text', text: `Failed to remove widget: ${err.message || err}` }] };
      }
    }

    if (name === 'parallax_update_brand_kit') {
      try {
        const res = await bridge.sendCommand('UPDATE_BRAND_KIT', args);
        return { content: [{ type: 'text', text: JSON.stringify(res, null, 2) }] };
      } catch (err: any) {
        return { isError: true, content: [{ type: 'text', text: `Failed to update brand kit: ${err.message || err}` }] };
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
