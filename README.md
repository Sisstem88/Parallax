<div align="center">

<img src="assets/parallax_logo.svg" alt="Parallax Logo" width="160" height="160" />

# Parallax
### High-performance, local-first analytical business intelligence & spatial star-schema data studio.

[![Status](https://img.shields.io/badge/Status-Active%20Development-38bdf8?style=for-the-badge)](#)
[![Dual Engine](https://img.shields.io/badge/Engine-Native%2064--bit%20DuckDB%20%2B%20WASM-FFF000?style=for-the-badge&logo=duckdb&logoColor=black)](#)
[![Architecture](https://img.shields.io/badge/Shell-Tauri%20v2%20%2B%20Vite%20%2B%20React%2018-818cf8?style=for-the-badge&logo=tauri&logoColor=white)](#)
[![Binary Streaming](https://img.shields.io/badge/Streaming-Apache%20Arrow%20IPC-E62739?style=for-the-badge&logo=apache-arrow&logoColor=white)](#)
[![Zero Cloud](https://img.shields.io/badge/Privacy-100%25%20Air--Gapped%20•%20Zero%20Egress-10B981?style=for-the-badge)](#)
[![Standalone Export](https://img.shields.io/badge/Web%20Export-Zero--Server%20HTML%20Dashboards-06B6D4?style=for-the-badge)](#)
[![Companion](https://img.shields.io/badge/Ecosystem-Apogee%20Spatial%20Companion-f43f5e?style=for-the-badge)](#)

<p align="center">
  <b>Stop wrestling with sluggish cloud dashboards, $100k/year warehouse compute bills, complex DAX formulas, and privacy compromises.</b><br/>
  Parallax pairs a native 64-bit in-process columnar database with an unconstrained 2D magnetic spatial canvas for instantaneous local data intelligence.
</p>

</div>

---

## ⚡ What is Parallax?

**Parallax** is a privacy-first, local-first desktop analytical studio engineered as a modern, high-performance alternative to legacy enterprise BI suites (Power BI, Tableau, Metabase). Built for financial analysts, data teams, consultancies, and privacy-critical operations, it executes queries in **0.2ms–4ms** directly in CPU cache with **zero cloud dependencies** and **zero network egress**.

* **100% Local-First & Air-Gapped**: Runs entirely on your hardware with zero background telemetry and zero external network calls. Certified for defense, healthcare (HIPAA), and private equity M&A data.
* **Dual-Engine Architecture (Native 64-Bit Rust + WASM)**: Desktop queries execute through native 64-bit multi-threaded DuckDB Rust bindings, accessing full workstation RAM and multi-core AVX SIMD execution (bypassing the 4GB browser WASM ceiling to easily crunch 50M+ rows). Seamlessly falls back to local DuckDB-WASM for web and standalone exports.
* **Zero DAX Cognitive Nightmare**: Standard ANSI DuckDB SQL, recursive bracket expansion (`[Profit] / [Revenue]`), and built-in **Time Intelligence** (MoM %, YoY %, YTD sums, rolling averages) replace fragile, proprietary formula syntax.
* **Figma-Grade Spatial Canvas**: Freeform layout freedom with an 8-point magnetic snapping engine (edge-to-edge, center, 16px/24px gutters, equidistant sibling spacing) and instant alignment guidelines.
* **Zero-Server Standalone Web Dashboards**: Export any multi-page dashboard into a single, self-contained `.html` bundle with embedded data that opens and runs interactively in any browser with zero backend servers.

---

## 🌌 The Four Workspaces

```mermaid
flowchart LR
    subgraph W1["🔨 THE FORGE"]
        direction TB
        F1["File Ingestion (CSV, Excel .xlsx, Parquet, .apogee)"]
        F2["Statistical Column Profiler & Histograms"]
        F3["1-Click Dimension Satellite Extraction"]
    end

    subgraph W2["📐 THE CONSTELLATION"]
        direction TB
        C1["Visual Star-Schema ERD Modeler"]
        C2["Drag-to-Connect Glowing Bezier Wires"]
        C3["4-Tier Key Detection & Cardinality (1:N, 1:1)"]
    end

    subgraph W3["🔍 THE LENS"]
        direction TB
        L1["8-Point Magnetic Canvas (Pan & Zoom)"]
        L2["Multi-Page Tabbed Workspaces"]
        L3["Pivot Matrix & Hierarchical Drill-Down"]
        L4["Interactive Date & Category Slicers"]
    end

    subgraph W4["⚡ THE VAULT"]
        direction TB
        V1["Visual No-Code Aggregations"]
        V2["Built-in Time Intelligence (MoM, YoY, YTD)"]
        V3["ANSI SQL Formulas with [Metric] Expansion"]
        V4["Sub-Millisecond Live Query Tester"]
    end

    W1 -->|"Star Tables & DDL"| W2
    W2 -->|"Validated Data Model"| W3
    W4 -->|"Calculated Measures"| W3

    classDef forge fill:#0b1329,stroke:#38bdf8,stroke-width:1.5px,color:#e2e8f0;
    classDef const fill:#180f2e,stroke:#c084fc,stroke-width:1.5px,color:#e2e8f0;
    classDef lens fill:#081f21,stroke:#06b6d4,stroke-width:1.5px,color:#e2e8f0;
    classDef vault fill:#1f1304,stroke:#f59e0b,stroke-width:1.5px,color:#e2e8f0;

    class W1,F1,F2,F3 forge;
    class W2,C1,C2,C3 const;
    class W3,L1,L2,L3,L4 lens;
    class W4,V1,V2,V3,V4 vault;
```

### 🔨 1. The Forge (Data Ingestion & Profiling)
* **Multi-Format Ingestion**: Ingest CSV (with RFC 4180 quoted commas and escaped quotes), multi-sheet Excel (`.xlsx`, `.xls` with dirty header cleansing and sheet selection), Parquet, JSON, and native [Apogee](https://github.com/AnxAnd/Apogee) workspace files (`.apogee`).
* **Column Profiler**: Instant calculation of null percentages, distinct value cardinality, min/max/mean stats, and 6-bin numeric distribution sparklines.
* **1-Click Dimension Satellite Extraction**: Automatically decomposes wide, messy spreadsheets into normalized fact tables and dimension satellites with primary/foreign key synthesis and real DuckDB DDL in 3 clicks.
* **Computed Columns**: Real DDL expressions (`CREATE TABLE ... AS SELECT *, (<expr>) AS ...`) with live preview and re-profiling.

### 📐 2. The Constellation (Visual Star-Schema Modeling)
* **Interactive ERD Canvas**: Infinite 2D pan/zoom with automated star-schema layout (centered Fact tables with horizontal or radial Dimension satellites).
* **Kinetic Wire Connections**: Drag-to-connect and click-to-connect ports with 45px proximity magnetic snapping, cubic Bezier laser wires, and directional flow arrows.
* **Relationship Management**: Floating frosted-glass settings popover (`RelationshipSettingsModal`) at `z-60` for configuring cardinality (`1:1`, `1:N`, `N:1`), join types (`LEFT JOIN` / `INNER JOIN`), and deletion with zero click conflicts.
* **DAG Integrity**: Cycle detection via DFS prevents circular join paths and ghost lines.

### 🔍 3. The Lens (Spatial Canvas & Visual Intelligence)
* **8-Point Magnetic Snapping**: Snapping to card edges, centers, 16px/24px grid gutters, and equidistant sibling spacing with visual laser guidelines (bypassable anytime via `Alt` / `Option`).
* **Multi-Page Workspaces**: Tabbed canvas dock with complete CRUD (add, inline rename, duplicate, and direct 1-click delete with a single-page guard).
* **Hierarchical Pivot Matrix Visual**: Expandable collapsible row trees, transposed column pivots, subtotals, grand totals, and cell heatmap glow.
* **Hierarchical Drill-Down**: Double-click or click chart segments to zoom down hierarchies (temporal: Year → Quarter → Month → Day; categorical: Category → Subcategory → Item) with interactive breadcrumb navigation.
* **Dedicated Canvas Slicers**:
  * **Date Range Slicer**: Dual-handle slider with integrated 40-bucket density distribution sparkline.
  * **Category Slicer**: Multi-select pill filter with search and instant self-exclusion cross-filtering.
* **Visual Library**: KPI Cards, Bar Charts, Smooth Line / Area Charts with gradient fills, Donut Breakdown Rings, Paginated Data Grids, and Orbital Radar Charts.

### ⚡ 4. The Vault (Semantic Metric Store & Time Intelligence)
* **Built-in Time Intelligence**: 1-click declarative window functions without writing raw SQL or DAX:
  * **MoM %**: Month-over-Month percentage growth.
  * **YoY %**: Year-over-Year comparison.
  * **YTD**: Year-to-Date cumulative rolling sums.
  * **MoM Delta**: Absolute difference vs. previous month.
  * **3-Month Rolling Average**: Moving trend smoothing.
* **Recursive Measure Expansion**: Measure expressions can reference other measures using brackets (`[Net Margin] / [Gross Revenue]`), automatically inlined by the compiler.
* **Live Test Runner**: Real-time evaluator reports sample computed values, inferred DuckDB types, and execution latency.
* **Drag-and-Drop Assignment**: Drag metric chips directly onto canvas cards to rebind measures instantly.

---

## 📦 Portability & Deliverables

Parallax treats your analytics as portable, permanent assets:

| Format | Purpose | Description |
| :--- | :--- | :--- |
| **Interactive Web App (`.html`)** | **Zero-Server Sharing** | Standalone single-file HTML bundle with embedded DuckDB data and client-side query evaluator. Runs 100% offline in any browser with interactive slicers, tabs, and charts. |
| **Parallax Project (`.plx`)** | **Complete Workspace State** | Portable JSON archive containing all table records, DuckDB schemas, Constellation nodes/edges, Metric Vault definitions, multi-page canvas layouts, and theme tokens (`Ctrl+S`). |
| **Executive PDF** | **Formal Presentation** | High-resolution A4 landscape document with branded headers, page numbering, and active filter metadata stamps. |
| **Retina / Ultra PNG** | **Publication Visuals** | Clean canvas exports at 1x Standard, 2x Retina HD, or 3x Ultra Print (300 DPI) that strip UI controls. |
| **Multi-Sheet Excel (`.xlsx`)** | **Raw Relational Data** | Extracts all DuckDB tables directly into individual worksheets in a unified Excel workbook. |

---

## 🥊 Competitive Landscape: Parallax vs. Legacy BI

| Dimension | Parallax | Microsoft Power BI | Tableau (Salesforce) | Metabase |
| :--- | :---: | :---: | :---: | :---: |
| **Query Latency (<10M Rows)** | **0.2ms – 4ms** (Local L3 cache) | 100ms – 1s (VertiPaq local) | 300ms – 2s (Hyper extract) | 500ms – 5s (DWH roundtrip) |
| **Data Privacy & Egress** | **100% Air-Gapped (Zero egress)** | Cloud Service egress / telemetry | Cloud Service egress / telemetry | Server / self-hosted dependent |
| **Canvas Layout Flexibility** | **Figma-grade 8pt magnetic snap** | Clunky legacy snap-to-grid | Rigid tiled dashboard sheets | Strict 12-column web box grid |
| **Formula Language** | **DuckDB SQL + Built-in Time Intel** | Complex, fragile DAX | Complex LOD calculations | Basic visual aggregations |
| **Server / Infrastructure Cost** | **$0 (Zero servers, zero cloud bills)** | $60k – $150k+/yr (Fabric / Pro) | $75 / user / month + Cloud fees | $85 / user / mo or self-host infra |
| **Zero-Server Web Sharing** | **Single-file `.html` export** | Requires Power BI Service portal | Requires Tableau Server / Cloud | Requires Metabase server |
| **Spreadsheet to Star Schema** | **1-Click automatic extraction** | Requires Power Query M scripts | Requires Tableau Prep flow | Not supported (flat models only) |

---

## 🛠️ Technology Stack

| Layer | Technology | Purpose |
| :--- | :--- | :--- |
| **Desktop Shell** | [Tauri v2](https://v2.tauri.app/) + Rust | Lightweight native binary footprint, secure IPC, minimal memory overhead |
| **Native OLAP Engine** | [DuckDB Rust](https://crates.io/crates/duckdb) (64-bit) | Native multi-threaded vectorized columnar database bypassing 4GB WASM limits |
| **Web OLAP Engine** | [DuckDB-WASM](https://github.com/duckdb/duckdb-wasm) (Offline) | In-browser columnar execution with pre-bundled local binaries (`public/duckdb/`) |
| **Data Streaming** | [Apache Arrow](https://arrow.apache.org/) | Zero-copy binary columnar IPC buffers between database and UI |
| **UI Framework** | [React 18](https://react.dev/) + [TypeScript](https://www.typescriptlang.org/) | Declarative component hierarchy and type-safe state modeling |
| **State Coordination** | [Zustand](https://github.com/pmndrs/zustand) | Decoupled reactive stores with persistence for canvas, catalog, measures, and filters |
| **Styling & Theme** | [Tailwind CSS](https://tailwindcss.com/) + Optical Studio | Obsidian dark-space aesthetic with live 17-palette prism tokens |
| **Layout Physics** | Custom Magnetic Snapping Engine | Coordinate alignment solver with visual laser guidelines and `Alt` bypass |
| **Deliverable Exporters** | `html2canvas`, `jsPDF`, `xlsx` | Multi-format executive PDF, high-res PNG, Excel, and standalone HTML generation |

---

## 🚀 Getting Started

### Prerequisites
* **Node.js**: v20+ with `pnpm` (`npm install -g pnpm`)
* **Rust**: 1.88+ (`rustup default stable`)
* **OS**: Linux, macOS, or Windows

### Development Setup

```bash
# 1. Clone the repository
git clone https://github.com/AnxAnd/parallax.git
cd parallax

# 2. Install workspace dependencies
pnpm install

# 3. Start the frontend Vite dev server (Web Preview with local DuckDB-WASM)
pnpm --filter parallax-desktop dev

# 4. Launch the Native 64-Bit Desktop App (Tauri + Native Rust DuckDB)
pnpm --filter parallax-desktop desktop
```

### Running Test Suites

```bash
# Run all query-client, SQL compiler, and adapter tests (21 tests)
node --test packages/query-client/test/*.test.ts

# Run native Rust DuckDB engine tests
cargo test --manifest-path apps/desktop/src-tauri/Cargo.toml

# Typecheck the desktop application
pnpm --filter parallax-desktop exec tsc --noEmit
```

---

## 📚 Documentation & Developer Guides

* **[Architecture & Systems Blueprint](docs/ARCHITECTURE.md)**: Deep dive into the dual-engine DuckDB model, IPC, Zustand stores, and spatial canvas engine.
* **[Contributing Guide](CONTRIBUTING.md)**: Environment setup, development commands, coding conventions, and pull request guidelines.
* **[Product Specification](docs/SPECIFICATION.md)**: Comprehensive architectural specification and feature requirements.
* **[Production Roadmap](docs/ROADMAP.md)**: Release milestones and feature rollout schedule.
* **[Sample Datasets](examples/)**: Ready-to-load example data files (CSV, Parquet, .apogee) for exploration.

---

## 🔒 Privacy & Ecosystem

* **Companion to Apogee**: Parallax was architected to seamlessly analyze project orbits, velocity trends, and blocker dependencies exported by [Apogee](https://github.com/AnxAnd/Apogee).
* **Air-Gapped Certified**: All analytical processing is strictly confined to your local hardware with zero external CDN dependencies.

---

<div align="center">

<sub>Parallax — High Performance In-Process OLAP & Spatial Visual Intelligence.</sub>

</div>
