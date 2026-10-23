# PARALLAX — Technical Architecture & Product Specification
**Product:** Parallax (Local-First Power BI Alternative)  
**Companion Ecosystem:** Apogee (Task Orchestration & Orbital Dependency Engine)  
**Target Architecture:** Tauri v2 + Embedded DuckDB (In-Memory OLAP) + Apache Arrow + React 18 + Tailwind CSS

---

## 1. Executive Summary & Philosophy

Parallax is a lightweight, local-first business intelligence and analytical visualisation tool designed to pair with the Apogee application and operate as a privacy-preserving desktop analytics powerhouse.

### Guiding Principles:
* **Local-First & Zero-Cloud Obligation:** All querying, storage, and processing happens locally on the user's machine. Data never leaves the system.
* **Deterministic Star-Schema Modelling:** Eliminates ambiguous bidirectional filtering traps found in legacy BI tools (Power BI). Downstream filters always cascade predictably from Dimensions (Satellites) to Facts (Anchors).
* **ANSI SQL / DuckDB Expressions over Proprietary DAX:** Simple metrics take three clicks via a visual builder. Complex measures use standard analytical SQL, CTEs, and window functions.
* **Magnetic-Snap Hybrid Canvas:** Combines the layout freedom of an absolute 2D canvas with intelligent magnetic edge guides and collision thresholds, eliminating alignment fatigue.
* **Dual Execution Mode:** Runs as a standalone cross-platform desktop application (`parallax-desktop`) or embeds directly into Apogee via decoupled React packages (`@parallax/core-canvas`).

---

## 2. Monorepo Directory Layout

```text
parallax/
├── Cargo.toml                       # Cargo workspace root
├── package.json                     # pnpm workspace root
├── pnpm-workspace.yaml
│
├── apps/
│   └── desktop/                     # Standalone Tauri v2 Desktop App
│       ├── package.json
│       ├── index.html
│       ├── src-tauri/               # Tauri Rust application backend
│       │   ├── Cargo.toml
│       │   ├── tauri.conf.json
│       │   ├── capabilities/
│       │   │   └── default.json
│       │   └── src/
│       │       ├── main.rs          # Tauri runtime bootstrap
│       │       ├── state.rs         # Global application state (DuckDB pool, catalog)
│       │       └── commands/        # Tauri IPC command entry points
│       │           ├── mod.rs
│       │           ├── catalog.rs   # Table introspection & metadata
│       │           ├── ingestion.rs # CSV, Parquet, and Apogee SQLite connectors
│       │           └── query.rs     # Arrow IPC binary execution stream
│       └── src/                     # Desktop shell UI
│           ├── main.tsx
│           ├── App.tsx
│           └── components/          # Titlebar, window chrome, project manager
│
├── crates/                          # Pure Rust domain logic (headless & testable)
│   ├── engine/                      # In-process DuckDB session & Arrow pipeline
│   │   ├── Cargo.toml
│   │   └── src/
│   │       ├── lib.rs
│   │       ├── pool.rs              # Thread-safe DuckDB connection pooling
│   │       ├── catalog.rs           # Schema introspection & column statistics
│   │       └── arrow_bridge.rs      # DuckDB Arrow stream -> Arrow IPC byte writer
│   └── query_compiler/              # AST builder & Shortest Star-Path join solver
│       ├── Cargo.toml
│       └── src/
│           ├── lib.rs
│           ├── ast.rs               # QuerySpec JSON definitions
│           ├── graph.rs             # Petgraph-based join solver
│           └── sql_builder.rs       # AST-to-DuckDB SQL compiler
│
└── packages/                        # Decoupled TypeScript / React libraries
    ├── core-canvas/                 # Embeddable Canvas Engine (usable inside Apogee)
    │   ├── package.json
    │   ├── tsconfig.json
    │   └── src/
    │       ├── index.ts
    │       ├── components/
    │       │   ├── MagneticCanvas.tsx
    │       │   ├── SnapGuidelines.tsx
    │       │   └── WidgetContainer.tsx
    │       ├── hooks/
    │       │   ├── useMagneticSnapping.ts
    │       │   └── useCanvasTransform.ts
    │       └── store/
    │           └── canvasStore.ts
    │
    ├── visualisations/              # Chart & Visualisation Library
    │   ├── package.json
    │   └── src/
    │       ├── index.ts
    │       ├── registry.ts          # Widget registration & manifest catalog
    │       └── charts/
    │           ├── KpiCard.tsx
    │           ├── TimeSeriesChart.tsx
    │           ├── BarColumnChart.tsx
    │           ├── VirtualDataTable.tsx
    │           └── OrbitalRadarWidget.tsx # Native Apogee graph visualizer
    │
    └── query-client/                # Data communication layer
        ├── package.json
        └── src/
            ├── index.ts
            ├── types.ts             # TypeScript interfaces for QuerySpec & Schema
            ├── arrow.ts             # Zero-copy Apache Arrow IPC reader
            └── transport.ts         # Tauri IPC invocation wrapper
```

