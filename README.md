<div align="center">

<img src="parallax_logo.svg" alt="Parallax Logo" width="160" height="160" />

# Parallax
### Local-first visual business intelligence and desktop telemetry exploration.

[![Status](https://img.shields.io/badge/Status-Development%20Pre--Alpha-38bdf8?style=for-the-badge)](#)
[![Architecture](https://img.shields.io/badge/Architecture-Tauri%20v2%20%2B%20Vite%20%2B%20React%2018-818cf8?style=for-the-badge&logo=tauri&logoColor=white)](#)
[![Analytics Engine](https://img.shields.io/badge/OLAP%20Engine-Embedded%20DuckDB-FFF000?style=for-the-badge&logo=duckdb&logoColor=black)](#)
[![Streaming Protocol](https://img.shields.io/badge/Binary%20Streaming-Apache%20Arrow%20IPC-E62739?style=for-the-badge&logo=apache-arrow&logoColor=white)](#)
[![Calculation Tier](https://img.shields.io/badge/Formulas-ANSI%20SQL%20•%20Zero%20DAX-10B981?style=for-the-badge)](#)
[![Privacy](https://img.shields.io/badge/Privacy-100%25%20Local%20First%20%E2%80%A2%20Zero%20Cloud-06B6D4?style=for-the-badge)](#)
[![Companion](https://img.shields.io/badge/Ecosystem-Apogee%20Spatial%20Companion-f43f5e?style=for-the-badge)](#)

<p align="center">
  <b>Stop wrestling with sluggish cloud dashboards, fragile formula languages, and privacy compromises.</b><br/>
  Parallax pairs high-performance in-process analytics with a spatial magnetic canvas for immediate, local data insight.
</p>

</div>

---

## ⚡ What is Parallax?

**Parallax** is a privacy-first, desktop analytical workbench designed to replace complex, slow cloud BI tools with sub-millisecond local execution. Built as the analytical sibling to **Apogee**, it bridges raw task telemetry, operational data, and local files into interactive visual dashboards without a single byte ever leaving your machine.

* **100% Local-First**: No monthly subscriptions, no remote servers, no cloud telemetry. All computation runs directly on your machine's CPU and memory.
* **Instant DuckDB & Arrow IPC Pipeline**: Ingests files and evaluates aggregations in sub-millisecond speeds using embedded DuckDB, streaming columnar data directly to the UI through zero-copy Apache Arrow memory buffers.
* **Zero Proprietary DAX**: Standard ANSI SQL expressions, window functions, and intuitive visual builders replace proprietary formula syntax.
* **Magnetic Snapping Canvas**: Freeform layout freedom backed by an intelligent magnetic constraint solver with instant alignment guides and micro-snap bypass.

---

## 🌌 The Four Workspaces

```mermaid
flowchart LR
    subgraph W1["🔨 THE FORGE"]
        direction TB
        F1["Local File Ingestion (.parquet, .csv, .arrow)"]
        F2["Apogee Workspace Bridge (.apogee SQLite)"]
        F3["Schema Ribbon & Column Distribution Profiler"]
    end

    subgraph W2["📐 THE CONSTELLATION"]
        direction TB
        C1["Star-Schema Visual Modeler"]
        C2["Drag-to-Connect Bezier Wiring"]
        C3["Automatic Cardinality & Loop Detection"]
    end

    subgraph W3["🔍 THE LENS"]
        direction TB
        L1["Magnetic 2D Grid Canvas (Pan & Zoom)"]
        L2["Live Arrow IPC Widget Query Engine"]
        L3["Dynamic Cross-Filtering (Self-Exclusion)"]
    end

    subgraph W4["⚡ THE VAULT"]
        direction TB
        V1["Visual No-Code Aggregations"]
        V2["Analytical DuckDB SQL Measures"]
        V3["Drag-and-Drop Widget Assignment"]
    end

    W1 -->|"Registered Tables"| W2
    W2 -->|"Validated Data Model"| W3
    W4 -->|"Calculated Measures"| W3

    classDef forge fill:#0b1329,stroke:#38bdf8,stroke-width:1.5px,color:#e2e8f0;
    classDef const fill:#180f2e,stroke:#c084fc,stroke-width:1.5px,color:#e2e8f0;
    classDef lens fill:#081f21,stroke:#06b6d4,stroke-width:1.5px,color:#e2e8f0;
    classDef vault fill:#1f1304,stroke:#f59e0b,stroke-width:1.5px,color:#e2e8f0;

    class W1,F1,F2,F3 forge;
    class W2,C1,C2,C3 const;
    class W3,L1,L2,L3 lens;
    class W4,V1,V2,V3 vault;
```

### 🔨 1. The Forge (Ingestion & Catalog)
The data gateway of Parallax. Ingest local files (`.parquet`, `.csv`, `.arrow`, `.json`) or bridge directly to live Apogee workspaces. Features virtualized previews, column data-type ribbons, distinct cardinality summaries, null-percentage indicators, and numeric distribution histograms.

### 📐 2. The Constellation (Star-Schema Modeling)
A spatial relationship canvas where registered tables appear as interactive node cards. Wire relationships simply by dragging connection lines from foreign keys to primary keys. An automated join engine verifies referential integrity, detects cardinality (`1:N`, `1:1`, `N:N`), checks for circular loops, and clusters dimension satellites around central fact anchors with one click.

### 🔍 3. The Lens (Magnetic Coordinate Canvas)
The primary dashboard canvas. Arrange KPI cards, project throughput charts, orbital radars, and live data grids freely across an infinite panning and zooming viewport. An 8-point magnetic snapping engine guides widget placement while maintaining strict alignment, and bidirectional cross-filtering cascades selections across sibling widgets with zero string-parsing overhead.

### ⚡ 4. The Vault (Metric & Measure Catalog)
A centralized catalog for reusable calculations with zero DAX overhead:
* **Visual Tier**: Build metrics visually by picking tables, columns, aggregation operations (`SUM`, `AVG`, `MIN`, `MAX`, `COUNT`, `DISTINCT`), and slice predicates.
* **Analytical SQL Tier**: Author standard DuckDB SQL expressions, ratios, and window functions with interactive column token chips and bracket references (`[Other Measure]`).
* **Live Test Runner**: Real-time evaluator reports sample computed values, inferred DuckDB types, and sub-millisecond execution times.
* **Drag-to-Assign**: Drag any metric chip directly onto canvas widgets or drop it onto the canvas to instantly spawn a new card.

---

## 🛠️ Technology Stack

| Layer | Technology | Purpose |
| :--- | :--- | :--- |
| **Desktop Shell** | [Tauri v2](https://v2.tauri.app/) + Rust | Lightweight native binary footprint, secure IPC, minimal memory overhead |
| **In-Memory OLAP** | [DuckDB](https://duckdb.org/) | Columnar analytical database engine running in-process |
| **Data Streaming** | [Apache Arrow](https://arrow.apache.org/) | Zero-copy binary columnar IPC buffers between Rust and UI |
| **UI Framework** | [React 18](https://react.dev/) + [TypeScript](https://www.typescriptlang.org/) | Declarative component hierarchy and type-safe state modeling |
| **State Coordination**| [Zustand](https://github.com/pmndrs/zustand) | Decoupled reactive stores with persistence for canvas, catalog, and filters |
| **Styling & Theme** | [Tailwind CSS](https://tailwindcss.com/) + Optical Studio | Obsidian dark-space aesthetic with live 17-palette prism tokens |
| **Layout Physics** | Custom Magnetic Snapping Engine | Coordinate alignment solver with visual laser guidelines |

---

## 🔒 Privacy & Ecosystem

* **Companion to Apogee**: Parallax was architected to seamlessly analyze project orbits, velocity trends, and blocker dependencies exported by [Apogee](https://github.com/AnxAnd/Apogee).
* **Zero Telemetry**: All analytical processing is strictly confined to your local hardware.

---

<div align="center">

<sub>Parallax is currently in active development. Architecture and specifications are subject to iteration.</sub>

</div>
