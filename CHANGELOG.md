# Changelog

All notable changes to **Parallax** are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

---

## [Unreleased]

### Added
* **Skippable First-Run Welcome Overlay**: Added top-right **Skip ×**, footer **Skip tutorial**, and `Escape` key dismissal controls (`dismissWelcome` / `resetWelcome`) persisted under `parallax_welcome_dismissed_v1` in `localStorage` so users who already know their way around or want a blank canvas aren't blocked by the welcome card whenever zero tables are loaded.

### Security & Fixes
* **Standalone HTML Export XSS Hardening**: Replaced inline DOM event strings with delegated `addEventListener` handlers and `escapeHtml`-escaped `data-*` attributes, tightened CSS colour/alignment sanitisation, and removed hardcoded column assumptions.
* **Tauri & DuckDB Isolation**: Disabled `withGlobalTauri`, added an explicit desktop CSP, removed wildcard `fs:read-all`/`fs:write-all`/`**` scopes, disabled DuckDB external access on user query connections, and added isolated staging ingestion + RAII temp-file cleanup.
* **Authenticated MCP Bridge**: Added WebSocket `Origin` validation and mandatory token handshake authentication on the local MCP bridge with explicit opt-in connection controls in the UI.
* **Offline Desktop Fonts, SQL Escaping & CI**: Bundled desktop fonts locally (removing Google Fonts network requests), adopted SQL identifier/literal quoting helpers, improved modal/keyboard accessibility, and added GitHub Actions CI.

---

## [0.2.1] — 2026-11-29

### Added
* **Clean Blank First-Run Experience**: Starts with empty Forge, Constellation, Lens, and Vault states alongside a clean first-run welcome dropzone and optional 1-click starter datasets.
* **The Studio Workspace**: Added presentation tools including Narrative Text Boxes, Callout Cards, Section Dividers, corporate Brand Kit presets, custom colour/logo styling, and branded footer bars.
* **Standalone Interactive HTML Exports**: Export multi-page dashboards into self-contained `.html` files with embedded data, working filters, and a scenario dropzone.
* **Global Filters & Slicers**: Added Date Range Slicers, Category Slicers, What-If Parameter Sliders, Pivot Matrices, and hierarchical chart drill-down.
* **40-Step Canvas Undo/Redo**: Full snapshot history with `Ctrl+Z` / `Cmd+Z` and `Ctrl+Y` / `Cmd+Shift+Z`, multi-select marquee, and group operations.
* **Static Download Site & Documentation**: Added Swiss-grid landing page ([`site/index.html`](site/index.html)), GNU GPLv3 licence, and simplified documentation.

### Fixed
* **Constellation & Forge UI Polish**: Fixed theme-aware dropdown contrast in the Star-Schema Splitter, simplified the splitter modal layout, and fixed floating join-type badge positioning on relationship wires.
* **Cross-Timezone Date Presets**: Switched preset date calculations to pure UTC arithmetic so `last30`, `last90`, and `ytd` filters match consistently across all timezones.
* **Release Bundling & CI**: Configured `NO_STRIP` and `APPIMAGE_EXTRACT_AND_RUN` for Ubuntu AppImage builds, fixed `workflow_dispatch` version tagging, and removed hardcoded local paths from the MCP modal.

---

## [0.2.0] — 2026-11-20

### Added
* **Dual-Engine DuckDB Core**: Native 64-bit Rust DuckDB integration via Tauri v2 alongside offline bundled DuckDB-WASM for web preview and HTML exports.
* **The Forge Ingestion & Profiling**: Support for CSV, multi-sheet Excel (`.xlsx`, `.xls`), Parquet, JSON, SQLite, and `.apogee` workspaces with column profiling, type casting, computed columns, and 1-click dimension extraction.
* **The Constellation ERD Modeler**: Interactive visual relationship graph with automatic key detection, `LEFT` / `INNER` join settings, and multi-hop star/snowflake SQL generation.
* **The Lens Spatial Canvas & Exports**: 8-point magnetic snapping canvas, KPI cards, bar/line/area/doughnut/radar charts, data grids, `.plx` project save/load, PDF, PNG, and Excel (`.xlsx`) exports.