---

## 3. Dependency Manifests

### 3.1 Cargo Workspace (`/Cargo.toml`)
```toml
[workspace]
members = [
    "apps/desktop/src-tauri",
    "crates/engine",
    "crates/query_compiler"
]
resolver = "2"
```

### 3.2 Desktop Backend (`apps/desktop/src-tauri/Cargo.toml`)
```toml
[package]
name = "parallax-desktop"
version = "0.1.0"
edition = "2021"

[dependencies]
parallax-engine = { path = "../../../crates/engine" }
parallax-query-compiler = { path = "../../../crates/query_compiler" }

# Tauri Core
tauri = { version = "2.0", features = ["tray-icon"] }
tauri-plugin-shell = "2.0"
tauri-plugin-dialog = "2.0"
tauri-plugin-fs = "2.0"

# Async & Serialization
tokio = { version = "1.38", features = ["full"] }
serde = { version = "1.0", features = ["derive"] }
serde_json = "1.0"
log = "0.4"
env_logger = "0.11"
thiserror = "1.0"
```

### 3.3 Engine Crate (`crates/engine/Cargo.toml`)
```toml
[package]
name = "parallax-engine"
version = "0.1.0"
edition = "2021"

[dependencies]
duckdb = { version = "1.1", features = ["bundled", "arrow", "r2d2"] }
r2d2 = "0.8"
arrow = { version = "53.0", features = ["ipc"] }
arrow-ipc = "53.0"
parquet = "53.0"
parking_lot = "0.12"
thiserror = "1.0"
log = "0.4"
```

### 3.4 Query Compiler Crate (`crates/query_compiler/Cargo.toml`)
```toml
[package]
name = "parallax-query-compiler"
version = "0.1.0"
edition = "2021"

[dependencies]
serde = { version = "1.0", features = ["derive"] }
serde_json = "1.0"
thiserror = "1.0"
petgraph = "0.6"
xxhash-rust = { version = "0.8", features = ["xxh64"] }
```

### 3.5 Root Frontend Workspace (`package.json`)
```json
{
  "name": "parallax-root",
  "private": true,
  "packageManager": "pnpm@9.0.0",
  "scripts": {
    "dev:desktop": "pnpm --filter parallax-desktop tauri dev",
    "build:desktop": "pnpm --filter parallax-desktop tauri build",
    "build:packages": "pnpm --filter \"./packages/*\" build",
    "lint": "biome check .",
    "format": "biome format --write ."
  }
}
```

### 3.6 Canvas Package (`packages/core-canvas/package.json`)
```json
{
  "name": "@parallax/core-canvas",
  "version": "0.1.0",
  "main": "./dist/index.js",
  "types": "./dist/index.d.ts",
  "dependencies": {
    "@use-gesture/react": "^10.3.1",
    "zustand": "^4.5.4",
    "clsx": "^2.1.1",
    "tailwind-merge": "^2.3.0",
    "lucide-react": "^0.453.0"
  },
  "peerDependencies": {
    "react": "^18.3.0",
    "react-dom": "^18.3.0"
  }
}
```

