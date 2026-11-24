# Contributing to Parallax

Thank you for your interest in contributing to Parallax! This guide provides everything you need to know about setting up your development environment, running tests, understanding code conventions, and submitting pull requests.

---

## Prerequisites

Before starting, ensure you have the following installed on your development machine:

1. **Node.js**: v22 LTS or newer (`node -v`)
2. **pnpm**: v9 or v12 (`pnpm -v`)
3. **Rust Toolchain**: Stable 1.77+ with `cargo` (`rustc --version`)
4. **OS Dependencies** (Linux only):
   ```bash
   sudo apt-get update && sudo apt-get install -y \
     libwebkit2gtk-4.1-dev \
     build-essential \
     curl \
     wget \
     file \
     libxdo-dev \
     libssl-dev \
     libayatana-appindicator3-dev \
     librsvg2-dev \
     libfuse2
   ```

---

## Getting Started

### 1. Clone & Install Dependencies

```bash
git clone https://github.com/Sisstem88/Parallax.git
cd Parallax

# Install all workspace dependencies across the monorepo
pnpm install
```

### 2. Development Workflows

Parallax can be run in two modes:

#### A. Native Desktop App (Recommended)
Runs the full Tauri v2 desktop shell with the native 64-bit multi-threaded DuckDB Rust backend:
```bash
pnpm dev:desktop
# or
pnpm --filter parallax-desktop desktop
```

#### B. Browser / Web Preview Mode
Runs the React frontend via Vite in the browser using the local DuckDB-WASM engine:
```bash
pnpm dev
# Opens at http://localhost:5173
```

---

## Testing & Verification

Parallax maintains high reliability with a comprehensive automated test suite spanning the query compiler, SQL adapters, file ingestion pipelines, canvas calculations, and the MCP agent server.

Always ensure tests pass before submitting changes:

```bash
# Run all unit and integration test suites (Node native test runner)
pnpm test

# Typecheck and build the entire monorepo
pnpm build
```

---

## Repository Structure

```
parallax/
├── apps/
│   └── desktop/                 # Tauri v2 + React 18 desktop application
├── packages/
│   ├── query-client/            # In-process DuckDB engine, SQL synthesiser, and adapters
│   ├── core-canvas/             # Spatial canvas 8pt snapping solver and multi-select logic
│   └── mcp-server/              # Model Context Protocol bridge for AI agents
├── assets/                      # Brand assets, logos, and screenshots
├── docs/                        # Architecture, specifications, and roadmap
├── site/                        # Static landing & download page (GitHub Pages)
└── design/                      # Vector design drafts and branding concepts
```

---

## Coding Standards & Conventions

1. **Local-First & Air-Gapped**: Parallax must never make unprompted network calls, phone home, or transmit telemetry. All processing stays strictly local on the user's hardware.
2. **Type Safety**: All TypeScript code must pass `tsc --noEmit` with zero errors. Avoid `any` where structured types can be expressed.
3. **Design System**: Use Parallax theme CSS variables (`var(--plx-*)`, `var(--prism-*)`) so UI components adapt dynamically across all 17 dark-space colour themes.
4. **Resilient SQL**: Prefer standard ANSI DuckDB SQL. Always test with edge-case column names (spaces, special characters, mixed casing) using double-quoted identifiers `"${column}"`.

---

## Pull Request Guidelines

1. **Create a Topic Branch**:
   ```bash
   git checkout -b feature/your-feature-name
   # or
   git checkout -b fix/your-bug-fix
   ```
2. **Commit Conventions**: Use conventional commits:
   - `feat(scope): ...` for new features
   - `fix(scope): ...` for bug fixes
   - `refactor(scope): ...` for code cleanups
   - `test(scope): ...` for test additions
3. **Verify Locally**: Ensure `pnpm test` and `pnpm build` pass with zero failures before opening a pull request.
