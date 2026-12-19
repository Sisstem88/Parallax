import type { CanvasPage, BrandKitConfig } from '../components/canvas/canvasTypes.ts';
import type { TableSummary } from '../store/catalogStore.ts';
import { isColorDark } from '../store/brandKitStore.ts';
import { ParallaxEngine, quoteIdent } from '../../../../packages/query-client/src/index.ts';

export interface StandaloneExportOptions {
  projectName: string;
  dashboardTitle?: string;
  subtitle?: string;
  pages: CanvasPage[];
  tables: TableSummary[];
  preloadedData?: Record<string, any[]>;
  themeMode?: 'dark' | 'light';
  includeHeader?: boolean;
  brandKit?: BrandKitConfig;
}

/**
 * Spatially clusters and sorts widgets by visual reading order:
 * Top-to-bottom (Y rows) and Left-to-right (X columns).
 */
export function sortWidgetsSpatially<T extends { x?: number; y?: number; width?: number; height?: number }>(
  widgets: T[]
): T[] {
  if (!widgets || widgets.length <= 1) return widgets ? [...widgets] : [];

  const list = [...widgets].sort((a, b) => (a.y ?? 0) - (b.y ?? 0));
  const rows: { y: number; height: number; items: T[] }[] = [];

  for (const item of list) {
    const iy = item.y ?? 0;
    const ih = item.height ?? 200;
    const ix = item.x ?? 0;
    const iw = item.width ?? 400;

    let matchedRow: { y: number; height: number; items: T[] } | null = null;
    let minDistance = Infinity;

    for (const r of rows) {
      const overlap = Math.min(iy + ih, r.y + r.height) - Math.max(iy, r.y);
      const minH = Math.min(ih, r.height);
      const yDiff = Math.abs(iy - r.y);

      // Check if this item horizontally overlaps heavily with an existing item in the row (indicating vertical stacking)
      const hasHorizConflict = r.items.some((existing) => {
        const ex = existing.x ?? 0;
        const ew = existing.width ?? 400;
        const overlapX = Math.min(ix + iw, ex + ew) - Math.max(ix, ex);
        return overlapX > 0.4 * Math.min(iw, ew);
      });

      if (!hasHorizConflict && (overlap > minH * 0.3 || yDiff < 75)) {
        if (yDiff < minDistance) {
          minDistance = yDiff;
          matchedRow = r;
        }
      }
    }

    if (matchedRow) {
      matchedRow.items.push(item);
      const minY = Math.min(matchedRow.y, iy);
      const maxY = Math.max(matchedRow.y + matchedRow.height, iy + ih);
      matchedRow.y = minY;
      matchedRow.height = maxY - minY;
    } else {
      rows.push({
        y: iy,
        height: ih,
        items: [item],
      });
    }
  }

  rows.sort((a, b) => a.y - b.y);

  const result: T[] = [];
  for (const r of rows) {
    r.items.sort((a, b) => (a.x ?? 0) - (b.x ?? 0));
    result.push(...r.items);
  }

  return result;
}

/**
 * Generates a self-contained, 100% offline interactive HTML dashboard.
 * Contains embedded dataset, query evaluator, star-schema relational join resolver,
 * multi-page canvas, orbital radar, sparkline KPIs, and bi-directional cross-filtering.
 * Opens in any browser with zero servers and zero external network requests.
 */
