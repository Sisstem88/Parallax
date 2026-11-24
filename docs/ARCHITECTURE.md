# Parallax Architecture & Engineering Blueprint

This document outlines the technical architecture, data flow, memory model, and design patterns of **Parallax**. It is written for core engineers, contributors, and systems architects building on top of the platform.

---

## 1. High-Level System Architecture

Parallax is a **local-first, dual-engine analytical BI studio** combining native desktop execution (Tauri v2 + Rust) with an in-browser WebAssembly fallback (DuckDB-WASM), orchestrated via a 2D spatial canvas and a presentation/branding studio.

```
┌──────────────────────────────────────────────────────────────────────────────┐
│                           PARALLAX DESKTOP SHELL                             │
│                                                                              │
│   ┌──────────────────────────────────────────────────────────────────────┐   │
│   │                  React 18 + Vite Frontend View Layer                 │   │
│   │                                                                      │   │
│   │   [The Forge]     [The Constellation]     [The Lens]    [The Studio] │   │
│   │    Ingestion        Star-Schema ERD        Canvas        Brand Kit   │   │
│   │    & Profiling      & Join Modelling       & Charts      & Exports   │   │
│   │                                                                      │   │
│   │   ────────────────────────────────────────────────────────────────   │   │
│   │                      Zustand Reactive State Stores                   │   │
│   │   catalogStore  relationshipStore  canvasStore  measureStore  brand  │   │
│   │                                                                      │   │
│   │   ────────────────────────────────────────────────────────────────   │   │
│   │                   @parallax/query-client (Unified API)               │   │
│   │       SQL Synthesis • Star Join Planner • Time Intelligence          │   │
│   └──────────────────┬─────────────────────────────────┬─────────────────┘   │
│                      │                                 │                     │
│      (Desktop Mode: Tauri IPC)                (Web Mode: WASM Worker)        │
│                      ▼                                 ▼                     │
│   ┌──────────────────────────────────┐  ┌────────────────────────────────┐   │
│   │    Native Rust DuckDB Engine     │  │    DuckDB-WASM In-Process      │   │
│   │    - Multi-threaded AVX SIMD     │  │    - Zero CDN dependencies     │   │
│   │    - Direct 64-bit RAM mapping   │  │    - Pre-bundled local wasm    │   │
│   │    - Sub-millisecond latency     │  │    - Standalone HTML export    │   │
│   └──────────────────────────────────┘  └────────────────────────────────┘   │
│                                                                              │
│   ┌──────────────────────────────────────────────────────────────────────┐   │
│   │         Model Context Protocol (MCP) WebSocket Bridge                │   │
│   │         Bi-directional AI Agent Control (Port 7979)                  │   │
│   └──────────────────────────────────────────────────────────────────────┘   │
└──────────────────────────────────────────────────────────────────────────────┘
```

---

## 2. Monorepo Structure

Parallax is structured as a `pnpm` workspace monorepo:

```
Parallax/
├── apps/
│   └── desktop/                 # Tauri v2 Desktop App + React 18 frontend
│       ├── src/
│       │   ├── components/      # UI components (Forge, Constellation, Lens, Studio, Vault)
│       │   │   └── workspaces/  # Top-level workspace shells (Forge, Constellation, Lens, Studio)
│       │   ├── store/           # Zustand stores with IndexedDB / localStorage persistence
│       │   ├── services/        # Exporters (Interactive HTML, PDF, PNG, Excel)
│       │   └── hooks/           # Keyboard shortcuts, undo/redo, auto-wiring
│       └── src-tauri/           # Rust native backend (DuckDB C++ FFI, Tauri IPC)
├── packages/
│   ├── query-client/            # Core query engine, SQL compiler, ingestion parsers
│   ├── core-canvas/             # 8-point magnetic snapping engine & marquee math
│   └── mcp-server/              # Standalone Model Context Protocol server
├── assets/                      # Official logos, icons, and preview media
├── docs/                        # Architecture, specification, and product roadmap
├── site/                        # Static landing & download website (GitHub Pages)
└── design/                      # Brand assets and design exploration vectors
```

---

## 3. Dual-Engine Execution Model

Parallax executes analytical queries via two interchangeable engines managed transparently by `@parallax/query-client`:

### A. Native 64-bit Rust Engine (Default in Desktop)
* **Binding**: Uses the `duckdb` Rust crate compiled against native C++ DuckDB.
* **Throughput**: Unrestricted access to workstation RAM and multi-threaded SIMD vectorisation, supporting large local datasets with sub-millisecond query latency.
* **IPC Channel**: Communication between the React frontend and Rust backend occurs via Tauri v2 custom invoke commands:
  - `duckdb_query(sql)`: Executes SQL and returns tabular records with execution timings.
  - `duckdb_load_file(path, table_name)`: Direct file loading without browser serialisation.
  - `duckdb_load_file_bytes(bytes, ext, table_name)`: Ingests raw binary buffers into native DuckDB tables.
