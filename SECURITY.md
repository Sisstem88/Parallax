# Security Policy

## Supported Versions

| Version | Supported |
| :--- | :--- |
| `0.2.x` | Yes |
| `< 0.2.0` | No (please upgrade to the latest release) |

---

## Security Model Overview

**Parallax** is designed as a local-first desktop analytics tool with no cloud backend or telemetry:

* **Local Execution**: All datasets, SQL queries, and dashboard state remain on your local machine. Core analytics and standalone HTML exports run using the embedded native DuckDB engine or pre-bundled local DuckDB-WASM files (`apps/desktop/public/duckdb/`).
* **Zero Mandatory Egress**: Opening, querying, and exporting data files (CSV, Excel, Parquet, JSON, Arrow, `.apogee`, `.plx`, HTML, PDF, PNG) require no accounts or external analytical servers.
* **Standalone HTML Exports**: Self-contained `.html` reports embed only the active report data and client-side scripts needed to render charts and filters locally in the browser.
* **Optional MCP Bridge**: When explicitly enabled by the user in the desktop AI connection modal and running `@parallax/mcp-server`, the desktop app connects over an authenticated, origin-checked loopback WebSocket bridge at `ws://127.0.0.1:7979` so local developer agents can run queries or inspect schemas. Leave the bridge disabled and the MCP server stopped when external agent access is not needed.

---

## Reporting a Vulnerability

If you discover a security vulnerability in Parallax (such as unsafe SQL identifier handling, XSS inside exported HTML reports, unintended filesystem access via Tauri commands, or dependency issues):

1. **Do not open a public GitHub issue** with exploit details before a fix is available.
2. Report it privately via [GitHub Security Advisories](https://github.com/Sisstem88/Parallax/security/advisories/new) on **`Sisstem88/Parallax`**.
3. Include the affected component or file, steps to reproduce, and potential impact.

We aim to acknowledge reports promptly and coordinate a fix before public disclosure.
