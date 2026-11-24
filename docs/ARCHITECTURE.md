# Parallax Architecture & Engineering Blueprint

This document outlines the technical architecture, data flow, memory model, and design patterns of **Parallax**. It is written for core engineers, contributors, and systems architects building on top of the platform.

---

## 1. High-Level System Architecture

Parallax is a **local-first, dual-engine analytical BI studio** combining native desktop execution (Tauri v2 + Rust) with an in-browser WebAssembly fallback (DuckDB-WASM), orchestrated via a 2D spatial canvas.

```
┌────────────────────────────────────────────────────────────────────────┐
│                        PARALLAX DESKTOP SHELL                          │
│                                                                        │
│   ┌────────────────────────────────────────────────────────────────┐   │
│   │                 React 18 + Vite Frontend View Layer            │   │
│   │                                                                │   │
│   │   [The Forge]      [The Constellation]        [The Lens]       │   │
│   │    Ingestion          Star-Schema ERD        Spatial Canvas    │   │
│   │                                                                │   │
│   │   ──────────────────────────────────────────────────────────   │   │
│   │                   Zustand Reactive State Stores                │   │
│   │   catalogStore    relationshipStore    canvasStore  vaultStore │   │
│   │                                                                │   │
│   │   ──────────────────────────────────────────────────────────   │   │
│   │                @parallax/query-client (Unified API)            │   │
│   │     SQL Synthesis • Star Join Planner • Time Intelligence      │   │
│   └───────────────┬────────────────────────────────┬───────────────┘   │
│                   │                                │                   │
│   (Desktop Mode: Tauri IPC)               (Web Mode: WASM Worker)      │
│                   ▼                                ▼                   │
│   ┌───────────────────────────────┐  ┌─────────────────────────────┐   │
│   │   Native Rust DuckDB Engine   │  │   DuckDB-WASM In-Process    │   │
│   │   - Multi-threaded AVX SIMD   │  │   - Zero CDN dependencies   │   │
│   │   - Direct 64-bit RAM mapping │  │   - Pre-bundled local wasm  │   │
│   │   - Sub-millisecond latency   │  │   - Standalone HTML export  │   │
│   └───────────────────────────────┘  └─────────────────────────────┘   │
│                                                                        │
│   ┌────────────────────────────────────────────────────────────────┐   │
│   │       Model Context Protocol (MCP) WebSocket Bridge            │   │
│   │       Bi-directional AI Agent Control (Port 7979)              │   │
│   └────────────────────────────────────────────────────────────────┘   │
└────────────────────────────────────────────────────────────────────────┘
```

---

## 2. Monorepo Structure

Parallax is structured as a `pnpm` workspace monorepo:

```
parallax/
├── apps/
│   └── desktop/                 # Tauri v2 Desktop App + React 18 frontend
│       ├── src/
│       │   ├── components/      # UI components (Forge, Constellation, Lens, Vault)
│       │   ├── store/           # Zustand stores with IndexedDB persistence
│       │   ├── services/        # Exporters (HTML, PDF, PNG, Excel)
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
* **Binding**: Uses `duckdb` Rust crate compiling against native C++ DuckDB v1.2+.
* **Throughput**: Unrestricted access to workstation RAM and multi-threaded AVX/Neon vectorization. Easily handles tables with 10M–50M+ rows with query latencies between **0.2ms and 4ms**.
* **IPC Channel**: Communication between React frontend and Rust backend occurs via Tauri v2 custom invoke commands:
  - `duckdb_query(sql)`: Executes SQL and returns tabular records with execution timings.
  - `duckdb_load_file(path, table_name)`: Direct memory-mapped file loading without browser serialization.
  - `duckdb_load_file_bytes(bytes, ext, table_name)`: Ingests raw binary buffers into native DuckDB tables.
* **Auto-Mount Fallback**: If a table exists in the reactive catalog store (e.g. from IndexedDB) but is not yet loaded into native DuckDB memory, `runQuery` intercepts the missing table error and automatically mounts the records on the fly.

### B. In-Process DuckDB-WASM Engine (Web & Standalone Export)
* **Packaging**: 100% self-hosted local WASM files in `apps/desktop/public/duckdb/` (`duckdb-mvp.wasm`, `duckdb-eh.wasm`, and worker scripts). Zero external CDN network requests.
* **Compatibility**: Powers standalone `.html` exports where the database and interactive UI run in any standard web browser without server infrastructure.

---

## 4. State Management & Data Stores

State is cleanly partitioned into modular [Zustand](https://github.com/pmndrs/zustand) stores with selective persistence:

| Store | File | Purpose | Persistence |
| :--- | :--- | :--- | :--- |
| `catalogStore` | `src/store/catalogStore.ts` | Table schemas, active records, column types, and profiler metrics | IndexedDB (`localforage`) |
| `relationshipStore` | `src/store/relationshipStore.ts` | Constellation nodes, foreign key edges, join types (`LEFT`/`INNER`) | IndexedDB |
| `canvasStore` | `src/store/canvasStore.ts` | Multi-page layouts, widget positions, chart configurations, and slicer states | IndexedDB |
| `vaultStore` | `src/store/vaultStore.ts` | Semantic metrics catalog, window function presets, time intelligence | IndexedDB |
| `themeStore` | `src/store/themeStore.ts` | Active color palette (17 optical themes), toasts, and UI modals | LocalStorage |

---

## 5. Constellation & Star-Schema Query Generation

When a visual widget queries data across multiple tables:
1. `relationshipStore` provides the directed acyclic graph (DAG) of verified table relationships.
2. `QueryCompiler` determines the fact table anchor and constructs the optimal join tree:
   - Direct 1-hop star joins (`fact_sales` ➔ `dim_customers`).
   - Multi-hop snowflake joins (`fact_sales` ➔ `dim_products` ➔ `dim_categories`).
3. Aggregations, groupings, date truncations, and global filters are synthesized into clean ANSI DuckDB SQL.
4. Cycle detection (DFS traversal) guarantees that cyclic joins cannot cause query loops.

---

## 6. Model Context Protocol (MCP) Integration

Parallax implements a native bi-directional AI Agent bridge via `@parallax/mcp-server`:
* Runs a local WebSocket server on `ws://127.0.0.1:7979`.
* Exposes tools to external AI agents (Cursor, Claude, Antigravity, custom agents):
  - `run_query`: Execute ad-hoc SQL queries on the active DuckDB instance.
  - `add_widget`: Dynamically construct and place charts on the canvas.
  - `inspect_schema`: Read active table schemas and cardinality metrics.
  - `create_measure`: Synthesize semantic metrics into The Vault.