* **Auto-Mount Fallback**: If a table exists in `catalogStore` (for example, restored from IndexedDB) but is not yet loaded into native DuckDB memory, `runQuery` intercepts the missing-table error and automatically mounts the records on demand.

### B. In-Process DuckDB-WASM Engine (Web & Standalone Export)
* **Packaging**: 100% self-hosted local WASM files in `apps/desktop/public/duckdb/` (`duckdb-mvp.wasm`, `duckdb-eh.wasm`, and worker scripts). Zero external CDN network requests.
* **Compatibility**: Powers browser preview mode and standalone `.html` exports where the database and interactive UI run locally in any standard web browser without server infrastructure.

---

## 4. State Management & Data Stores

State is partitioned into modular [Zustand](https://github.com/pmndrs/zustand) stores under `apps/desktop/src/store/`:

| Store | File | Purpose | Persistence |
| :--- | :--- | :--- | :--- |
| `catalogStore` | `src/store/catalogStore.ts` | Table schemas, active records, column types, and profiler metrics | IndexedDB (`idb-keyval`) |
| `relationshipStore` | `src/store/relationshipStore.ts` | Constellation nodes, foreign key edges, join types (`LEFT`/`INNER`) | `localStorage` (`zustand/persist`) |
| `canvasStore` | `src/store/canvasStore.ts` | Multi-page layouts, widget positions, chart configurations, and undo/redo history | `localStorage` |
| `brandKitStore` | `src/store/brandKitStore.ts` | Studio brand kit presets, logos, primary/accent colours, background modes, and disclaimers | `localStorage` |
| `measureStore` | `src/store/measureStore.ts` | Reusable measure definitions, SQL expressions, and time-intelligence presets (The Vault drawer) | `localStorage` (`zustand/persist`) |
| `themeStore` | `src/store/themeStore.ts` | Active colour palette, UI modals, and notification toasts | `localStorage` |
| `filterStore` | `src/store/filterStore.ts` | Active cross-filters and global slicer selections | In-memory |
| `workspaceStore` | `src/store/workspaceStore.ts` | Active workspace tab (`lens`, `forge`, `constellation`, `studio`) | In-memory |

---

## 5. Constellation & Star-Schema Query Generation

When a visual widget queries data across multiple tables:
1. `relationshipStore` provides the directed acyclic graph (DAG) of verified table relationships.
2. The query planner determines the fact table anchor and constructs the optimal join tree:
   - Direct 1-hop star joins (`fact_sales` ➔ `dim_customers`).
   - Multi-hop snowflake joins (`fact_sales` ➔ `dim_products` ➔ `dim_categories`).
3. Aggregations, groupings, date truncations, and global filters are synthesised into clean ANSI DuckDB SQL.
4. Cycle detection (DFS traversal) guarantees that cyclic joins cannot cause query loops.

---

## 6. The Studio & Deliverable Exports

`StudioWorkspace` (`src/components/workspaces/StudioWorkspace.tsx`) turns interactive dashboards into presentation-ready, branded deliverables:
* **Editorial Annotations**: Insert Narrative Text Boxes, Callout Cards, and Section Dividers directly onto the canvas alongside live charts.
* **Brand Kit (`StudioBrandKitModal` + `brandKitStore`)**: Apply built-in corporate, Omarchy, sensory, or light presets, upload custom logos, pick primary/accent colours and canvas backgrounds (`midnight`, `dark`, `light`, `custom`), and configure client names and footer disclaimers.
* **Deliverable Footer Bar**: Live canvas preview displaying custom disclaimers, generation date, and optional attribution badge.
* **Multi-Format Exporters (`src/services/` & `ExportReportModal`)**:
  - **Interactive HTML (`.html`)**: Self-contained single-file web dashboard with embedded data and working filters.
  - **Executive PDF & High-Res PNG**: Publication-ready landscape documents and crisp raster exports (`1x`, `2x`, `3x`).
  - **Multi-Sheet Excel (`.xlsx`)** & **Project Archive (`.plx`)**: Portable data and full workspace state saves.

---

## 7. Model Context Protocol (MCP) Integration

Parallax implements a native bi-directional AI agent bridge via `@parallax/mcp-server`:
* Runs a local WebSocket server on `ws://127.0.0.1:7979`.
* Exposes tools to external AI agents:
  - `run_query`: Execute ad-hoc SQL queries on the active DuckDB instance.
  - `add_widget`: Dynamically construct and place charts on the canvas.
  - `inspect_schema`: Read active table schemas and cardinality metrics.
  - `create_measure`: Add reusable calculated measures into the semantic catalogue.
