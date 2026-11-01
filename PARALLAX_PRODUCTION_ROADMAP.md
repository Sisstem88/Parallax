# PARALLAX: Production Readiness Roadmap & Execution Plan
**Version:** 1.0.0-PROD  
**Target:** Local-First, Privacy-Focused Business Intelligence & Analytics  
**Date Created:** October 27, 2026  
**Status:** Approved for Execution  

---

## 1. Executive Summary & Objective

**Parallax** is designed as a local-first, privacy-respecting alternative to corporate BI tools like Power BI and Tableau, specifically tailored for small-to-medium businesses and Apogee users. 

While Parallax currently possesses world-class visual styling, tactile canvas physics, dynamic themes, and verified ingestion pipelines for Excel (`.xlsx`), CSV, and Apogee (`.apogee`) workspaces, **critical architectural gaps and mock implementations currently prevent it from being used reliably in a real business environment.**

This document outlines the four actionable phases required to transition Parallax into a production-grade desktop application.

---

## 2. The Blunt Reality Check (Current Audit)

```
┌─────────────────────────────────────────────────────────────┐
│                      CURRENT STATE                          │
├──────────────────────────────┬──────────────────────────────┤
│      WHAT IS WORKING         │      WHAT IS FAILING         │
├──────────────────────────────┼──────────────────────────────┤
│ ✅ Real Excel/CSV Ingestion  │ ❌ Data Wipes on App Reload  │
│ ✅ Flat Table Small Biz UX   │ ❌ Hardcoded SQL Measures    │
│ ✅ Theme Studio & Typography │ ❌ Fake 42.0 Computed Cols   │
│ ✅ Magnetic Snapping Canvas  │ ❌ Constellation Joins Mocked│
│ ✅ In-Process DuckDB Testing │ ❌ CDN Dependent (No Offline)│
│ ✅ Horizon Shelf Table Grid  │ ❌ Export Button is a Stub   │
└──────────────────────────────┴──────────────────────────────┘
```

---

## 3. The 4-Phase Production Roadmap

```mermaid
flowchart TD
    subgraph P1["PHASE 1: PERSISTENCE & OFFLINE ENGINE"]
        A1["1.1 Bundle Local DuckDB WASM"] --> A2["1.2 IndexedDB Catalog Store"]
        A2 --> A3["1.3 .plx Project File Save/Load"]
    end

    subgraph P2["PHASE 2: SEMANTIC INTEGRITY (ERADICATE MOCKS)"]
        B1["2.1 Dynamic Metric Vault SQL Execution"] --> B2["2.2 Constellation Graph Join Resolver"]
        B2 --> B3["2.3 Real DuckDB Computed Column DDL"]
    end

    subgraph P3["PHASE 3: EXPORT & REPORTING DELIVERABLES"]
        C1["3.1 Canvas PDF & PNG Export"] --> C2["3.2 Table & Chart CSV/Excel Export"]
    end

    subgraph P4["PHASE 4: DESKTOP PACKAGING & DISTRIBUTION"]
        D1["4.1 Tauri Native Dialogs & System FS"] --> D2["4.2 Standalone Release Installers (.deb, .AppImage)"]
    end

    P1 --> P2 --> P3 --> P4
```

---

## Detailed Task Breakdown

### Phase 1: Local Persistence, Offline Engine & Project Files (`.plx`)
*Goal: Ensure user data never vanishes on app refresh or restart, and the application runs 100% offline without CDN dependencies.*

- [x] **Task 1.1: Local Offline DuckDB WASM Bundling**
  - Download `duckdb-eh.wasm`, `duckdb-browser-eh.worker.js`, and `duckdb-mvp.wasm` directly into `apps/desktop/public/duckdb/`.
  - Update `ParallaxEngine.ts` to load from local static asset paths with strict offline mode and zero CDN network requests.
  - Added live header indicator (`OFFLINE WASM`) and verified 100% offline startup.

- [x] **Task 1.2: Persistent Catalog Storage**
  - Integrated `idb-keyval` persistence in `catalogStore.ts`.
  - Automatically stores uploaded table schemas, profiles, and row records across app reloads.
  - On app launch, restores registered tables into DuckDB so the user resumes right where they left off.