export async function generateStandaloneHtml(options: StandaloneExportOptions): Promise<string> {
  const {
    projectName,
    dashboardTitle,
    subtitle,
    pages,
    tables,
    preloadedData,
    themeMode = 'dark',
    includeHeader = true,
    brandKit,
  } = options;

  const sanitizeCssColor = (val: string | undefined, fallback: string): string => {
    const raw = String(val || '').trim();
    if (!raw) return fallback;
    if (/^#([0-9a-fA-F]{3,4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/.test(raw)) return raw;
    if (/^(rgb|rgba|hsl|hsla)\(\s*[0-9.,%\s/+-]+\s*\)$/i.test(raw)) return raw;
    if (/^var\(--[a-zA-Z0-9_-]+\)$/.test(raw)) return raw;
    if (/^[a-zA-Z]{1,25}$/.test(raw)) return raw;
    return fallback;
  };

  const displayTitle = (brandKit?.reportTitle || dashboardTitle || projectName).replace(/_/g, ' ').trim() || 'Executive Analytics';
  const displaySubtitle = brandKit?.reportSubtitle || subtitle;
  const primaryColor = sanitizeCssColor(brandKit?.primaryColor || '#38bdf8', '#38bdf8');
  const secondaryColor = sanitizeCssColor(brandKit?.accentColor || '#818cf8', '#818cf8');
  const isLightMode = themeMode === 'light' || brandKit?.backgroundStyle === 'light';

  // Compute adaptive colour schemes for dark and light modes
  const darkBg = sanitizeCssColor(
    (brandKit?.customBgColor && isColorDark(brandKit.customBgColor))
      ? brandKit.customBgColor
      : (brandKit?.backgroundStyle === 'dark' ? '#12141a' : '#0b0c10'),
    '#0b0c10'
  );
  const darkCard = sanitizeCssColor(
    (brandKit?.cardBgColor && isColorDark(brandKit.cardBgColor))
      ? brandKit.cardBgColor
      : '#181b22',
    '#181b22'
  );
  const darkSurface = sanitizeCssColor(
    (brandKit?.cardBgColor && isColorDark(brandKit.cardBgColor))
      ? brandKit.cardBgColor
      : '#12141a',
    '#12141a'
  );
  const darkBorder = sanitizeCssColor(
    (brandKit?.cardBorderColor && isColorDark(brandKit.cardBorderColor))
      ? brandKit.cardBorderColor
      : 'rgba(255, 255, 255, 0.08)',
    'rgba(255, 255, 255, 0.08)'
  );

  const lightBg = sanitizeCssColor(
    (brandKit?.customBgColor && !isColorDark(brandKit.customBgColor))
      ? brandKit.customBgColor
      : '#f8fafc',
    '#f8fafc'
  );
  const lightCard = sanitizeCssColor(
    (brandKit?.cardBgColor && !isColorDark(brandKit.cardBgColor))
      ? brandKit.cardBgColor
      : '#ffffff',
    '#ffffff'
  );
  const lightSurface = '#ffffff';
  const lightBorder = sanitizeCssColor(
    (brandKit?.cardBorderColor && !isColorDark(brandKit.cardBorderColor))
      ? brandKit.cardBorderColor
      : '#e2e8f0',
    '#e2e8f0'
  );

  // Extract all table rows from DuckDB engine (or use preloaded data)
  const engine = ParallaxEngine.getInstance();
  const tablesData: Record<string, any[]> = preloadedData || {};

  if (!preloadedData) {
    for (const t of tables) {
      try {
        const res = await engine.rawQuery(`SELECT * FROM ${quoteIdent(t.name)};`);
        tablesData[t.name] = res.rows;
      } catch {
        tablesData[t.name] = t.previewRows || [];
      }
    }
  }

  const exportPayload = {
    projectName,
    dashboardTitle: displayTitle,
    subtitle: displaySubtitle || undefined,
    generatedAt: new Date().toISOString(),
    pages: pages.map((p) => ({
      ...p,
      widgets: sortWidgetsSpatially(p.widgets || []),
    })),
    tables: tables.map((t) => ({
      name: t.name,
      columns: t.columns,
      rowCount: tablesData[t.name]?.length || t.rowCount,
    })),
    data: tablesData,
    themeMode: isLightMode ? 'light' : 'dark',
    brandKit: brandKit || undefined,
  };

  const payloadJson = JSON.stringify(exportPayload)
    .replace(/</g, '\\u003c')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');

  return `<!DOCTYPE html>
<html lang="en" class="${isLightMode ? 'light' : 'dark'}">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${escapeHtml(displayTitle)}${displaySubtitle ? ' — ' + escapeHtml(displaySubtitle) : ''}</title>
  <style>
    :root {
      --bg: ${isLightMode ? lightBg : darkBg};
      --surface: ${isLightMode ? lightSurface : darkSurface};
      --card: ${isLightMode ? lightCard : darkCard};
      --card-hover: ${isLightMode ? '#f1f5f9' : '#1f232c'};
      --border: ${isLightMode ? lightBorder : darkBorder};
      --text: ${isLightMode ? '#0f172a' : '#f0f2f5'};
      --text-muted: ${isLightMode ? '#64748b' : '#8b949e'};
      --primary: ${primaryColor};
      --secondary: ${secondaryColor};
      --prism-primary: ${primaryColor};
      --prism-secondary: ${secondaryColor};
      --prism-tertiary: ${isLightMode ? '#9333ea' : '#c084fc'};
      --prism-warning: ${isLightMode ? '#d97706' : '#fbbf24'};
      --prism-success: ${isLightMode ? '#16a34a' : '#34d399'};
      --prism-danger: ${isLightMode ? '#dc2626' : '#f87171'};
      --primary-glow: ${primaryColor}26;
      --font: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
      --font-mono: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
    }

    html.light {
      --bg: ${lightBg};
      --surface: ${lightSurface};
      --card: ${lightCard};
      --card-hover: #f1f5f9;
      --border: ${lightBorder};
      --text: #0f172a;
      --text-muted: #64748b;
      --primary: ${primaryColor};
      --secondary: ${secondaryColor};
      --prism-primary: ${primaryColor};
      --prism-secondary: ${secondaryColor};
      --prism-tertiary: #9333ea;
      --prism-warning: #d97706;
      --prism-success: #16a34a;
      --prism-danger: #dc2626;
      --primary-glow: ${primaryColor}26;
    }

    html.dark {
      --bg: ${darkBg};
      --surface: ${darkSurface};
      --card: ${darkCard};
      --card-hover: #1f232c;
      --border: ${darkBorder};
      --text: #f0f2f5;
      --text-muted: #8b949e;
      --primary: ${primaryColor};
      --secondary: ${secondaryColor};
      --prism-primary: ${primaryColor};
      --prism-secondary: ${secondaryColor};
      --prism-tertiary: #c084fc;
      --prism-warning: #fbbf24;
      --prism-success: #34d399;
      --prism-danger: #f87171;
      --primary-glow: ${primaryColor}26;
    }

    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      background: var(--bg);
      color: var(--text);
      font-family: var(--font);
      min-height: 100vh;
      display: flex;
      flex-direction: column;
      overflow-x: hidden;
      -webkit-font-smoothing: antialiased;
    }

    /* Top App Header */
    header {
      background: var(--surface);
      border-bottom: 1px solid var(--border);
      padding: 0 24px;
      height: 56px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      position: sticky;
      top: 0;
      z-index: 50;
      backdrop-filter: blur(12px);
    }

    .brand {
      display: flex;
      align-items: center;
      gap: 12px;
    }

    .logo-badge {
      width: 32px;
      height: 32px;
      background: var(--card);
      border: 1px solid var(--border);
      border-radius: 8px;
      display: flex;
      align-items: center;
      justify-content: center;
      box-shadow: inset 0 1px 1px rgba(255, 255, 255, 0.05);
      flex-shrink: 0;
    }

    .title-group {
      display: flex;
      align-items: baseline;
      gap: 10px;
    }

    .dashboard-title {
      font-size: 16px;
      font-weight: 700;
      letter-spacing: -0.2px;
      color: var(--text);
      line-height: 1.2;
      margin: 0;
    }

    .dashboard-subtitle {
      font-size: 11px;
      font-family: var(--font-mono);
      color: var(--text-muted);
      letter-spacing: 0.5px;
      padding-left: 10px;
      border-left: 1px solid var(--border);
      line-height: 1;
    }

    .header-meta {
      font-size: 11px;
      font-family: var(--font-mono);
      color: var(--text-muted);
      display: flex;
      align-items: center;
      gap: 12px;
    }

    /* Active Filters Bar */
    .active-filters-bar {
      background: var(--surface);
      border-bottom: 1px solid var(--border);
      padding: 8px 32px;
      display: none;
      align-items: center;
      gap: 10px;
      flex-wrap: wrap;
      font-family: var(--font-mono);
      font-size: 11px;
    }

    .active-filters-bar.visible {
      display: flex;
    }

    .filter-label {
      color: var(--text-muted);
      font-size: 10px;
      text-transform: uppercase;
      letter-spacing: 0.6px;
      font-weight: 600;
    }

    .filter-pill {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 3px 8px;
      background: rgba(56, 189, 248, 0.12);
      border: 1px solid rgba(56, 189, 248, 0.35);
      color: var(--primary);
      border-radius: 6px;
      cursor: pointer;
      transition: all 0.15s ease;
    }

    .filter-pill:hover {
      background: rgba(248, 113, 113, 0.15);
      border-color: rgba(248, 113, 113, 0.4);
      color: var(--prism-danger);
    }

    .clear-all-btn {
      background: transparent;
      border: 1px solid var(--border);
      color: var(--text-muted);
      border-radius: 6px;
      padding: 3px 10px;
      cursor: pointer;
      font-size: 10px;
      font-family: var(--font-mono);
      transition: all 0.15s ease;
      margin-left: auto;
    }

    .clear-all-btn:hover {
      color: var(--text);
      border-color: var(--text-muted);
      background: var(--card);
    }

    /* Page Navigation Tabs */
    nav.tab-bar {
      background: var(--surface);
      border-bottom: 1px solid var(--border);
      padding: 0 32px;
      display: flex;
      gap: 4px;
      overflow-x: auto;
    }

    nav.tab-bar:empty {
      display: none;
    }

    .tab-btn {
      padding: 8px 16px;
      font-size: 12px;
      font-weight: 500;
      color: var(--text-muted);
      background: transparent;
      border: none;
      border-bottom: 2px solid transparent;
      cursor: pointer;
      display: flex;
      align-items: center;
      gap: 8px;
      transition: all 0.15s ease;
      white-space: nowrap;
    }

    .tab-btn:hover {
      color: var(--text);
    }

    .tab-btn.active {
      color: var(--primary);
      border-bottom-color: var(--primary);
      font-weight: 600;
    }

    .tab-badge {
      font-size: 10px;
      padding: 1px 6px;
      border-radius: 9999px;
      background: var(--border);
      color: var(--text-muted);
    }

    /* Canvas Grid Workspace */
    main.canvas {
      padding: 24px 32px 48px;
      max-width: 1560px;
      margin: 0 auto;
      width: 100%;
      display: grid;
      grid-template-columns: repeat(12, 1fr);
      gap: 20px;
      align-content: start;
      align-items: start;
      position: relative;
    }

    /* Widget Containers */
    .widget-card {
      background: var(--card);
      border: 1px solid var(--border);
      border-radius: 14px;
      padding: 18px 20px;
      display: flex;
      flex-direction: column;
      position: relative;
      box-shadow: 0 4px 16px rgba(0, 0, 0, 0.25);
      transition: border-color 0.15s ease, box-shadow 0.15s ease;
      box-sizing: border-box;
      overflow: hidden;
    }

    html.light .widget-card {
      box-shadow: 0 1px 3px rgba(0, 0, 0, 0.05), 0 1px 2px rgba(0, 0, 0, 0.03);
    }

    .widget-card:hover {
      border-color: rgba(56, 189, 248, 0.3);
      box-shadow: 0 8px 24px rgba(0, 0, 0, 0.35);
    }

    .widget-header {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      margin-bottom: 12px;
      flex-shrink: 0;
    }

    .widget-title-wrap {
      display: flex;
      align-items: center;
      gap: 8px;
      min-width: 0;
    }

    .widget-drag-dots {
      color: var(--border);
      font-size: 14px;
      line-height: 1;
      letter-spacing: -2px;
      opacity: 0.6;
      user-select: none;
    }

    .widget-title {
      font-size: 13px;
      font-weight: 600;
      color: var(--text);
      letter-spacing: 0.2px;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }

    .widget-badge {
      font-size: 9px;
      font-family: var(--font-mono);
      font-weight: 700;
      letter-spacing: 0.5px;
      padding: 2px 7px;
      border-radius: 4px;
      text-transform: uppercase;
      border: 1px solid currentColor;
      flex-shrink: 0;
    }

    .widget-sub {
      font-size: 11px;
      color: var(--text-muted);
      font-family: var(--font-mono);
      margin-top: 3px;
    }

    .widget-body {
      flex: 1;
      display: flex;
      flex-direction: column;
      position: relative;
      min-height: 0;
      overflow: hidden;
    }

    /* KPI Card */
    .kpi-container {
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      height: 100%;
      position: relative;
    }

    .kpi-meta {
      z-index: 2;
    }

    .kpi-value {
      font-size: 38px;
      font-weight: 800;
      color: var(--text);
      letter-spacing: -1.2px;
      line-height: 1.1;
      font-feature-settings: "tnum";
    }

    .kpi-label {
      font-size: 11px;
      color: var(--text-muted);
      text-transform: uppercase;
      letter-spacing: 0.8px;
      margin-top: 4px;
      font-family: var(--font-mono);
      font-weight: 600;
    }

    .kpi-sparkline {
      position: absolute;
      bottom: -6px;
      left: -20px;
      right: -20px;
      height: 60px;
      pointer-events: none;
      z-index: 1;
    }

    /* Charts */
    svg.chart {
      width: 100%;
      height: 100%;
      overflow: visible;
    }

    .axis-line {
      stroke: var(--border);
      stroke-width: 1;
    }

    .axis-text {
      fill: var(--text-muted);
      font-size: 10px;
      font-family: var(--font-mono);
    }

    .chart-bar {
      fill: var(--primary);
      opacity: 0.85;
      rx: 4px;
      cursor: pointer;
      transition: opacity 0.15s ease, fill 0.15s ease, filter 0.15s ease;
    }

    .chart-bar:hover {
      opacity: 1;
      fill: #7dd3fc;
    }

    .chart-bar.selected {
      opacity: 1;
      fill: #38bdf8;
      filter: drop-shadow(0 0 8px rgba(56, 189, 248, 0.7));
    }

    .chart-bar.dimmed {
      opacity: 0.3;
    }

    .chart-line {
      fill: none;
      stroke: var(--primary);
      stroke-width: 2.5;
      stroke-linecap: round;
      stroke-linejoin: round;
    }

    .chart-area {
      fill: url(#area-grad);
      opacity: 0.25;
    }

    /* Donut / Pie Chart Styles (Lens Authentic 60/40 Split) */
    .donut-widget-layout {
      height: 100%;
      width: 100%;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 16px;
      padding: 4px 0;
      overflow: hidden;
    }

    .donut-svg-wrap {
      width: 55%;
      height: 100%;
      display: flex;
      align-items: center;
      justify-content: center;
      position: relative;
      min-width: 0;
    }

    .donut-svg {
      width: 100%;
      height: 100%;
      max-height: 220px;
      aspect-ratio: 1;
      overflow: visible;
    }

    .donut-center-val {
      fill: var(--text);
      font-size: 16px;
      font-weight: 800;
      font-family: var(--font-mono);
      letter-spacing: -0.5px;
    }

    .donut-center-sub {
      fill: var(--text-muted);
      font-size: 9px;
      font-family: var(--font-mono);
      text-transform: uppercase;
      letter-spacing: 0.6px;
    }

    .donut-legend-wrap {
      width: 45%;
      height: 100%;
      display: flex;
      flex-direction: column;
      justify-content: center;
      overflow: hidden;
    }

    .donut-legend-list {
      display: flex;
      flex-direction: column;
      gap: 5px;
      max-height: 200px;
      overflow-y: auto;
      padding-right: 4px;
    }

    .donut-legend-item {
      display: flex;
      align-items: center;
      gap: 8px;
      padding: 3px 8px;
      border-radius: 6px;
      font-size: 11px;
      font-family: var(--font-mono);
      color: var(--text-muted);
      cursor: pointer;
      transition: all 0.15s ease;
      user-select: none;
    }

    .donut-legend-item:hover {
      background: rgba(255, 255, 255, 0.05);
      color: var(--text);
    }

    .donut-legend-item.selected {
      background: rgba(56, 189, 248, 0.15);
      color: var(--primary);
      font-weight: 700;
    }

    .donut-legend-dot {
      width: 8px;
      height: 8px;
      border-radius: 50%;
      flex-shrink: 0;
    }

    .donut-legend-label {
      flex: 1;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }

    .donut-legend-percent {
      font-size: 10px;
      opacity: 0.75;
      flex-shrink: 0;
      font-family: var(--font-mono);
    }

    /* Orbital Radar Widget Styles */
    .radar-wrapper {
      height: 100%;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
    }

    .radar-top-meta {
      display: flex;
      align-items: center;
      justify-content: space-between;
      margin-bottom: 6px;
      font-size: 11px;
      font-family: var(--font-mono);
    }

    .radar-sweep-toggle {
      padding: 2px 7px;
      border-radius: 4px;
      font-size: 10px;
      font-family: var(--font-mono);
      cursor: pointer;
      border: 1px solid var(--border);
      background: var(--surface);
      color: var(--text-muted);
      transition: all 0.15s ease;
    }

    .radar-sweep-toggle.active {
      border-color: rgba(129, 140, 248, 0.5);
      color: var(--secondary);
      background: rgba(129, 140, 248, 0.12);
    }

    .radar-pills {
      display: flex;
      justify-content: center;
      gap: 6px;
      margin-bottom: 8px;
    }

    .radar-pill {
      padding: 3px 9px;
      border-radius: 9999px;
      font-size: 10px;
      font-family: var(--font-mono);
      border: 1px solid var(--border);
      background: var(--surface);
      color: var(--text-muted);
      cursor: pointer;
      display: flex;
      align-items: center;
      gap: 5px;
      transition: all 0.15s ease;
    }

    .radar-pill:hover {
      border-color: var(--primary);
      color: var(--text);
    }

    .radar-pill.selected {
      background: rgba(251, 191, 36, 0.2);
      color: var(--prism-warning);
      border-color: var(--prism-warning);
      box-shadow: 0 0 8px rgba(251, 191, 36, 0.35);
      font-weight: 700;
    }

    .radar-canvas-wrap {
      flex: 1;
      display: flex;
      align-items: center;
      justify-content: center;
      min-height: 180px;
      position: relative;
    }

    .radar-svg {
      width: 100%;
      height: 100%;
      max-height: 240px;
    }

    .radar-ring {
      fill: none;
      transition: stroke 0.2s ease, stroke-width 0.2s ease;
      cursor: pointer;
    }

    .radar-ring:hover {
      stroke: var(--prism-warning) !important;
    }

    .radar-footer {
      display: flex;
      align-items: center;
      justify-content: space-between;
      font-size: 10px;
      font-family: var(--font-mono);
      color: var(--text-muted);
      border-top: 1px solid rgba(255, 255, 255, 0.05);
      padding-top: 6px;
      margin-top: 4px;
    }

    /* Data Table Widget Styles */
    .table-wrapper {
      height: 100%;
      display: flex;
      flex-direction: column;
      gap: 8px;
    }

    .table-toolbar {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      flex-shrink: 0;
    }

    .table-search-input {
      padding: 4px 10px;
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: 6px;
      font-size: 11px;
      color: var(--text);
      font-family: var(--font-mono);
      outline: none;
      width: 200px;
      transition: border-color 0.15s ease;
    }

    .table-search-input:focus {
      border-color: var(--primary);
    }

    .table-meta-tag {
      font-size: 10px;
      font-family: var(--font-mono);
      color: var(--text-muted);
    }

    .table-scroll-container {
      flex: 1;
      overflow: auto;
      border: 1px solid var(--border);
      border-radius: 8px;
      background: var(--surface);
    }

    table.data-table {
      width: 100%;
      border-collapse: collapse;
      font-size: 11px;
      font-family: var(--font-mono);
      text-align: left;
    }

    table.data-table th {
      background: var(--surface);
      color: var(--text-muted);
      font-weight: 600;
      padding: 8px 12px;
      border-bottom: 1px solid var(--border);
      position: sticky;
      top: 0;
      z-index: 5;
      cursor: pointer;
      user-select: none;
      white-space: nowrap;
    }

    table.data-table th:hover {
      color: var(--text);
    }

    table.data-table td {
      padding: 7px 12px;
      border-bottom: 1px solid var(--border);
      color: var(--text);
      white-space: nowrap;
    }

    table.data-table tr:hover td {
      background: rgba(56, 189, 248, 0.06);
    }

    table.data-table tr.selected td {
      background: rgba(56, 189, 248, 0.15);
    }

    .status-tag {
      padding: 2px 6px;
      border-radius: 4px;
      font-size: 9px;
      font-weight: 700;
      text-transform: uppercase;
      border: 1px solid currentColor;
      display: inline-block;
    }

    .status-DONE {
      color: var(--prism-success);
      background: rgba(52, 211, 153, 0.12);
      border-color: rgba(52, 211, 153, 0.3);
    }

    .status-IN_FLIGHT {
      color: var(--prism-primary);
      background: rgba(56, 189, 248, 0.12);
      border-color: rgba(56, 189, 248, 0.3);
    }

    .status-BLOCKED {
      color: var(--prism-danger);
      background: rgba(248, 113, 113, 0.12);
      border-color: rgba(248, 113, 113, 0.3);
    }

    .status-REVIEW {
      color: var(--prism-warning);
      background: rgba(251, 191, 36, 0.12);
      border-color: rgba(251, 191, 36, 0.3);
    }

    .status-BACKLOG {
      color: var(--text-muted);
      background: rgba(139, 148, 158, 0.12);
      border-color: rgba(139, 148, 158, 0.3);
    }

    .table-pagination {
      display: flex;
      align-items: center;
      justify-content: space-between;
      font-size: 10px;
      font-family: var(--font-mono);
      color: var(--text-muted);
      padding-top: 4px;
    }

    .page-btn {
      padding: 2px 8px;
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: 4px;
      color: var(--text);
      cursor: pointer;
    }

    .page-btn:disabled {
      opacity: 0.4;
      cursor: not-allowed;
    }

    /* Tooltip */
    #chart-tooltip {
      position: fixed;
      display: none;
      background: var(--surface);
      border: 1px solid var(--border);
      color: var(--text);
      padding: 6px 10px;
      border-radius: 6px;
      font-size: 11px;
      font-family: var(--font-mono);
      pointer-events: none;
      z-index: 100;
      box-shadow: 0 4px 14px rgba(0, 0, 0, 0.4);
      white-space: nowrap;
    }

    /* Living Scenario & Toolbar Styles */
    .header-action-btn {
      background: var(--card);
      border: 1px solid var(--border);
      color: var(--text);
      border-radius: 8px;
      padding: 5px 12px;
      font-size: 11px;
      font-weight: 500;
      font-family: var(--font-mono);
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      gap: 6px;
      transition: all 0.15s ease;
    }
    .header-action-btn:hover {
      background: var(--card-hover);
      border-color: var(--primary);
      color: var(--primary);
      box-shadow: 0 0 10px var(--primary-glow);
    }

    .scenario-banner {
      background: rgba(56, 189, 248, 0.1);
      border-bottom: 1px solid rgba(56, 189, 248, 0.3);
      padding: 8px 32px;
      display: flex;
      align-items: center;
      gap: 12px;
      font-family: var(--font-mono);
      font-size: 11px;
    }
    .scenario-tag {
      background: var(--primary);
      color: var(--bg);
      font-weight: 700;
      padding: 2px 7px;
      border-radius: 4px;
      font-size: 9px;
      letter-spacing: 0.6px;
    }
    .scenario-toggle-btn {
      background: var(--card);
      border: 1px solid var(--border);
      color: var(--primary);
      border-radius: 6px;
      padding: 3px 10px;
      cursor: pointer;
      font-size: 10px;
      font-family: var(--font-mono);
      transition: all 0.15s ease;
    }
    .scenario-toggle-btn:hover {
      background: var(--card-hover);
      border-color: var(--primary);
    }
    .scenario-revert-btn {
      background: transparent;
      border: 1px solid rgba(248, 113, 113, 0.4);
      color: var(--prism-danger);
      border-radius: 6px;
      padding: 3px 10px;
      cursor: pointer;
      font-size: 10px;
      font-family: var(--font-mono);
      margin-left: auto;
      transition: all 0.15s ease;
    }
    .scenario-revert-btn:hover {
      background: rgba(248, 113, 113, 0.2);
    }

    .drag-drop-overlay {
      position: fixed;
      inset: 0;
      background: rgba(11, 15, 25, 0.9);
      backdrop-filter: blur(8px);
      z-index: 9999;
      display: none;
      align-items: center;
      justify-content: center;
      border: 3px dashed var(--primary);
      margin: 12px;
      border-radius: 16px;
      pointer-events: none;
      transition: all 0.2s ease;
    }
    .drag-drop-overlay.active {
      display: flex;
    }
    .drag-drop-box {
      text-align: center;
      color: var(--text);
    }
    .drag-icon {
      font-size: 48px;
      margin-bottom: 8px;
    }
    .drag-drop-box h3 {
      font-size: 20px;
      color: var(--primary);
      margin: 0 0 6px 0;
      font-family: var(--font);
    }
    .drag-drop-box p {
      color: var(--text-muted);
      font-size: 12px;
      font-family: var(--font-mono);
      margin: 0;
    }

    .scenario-modal-backdrop {
      position: fixed;
      inset: 0;
      background: rgba(0, 0, 0, 0.75);
      backdrop-filter: blur(6px);
      z-index: 10000;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 20px;
    }
    .scenario-modal {
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: 14px;
      width: 100%;
      max-width: 520px;
      padding: 24px;
      box-shadow: 0 24px 48px rgba(0,0,0,0.6);
      color: var(--text);
      display: flex;
      flex-direction: column;
      gap: 14px;
    }
    .scenario-modal-title {
      font-size: 16px;
      font-weight: 700;
      display: flex;
      align-items: center;
      gap: 8px;
      color: var(--primary);
    }
    .scenario-meta-box {
      background: var(--card);
      border: 1px solid var(--border);
      border-radius: 8px;
      padding: 12px;
      font-family: var(--font-mono);
      font-size: 11px;
      display: flex;
      flex-direction: column;
      gap: 4px;
    }
    .scenario-options {
      display: flex;
      flex-direction: column;
      gap: 8px;
    }
    .scenario-option-btn {
      background: var(--card);
      border: 1px solid var(--border);
      border-radius: 8px;
      padding: 10px 14px;
      text-align: left;
      cursor: pointer;
      transition: all 0.15s ease;
    }
    .scenario-option-btn:hover {
      background: var(--card-hover);
      border-color: var(--primary);
      transform: translateY(-1px);
    }
    .scenario-option-title {
      font-weight: 600;
      font-size: 12px;
      color: var(--text);
      margin-bottom: 2px;
    }
    .scenario-option-desc {
      font-size: 10px;
      font-family: var(--font-mono);
      color: var(--text-muted);
    }

    /* Slicers CSS */
    .slicer-category-container, .slicer-date-container {
      display: flex;
      flex-direction: column;
      gap: 8px;
      height: 100%;
    }
    .slicer-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      font-family: var(--font-mono);
      font-size: 10px;
      font-weight: 600;
      color: var(--text-muted);
    }
    .slicer-clear-btn {
      background: transparent;
      border: none;
      color: var(--primary);
      cursor: pointer;
      font-size: 10px;
    }
    .slicer-pills-list {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
      overflow-y: auto;
      max-height: 180px;
    }
    .slicer-pill {
      background: var(--card);
      border: 1px solid var(--border);
      color: var(--text-muted);
      border-radius: 6px;
      padding: 4px 8px;
      font-size: 11px;
      font-family: var(--font-mono);
      cursor: pointer;
      display: flex;
      align-items: center;
      gap: 6px;
      transition: all 0.15s ease;
    }
    .slicer-pill:hover {
      border-color: var(--primary);
      color: var(--text);
    }
    .slicer-pill.active {
      background: rgba(56, 189, 248, 0.15);
      border-color: var(--primary);
      color: var(--primary);
      font-weight: 600;
    }
    .slicer-pill-count {
      font-size: 9px;
      opacity: 0.7;
    }
    .slicer-date-inputs {
      display: flex;
      gap: 8px;
    }
    .date-input-group {
      flex: 1;
      display: flex;
      flex-direction: column;
      gap: 3px;
      font-family: var(--font-mono);
      font-size: 9px;
      color: var(--text-muted);
    }
    .date-input-group input {
      background: var(--card);
      border: 1px solid var(--border);
      border-radius: 6px;
      color: var(--text);
      padding: 4px 6px;
      font-size: 11px;
      font-family: var(--font-mono);
    }
    .date-quick-chips {
      display: flex;
      gap: 6px;
      margin-top: 4px;
    }
    .date-chip {
      background: var(--card);
      border: 1px solid var(--border);
      border-radius: 4px;
      padding: 3px 8px;
      font-size: 10px;
      font-family: var(--font-mono);
      color: var(--text-muted);
      cursor: pointer;
    }
    .date-chip:hover {
      border-color: var(--primary);
      color: var(--primary);
    }

    /* Pivot Table CSS */
    .pivot-wrapper {
      width: 100%;
      height: 100%;
      overflow: auto;
      font-family: var(--font-mono);
      font-size: 11px;
    }
    .pivot-table {
      width: 100%;
      border-collapse: collapse;
      text-align: right;
    }
    .pivot-corner {
      text-align: left;
      background: var(--surface);
      position: sticky;
      left: 0;
      top: 0;
      z-index: 3;
      padding: 8px 12px;
      border-bottom: 1px solid var(--border);
      border-right: 1px solid var(--border);
      color: var(--text-muted);
      font-size: 10px;
      font-weight: 700;
    }
    .pivot-col-header {
      background: var(--surface);
      position: sticky;
      top: 0;
      z-index: 2;
      padding: 8px 12px;
      border-bottom: 1px solid var(--border);
      color: var(--text-muted);
      font-size: 10px;
      font-weight: 700;
      text-transform: uppercase;
    }
    .pivot-row-header {
      text-align: left;
      background: var(--surface);
      position: sticky;
      left: 0;
      z-index: 1;
      padding: 6px 12px;
      border-bottom: 1px solid var(--border);
      border-right: 1px solid var(--border);
      color: var(--text);
      font-weight: 600;
      white-space: nowrap;
    }
    .pivot-cell {
      padding: 6px 12px;
      border-bottom: 1px solid var(--border);
      color: var(--text);
      transition: background 0.15s ease;
    }
    .pivot-total {
      font-weight: 700;
      color: var(--primary);
      background: rgba(56, 189, 248, 0.05);
    }
    .param-slider-wrap {
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      height: 100%;
      padding: 10px 4px;
      gap: 12px;
      font-family: var(--font-mono);
    }
    .param-slider-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      font-size: 11px;
      color: var(--text-muted);
    }
    .param-badge {
      padding: 2px 6px;
      border-radius: 4px;
      background: rgba(129, 140, 248, 0.12);
      border: 1px solid rgba(129, 140, 248, 0.3);
      color: var(--secondary);
      font-size: 9px;
    }
    .param-hero-val {
      font-size: 26px;
      font-weight: 700;
      color: var(--primary);
      text-align: center;
      text-shadow: 0 0 16px rgba(56, 189, 248, 0.3);
    }
    .param-hero-sub {
      font-size: 10px;
      color: var(--text-muted);
      text-align: center;
      margin-top: 2px;
    }
    .param-range-input {
      width: 100%;
      height: 6px;
      border-radius: 4px;
      appearance: none;
      background: var(--border);
      outline: none;
      accent-color: var(--primary);
      cursor: pointer;
    }
    .param-ticks {
      display: flex;
      align-items: center;
      justify-content: space-between;
      font-size: 10px;
      color: var(--text-muted);
    }
    .param-preset-btn {
      background: var(--surface);
      border: 1px solid var(--border);
      color: var(--text-muted);
      border-radius: 4px;
      padding: 2px 6px;
      font-size: 9px;
      cursor: pointer;
    }
    .param-preset-btn:hover {
      border-color: var(--primary);
      color: var(--text);
    }

    .client-brand-pill {
      font-size: 10px;
      font-family: var(--font-mono);
      padding: 2px 8px;
      border-radius: 9999px;
      background: var(--primary-glow);
      border: 1px solid var(--primary);
      color: var(--primary);
      font-weight: 600;
      letter-spacing: 0.5px;
    }

    /* Editorial & Annotation Widgets */
    .widget-card.type-annotation_divider {
      background: transparent !important;
      border: none !important;
      box-shadow: none !important;
      padding: 0 !important;
      display: flex !important;
      flex-direction: column !important;
      justify-content: center !important;
    }
    .widget-card.type-annotation_divider .widget-header,
    .widget-card.type-annotation_callout .widget-header,
    .widget-card.type-annotation_text .widget-header {
      display: none !important;
    }
    .widget-card.type-annotation_divider .widget-body {
      width: 100%;
      height: 100%;
      display: flex !important;
      flex-direction: column !important;
      justify-content: center !important;
      padding: 0 !important;
    }
    .annotation-divider-wrap {
      width: 100%;
      height: 100%;
      display: flex;
      flex-direction: column;
      justify-content: center;
      padding: 4px 0;
      box-sizing: border-box;
    }
    .annotation-divider-header {
      display: flex;
      align-items: center;
      gap: 10px;
      margin-bottom: 5px;
    }
    .annotation-divider-icon-box {
      width: 24px;
      height: 24px;
      border-radius: 6px;
      background: rgba(56, 189, 248, 0.12);
      border: 1px solid rgba(56, 189, 248, 0.35);
      display: flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
      color: var(--primary);
    }
    .annotation-divider-icon {
      width: 13px;
      height: 13px;
      color: var(--primary);
    }
    .annotation-divider-text-group {
      display: flex;
      flex-direction: column;
      min-width: 0;
    }
    .annotation-divider-title {
      font-size: 14px;
      font-weight: 700;
      color: var(--text);
      letter-spacing: -0.2px;
      line-height: 1.25;
    }
    .annotation-divider-subtitle {
      font-size: 10.5px;
      font-family: var(--font-mono);
      color: var(--text-muted);
      margin-top: 1px;
      line-height: 1.3;
    }
    .annotation-divider-line {
      width: 100%;
      height: 2px;
      background: linear-gradient(90deg, var(--primary), var(--secondary), transparent);
      opacity: 0.85;
      border-radius: 9999px;
      margin-top: 3px;
    }

    .widget-card.type-annotation_callout {
      padding: 0 !important;
      border-radius: 12px;
      overflow: hidden;
      background: transparent !important;
      border: none !important;
      box-shadow: none !important;
    }
    .widget-card.type-annotation_callout .widget-body {
      width: 100%;
      height: 100%;
      padding: 0 !important;
      margin: 0 !important;
    }
    .callout-box {
      width: 100%;
      height: 100%;
      padding: 10px 14px;
      display: flex;
      flex-direction: column;
      justify-content: flex-start;
      gap: 5px;
      border-radius: 12px;
      box-sizing: border-box;
      border: 1px solid var(--border);
    }
    .callout-header {
      display: flex;
      align-items: center;
      gap: 7px;
      font-weight: 600;
      font-size: 12px;
      margin-bottom: 2px;
      flex-shrink: 0;
    }
    .callout-body {
      font-size: 11.5px;
      line-height: 1.45;
      color: var(--text);
      flex: 1;
      margin: 1px 0 3px;
      min-height: 0;
      word-break: break-word;
      overflow-wrap: break-word;
    }
    .callout-footer {
      font-size: 9px;
      font-family: var(--font-mono);
      color: var(--text-muted);
      margin-top: auto;
      padding-top: 3px;
      border-top: 1px solid var(--border);
      display: flex;
      justify-content: space-between;
      flex-shrink: 0;
    }

    .widget-card.type-annotation_text .widget-body {
      padding: 4px;
      font-size: 13px;
      line-height: 1.65;
      color: var(--text);
      overflow-y: auto;
      word-break: break-word;
      overflow-wrap: break-word;
    }
    .annotation-text-heading {
      font-size: 15px;
      font-weight: 700;
      color: var(--text);
      margin: 8px 0 4px 0;
    }
    .annotation-text-subheading {
      font-size: 13px;
      font-weight: 600;
      color: var(--primary);
      margin: 6px 0 2px 0;
    }
    .annotation-text-bullet {
      display: flex;
      align-items: flex-start;
      gap: 8px;
      margin: 3px 0;
    }
    .annotation-text-bullet-dot {
      color: var(--primary);
      font-weight: 700;
      margin-top: 1px;
    }

    /* Branded Report Footer */
    .report-footer {
      margin-top: auto;
      padding: 14px 32px;
      border-top: 1px solid var(--border);
      background: var(--surface);
      display: flex;
      align-items: center;
      justify-content: space-between;
      font-size: 11px;
      font-family: var(--font-mono);
      color: var(--text-muted);
    }
    .footer-brand {
      color: var(--primary);
      font-weight: 600;
      display: flex;
      align-items: center;
      gap: 4px;
    }
  </style>
</head>
<body>
  ${
    includeHeader
      ? `
  <header>
    <div class="brand">
      ${
        brandKit?.logoBase64
          ? `<div class="logo-badge" title="${escapeHtml(brandKit?.clientName || 'Corporate Logo')}" style="padding: 2px;">
              <img src="${escapeHtml(brandKit.logoBase64)}" alt="Logo" style="max-height: 28px; max-width: 100%; object-fit: contain;" />
            </div>`
          : `<div class="logo-badge" title="Parallax Analytics">
              <svg width="20" height="20" viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg" style="display: block; overflow: visible;">
                <defs>
                  <filter id="prism-core-glow" x="-20%" y="-20%" width="140%" height="140%">
                    <feGaussianBlur stdDeviation="2" result="blur" />
                    <feComposite in="SourceGraphic" in2="blur" operator="over" />
                  </filter>
                </defs>
                <polygon
                  points="32,7 57,50.4 7,50.4"
                  stroke="var(--prism-primary, #38bdf8)"
                  stroke-width="3.2"
                  stroke-linejoin="round"
                  opacity="0.45"
                />
                <polygon
                  points="32,16.5 49,45.8 15,45.8"
                  stroke="var(--prism-secondary, #818cf8)"
                  stroke-width="3.6"
                  stroke-linejoin="round"
                  opacity="0.85"
                  transform="rotate(14 32 35)"
                />
                <polygon
                  points="32,24.5 42,41.8 22,41.8"
                  stroke="var(--prism-primary, #38bdf8)"
                  stroke-width="4.2"
                  stroke-linejoin="round"
                  fill="var(--prism-primary, #38bdf8)"
                  fill-opacity="0.22"
                  transform="rotate(28 32 35)"
                  filter="url(#prism-core-glow)"
                />
                <circle cx="32" cy="35" r="3.2" fill="var(--prism-primary, #38bdf8)" />
              </svg>
            </div>`
      }
      <div class="title-group">
        <div style="display:flex; align-items:center; gap:8px;">
          <h1 class="dashboard-title">${escapeHtml(displayTitle)}</h1>
          ${brandKit?.clientName ? `<span class="client-brand-pill">${escapeHtml(brandKit.clientName)}</span>` : ''}
        </div>
        ${displaySubtitle ? `<span class="dashboard-subtitle">${escapeHtml(displaySubtitle)}</span>` : ''}
      </div>
    </div>
    <div class="header-meta">
      <button class="header-action-btn" data-action="trigger-scenario-input" title="Upload or drop CSV to compare scenarios">📥 Drop / Upload CSV</button>
      <input type="file" id="scenario-file-input" accept=".csv" style="display:none;" />
      <button class="header-action-btn" data-action="toggle-theme" title="Toggle Dark/Light Mode" id="theme-toggle-btn">☀️ / 🌙</button>
      <span>${escapeHtml(new Date().toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' }))}</span>
    </div>
  </header>
  `
      : ''
  }

  <!-- Living Scenario Banner -->
  <div class="scenario-banner" id="scenario-banner" style="display:none;">
    <span class="scenario-tag">SCENARIO ACTIVE</span>
    <span id="scenario-filename" style="font-weight:600; color:var(--text);"></span>
    <span id="scenario-details" style="color:var(--text-muted);"></span>
    <button class="scenario-toggle-btn" id="scenario-toggle-btn" data-action="toggle-scenario-view" style="display:none;">👁️ View Baseline</button>
    <button class="scenario-revert-btn" data-action="revert-baseline">✕ Revert to Baseline</button>
  </div>

  <div class="active-filters-bar" id="active-filters-bar">
    <span class="filter-label">Active Filters:</span>
    <div id="filter-pills-wrap" style="display:flex; align-items:center; gap:8px; flex-wrap:wrap;"></div>
    <button class="clear-all-btn" data-action="clear-all-filters">Clear All Filters</button>
  </div>

  <nav class="tab-bar" id="tab-bar"></nav>
  <main class="canvas" id="canvas-container"></main>
  <footer class="report-footer">
    <div class="footer-disclaimer">${escapeHtml(brandKit?.footerDisclaimer || 'Confidential & Proprietary • Parallax Analytics Platform')}</div>
    <div style="display:flex; align-items:center; gap:16px;">
      <span>Generated ${escapeHtml(new Date().toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' }))}</span>
      ${brandKit?.showParallaxBadge !== false ? '<span class="footer-brand">⚡ Powered by Parallax</span>' : ''}
    </div>
  </footer>
  <div id="chart-tooltip"></div>

  <!-- Drag & Drop Fullscreen Overlay -->
  <div id="drag-drop-overlay" class="drag-drop-overlay">
    <div class="drag-drop-box">
      <div class="drag-icon">📥</div>
      <h3>Drop CSV to Load Scenario</h3>
      <p>Instantly recalculate and compare this report with new data offline</p>
    </div>
  </div>
  <div id="scenario-modal-container"></div>

  <script>
    // Embedded Self-Contained Project Payload
    window.__PARALLAX_DATA__ = ${payloadJson};

    // Immutably preserve baseline data for instant offline scenario comparisons & reverts
    window.__PARALLAX_BASELINE_DATA__ = JSON.parse(JSON.stringify(window.__PARALLAX_DATA__.data));
    let activeScenarioName = null;
    let isShowingScenario = false;
    let scenarioTableData = null;
    let scenarioTargetTable = null;

    // Global Interactive State
    let activePageId = window.__PARALLAX_DATA__.pages[0]?.id || 'page-1';
    const activeFilters = {};
    const activeParameters = {};
    let tableSearchQuery = '';
    let tableSortCol = '';
    let tableSortAsc = true;
    let tablePageIndex = 0;
    const tablePageSize = 25;
    let radarSweepActive = true;

    function sanitizeExportCssColor(val, fallback) {
      const raw = String(val || '').trim();
      if (!raw) return fallback;
      if (/^#([0-9a-fA-F]{3,4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/.test(raw)) return raw;
      if (/^(rgb|rgba|hsl|hsla)\\(\\s*[0-9.,%\\s/+-]+\\s*\\)$/i.test(raw)) return raw;
      if (/^var\\(--[a-zA-Z0-9_-]+\\)$/.test(raw)) return raw;
      if (/^[a-zA-Z]{1,25}$/.test(raw)) return raw;
      return fallback;
    }

    function init() {
      setupDragDrop();
      setupDelegatedEventHandlers();
      renderTabs();
      renderActivePage();
      updateActiveFiltersBanner();
    }

    function setupDelegatedEventHandlers() {
      const fileInput = document.getElementById('scenario-file-input');
      if (fileInput) {
        fileInput.addEventListener('change', handleScenarioFileSelect);
      }

      document.addEventListener('click', (e) => {
        const targetEl = e.target && e.target.closest ? e.target.closest('[data-action]') : null;
        if (!targetEl) return;

        // Ignore backdrop click when clicking inside modal dialog content
        if (targetEl.getAttribute('data-action') === 'close-scenario-modal' && e.target !== targetEl && targetEl.classList.contains('scenario-modal-backdrop')) {
          return;
        }

        const action = targetEl.getAttribute('data-action');
        switch (action) {
          case 'trigger-scenario-input':
            triggerScenarioFileInput();
            break;
          case 'toggle-theme':
            toggleReportTheme();
            break;
          case 'toggle-scenario-view':
            toggleScenarioView();
            break;
          case 'revert-baseline':
            revertToBaseline();
            break;
          case 'clear-all-filters':
            clearAllFilters();
            break;
          case 'close-scenario-modal':
            closeScenarioModal();
            break;
          case 'apply-scenario':
            executeScenarioApply(targetEl.getAttribute('data-mode') || 'swap', targetEl.getAttribute('data-filename') || '');
            break;
          case 'toggle-radar-sweep':
            toggleRadarSweep();
            break;
          case 'toggle-filter':
            toggleFilter(targetEl.getAttribute('data-field') || '', targetEl.getAttribute('data-value') || '');
            break;
          case 'clear-filter':
            clearFilter(targetEl.getAttribute('data-field') || '');
            break;
          case 'table-sort':
            handleTableSort(targetEl.getAttribute('data-col') || '');
            break;
          case 'prev-table-page':
            prevTablePage();
            break;
          case 'next-table-page':
            nextTablePage(Number(targetEl.getAttribute('data-total-pages') || '1'));
            break;
          case 'date-preset':
            handleDatePreset(
              targetEl.getAttribute('data-field') || '',
              targetEl.getAttribute('data-preset') || 'all',
              targetEl.getAttribute('data-min') || '',
              targetEl.getAttribute('data-max') || ''
            );
            break;
          case 'reset-param':
            resetParam(targetEl.getAttribute('data-param') || '', Number(targetEl.getAttribute('data-value') || '0'));
            break;
          case 'set-param':
            setParam(targetEl.getAttribute('data-param') || '', Number(targetEl.getAttribute('data-value') || '0'));
            break;
        }
      });

      document.addEventListener('input', (e) => {
        const targetEl = e.target;
        if (!targetEl || !targetEl.getAttribute) return;
        if (targetEl.getAttribute('data-action') === 'table-search') {
          handleTableSearch(targetEl.value || '');
        }
      });

      document.addEventListener('change', (e) => {
        const targetEl = e.target;
        if (!targetEl || !targetEl.getAttribute) return;
        const action = targetEl.getAttribute('data-action');
        if (action === 'date-range-min') {
          handleDateRangeFilter(targetEl.getAttribute('data-field') || '', targetEl.value || '', targetEl.getAttribute('data-other') || '');
        } else if (action === 'date-range-max') {
          handleDateRangeFilter(targetEl.getAttribute('data-field') || '', targetEl.getAttribute('data-other') || '', targetEl.value || '');
        }
      });

      document.addEventListener('mousemove', (e) => {
        const tipEl = e.target && e.target.closest ? e.target.closest('[data-tooltip]') : null;
        if (tipEl) {
          showTooltip(e, tipEl.getAttribute('data-tooltip') || '');
        } else {
          hideTooltip();
        }
      });

      document.addEventListener('mouseover', (e) => {
        const donutEl = e.target && e.target.closest ? e.target.closest('[data-donut-widget]') : null;
        if (donutEl) {
          hoverDonutSlice(
            donutEl.getAttribute('data-donut-widget') || '',
            Number(donutEl.getAttribute('data-donut-idx') || '0'),
            donutEl.getAttribute('data-value') || '',
            Number(donutEl.getAttribute('data-donut-val') || '0'),
            Number(donutEl.getAttribute('data-donut-pct') || '0')
          );
        }
      });

      document.addEventListener('mouseout', (e) => {
        const donutEl = e.target && e.target.closest ? e.target.closest('[data-donut-widget]') : null;
        if (donutEl) {
          const related = e.relatedTarget && e.relatedTarget.closest ? e.relatedTarget.closest('[data-donut-widget]') : null;
          if (related !== donutEl) {
            unhoverDonutSlice(
              donutEl.getAttribute('data-donut-widget') || '',
              Number(donutEl.getAttribute('data-donut-total') || '0')
            );
          }
        }
      });
    }

    // --- Scenario Dropzone & CSV Engine ---
    function setupDragDrop() {
      const overlay = document.getElementById('drag-drop-overlay');
      let dragCounter = 0;

      window.addEventListener('dragenter', (e) => {
        e.preventDefault();
        dragCounter++;
        if (overlay) overlay.classList.add('active');
      });

      window.addEventListener('dragleave', (e) => {
        e.preventDefault();
        dragCounter--;
        if (dragCounter <= 0 && overlay) {
          overlay.classList.remove('active');
          dragCounter = 0;
        }
      });

      window.addEventListener('dragover', (e) => {
        e.preventDefault();
      });

      window.addEventListener('drop', (e) => {
        e.preventDefault();
        dragCounter = 0;
        if (overlay) overlay.classList.remove('active');

        if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files.length > 0) {
          const file = e.dataTransfer.files[0];
          if (file.name.toLowerCase().endsWith('.csv')) {
            processScenarioFile(file);
          } else {
            alert('Please drop a valid .csv file to test scenarios.');
          }
        }
      });
    }

    function triggerScenarioFileInput() {
      const input = document.getElementById('scenario-file-input');
      if (input) input.click();
    }

    function handleScenarioFileSelect(e) {
      if (e.target.files && e.target.files.length > 0) {
        processScenarioFile(e.target.files[0]);
        e.target.value = '';
      }
    }

    function processScenarioFile(file) {
      const reader = new FileReader();
      reader.onload = (evt) => {
        const text = evt.target.result;
        const parsed = parseCsvString(text);
        if (!parsed || parsed.rows.length === 0) {
          alert('Could not parse valid records from CSV: ' + file.name);
          return;
        }
        showScenarioImportModal(file.name, parsed);
      };
      reader.readAsText(file);
    }

    // High-performance, RFC-4180 compliant CSV parser
    function parseCsvString(text) {
      const lines = [];
      let row = [];
      let cell = '';
      let inQuotes = false;

      for (let i = 0; i < text.length; i++) {
        const c = text[i];
        const next = text[i + 1];

        if (c === '"') {
          if (inQuotes && next === '"') {
            cell += '"';
            i++;
          } else {
            inQuotes = !inQuotes;
          }
        } else if (c === ',' && !inQuotes) {
          row.push(cell.trim());
          cell = '';
        } else if ((c === '\\r' || c === '\\n') && !inQuotes) {
          if (c === '\\r' && next === '\\n') i++;
          row.push(cell.trim());
          if (row.length > 0 && (row.length > 1 || row[0] !== '')) {
            lines.push(row);
          }
          row = [];
          cell = '';
        } else {
          cell += c;
        }
      }
      if (cell !== '' || row.length > 0) {
        row.push(cell.trim());
        if (row.length > 0 && (row.length > 1 || row[0] !== '')) {
          lines.push(row);
        }
      }

      if (lines.length < 2) return null;
      const headers = lines[0].map(h => h.replace(/^["']|["']$/g, '').trim().toLowerCase().replace(/\s+/g, '_'));
      const parsedRows = [];

      for (let r = 1; r < lines.length; r++) {
        const rowVals = lines[r];
        const obj = {};
        headers.forEach((h, idx) => {
          let val = rowVals[idx];
          if (val === undefined || val === null || val === '') {
            obj[h] = null;
          } else {
            const cleanNum = String(val).replace(/^[$€£¥]\s?/, '').replace(/,/g, '');
            if (/^-?\d+(\.\d+)?$/.test(cleanNum) && cleanNum !== '') {
              obj[h] = Number(cleanNum);
            } else if (val.toLowerCase() === 'true') {
              obj[h] = true;
            } else if (val.toLowerCase() === 'false') {
              obj[h] = false;
            } else {
              obj[h] = val;
            }
          }
        });
        parsedRows.push(obj);
      }

      return { headers, rows: parsedRows };
    }

    function showScenarioImportModal(filename, parsed) {
      const modalWrap = document.getElementById('scenario-modal-container');
      const tableNames = Object.keys(window.__PARALLAX_DATA__.data);
      
      let tableOptions = '';
      tableNames.forEach(t => {
        const count = window.__PARALLAX_DATA__.data[t]?.length || 0;
        tableOptions += '<option value="' + escapeHtml(t) + '">' + escapeHtml(t) + ' (' + count.toLocaleString() + ' baseline rows)</option>';
      });

      modalWrap.innerHTML = '<div class="scenario-modal-backdrop" data-action="close-scenario-modal">' +
        '<div class="scenario-modal">' +
          '<div class="scenario-modal-title">📥 Scenario Data Imported</div>' +
          '<div class="scenario-meta-box">' +
            '<div><b>File:</b> ' + escapeHtml(filename) + '</div>' +
            '<div><b>Records:</b> ' + parsed.rows.length.toLocaleString() + ' rows parsed</div>' +
            '<div><b>Detected Columns:</b> ' + escapeHtml(parsed.headers.slice(0, 7).join(', ')) + (parsed.headers.length > 7 ? '...' : '') + '</div>' +
          '</div>' +
          '<div style="font-size:12px; font-weight:600; margin-top:4px;">Target Table to Update:</div>' +
          '<select id="scenario-target-table-select" style="background:var(--card); border:1px solid var(--border); border-radius:6px; padding:8px; color:var(--text); font-family:var(--font-mono); font-size:11px;">' +
            tableOptions +
          '</select>' +
          '<div class="scenario-options">' +
            '<button class="scenario-option-btn" data-action="apply-scenario" data-mode="swap" data-filename="' + escapeHtml(filename) + '">' +
              '<div class="scenario-option-title">⚡ Swap Table Data</div>' +
              '<div class="scenario-option-desc">Replace active table with this new dataset to test all charts against it.</div>' +
            '</button>' +
            '<button class="scenario-option-btn" data-action="apply-scenario" data-mode="compare" data-filename="' + escapeHtml(filename) + '">' +
              '<div class="scenario-option-title">📊 Scenario Comparison Mode</div>' +
              '<div class="scenario-option-desc">Load as a scenario with a 1-click toggle to switch between Baseline and Scenario.</div>' +
            '</button>' +
            '<button class="scenario-option-btn" data-action="apply-scenario" data-mode="append" data-filename="' + escapeHtml(filename) + '">' +
              '<div class="scenario-option-title">➕ Append to Table</div>' +
              '<div class="scenario-option-desc">Add these new records to the current baseline dataset.</div>' +
            '</button>' +
          '</div>' +
          '<div style="display:flex; justify-content:flex-end; margin-top:6px;">' +
            '<button class="header-action-btn" data-action="close-scenario-modal">Cancel</button>' +
          '</div>' +
        '</div>' +
      '</div>';

      window.__PENDING_SCENARIO_PARSED__ = parsed;
    }

    function closeScenarioModal() {
      const modalWrap = document.getElementById('scenario-modal-container');
      if (modalWrap) modalWrap.innerHTML = '';
      window.__PENDING_SCENARIO_PARSED__ = null;
    }

    function executeScenarioApply(mode, filename) {
      const parsed = window.__PENDING_SCENARIO_PARSED__;
      const select = document.getElementById('scenario-target-table-select');
      const targetTable = select ? select.value : Object.keys(window.__PARALLAX_DATA__.data)[0];
      if (!parsed || !targetTable) return;

      scenarioTargetTable = targetTable;
      activeScenarioName = filename;
      scenarioTableData = parsed.rows;

      if (mode === 'swap' || mode === 'compare') {
        window.__PARALLAX_DATA__.data[targetTable] = parsed.rows;
        isShowingScenario = true;
      } else if (mode === 'append') {
        const cur = window.__PARALLAX_DATA__.data[targetTable] || [];
        window.__PARALLAX_DATA__.data[targetTable] = [...cur, ...parsed.rows];
        isShowingScenario = true;
      }

      closeScenarioModal();
      showScenarioBanner(filename, parsed.rows.length, mode);
      refreshWidgets();
      updateActiveFiltersBanner();
    }

    function showScenarioBanner(filename, rowCount, mode) {
      const banner = document.getElementById('scenario-banner');
      const nameEl = document.getElementById('scenario-filename');
      const detailsEl = document.getElementById('scenario-details');
      const toggleBtn = document.getElementById('scenario-toggle-btn');

      if (banner && nameEl && detailsEl) {
        banner.style.display = 'flex';
        nameEl.textContent = filename;
        detailsEl.textContent = '• ' + rowCount.toLocaleString() + ' rows (' + mode.toUpperCase() + ' on ' + scenarioTargetTable + ')';
        if (toggleBtn) {
          toggleBtn.style.display = mode === 'compare' ? 'inline-block' : 'none';
          toggleBtn.textContent = '👁️ View Baseline';
        }
      }
    }

    function toggleScenarioView() {
      if (!activeScenarioName || !scenarioTargetTable || !scenarioTableData) return;
      isShowingScenario = !isShowingScenario;
      if (isShowingScenario) {
        window.__PARALLAX_DATA__.data[scenarioTargetTable] = scenarioTableData;
      } else {
        window.__PARALLAX_DATA__.data[scenarioTargetTable] = window.__PARALLAX_BASELINE_DATA__[scenarioTargetTable];
      }
      const toggleBtn = document.getElementById('scenario-toggle-btn');
      if (toggleBtn) {
        toggleBtn.textContent = isShowingScenario ? '👁️ View Baseline' : '👁️ View Scenario';
      }
      refreshWidgets();
    }

    function revertToBaseline() {
      window.__PARALLAX_DATA__.data = JSON.parse(JSON.stringify(window.__PARALLAX_BASELINE_DATA__));
      activeScenarioName = null;
      isShowingScenario = false;
      scenarioTableData = null;
      scenarioTargetTable = null;
      const banner = document.getElementById('scenario-banner');
      if (banner) banner.style.display = 'none';
      refreshWidgets();
    }

    function toggleReportTheme() {
      const isCurrentlyLight = document.documentElement.classList.contains('light');
      if (isCurrentlyLight) {
        document.documentElement.classList.remove('light');
        document.documentElement.classList.add('dark');
      } else {
        document.documentElement.classList.remove('dark');
        document.documentElement.classList.add('light');
      }
      const isLight = document.documentElement.classList.contains('light');
      const btn = document.getElementById('theme-toggle-btn');
      if (btn) btn.textContent = isLight ? '☀️ Light' : '🌙 Dark';
      refreshWidgets();
    }

    function renderTabs() {
      const bar = document.getElementById('tab-bar');
      bar.innerHTML = '';
      const pages = window.__PARALLAX_DATA__.pages;
      if (pages.length <= 1) {
        bar.style.display = 'none';
        return;
      }
      bar.style.display = 'flex';

      pages.forEach((page) => {
        const btn = document.createElement('button');
        btn.className = 'tab-btn' + (page.id === activePageId ? ' active' : '');
        btn.innerHTML = '<span>' + escapeHtml(page.title) + '</span><span class="tab-badge">' + (page.widgets?.length || 0) + '</span>';
        btn.onclick = () => {
          activePageId = page.id;
          renderTabs();
          renderActivePage();
        };
        bar.appendChild(btn);
      });
    }

    // Resolves field references across star-schema relationships (e.g. "dim_projects.project_name" or "project_name")
    function resolveFieldValue(row, tableName, field) {
      if (!field) return undefined;
      
      // If direct property exists on the row, return it
      if (!field.includes('.') && row[field] !== undefined) {
        return row[field];
      }

      let targetTable = '';
      let targetCol = '';

      if (field.includes('.')) {
        const parts = field.split('.');
        targetTable = parts[0];
        targetCol = parts[1];
      } else {
        targetCol = field;
        // Search other loaded tables for a column matching targetCol
        const matchTable = window.__PARALLAX_DATA__.tables.find(t => t.name !== tableName && t.columns?.some(c => c.name === targetCol));
        if (matchTable) {
          targetTable = matchTable.name;
        }
      }

      if (!targetTable || targetTable === tableName) {
        return row[targetCol || field];
      }

      const targetRows = window.__PARALLAX_DATA__.data[targetTable];
      if (!targetRows || targetRows.length === 0) return row[field];

      // Identify relationship foreign key
      const currentTableDef = window.__PARALLAX_DATA__.tables.find(t => t.name === tableName);
      const fkCol = currentTableDef?.columns?.find(c => c.isForeignKey && c.fkTarget?.startsWith(targetTable + '.'));
      let sourceKey = fkCol ? fkCol.name : null;
      let targetKey = fkCol ? fkCol.fkTarget.split('.')[1] : null;

      if (!sourceKey) {
        // Heuristic fallback matching (e.g. project_id, date_key)
        const cand = Object.keys(row).find(k => k.endsWith('_id') || k.endsWith('_key'));
        if (cand && targetRows[0] && cand in targetRows[0]) {
          sourceKey = cand;
          targetKey = cand;
        }
      }

      if (sourceKey && targetKey && row[sourceKey] !== undefined) {
        const matched = targetRows.find(tr => String(tr[targetKey]) === String(row[sourceKey]));
        if (matched && matched[targetCol] !== undefined) {
          return matched[targetCol];
        }
      }

      return row[field] ?? row[targetCol];
    }

    // Clusters widgets into visual reading rows and computes proportional 12-column grid spans
    function computePageRowLayouts(widgets) {
      if (!widgets || widgets.length === 0) return [];

      // 1. Initial sort by Y
      const list = widgets.slice().sort((a, b) => (a.y || 0) - (b.y || 0));
      const rows = [];

      for (const item of list) {
        const iy = item.y || 0;
        const ih = item.height || 200;
        const ix = item.x || 0;
        const iw = item.width || 400;

        let matchedRow = null;
        let minDistance = Infinity;

        for (const r of rows) {
          const overlap = Math.min(iy + ih, r.y + r.height) - Math.max(iy, r.y);
          const minH = Math.min(ih, r.height);
          const yDiff = Math.abs(iy - r.y);

          // Check if this item horizontally overlaps heavily with an existing item in the row (indicating vertical stacking)
          const hasHorizConflict = r.items.some(existing => {
            const ex = existing.x || 0;
            const ew = existing.width || 400;
            const overlapX = Math.min(ix + iw, ex + ew) - Math.max(ix, ex);
            return overlapX > 0.4 * Math.min(iw, ew);
          });

          if (!hasHorizConflict && (overlap > minH * 0.3 || yDiff < 75)) {
            if (yDiff < minDistance) {
              minDistance = yDiff;
              matchedRow = r;
            }
          }
        }

        if (matchedRow) {
          matchedRow.items.push(item);
          const minY = Math.min(matchedRow.y, iy);
          const maxY = Math.max(matchedRow.y + matchedRow.height, iy + ih);
          matchedRow.y = minY;
          matchedRow.height = maxY - minY;
        } else {
          rows.push({
            y: iy,
            height: ih,
            items: [item]
          });
        }
      }

      // 2. Sort rows top-to-bottom
      rows.sort((a, b) => a.y - b.y);

      // 3. Within each row, sort left-to-right and assign proportional column spans
      const layoutEntries = [];

      for (const row of rows) {
        row.items.sort((a, b) => (a.x || 0) - (b.x || 0));
        const count = row.items.length;

        const getBaseHeight = (w) => {
          const ct = w.config?.chartType || (w.id.startsWith('kpi') ? 'kpi' : w.id.startsWith('radar') ? 'radar' : w.id.startsWith('table') || w.id === 'grid' ? 'table' : 'bar');
          if (ct === 'annotation_divider') return Math.max(65, Math.min(95, w.height || 80));
          if (ct === 'annotation_callout') {
            const text = w.config?.textContent || '';
            const lineEst = Math.ceil((text.length || 1) / 44) || 1;
            const naturalH = 56 + (lineEst * 18);
            return Math.max(70, Math.min(260, w.height ? Math.min(w.height, naturalH) : naturalH));
          }
          if (ct === 'annotation_text') {
            const text = w.config?.textContent || '';
            const lines = text.split(String.fromCharCode(10)).length;
            const naturalH = 48 + (lines * 22);
            return Math.max(100, Math.min(450, w.height ? Math.min(w.height, naturalH) : naturalH));
          }
          if (ct === 'kpi') return Math.max(160, w.height || 210);
          if (ct === 'slider_parameter') return Math.max(110, w.height || 150);
          if (ct.includes('slicer')) return Math.max(110, w.height || 140);
          if (ct === 'radar') return Math.max(300, w.height || 390);
          if (ct === 'table' || ct === 'pivot_matrix') return Math.max(300, w.height || 390);
          return Math.max(220, Math.min(550, w.height || 280));
        };

        if (count === 1) {
          const w = row.items[0];
          const ct = w.config?.chartType || (w.id.startsWith('kpi') ? 'kpi' : w.id.startsWith('radar') ? 'radar' : w.id.startsWith('table') || w.id === 'grid' ? 'table' : 'bar');
          const colSpan = (ct === 'kpi' && (w.width && w.width < 380)) ? 4 : 12;
          const h = (ct === 'annotation_divider') ? 80 : getBaseHeight(w);
          layoutEntries.push({ widget: w, colSpan, height: h });
        } else if (count === 2) {
          const w1 = row.items[0];
          const w2 = row.items[1];
          const width1 = w1.width || 500;
          const width2 = w2.width || 500;
          const totalW = width1 + width2;
          let span1 = Math.round((width1 / totalW) * 12);
          span1 = Math.max(3, Math.min(9, span1));
          const span2 = 12 - span1;

          const h1 = getBaseHeight(w1);
          const h2 = getBaseHeight(w2);
          const hasDivider = (w1.config?.chartType === 'annotation_divider' || w2.config?.chartType === 'annotation_divider');
          const rowH = hasDivider ? Math.max(85, Math.min(125, Math.max(h1, h2))) : Math.max(h1, h2);

          layoutEntries.push({ widget: w1, colSpan: span1, height: rowH });
          layoutEntries.push({ widget: w2, colSpan: span2, height: rowH });
        } else if (count === 3) {
          const widths = row.items.map(w => w.width || 400);
          const totalW = widths.reduce((a, b) => a + b, 0);
          let spans = widths.map(w => Math.max(2, Math.min(8, Math.round((w / totalW) * 12))));
          const sum = spans.reduce((a, b) => a + b, 0);
          spans[2] += (12 - sum);

          const hasDivider = row.items.some(w => w.config?.chartType === 'annotation_divider');
          const maxH = hasDivider ? Math.max(85, Math.min(130, Math.max(...row.items.map(getBaseHeight)))) : Math.max(...row.items.map(getBaseHeight));
          row.items.forEach((w, idx) => {
            layoutEntries.push({ widget: w, colSpan: spans[idx], height: maxH });
          });
        } else {
          const baseSpan = Math.max(2, Math.floor(12 / count));
          const maxH = Math.max(...row.items.map(getBaseHeight));
          row.items.forEach((w, idx) => {
            const span = (idx === count - 1) ? (12 - baseSpan * (count - 1)) : baseSpan;
            layoutEntries.push({ widget: w, colSpan: Math.max(2, span), height: maxH });
          });
        }
      }

      return layoutEntries;
    }

    function renderActivePage() {
      const container = document.getElementById('canvas-container');
      container.innerHTML = '';

      const page = window.__PARALLAX_DATA__.pages.find(p => p.id === activePageId) || window.__PARALLAX_DATA__.pages[0];
      if (!page || !page.widgets || page.widgets.length === 0) {
        container.innerHTML = '<div style="grid-column: span 12; text-align: center; padding: 60px; color: var(--text-muted);">This page has no widgets.</div>';
        return;
      }

      const layoutEntries = computePageRowLayouts(page.widgets);

      layoutEntries.forEach(({ widget, colSpan, height }) => {
        const chartType = widget.config?.chartType || (widget.id.startsWith('kpi') ? 'kpi' : widget.id.startsWith('radar') ? 'radar' : widget.id.startsWith('table') || widget.id === 'grid' ? 'table' : 'bar');
        const isEditorial = chartType.startsWith('annotation_') || widget.id.startsWith('callout-') || widget.id.startsWith('text-') || widget.id.startsWith('divider-');

        const card = document.createElement('div');
        card.className = 'widget-card type-' + chartType;
        
        card.style.gridColumn = 'span ' + colSpan;
        card.style.height = height + 'px';

        const header = document.createElement('div');
        header.className = 'widget-header';
        
        const safeBadgeColor = widget.badgeColor ? sanitizeExportCssColor(widget.badgeColor, 'var(--primary)') : 'var(--primary)';
        const badgeHtml = (widget.badge && !isEditorial)
          ? '<span class="widget-badge" style="color:' + safeBadgeColor + '; background:' + (widget.badgeColor ? 'rgba(56,189,248,0.08)' : 'transparent') + '">' + escapeHtml(widget.badge) + '</span>'
          : '';

        header.innerHTML = '<div>' +
          '<div class="widget-title-wrap">' +
            '<span class="widget-drag-dots">:::</span>' +
            '<span class="widget-title">' + escapeHtml(widget.title || chartType) + '</span>' +
            badgeHtml +
          '</div>' +
          '<div class="widget-sub">' + (!isEditorial && widget.config?.table ? escapeHtml(widget.config.table) : '') + '</div>' +
        '</div>';
        
        if (!isEditorial) {
          card.appendChild(header);
        }

        const body = document.createElement('div');
        body.className = 'widget-body';
        body.id = 'widget-body-' + widget.id;
        card.appendChild(body);

        container.appendChild(card);
        renderWidget(widget, body);
      });
    }

    function renderWidget(widget, container) {
      const chartType = widget.config?.chartType || (widget.id.startsWith('kpi') ? 'kpi' : widget.id.startsWith('radar') ? 'radar' : widget.id.startsWith('table') || widget.id === 'grid' ? 'table' : 'bar');
      const tableName = widget.config?.table || Object.keys(window.__PARALLAX_DATA__.data)[0] || 'fact_tasks';
      const rawRows = window.__PARALLAX_DATA__.data[tableName] || [];

      // Apply active global cross-filters
      const rows = applyFilters(rawRows, tableName);

      switch (chartType) {
        case 'annotation_text':
          renderAnnotationText(widget, container);
          break;
        case 'annotation_callout':
          renderAnnotationCallout(widget, container);
          break;
        case 'annotation_divider':
          renderAnnotationDivider(widget, container);
          break;
        case 'kpi':
          renderKpi(widget, rows, container, tableName);
          break;
        case 'radar':
          renderOrbitalRadar(widget, rows, container, tableName);
          break;
        case 'bar':
        case 'line':
        case 'area':
          renderChart(widget, rows, container, tableName);
          break;
        case 'donut':
          renderDonut(widget, rows, container, tableName);
          break;
        case 'slicer_category':
          renderCategorySlicer(widget, rows, container, tableName);
          break;
        case 'slicer_date':
          renderDateSlicer(widget, rows, container, tableName);
          break;
        case 'pivot_matrix':
          renderPivotMatrix(widget, rows, container, tableName);
          break;
        case 'slider_parameter':
          renderParameterSlider(widget, container);
          break;
        case 'table':
          renderTable(widget, rows, container, tableName);
          break;
        default:
          renderChart(widget, rows, container, tableName);
      }
    }

    function applyFilters(rows, tableName) {
      return rows.filter(row => {
        for (const [key, filter] of Object.entries(activeFilters)) {
          if (filter.type === 'category' && filter.selected && filter.selected.size > 0) {
            const val = String(resolveFieldValue(row, tableName, key) ?? '');
            if (!filter.selected.has(val)) return false;
          }
          if (filter.type === 'date_range') {
            const val = resolveFieldValue(row, tableName, key);
            if (val !== undefined && val !== null) {
              const numVal = typeof val === 'number' ? val : new Date(val).getTime();
              if (filter.min !== undefined && numVal < filter.min) return false;
              if (filter.max !== undefined && numVal > filter.max) return false;
            }
          }
        }
        return true;
      });
    }

    // 0. EDITORIAL & ANNOTATION WIDGETS
    function formatInlineMarkdown(raw) {
      if (!raw) return '';
      var s = escapeHtml(raw);
      s = s.replace(/\\*\\*(.*?)\\*\\*/g, '<strong>$1</strong>');
      s = s.replace(/__(.*?)__/g, '<strong>$1</strong>');
      s = s.replace(/\\*(.*?)\\*/g, '<em>$1</em>');
      s = s.replace(/_(.*?)_/g, '<em>$1</em>');
      s = s.replace(/&lt;u&gt;(.*?)&lt;\\/u&gt;/gi, '<u style="text-decoration: underline; text-underline-offset: 2px;">$1</u>');
      s = s.replace(/==(.*?)==/g, '<mark style="padding: 2px 6px; border-radius: 4px; background: rgba(56, 189, 248, 0.2); color: var(--prism-primary, #38bdf8); border: 1px solid rgba(56, 189, 248, 0.35); font-weight: 600;">$1</mark>');
      s = s.replace(/\\x60([^\\x60]+)\\x60/g, '<code style="padding: 2px 6px; border-radius: 4px; background: rgba(0,0,0,0.3); border: 1px solid var(--border-color); color: #fbbf24; font-family: monospace; font-size: 11px;">$1</code>');
      return s;
    }

    function renderAnnotationText(widget, container) {
      const text = widget.config?.textContent || 'Executive Takeaways: Key observations and analytical insights.';
      const lines = text.split('\\n');
      const allowedAlignments = ['left', 'center', 'right'];
      const safeAlign = allowedAlignments.includes(widget.config?.textAlignment) ? widget.config.textAlignment : 'left';
      let html = '<div class="annotation-text-content" style="text-align:' + safeAlign + ';">';
      
      lines.forEach(line => {
        const trimmed = line.trim();
        if (!trimmed) {
          html += '<div style="height:8px;"></div>';
        } else if (trimmed.startsWith('# ')) {
          html += '<div class="annotation-text-heading">' + formatInlineMarkdown(trimmed.slice(2)) + '</div>';
        } else if (trimmed.startsWith('## ')) {
          html += '<div class="annotation-text-subheading">' + formatInlineMarkdown(trimmed.slice(3)) + '</div>';
        } else if (trimmed.startsWith('### ')) {
          html += '<div style="font-size:13px; font-weight:600; margin: 4px 0; color: var(--text-color);">' + formatInlineMarkdown(trimmed.slice(4)) + '</div>';
        } else if (trimmed.startsWith('> ')) {
          html += '<blockquote style="border-left: 3px solid var(--prism-primary); padding-left: 10px; margin: 6px 0; font-style: italic; color: #94a3b8; background: rgba(56, 189, 248, 0.05);">' + formatInlineMarkdown(trimmed.slice(2)) + '</blockquote>';
        } else if (trimmed.startsWith('• ') || trimmed.startsWith('- ') || trimmed.startsWith('* ')) {
          html += '<div class="annotation-text-bullet"><span class="annotation-text-bullet-dot">•</span><span>' + formatInlineMarkdown(trimmed.slice(2)) + '</span></div>';
        } else {
          html += '<p style="margin:4px 0;">' + formatInlineMarkdown(line) + '</p>';
        }
      });
      html += '</div>';
      container.innerHTML = html;
    }

    function renderAnnotationCallout(widget, container) {
      const type = widget.config?.calloutType || 'info';
      const title = widget.title || (type === 'warning' ? 'Attention Required' : type === 'success' ? 'Key Achievement' : type === 'note' ? 'Executive Note' : 'Information');
      const text = widget.config?.textContent || '';
      const isLight = document.documentElement.classList.contains('light');
      
      const themeColors = {
        info: {
          border: '#0284c7',
          bg: isLight ? '#f0f9ff' : 'rgba(56, 189, 248, 0.08)',
          text: isLight ? '#0369a1' : '#38bdf8',
          icon: 'ℹ️'
        },
        warning: {
          border: isLight ? '#d97706' : '#f59e0b',
          bg: isLight ? '#fef3c7' : 'rgba(245, 158, 11, 0.08)',
          text: isLight ? '#b45309' : '#fbbf24',
          icon: '⚠️'
        },
        success: {
          border: isLight ? '#16a34a' : '#10b981',
          bg: isLight ? '#f0fdf4' : 'rgba(16, 185, 129, 0.08)',
          text: isLight ? '#15803d' : '#34d399',
          icon: '✅'
        },
        note: {
          border: isLight ? '#4f46e5' : '#6366f1',
          bg: isLight ? '#eef2ff' : 'rgba(99, 102, 241, 0.08)',
          text: isLight ? '#4338ca' : '#818cf8',
          icon: '✨'
        },
      };
      const theme = themeColors[type] || themeColors.info;

      container.innerHTML = 
        '<div class="callout-box" style="border: 1px solid ' + theme.border + (isLight ? '66' : '44') + '; border-left: 4px solid ' + theme.border + '; background: ' + theme.bg + ';">' +
          '<div>' +
            '<div class="callout-header" style="color:' + theme.text + ';">' +
              '<span>' + theme.icon + '</span>' +
              '<span>' + escapeHtml(title) + '</span>' +
            '</div>' +
            '<div class="callout-body">' + formatInlineMarkdown(text) + '</div>' +
          '</div>' +
          '<div class="callout-footer">' +
            '<span>STATUS: ACTIVE OBSERVATION</span>' +
            '<span style="text-transform:uppercase;">' + escapeHtml(type) + '</span>' +
          '</div>' +
        '</div>';
    }

    function renderAnnotationDivider(widget, container) {
      const title = widget.config?.dividerTitle || widget.title || '01. Section Chapter';
      const subtitle = widget.config?.dividerSubtitle || '';

      container.innerHTML = 
        '<div class="annotation-divider-wrap">' +
          '<div class="annotation-divider-header">' +
            '<div class="annotation-divider-icon-box">' +
              '<svg class="annotation-divider-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">' +
                '<path d="m19 21-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16z"/>' +
              '</svg>' +
            '</div>' +
            '<div class="annotation-divider-text-group">' +
              '<div class="annotation-divider-title">' + escapeHtml(title) + '</div>' +
              (subtitle ? '<div class="annotation-divider-subtitle">' + escapeHtml(subtitle) + '</div>' : '') +
            '</div>' +
          '</div>' +
          '<div class="annotation-divider-line"></div>' +
        '</div>';
    }

    // 1. KPI WIDGET with SVG SPARKLINE
    function renderKpi(widget, rows, container, tableName) {
      const measureField = widget.config?.metricField || widget.config?.measures?.[0] || widget.config?.measure;
      const agg = widget.config?.aggregation || 'SUM';
      let val = 0;

      if (!measureField || measureField === '*' || agg === 'COUNT') {
        val = rows.length;
      } else if (agg === 'AVG') {
        const sum = rows.reduce((s, r) => s + (Number(resolveFieldValue(r, tableName, measureField)) || 0), 0);
        val = rows.length ? sum / rows.length : 0;
      } else if (agg === 'MIN') {
        val = rows.length ? Math.min(...rows.map(r => Number(resolveFieldValue(r, tableName, measureField)) || 0)) : 0;
      } else if (agg === 'MAX') {
        val = rows.length ? Math.max(...rows.map(r => Number(resolveFieldValue(r, tableName, measureField)) || 0)) : 0;
      } else {
        val = rows.reduce((sum, r) => sum + (Number(resolveFieldValue(r, tableName, measureField)) || 0), 0);
      }

      const activeParamVals = Object.values(activeParameters);
      if (activeParamVals.length > 0 && typeof val === 'number') {
        const paramMultiplier = activeParamVals[0];
        val = val * paramMultiplier;
      }

      const formatted = typeof val === 'number' && val >= 1000 ? val.toLocaleString(undefined, { maximumFractionDigits: 1 }) : (typeof val === 'number' ? val.toFixed(1).replace(/\\.0$/, '') : String(val));
      
      // Calculate running sparkline trendline
      const sampleStep = Math.max(1, Math.floor(rows.length / 18));
      const trendPoints = [];
      let runningSum = 0;
      for (let i = 0; i < rows.length; i += sampleStep) {
        const rowVal = Number(resolveFieldValue(rows[i], tableName, measureField)) || 1;
        runningSum += rowVal;
        trendPoints.push(runningSum);
      }
      if (trendPoints.length === 0) trendPoints.push(0, val);

      const minT = Math.min(...trendPoints);
      const maxT = Math.max(...trendPoints, 1);
      const spanT = maxT - minT || 1;

      const w = 340;
      const h = 55;
      let pathD = '';
      trendPoints.forEach((pt, i) => {
        const x = (i / Math.max(1, trendPoints.length - 1)) * w;
        const y = h - 6 - ((pt - minT) / spanT) * (h - 14);
        pathD += (i === 0 ? 'M ' : ' L ') + x.toFixed(1) + ' ' + y.toFixed(1);
      });
      const areaD = pathD + ' L ' + w + ' ' + h + ' L 0 ' + h + ' Z';

      container.innerHTML = '<div class="kpi-container">' +
        '<div class="kpi-meta">' +
          '<div class="kpi-value">' + formatted + '</div>' +
          '<div class="kpi-label">' + escapeHtml(widget.title || 'Total Metric') + ' &bull; ' + escapeHtml(tableName) + '</div>' +
        '</div>' +
        '<svg class="kpi-sparkline" viewBox="0 0 ' + w + ' ' + h + '" preserveAspectRatio="none">' +
          '<defs>' +
            '<linearGradient id="kpi-grad-' + widget.id + '" x1="0" y1="0" x2="0" y2="1">' +
              '<stop offset="0%" stop-color="var(--primary)" stop-opacity="0.35"/>' +
              '<stop offset="100%" stop-color="var(--primary)" stop-opacity="0.0"/>' +
            '</linearGradient>' +
          '</defs>' +
          '<path d="' + areaD + '" fill="url(#kpi-grad-' + widget.id + ')" />' +
          '<path d="' + pathD + '" fill="none" stroke="var(--primary)" stroke-width="2.5" stroke-linecap="round" />' +
        '</svg>' +
      '</div>';
    }

    // 2. APOGEE ORBITAL RADAR WIDGET
    function renderOrbitalRadar(widget, rows, container, tableName) {
      const dimField = widget.config?.dimensionField || 'orbit_level';
      
      const counts = { Core: 0, 'Inner Orbit': 0, 'Outer Orbit': 0, Lagrange: 0 };
      rows.forEach(r => {
        const orb = String(resolveFieldValue(r, tableName, dimField) || 'Core');
        if (counts[orb] !== undefined) counts[orb]++;
        else counts[orb] = (counts[orb] || 0) + 1;
      });

      const isFilterOnOrbit = activeFilters[dimField]?.selected?.size > 0;
      const isCoreSel = activeFilters[dimField]?.selected?.has('Core');
      const isInnerSel = activeFilters[dimField]?.selected?.has('Inner Orbit');
      const isOuterSel = activeFilters[dimField]?.selected?.has('Outer Orbit');

      const safeDimField = escapeHtml(dimField);
      const radarHtml = '<div class="radar-wrapper">' +
        '<div class="radar-top-meta">' +
          '<span style="color:var(--primary); font-weight:600;">Apogee Orbital Reticle</span>' +
          '<button class="radar-sweep-toggle' + (radarSweepActive ? ' active' : '') + '" data-action="toggle-radar-sweep">' +
            (radarSweepActive ? 'Sweep On' : 'Sweep Off') +
          '</button>' +
        '</div>' +
        '<div class="radar-pills">' +
          '<span class="radar-pill' + (isCoreSel ? ' selected' : '') + '" data-action="toggle-filter" data-field="' + safeDimField + '" data-value="Core">' +
            '<span style="width:6px; height:6px; border-radius:50%; background:var(--primary);"></span>Core (' + counts.Core + ')' +
          '</span>' +
          '<span class="radar-pill' + (isInnerSel ? ' selected' : '') + '" data-action="toggle-filter" data-field="' + safeDimField + '" data-value="Inner Orbit">' +
            '<span style="width:6px; height:6px; border-radius:50%; background:var(--secondary);"></span>Inner Orbit (' + counts['Inner Orbit'] + ')' +
          '</span>' +
          '<span class="radar-pill' + (isOuterSel ? ' selected' : '') + '" data-action="toggle-filter" data-field="' + safeDimField + '" data-value="Outer Orbit">' +
            '<span style="width:6px; height:6px; border-radius:50%; background:var(--prism-warning);"></span>Outer Orbit (' + counts['Outer Orbit'] + ')' +
          '</span>' +
        '</div>' +
        '<div class="radar-canvas-wrap">' +
          '<svg class="radar-svg" viewBox="0 0 240 240">' +
            '<defs>' +
              '<radialGradient id="centerGlow" cx="50%" cy="50%" r="50%">' +
                '<stop offset="0%" stop-color="var(--primary)" stop-opacity="0.35"/>' +
                '<stop offset="100%" stop-color="var(--primary)" stop-opacity="0.0"/>' +
              '</radialGradient>' +
              '<radialGradient id="sweepFanGrad" cx="0%" cy="0%" r="100%">' +
                '<stop offset="0%" stop-color="var(--primary)" stop-opacity="0.45"/>' +
                '<stop offset="70%" stop-color="var(--primary)" stop-opacity="0.12"/>' +
                '<stop offset="100%" stop-color="var(--primary)" stop-opacity="0.0"/>' +
              '</radialGradient>' +
            '</defs>' +
            // Reticle axes
            '<line x1="20" y1="120" x2="220" y2="120" stroke="rgba(255,255,255,0.08)" stroke-width="1" />' +
            '<line x1="120" y1="20" x2="120" y2="220" stroke="rgba(255,255,255,0.08)" stroke-width="1" />' +
            // Outer dashed ring: Lagrange
            '<circle cx="120" cy="120" r="105" fill="none" stroke="var(--text-muted)" stroke-width="1" stroke-dasharray="3 3" opacity="0.35" />' +
            // Ring 3: Outer Orbit
            '<circle class="radar-ring" cx="120" cy="120" r="88" stroke="var(--prism-warning)" stroke-width="' + (isOuterSel ? 3 : 1.5) + '" opacity="' + (isFilterOnOrbit && !isOuterSel ? '0.35' : '0.8') + '" data-action="toggle-filter" data-field="' + safeDimField + '" data-value="Outer Orbit" />' +
            // Ring 2: Inner Orbit
            '<circle class="radar-ring" cx="120" cy="120" r="62" stroke="' + (isInnerSel ? 'var(--prism-warning)' : 'var(--secondary)') + '" stroke-width="' + (isInnerSel ? 3 : 1.5) + '" opacity="' + (isFilterOnOrbit && !isInnerSel ? '0.35' : '0.85') + '" data-action="toggle-filter" data-field="' + safeDimField + '" data-value="Inner Orbit" />' +
            // Ring 1: Core
            '<circle class="radar-ring" cx="120" cy="120" r="35" fill="url(#centerGlow)" stroke="' + (isCoreSel ? 'var(--prism-warning)' : 'var(--primary)') + '" stroke-width="' + (isCoreSel ? 3 : 1.5) + '" opacity="' + (isFilterOnOrbit && !isCoreSel ? '0.35' : '1.0') + '" data-action="toggle-filter" data-field="' + safeDimField + '" data-value="Core" />' +
            // Core Center dot
            '<circle cx="120" cy="120" r="3.5" fill="var(--primary)" />' +
            // Rotating Sweep Beam
            (radarSweepActive ?
              '<g>' +
                '<line x1="120" y1="120" x2="208" y2="120" stroke="var(--primary)" stroke-width="1.8" opacity="0.85" />' +
                '<circle cx="208" cy="120" r="2.5" fill="var(--primary)" />' +
                '<animateTransform attributeName="transform" type="rotate" from="0 120 120" to="360 120 120" dur="4s" repeatCount="indefinite" />' +
              '</g>'
              : '') +
          '</svg>' +
        '</div>' +
        '<div class="radar-footer">' +
          '<span>Click ring or pill to cross-filter</span>' +
          (isFilterOnOrbit ? '<span style="color:var(--prism-warning); cursor:pointer;" data-action="clear-filter" data-field="' + safeDimField + '">Clear Orbit Filter</span>' : '') +
        '</div>' +
      '</div>';

      container.innerHTML = radarHtml;
    }

    function toggleRadarSweep() {
      radarSweepActive = !radarSweepActive;
      refreshWidgets();
    }

    // 3. BAR, LINE & AREA CHARTS WITH CROSS-FILTERING
    function renderChart(widget, rows, container, tableName) {
      const chartType = widget.config?.chartType || 'bar';
      const sampleRow = rows[0] || {};
      const dim = widget.config?.dimensionField || widget.config?.dimensions?.[0] || Object.keys(sampleRow)[1] || Object.keys(sampleRow)[0] || 'category';
      const measure = widget.config?.metricField || widget.config?.measures?.[0] || Object.keys(sampleRow)[0] || 'value';
      const agg = widget.config?.aggregation || 'COUNT';

      // Group by dimension using star-schema resolver
      const groups = {};
      rows.forEach(r => {
        const rawDim = resolveFieldValue(r, tableName, dim);
        const k = String(rawDim !== undefined && rawDim !== null ? rawDim : 'Unknown');
        const v = Number(resolveFieldValue(r, tableName, measure)) || 1;
        groups[k] = (groups[k] || 0) + (agg === 'COUNT' ? 1 : v);
      });

      const entries = Object.entries(groups).slice(0, 15);
      if (entries.length === 0) {
        container.innerHTML = '<div style="margin:auto; color:var(--text-muted); font-size:12px; font-family:var(--font-mono);">No data matching active filters</div>';
        return;
      }

      const maxVal = Math.max(...entries.map(e => e[1]), 1);
      const width = container.clientWidth || 400;
      const height = container.clientHeight || 220;
      const padBottom = 32;
      const padTop = 16;
      const padX = 24;

      const isFilterActiveOnDim = activeFilters[dim]?.selected?.size > 0;

      if (chartType === 'bar') {
        const count = Math.max(1, entries.length);
        const availWidth = width - padX * 2;
        const slotWidth = availWidth / count;
        const barWidth = Math.max(12, Math.min(36, slotWidth * 0.65));
        
        let svg = '<svg class="chart" viewBox="0 0 ' + width + ' ' + height + '">';
        svg += '<line x1="' + padX + '" y1="' + (height - padBottom) + '" x2="' + (width - padX) + '" y2="' + (height - padBottom) + '" class="axis-line" />';

        const chartHeight = height - padBottom - padTop;
        entries.forEach(([label, val], idx) => {
          const slotCenter = padX + (idx + 0.5) * slotWidth;
          const x = slotCenter - barWidth / 2;
          const h = Math.max(4, (val / maxVal) * chartHeight);
          const y = height - padBottom - h;
          
          const isSelected = activeFilters[dim]?.selected?.has(label);
          let barClass = 'chart-bar';
          if (isFilterActiveOnDim) {
            barClass += isSelected ? ' selected' : ' dimmed';
          }

          svg += '<rect class="' + barClass + '" x="' + x + '" y="' + y + '" width="' + barWidth + '" height="' + h + '" rx="4" ' +
            'data-action="toggle-filter" data-field="' + escapeHtml(dim) + '" data-value="' + escapeHtml(label) + '" ' +
            'data-tooltip="' + escapeHtml(label + ': ' + val.toLocaleString() + ' (Click to filter)') + '" />';
          
          svg += '<text class="axis-text" x="' + slotCenter + '" y="' + (height - 10) + '" text-anchor="middle">' + escapeHtml(label.slice(0, 10)) + '</text>';
        });

        svg += '</svg>';
        container.innerHTML = svg;
      } else {
        // Line or Area chart
        let path = '';
        let areaPath = '';
        const chartHeight = height - padBottom - padTop;
        const pts = entries.map(([label, val], idx) => {
          const x = padX + (entries.length > 1 ? (idx / (entries.length - 1)) * (width - padX * 2) : width / 2);
          const y = height - padBottom - Math.max(4, (val / maxVal) * chartHeight);
          return { x, y, label, val };
        });

        pts.forEach((pt, i) => {
          path += (i === 0 ? 'M ' : ' L ') + pt.x + ' ' + pt.y;
        });

        areaPath = path + ' L ' + pts[pts.length - 1].x + ' ' + (height - padBottom) + ' L ' + pts[0].x + ' ' + (height - padBottom) + ' Z';

        let svg = '<svg class="chart" viewBox="0 0 ' + width + ' ' + height + '">';
        svg += '<defs><linearGradient id="area-grad-' + widget.id + '" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="var(--primary)" stop-opacity="0.35"/><stop offset="100%" stop-color="var(--primary)" stop-opacity="0.0"/></linearGradient></defs>';
        svg += '<path d="' + areaPath + '" fill="url(#area-grad-' + widget.id + ')" opacity="0.4" />';
        svg += '<path d="' + path + '" class="chart-line" />';
        svg += '<line x1="' + padX + '" y1="' + (height - padBottom) + '" x2="' + (width - padX) + '" y2="' + (height - padBottom) + '" class="axis-line" />';
        pts.forEach(pt => {
          const isSelected = activeFilters[dim]?.selected?.has(pt.label);
          svg += '<circle cx="' + pt.x + '" cy="' + pt.y + '" r="' + (isSelected ? 5.5 : 3.5) + '" fill="' + (isSelected ? 'var(--prism-warning)' : 'var(--primary)') + '" ' +
            'data-action="toggle-filter" data-field="' + escapeHtml(dim) + '" data-value="' + escapeHtml(pt.label) + '" ' +
            'data-tooltip="' + escapeHtml(pt.label + ': ' + pt.val.toLocaleString()) + '" style="cursor:pointer;" />';
          svg += '<text class="axis-text" x="' + pt.x + '" y="' + (height - 10) + '" text-anchor="middle">' + escapeHtml(pt.label.slice(0, 10)) + '</text>';
        });
        svg += '</svg>';
        container.innerHTML = svg;
      }
    }

    // 4. DONUT / PIE CHART WITH CROSS-FILTERING (LENS AUTHENTIC 60/40 SPLIT)
    function renderDonut(widget, rows, container, tableName) {
      const dim = widget.config?.dimensionField || widget.config?.dimensions?.[0] || 'status';
      const measure = widget.config?.metricField || widget.config?.measures?.[0] || 'burn_rate';
      const agg = widget.config?.aggregation || 'COUNT';

      const groups = {};
      rows.forEach(r => {
        const rawDim = resolveFieldValue(r, tableName, dim);
        const k = String(rawDim !== undefined && rawDim !== null ? rawDim : 'Unknown');
        const v = Number(resolveFieldValue(r, tableName, measure)) || 1;
        groups[k] = (groups[k] || 0) + (agg === 'COUNT' ? 1 : v);
      });

      const entries = Object.entries(groups).sort((a, b) => b[1] - a[1]).slice(0, 7);
      const total = entries.reduce((s, e) => s + e[1], 0) || 1;
      const colors = [
        'var(--prism-primary, #38bdf8)',
        'var(--prism-secondary, #818cf8)',
        '#10b981',
        '#f59e0b',
        '#ec4899',
        '#8b5cf6',
        '#06b6d4',
      ];

      const radius = 78;
      const innerRadius = 48;
      let startAngle = -Math.PI / 2;

      let pathsHtml = '';
      const sliceDataList = [];

      entries.forEach(([label, val], idx) => {
        const pct = val / total;
        const angle = pct * Math.PI * 2;
        const clampedAngle = Math.min(angle, Math.PI * 2 * 0.9999);
        const endAngle = startAngle + clampedAngle;

        const x1 = (radius * Math.cos(startAngle)).toFixed(2);
        const y1 = (radius * Math.sin(startAngle)).toFixed(2);
        const x2 = (radius * Math.cos(endAngle)).toFixed(2);
        const y2 = (radius * Math.sin(endAngle)).toFixed(2);

        const ix1 = (innerRadius * Math.cos(endAngle)).toFixed(2);
        const iy1 = (innerRadius * Math.sin(endAngle)).toFixed(2);
        const ix2 = (innerRadius * Math.cos(startAngle)).toFixed(2);
        const iy2 = (innerRadius * Math.sin(startAngle)).toFixed(2);

        const largeArc = clampedAngle > Math.PI ? 1 : 0;
        const pathData = 'M ' + x1 + ' ' + y1 + ' A ' + radius + ' ' + radius + ' 0 ' + largeArc + ' 1 ' + x2 + ' ' + y2 + ' L ' + ix1 + ' ' + iy1 + ' A ' + innerRadius + ' ' + innerRadius + ' 0 ' + largeArc + ' 0 ' + ix2 + ' ' + iy2 + ' Z';

        const color = colors[idx % colors.length];
        const isSelected = activeFilters[dim]?.selected?.has(label);
        const hasDimFilter = Boolean(activeFilters[dim]?.selected?.size);

        sliceDataList.push({
          label,
          val,
          percent: Math.round(pct * 100),
          color,
          pathData,
          isSelected,
        });

        const sliceOpacity = hasDimFilter ? (isSelected ? '1' : '0.3') : '0.92';
        const strokeColor = isSelected ? '#ffffff' : 'var(--card)';
        const strokeWidth = isSelected ? '2.5' : '1.5';

        pathsHtml += '<path class="donut-slice donut-slice-' + escapeHtml(widget.id) + '-' + idx + '" d="' + pathData + '" fill="' + color + '" ' +
          'opacity="' + sliceOpacity + '" stroke="' + strokeColor + '" stroke-width="' + strokeWidth + '" ' +
          'style="cursor:pointer; transition:opacity 0.15s ease, transform 0.15s ease;" ' +
          'data-action="toggle-filter" data-field="' + escapeHtml(dim) + '" data-value="' + escapeHtml(label) + '" ' +
          'data-donut-widget="' + escapeHtml(widget.id) + '" data-donut-idx="' + idx + '" data-donut-val="' + val + '" data-donut-pct="' + Math.round(pct * 100) + '" data-donut-total="' + total + '" />';

        startAngle = endAngle;
      });

      const formattedTotal = typeof total === 'number' && total >= 1000 ? total.toLocaleString(undefined, { maximumFractionDigits: 1 }) : (typeof total === 'number' ? total.toFixed(1).replace(/\\.0$/, '') : String(total));

      let legendHtml = '<div class="donut-legend-list">';
      sliceDataList.forEach((s, idx) => {
        const isSelected = s.isSelected;
        legendHtml += '<div class="donut-legend-item' + (isSelected ? ' selected' : '') + '" ' +
          'data-action="toggle-filter" data-field="' + escapeHtml(dim) + '" data-value="' + escapeHtml(s.label) + '" ' +
          'data-donut-widget="' + escapeHtml(widget.id) + '" data-donut-idx="' + idx + '" data-donut-val="' + s.val + '" data-donut-pct="' + s.percent + '" data-donut-total="' + total + '" ' +
          'title="' + escapeHtml(s.label) + ': ' + s.val.toLocaleString() + ' (' + s.percent + '%)">' +
            '<span class="donut-legend-dot" style="background:' + s.color + '"></span>' +
            '<span class="donut-legend-label">' + escapeHtml(s.label) + '</span>' +
            '<span class="donut-legend-percent">' + s.percent + '%</span>' +
        '</div>';
      });
      legendHtml += '</div>';

      container.innerHTML = '<div class="donut-widget-layout">' +
        '<div class="donut-svg-wrap">' +
          '<svg viewBox="-100 -100 200 200" class="donut-svg">' +
            pathsHtml +
            '<g id="donut-center-' + widget.id + '" class="donut-center-group" style="pointer-events:none;">' +
              '<text id="donut-center-val-' + widget.id + '" x="0" y="-6" text-anchor="middle" dominant-baseline="central" class="donut-center-val">' + formattedTotal + '</text>' +
              '<text id="donut-center-lbl-' + widget.id + '" x="0" y="12" text-anchor="middle" dominant-baseline="central" class="donut-center-sub">Total</text>' +
            '</g>' +
          '</svg>' +
        '</div>' +
        '<div class="donut-legend-wrap">' +
          legendHtml +
        '</div>' +
      '</div>';
    }

    function hoverDonutSlice(widgetId, idx, label, val, percent) {
      const valEl = document.getElementById('donut-center-val-' + widgetId);
      const lblEl = document.getElementById('donut-center-lbl-' + widgetId);
      if (valEl) valEl.textContent = typeof val === 'number' && val >= 1000 ? val.toLocaleString(undefined, { maximumFractionDigits: 1 }) : (typeof val === 'number' ? val.toFixed(1).replace(/\\.0$/, '') : String(val));
      if (lblEl) lblEl.textContent = percent + '%';
    }

    function unhoverDonutSlice(widgetId, total) {
      const valEl = document.getElementById('donut-center-val-' + widgetId);
      const lblEl = document.getElementById('donut-center-lbl-' + widgetId);
      if (valEl) valEl.textContent = typeof total === 'number' && total >= 1000 ? total.toLocaleString(undefined, { maximumFractionDigits: 1 }) : (typeof total === 'number' ? total.toFixed(1).replace(/\\.0$/, '') : String(total));
      if (lblEl) lblEl.textContent = 'Total';
    }

    // 5. INTERACTIVE VIRTUAL DATA TABLE
    function renderTable(widget, rows, container, tableName) {
      // Determine columns dynamically from table schema or row keys
      const tableMeta = (window.__PARALLAX_DATA__.tables || []).find(t => t.name === tableName);
      const schemaCols = (tableMeta && Array.isArray(tableMeta.columns)) ? tableMeta.columns.map(c => c.name) : [];
      const rowCols = Object.keys(rows[0] || {});
      const allCols = rowCols.length > 0 ? rowCols : schemaCols;
      const preferredApogeeCols = ['task_id', 'title', 'project_name', 'orbit_level', 'burn_rate', 'status'];
      let displayCols = allCols.slice(0, 6);
      if (tableName === 'fact_tasks' && preferredApogeeCols.every(c => allCols.includes(c))) {
        displayCols = preferredApogeeCols;
      }

      if (!tableSortCol || !displayCols.includes(tableSortCol)) {
        tableSortCol = displayCols[0] || '';
      }

      const filterCol = widget.config?.dimensionField || (displayCols.includes('status') ? 'status' : (displayCols.find(c => rows[0] && typeof resolveFieldValue(rows[0], tableName, c) === 'string') || ''));

      // Filter by search query
      let filtered = rows.slice();
      if (tableSearchQuery.trim()) {
        const q = tableSearchQuery.toLowerCase();
        filtered = filtered.filter(r => {
          return displayCols.some(col => {
            const v = String(resolveFieldValue(r, tableName, col) ?? '').toLowerCase();
            return v.includes(q);
          });
        });
      }

      // Sort rows
      if (tableSortCol) {
        filtered.sort((a, b) => {
          const valA = resolveFieldValue(a, tableName, tableSortCol);
          const valB = resolveFieldValue(b, tableName, tableSortCol);
          if (valA === valB) return 0;
          if (valA === undefined || valA === null) return 1;
          if (valB === undefined || valB === null) return -1;
          if (valA < valB) return tableSortAsc ? -1 : 1;
          if (valA > valB) return tableSortAsc ? 1 : -1;
          return 0;
        });
      }

      const totalRows = filtered.length;
      const totalPages = Math.max(1, Math.ceil(totalRows / tablePageSize));
      const startIdx = tablePageIndex * tablePageSize;
      const pageRows = filtered.slice(startIdx, startIdx + tablePageSize);

      let html = '<div class="table-wrapper">' +
        '<div class="table-toolbar">' +
          '<div style="display:flex; align-items:center; gap:8px;">' +
            '<input type="text" class="table-search-input" placeholder="Search rows..." value="' + escapeHtml(tableSearchQuery) + '" data-action="table-search" />' +
            '<span class="table-meta-tag">' + totalRows + ' rows</span>' +
          '</div>' +
          (filterCol ? '<span class="table-meta-tag">Click row to filter ' + escapeHtml(filterCol.replace(/_/g, ' ')) + '</span>' : '') +
        '</div>' +
        '<div class="table-scroll-container">' +
          '<table class="data-table">' +
            '<thead><tr>';

      displayCols.forEach(col => {
        const isCurrentSort = tableSortCol === col;
        const arrow = isCurrentSort ? (tableSortAsc ? ' ▲' : ' ▼') : '';
        html += '<th data-action="table-sort" data-col="' + escapeHtml(col) + '">' + escapeHtml(col.replace(/_/g, ' ').toUpperCase()) + arrow + '</th>';
      });

      html += '</tr></thead><tbody>';

      if (pageRows.length === 0) {
        html += '<tr><td colspan="' + Math.max(1, displayCols.length) + '" style="text-align:center; padding:24px; color:var(--text-muted);">No matching records</td></tr>';
      } else {
        pageRows.forEach(r => {
          const filterVal = filterCol ? resolveFieldValue(r, tableName, filterCol) : undefined;
          const filterValStr = filterVal !== undefined && filterVal !== null ? String(filterVal) : '';
          const isSelected = Boolean(filterCol && activeFilters[filterCol]?.selected?.has(filterValStr));
          const rowAttrs = filterCol && filterValStr
            ? ' data-action="toggle-filter" data-field="' + escapeHtml(filterCol) + '" data-value="' + escapeHtml(filterValStr) + '"'
            : '';

          html += '<tr class="' + (isSelected ? 'selected' : '') + '"' + rowAttrs + '>';
          displayCols.forEach(col => {
            const raw = resolveFieldValue(r, tableName, col);
            let displayVal = escapeHtml(typeof raw === 'number' ? raw.toLocaleString() : String(raw ?? ''));
            if (col === 'status') {
              displayVal = '<span class="status-tag status-' + escapeHtml(String(raw ?? '')) + '">' + displayVal + '</span>';
            } else if (col === 'task_id') {
              displayVal = '<span style="color:var(--primary); font-weight:600;">#' + displayVal + '</span>';
            } else if (col === 'burn_rate') {
              displayVal = '<span style="color:var(--prism-success); font-weight:600;">' + (Number(raw) || 0).toFixed(1) + '</span>';
            }
            html += '<td>' + displayVal + '</td>';
          });
          html += '</tr>';
        });
      }

      html += '</tbody></table></div>' +
        '<div class="table-pagination">' +
          '<span>Page ' + (tablePageIndex + 1) + ' of ' + totalPages + '</span>' +
          '<div style="display:flex; gap:6px;">' +
            '<button class="page-btn" data-action="prev-table-page" ' + (tablePageIndex === 0 ? 'disabled' : '') + '>&larr; Prev</button>' +
            '<button class="page-btn" data-action="next-table-page" data-total-pages="' + totalPages + '" ' + (tablePageIndex >= totalPages - 1 ? 'disabled' : '') + '>Next &rarr;</button>' +
          '</div>' +
        '</div>' +
      '</div>';

      container.innerHTML = html;
    }

    // 6. CATEGORY FILTER SLICER
    function renderCategorySlicer(widget, rows, container, tableName) {
      const field = widget.config?.dimensionField || 'status';
      const cleanField = field.includes('.') ? field.split('.').pop() : field;
      
      const counts = {};
      rows.forEach(r => {
        const val = String(resolveFieldValue(r, tableName, field) ?? 'Unknown');
        counts[val] = (counts[val] || 0) + 1;
      });

      const activeFilter = activeFilters[field];
      const selectedSet = activeFilter?.selected || new Set();

      let html = '<div class="slicer-category-container">' +
        '<div class="slicer-header">' +
          '<span class="slicer-title">' + escapeHtml(cleanField.replace(/_/g, ' ').toUpperCase()) + '</span>' +
          '<button class="slicer-clear-btn" data-action="clear-filter" data-field="' + escapeHtml(field) + '">Reset</button>' +
        '</div>' +
        '<div class="slicer-pills-list">';

      Object.entries(counts).forEach(([val, count]) => {
        const isSelected = selectedSet.has(val);
        html += '<button class="slicer-pill' + (isSelected ? ' active' : '') + '" data-action="toggle-filter" data-field="' + escapeHtml(field) + '" data-value="' + escapeHtml(val) + '">' +
          '<span class="slicer-pill-label">' + escapeHtml(val) + '</span>' +
          '<span class="slicer-pill-count">' + count + '</span>' +
        '</button>';
      });

      html += '</div></div>';
      container.innerHTML = html;
    }

    // 7. DATE RANGE SLICER
    function renderDateSlicer(widget, rows, container, tableName) {
      const field = widget.config?.dimensionField || 'created_at';
      const cleanField = field.includes('.') ? field.split('.').pop() : field;

      let minDate = '';
      let maxDate = '';
      rows.forEach(r => {
        const val = String(resolveFieldValue(r, tableName, field) ?? '').slice(0, 10);
        if (val && (/^\\d{4}-\\d{2}-\\d{2}/.test(val) || /^\\d{8}/.test(val))) {
          if (!minDate || val < minDate) minDate = val;
          if (!maxDate || val > maxDate) maxDate = val;
        }
      });

      const currentFilter = activeFilters[field];
      const curMin = currentFilter?.min || minDate;
      const curMax = currentFilter?.max || maxDate;

      let html = '<div class="slicer-date-container">' +
        '<div class="slicer-header">' +
          '<span class="slicer-title">' + escapeHtml(cleanField.replace(/_/g, ' ').toUpperCase()) + ' RANGE</span>' +
          '<button class="slicer-clear-btn" data-action="clear-filter" data-field="' + escapeHtml(field) + '">Reset</button>' +
        '</div>' +
        '<div class="slicer-date-inputs">' +
          '<div class="date-input-group"><label>FROM</label><input type="date" value="' + escapeHtml(curMin) + '" data-action="date-range-min" data-field="' + escapeHtml(field) + '" data-other="' + escapeHtml(curMax) + '" /></div>' +
          '<div class="date-input-group"><label>TO</label><input type="date" value="' + escapeHtml(curMax) + '" data-action="date-range-max" data-field="' + escapeHtml(field) + '" data-other="' + escapeHtml(curMin) + '" /></div>' +
        '</div>' +
        '<div class="date-quick-chips">' +
          '<button class="date-chip" data-action="date-preset" data-field="' + escapeHtml(field) + '" data-preset="all" data-min="' + escapeHtml(minDate) + '" data-max="' + escapeHtml(maxDate) + '">All Time</button>' +
          '<button class="date-chip" data-action="date-preset" data-field="' + escapeHtml(field) + '" data-preset="30d" data-min="' + escapeHtml(minDate) + '" data-max="' + escapeHtml(maxDate) + '">Last 30 Days</button>' +
          '<button class="date-chip" data-action="date-preset" data-field="' + escapeHtml(field) + '" data-preset="90d" data-min="' + escapeHtml(minDate) + '" data-max="' + escapeHtml(maxDate) + '">Last Quarter</button>' +
        '</div>' +
      '</div>';
      container.innerHTML = html;
    }

    function handleDateRangeFilter(field, min, max) {
      if (!min && !max) {
        clearFilter(field);
        return;
      }
      activeFilters[field] = { type: 'date_range', min, max };
      updateActiveFiltersBanner();
      refreshWidgets();
    }

    function handleDatePreset(field, preset, minDate, maxDate) {
      if (preset === 'all') {
        clearFilter(field);
        return;
      }
      const now = new Date();
      let fromDate = new Date();
      if (preset === '30d') fromDate.setDate(now.getDate() - 30);
      if (preset === '90d') fromDate.setDate(now.getDate() - 90);
      const minStr = fromDate.toISOString().slice(0, 10);
      const maxStr = now.toISOString().slice(0, 10);
      handleDateRangeFilter(field, minStr, maxStr);
    }

    // 8. MULTI-DIMENSIONAL PIVOT MATRIX
    function renderPivotMatrix(widget, rows, container, tableName) {
      const rowDim = widget.config?.rowDimension || widget.config?.dimensionField || 'project_name';
      const colDim = widget.config?.columnDimension || 'orbit_level';
      const valField = widget.config?.metricField || 'burn_rate';
      const agg = widget.config?.aggregation || 'SUM';

      const rowKeys = new Set();
      const colKeys = new Set();
      const matrix = {};
      let maxVal = 0;

      rows.forEach(r => {
        const rVal = String(resolveFieldValue(r, tableName, rowDim) ?? 'Total');
        const cVal = String(resolveFieldValue(r, tableName, colDim) ?? 'General');
        const num = Number(resolveFieldValue(r, tableName, valField)) || 0;

        rowKeys.add(rVal);
        colKeys.add(cVal);
        if (!matrix[rVal]) matrix[rVal] = {};
        if (!matrix[rVal][cVal]) matrix[rVal][cVal] = { sum: 0, count: 0 };
        matrix[rVal][cVal].sum += num;
        matrix[rVal][cVal].count += 1;
      });

      const sortedRows = Array.from(rowKeys).sort();
      const sortedCols = Array.from(colKeys).sort();

      sortedRows.forEach(r => {
        sortedCols.forEach(c => {
          const cell = matrix[r]?.[c];
          if (cell) {
            const v = agg === 'COUNT' ? cell.count : cell.sum;
            if (v > maxVal) maxVal = v;
          }
        });
      });

      let html = '<div class="pivot-wrapper"><table class="pivot-table"><thead><tr>' +
        '<th class="pivot-corner">' + escapeHtml(rowDim.replace(/.*\\./, '').toUpperCase()) + ' \\ ' + escapeHtml(colDim.replace(/.*\\./, '').toUpperCase()) + '</th>';

      sortedCols.forEach(c => {
        html += '<th class="pivot-col-header">' + escapeHtml(c) + '</th>';
      });
      html += '<th class="pivot-col-header pivot-total">Total</th></tr></thead><tbody>';

      sortedRows.forEach(r => {
        let rowSum = 0;
        let rowCount = 0;
        html += '<tr><td class="pivot-row-header">' + escapeHtml(r) + '</td>';

        sortedCols.forEach(c => {
          const cell = matrix[r]?.[c];
          const val = cell ? (agg === 'COUNT' ? cell.count : cell.sum) : 0;
          if (cell) {
            rowSum += cell.sum;
            rowCount += cell.count;
          }
          const intensity = maxVal > 0 ? (val / maxVal) : 0;
          const bgRgba = 'rgba(56, 189, 248, ' + (intensity * 0.4).toFixed(2) + ')';
          html += '<td class="pivot-cell" style="background:' + bgRgba + ';" title="' + escapeHtml(r) + ' × ' + escapeHtml(c) + ': ' + val.toLocaleString() + '">' +
            (val > 0 ? val.toLocaleString(undefined, { maximumFractionDigits: 1 }) : '—') +
          '</td>';
        });

        const rowTotal = agg === 'COUNT' ? rowCount : rowSum;
        html += '<td class="pivot-cell pivot-total">' + rowTotal.toLocaleString(undefined, { maximumFractionDigits: 1 }) + '</td></tr>';
      });

      html += '</tbody></table></div>';
      container.innerHTML = html;
    }

    function handleTableSearch(val) {
      tableSearchQuery = val;
      tablePageIndex = 0;
      refreshWidgets();
    }

    function handleTableSort(col) {
      if (tableSortCol === col) {
        tableSortAsc = !tableSortAsc;
      } else {
        tableSortCol = col;
        tableSortAsc = true;
      }
      refreshWidgets();
    }

    function renderParameterSlider(widget, container) {
      const cfg = widget.config || {};
      const paramName = cfg.paramName || widget.id.replace(/[^a-zA-Z0-9_]/g, '_') || 'growth_rate';
      const min = cfg.paramMin ?? 0;
      const max = cfg.paramMax ?? 2.0;
      const step = cfg.paramStep ?? 0.05;
      const defaultVal = cfg.paramDefault ?? 1.0;
      const unit = cfg.paramUnit || 'x';

      if (activeParameters[paramName] === undefined) {
        activeParameters[paramName] = defaultVal;
      }
      const cur = activeParameters[paramName];

      function formatVal(v) {
        if (unit === '%') return Math.round(v * 100) + '%';
        if (unit === '$') return '$' + Number(v).toLocaleString();
        return Number(v).toFixed(step < 0.1 ? 2 : 1) + unit;
      }

      container.innerHTML = '<div class="param-slider-wrap">' +
        '<div class="param-slider-header">' +
          '<span class="param-badge">{{' + escapeHtml(paramName) + '}}</span>' +
          (cur !== defaultVal ? '<button class="param-preset-btn" data-action="reset-param" data-param="' + escapeHtml(paramName) + '" data-value="' + defaultVal + '">Reset</button>' : '') +
        '</div>' +
        '<div>' +
          '<div class="param-hero-val" id="param-val-' + escapeHtml(paramName) + '">' + formatVal(cur) + '</div>' +
          '<div class="param-hero-sub">⚡ 60 FPS Dynamic Multiplier</div>' +
        '</div>' +
        '<div>' +
          '<input type="range" class="param-range-input" id="param-input-' + escapeHtml(paramName) + '" min="' + min + '" max="' + max + '" step="' + step + '" value="' + cur + '">' +
          '<div class="param-ticks" style="margin-top: 6px;">' +
            '<span>' + min + unit + '</span>' +
            '<button class="param-preset-btn" data-action="set-param" data-param="' + escapeHtml(paramName) + '" data-value="' + defaultVal + '">Default (' + defaultVal + unit + ')</button>' +
            '<span>' + max + unit + '</span>' +
          '</div>' +
        '</div>' +
      '</div>';

      const slider = document.getElementById('param-input-' + paramName);
      if (slider) {
        slider.oninput = (e) => {
          const val = parseFloat(e.target.value);
          activeParameters[paramName] = val;
          const label = document.getElementById('param-val-' + paramName);
          if (label) label.textContent = formatVal(val);
          refreshWidgets();
        };
      }
    }

    function setParam(name, val) {
      activeParameters[name] = val;
      refreshWidgets();
    }

    function resetParam(name, defaultVal) {
      activeParameters[name] = defaultVal;
      refreshWidgets();
    }

    function prevTablePage() {
      if (tablePageIndex > 0) {
        tablePageIndex--;
        refreshWidgets();
      }
    }

    function nextTablePage(totalPages) {
      if (tablePageIndex < totalPages - 1) {
        tablePageIndex++;
        refreshWidgets();
      }
    }

    // Interactive Cross-Filter Controller
    function toggleFilter(field, val) {
      if (!val || val === 'undefined') return;
      if (!activeFilters[field]) {
        activeFilters[field] = { type: 'category', selected: new Set() };
      }
      if (activeFilters[field].selected.has(val)) {
        activeFilters[field].selected.delete(val);
        if (activeFilters[field].selected.size === 0) {
          delete activeFilters[field];
        }
      } else {
        activeFilters[field].selected.add(val);
      }
      updateActiveFiltersBanner();
      refreshWidgets();
    }

    function clearFilter(field) {
      if (activeFilters[field]) {
        delete activeFilters[field];
        updateActiveFiltersBanner();
        refreshWidgets();
      }
    }

    function clearAllFilters() {
      for (const k of Object.keys(activeFilters)) {
        delete activeFilters[k];
      }
      tableSearchQuery = '';
      tablePageIndex = 0;
      updateActiveFiltersBanner();
      refreshWidgets();
    }

    function updateActiveFiltersBanner() {
      const banner = document.getElementById('active-filters-bar');
      const pillsWrap = document.getElementById('filter-pills-wrap');
      pillsWrap.innerHTML = '';

      const filterKeys = Object.keys(activeFilters);
      if (filterKeys.length === 0) {
        banner.classList.remove('visible');
        return;
      }

      banner.classList.add('visible');
      filterKeys.forEach(field => {
        const filter = activeFilters[field];
        if (filter.selected) {
          filter.selected.forEach(val => {
            const pill = document.createElement('span');
            pill.className = 'filter-pill';
            pill.innerHTML = escapeHtml(field.replace(/.*\\./, '')) + ': <b>' + escapeHtml(val) + '</b> ✕';
            pill.onclick = () => toggleFilter(field, val);
            pillsWrap.appendChild(pill);
          });
        }
      });
    }

    function refreshWidgets() {
      const page = window.__PARALLAX_DATA__.pages.find(p => p.id === activePageId);
      if (!page) return;
      page.widgets.forEach(w => {
        const body = document.getElementById('widget-body-' + w.id);
        if (body) renderWidget(w, body);
      });
    }

    function showTooltip(e, text) {
      const tt = document.getElementById('chart-tooltip');
      tt.textContent = text;
      tt.style.left = (e.clientX + 12) + 'px';
      tt.style.top = (e.clientY + 12) + 'px';
      tt.style.display = 'block';
    }

    function hideTooltip() {
      document.getElementById('chart-tooltip').style.display = 'none';
    }

    function escapeHtml(str) {
      return String(str || '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#039;');
    }

    if (document.readyState === 'loading') {
      window.addEventListener('DOMContentLoaded', init);
    } else {
      init();
    }
  </script>
</body>
</html>`;
}

function escapeHtml(str: string): string {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}
