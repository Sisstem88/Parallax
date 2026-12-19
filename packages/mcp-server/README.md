# @parallax/mcp-server

**Agent-Native Model Context Protocol (MCP) Server for Parallax BI**

Equips AI agents (Claude Desktop, Google Antigravity, Cursor, Ollama) with full autonomous control over the local-first Parallax DuckDB OLAP engine and visual analytics canvas.

---

## Architecture Overview

Following the engine-first command-bus pattern, the Parallax MCP server runs over standard I/O (`stdio`) as an MCP process and communicates with the open Parallax Desktop window via a bidirectional WebSocket control bridge:

```
┌─────────────────────────────────┐
│ AI Client (Claude / Antigravity)│
└────────────────┬────────────────┘
                 │ stdio (JSON-RPC)
┌────────────────▼────────────────┐
│  Parallax MCP Server (Node.js)  │
│  - 10 Analytical & Visual Tools │
│  - 2 Real-time Resources        │
└────────────────┬────────────────┘
                 │ ws://127.0.0.1:7979
┌────────────────▼────────────────┐
│    Parallax Desktop Window      │
│  - DuckDB WASM / Rust Engine    │
│  - Reactive Canvas (Zustand)    │
│  - Star-Schema & Brand Studio   │
└─────────────────────────────────┘
```

---

## 1-Minute Quick Start

### 1. Claude Desktop Setup

Add to your `claude_desktop_config.json`:
- **macOS:** `~/Library/Application Support/Claude/claude_desktop_config.json`
- **Linux:** `~/.config/Claude/claude_desktop_config.json`
- **Windows:** `%APPDATA%\Claude\claude_desktop_config.json`

```json
{
  "mcpServers": {
    "parallax": {
      "command": "node",
      "args": [
        "/path/to/Parallax/packages/mcp-server/bin/parallax-mcp.js"
      ]
    }
  }
}
```

### 2. Antigravity / Cursor Setup

Add to your MCP settings or workspace configuration:

```json
{
  "mcpServers": {
    "parallax": {
      "command": "node",
      "args": [
        "/path/to/Parallax/packages/mcp-server/bin/parallax-mcp.js"
      ],
      "env": {
        "PARALLAX_BRIDGE_PORT": "7979",
        "PARALLAX_BRIDGE_TOKEN": "<your-bridge-token>"
      }
    }
  }
}
```

### 3. Standalone CLI Run

```bash
pnpm mcp
# Or directly:
node packages/mcp-server/bin/parallax-mcp.js
```

---

## Available MCP Tools

| Tool | Description |
|---|---|
| `parallax_get_status` | Returns desktop connection state, active workspace, loaded tables, widgets, and theme. |
| `parallax_list_tables` | Lists all registered tables in DuckDB with row counts and schema types. |
| `parallax_describe_table` | Inspects column names, data types, and primary/foreign keys. |
| `parallax_run_sql` | Executes high-speed SQL against DuckDB OLAP engine in Parallax. |
| `parallax_add_widget` | Dynamically creates KPI, Bar, Line, Area, Doughnut, or Radar charts on canvas. |
| `parallax_add_narrative` | Injects Markdown executive summaries, callout boxes, or section dividers. |
| `parallax_arrange_canvas` | Organises cards via `zoom_to_fit` or spatial layout. |
| `parallax_switch_workspace` | Switches UI between `forge`, `constellation`, `lens`, and `studio`. |
| `parallax_apply_brand_theme` | Applies corporate palettes, presets, and white-labelling tokens. |
| `parallax_show_toast` | Triggers a visual interactive toast in the desktop app. |

---

## Available MCP Resources

| URI | MIME Type | Description |
|---|---|---|
| `parallax://catalog/tables` | `application/json` | Real-time dump of all registered tables, schemas, and relational keys. |
| `parallax://canvas/widgets` | `application/json` | Real-time state of all visual widgets, positions, and chart configurations. |

---

## 100% Offline & Private
Zero telemetry. Zero network egress. The WebSocket bridge binds strictly to loopback (`127.0.0.1:7979`).