- [x] **Task 1.3: Parallax Project File (`.plx`) Architecture**
  - Defined self-contained `.plx` format bundling:
    1. Table catalog metadata and raw DuckDB row records.
    2. Multi-page canvas workspaces, widget positions, bounds, slicer configs, and pivot matrices.
    3. Active theme ID and custom tokens.
    4. Metric Vault custom measures and Constellation joins.
  - Implemented **Save Project** (`Ctrl+S`), **Save Project As...**, and **Open Project (`.plx`)** in `WindowHeader.tsx`.

---

### Phase 2: Semantic Integrity (Eliminate All Mocks)
*Goal: Ensure every formula, join, and computed column evaluates real SQL against real data.*

- [ ] **Task 2.1: Dynamic Metric Vault Evaluation**
  - In `UniversalChartRenderer.tsx`, remove the hardcoded measure check:
    ```typescript
    // REMOVE THIS:
    if (assignedMeasure.id === 'm_completion_ratio') val = 74.2;
    ```
  - Feed `assignedMeasure.sqlExpression` directly into the DuckDB query compiler so custom user formulas (e.g. `SUM(revenue) / NULLIF(COUNT(order_id), 0)`) evaluate dynamically across all widgets.

- [ ] **Task 2.2: Automated Multi-Table Join Resolution**
  - Connect `useRelationshipStore` to `queryBuilder.ts`.
  - When a user links two tables in The Constellation visual ERD, the chart query builder automatically generates the required `LEFT JOIN` or `INNER JOIN` clauses when querying columns across multiple tables.

- [ ] **Task 2.3: Real Computed Column DDL in The Forge**
  - In `catalogStore.ts`, replace the hardcoded `42.0` placeholder in `createComputedColumn`.
  - Execute real DuckDB SQL:
    ```sql
    ALTER TABLE "<table_name>" ADD COLUMN "<col_name>" AS (<sql_expression>);
    ```
  - Re-profile the table's statistics and update the grid automatically.

---

### Phase 3: Real Export & Report Deliverables
*Goal: Allow users to export polished executive reports and extract tabular data.*

- [x] **Task 3.1: Executive Presentation Export (PDF & High-Res PNG)**
  - Wired the "Export" button in `WindowHeader.tsx` to `ExportReportModal`.
  - Implemented multi-page executive PDF generation with branded header, timestamps, and active filter context.
  - Added High-Res PNG rasterizer with 1x, 2x Retina, and 3x Ultra Print (300 DPI) resolutions.

- [x] **Task 3.2: Tabular Data Extraction (CSV & Excel)**
  - Built multi-sheet Excel export (`.xlsx`) directly extracting all active DuckDB tables.

---

### Phase 4: Desktop Packaging & Small-Business Ergonomics
*Goal: Ship standalone installers that work natively on Linux, macOS, and Windows.*

- [ ] **Task 4.1: Native System Dialogs**
  - Complete the Tauri bridge in `desktopBridge.ts` so `Open File`, `Save Project`, and `Export` invoke native OS file pickers rather than HTML `<input type="file">`.

- [ ] **Task 4.2: Production Build & Packaging**
  - Configure `src-tauri` bundle targets for Linux (`.deb`, `.AppImage`), Windows (`.msi`), and macOS (`.dmg`).
  - Verify zero console errors in production desktop mode.

- [ ] **Task 4.3: Real-World Stress Test**
  - Ingest a real 100,000+ row CSV and 50MB multi-sheet Excel file.
  - Verify query latency remains under 50ms and memory usage remains stable.

---

## 4. Morning Kickoff Checklist (Start Here Tomorrow)

When you return tomorrow, we will immediately execute **Phase 1, Task 1.1 & 1.2**:

1. **Step 1:** Download and bundle the local DuckDB WASM files into `apps/desktop/public/duckdb/` to cut off CDN dependence.
2. **Step 2:** Add local persistence to `catalogStore.ts` so tables uploaded into The Forge stay persisted across browser refreshes and window reloads.
3. **Step 3:** Test by dropping an Excel sheet, refreshing the window, and confirming it instantly restores ready for analysis.
