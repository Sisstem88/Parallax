<div align="center">

<img src="assets/parallax_logo_mono.svg" alt="Parallax Logo" width="100" height="100" />

# Parallax

**A fast, private BI tool that runs locally on your desktop — offline and free.**

[Download](https://sisstem88.github.io/Parallax/) &middot; [Releases](https://github.com/Sisstem88/Parallax/releases) &middot; [Changelog](CHANGELOG.md) &middot; [Architecture](docs/ARCHITECTURE.md) &middot; [Contributing](CONTRIBUTING.md) &middot; [Security](SECURITY.md)

</div>

---

## Why Parallax?

Most BI tools require cloud accounts, expensive seats, servers, or complex formula languages just to explore a spreadsheet. **Parallax** runs 100% on your own computer with zero cloud setup and zero data leaving your machine.

* **Private by default**: Your files stay on your machine. No accounts, no servers, no telemetry.
* **Fast on large files**: Powered by an embedded DuckDB engine so filtering, grouping, and charts respond immediately — even on large CSV, Excel, or Parquet files.
* **Simple formulas**: Use plain SQL or one-click comparisons (Month-over-Month, Year-over-Year, running totals) instead of proprietary DAX syntax.
* **Share anywhere**: Export any dashboard as a single interactive `.html` file that anyone can open in their browser with no backend required, or export to PDF, PNG, and Excel.

---

## What's Inside

Parallax is organised into four workspaces:

1. **The Forge (Import & Clean Data)**
   Drop in CSV, Excel (`.xlsx`, `.xls`), Parquet, JSON, SQLite, or `.apogee` files. Inspect column types, distribution histograms, and nulls, create calculated columns, or split wide spreadsheets into linked tables.

2. **The Constellation (Connect Tables)**
   A visual diagram showing how your tables relate. Automatically detects matching ID columns or lets you drag connections between tables to set up `LEFT` or `INNER` joins.

3. **The Lens (Build Dashboards)**
   A freeform drag-and-drop canvas with alignment guides, multi-page tabs, cross-filtering across charts, pivot tables, date range sliders, category filters, KPI cards, bar/line/area/doughnut charts, and data grids.

4. **The Studio (Presentations & Branding)**
   Turn your dashboards into polished, shareable reports. Add narrative text boxes, callout cards, and section dividers, customise logos, colour palettes, and footer disclaimers with the Brand Kit, and export branded PDF, PNG, Excel, or interactive HTML reports.

---

## Export & Sharing

| Format | Use Case |
| :--- | :--- |
| **Interactive HTML (`.html`)** | Self-contained web dashboard with embedded data and working filters. Opens offline in any browser. |
| **Project File (`.plx`)** | Saves your data, table joins, measures, layout, and theme into one portable file (`Ctrl+S` / `Cmd+S`). |
| **PDF & High-Res PNG** | Clean exports for reports and slide decks (1x, 2x, 3x resolution). |
| **Excel (`.xlsx`)** | Exports loaded tables into separate worksheets. |

---

## Download & Install

Pre-built installers for **macOS** (`.dmg`), **Windows** (`.exe` / `.msi`), and **Linux** (`.deb` / `.AppImage`) are available on the [Download Page](https://sisstem88.github.io/Parallax/) and [GitHub Releases](https://github.com/Sisstem88/Parallax/releases).

---

## Build From Source

### Requirements
* **Node.js** 22+ and **pnpm** (`npm install -g pnpm`)
* **Rust** 1.88+ (`rustup default stable`)

### Setup & Run

```bash
git clone https://github.com/Sisstem88/Parallax.git
cd Parallax
pnpm install

# Launch the native desktop app (Tauri + Rust DuckDB)
pnpm --filter parallax-desktop desktop

# Or run the browser preview (DuckDB-WASM)
pnpm dev
```

### Tests & Build

```bash
# Run all test suites
pnpm test

# Typecheck and build
pnpm build
```

---

## More Documentation

* [Architecture Overview](docs/ARCHITECTURE.md)
* [Contributing Guide](CONTRIBUTING.md)

---

## Licence

Released under the [GNU General Public License v3.0](LICENSE).