### 3.7 Visualisations Package (`packages/visualisations/package.json`)
```json
{
  "name": "@parallax/visualisations",
  "version": "0.1.0",
  "main": "./dist/index.js",
  "types": "./dist/index.d.ts",
  "dependencies": {
    "@apache-arrow/es2015-esm": "^17.0.0",
    "echarts": "^5.5.0",
    "echarts-for-react": "^3.0.2",
    "@tanstack/react-table": "^8.16.0",
    "@tanstack/react-virtual": "^3.5.0",
    "d3-scale": "^4.0.2",
    "d3-shape": "^3.2.0"
  },
  "peerDependencies": {
    "react": "^18.3.0",
    "react-dom": "^18.3.0"
  }
}
```

---

## 4. Key Contracts & Protocols

### 4.1 Declarative Query Specification (`QuerySpec`)
```typescript
export interface QueryDimension {
  table: string;
  column: string;
  alias?: string;
}

export interface QueryMeasure {
  id: string;
  alias: string;
  expression: string;
}

export interface QueryFilter {
  table: string;
  column: string;
  operator: 'EQUALS' | 'NOT_EQUALS' | 'IN' | 'BETWEEN' | 'GREATER_THAN' | 'LESS_THAN';
  values: (string | number | boolean)[];
}

export interface QuerySort {
  field: string;
  direction: 'ASC' | 'DESC';
}

export interface QuerySpec {
  widgetId: string;
  baseTable: string;
  dimensions: QueryDimension[];
  measures: QueryMeasure[];
  filters: QueryFilter[];
  sort?: QuerySort[];
  limit?: number;
}
```

### 4.2 Zero-Copy Binary IPC Execution Contract
```rust
// apps/desktop/src-tauri/src/commands/query.rs
#[tauri::command]
pub async fn execute_query_arrow(
    state: tauri::State<'_, AppState>,
    spec: QuerySpec,
) -> Result<tauri::ipc::Response, String> {
    let sql = state.compiler.compile(&spec, &state.relationship_graph)?;
    let arrow_ipc_bytes = state.engine.execute_arrow_ipc(&sql)?;
    Ok(tauri::ipc::Response::new(arrow_ipc_bytes))
}
```

```typescript
// packages/query-client/src/transport.ts
import { tableFromIPC } from '@apache-arrow/es2015-esm';
import { invoke } from '@tauri-apps/api/core';

export async function runQuery(spec: QuerySpec) {
  const binaryResponse = await invoke<ArrayBuffer>('execute_query_arrow', { spec });
  const arrowTable = tableFromIPC(new Uint8Array(binaryResponse));
  return arrowTable;
}
```

---

## 5. Next Implementation Milestones (For Antigravity)

1. **Phase 1: Foundation & Engine**
   * Scaffold the pnpm + Cargo monorepo workspace.
   * Initialize DuckDB in `crates/engine` with connection pooling.
   * Verify native file ingestion for CSV and Parquet files.
2. **Phase 2: Compiler & IPC**
   * Implement `QuerySpec` AST parsing and Star-Path SQL generation in `crates/query_compiler`.
   * Wire the `execute_query_arrow` binary IPC bridge from Rust to TypeScript.
3. **Phase 3: Core Canvas & Widgets**
   * Build `@parallax/core-canvas` featuring the magnetic-snap hybrid coordinate engine.
   * Implement KPI Card, Time-Series Line Chart, and Data Grid in `@parallax/visualisations`.
4. **Phase 4: Apogee Bridge**
   * Mount Apogee SQLite databases via DuckDB's `sqlite_scanner`.
   * Add the native `OrbitalRadarWidget` for visualising concentric dependency rings.
