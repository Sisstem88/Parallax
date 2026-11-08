import { CanvasPage } from '../components/canvas/canvasTypes';
import { TableSummary } from '../store/catalogStore';
import { ParallaxEngine } from '@parallax/query-client';

export interface StandaloneExportOptions {
  projectName: string;
  dashboardTitle?: string;
  subtitle?: string;
  pages: CanvasPage[];
  tables: TableSummary[];
  themeMode?: 'dark' | 'light';
  includeHeader?: boolean;
}

/**
 * Generates a self-contained, 100% offline interactive HTML dashboard.
 * Contains embedded dataset, query evaluator, multi-page canvas, and interactive slicers.
 * Opens in any browser with zero servers and zero external network requests.
 */
export async function generateStandaloneHtml(options: StandaloneExportOptions): Promise<string> {
  const {
    projectName,
    dashboardTitle,
    subtitle,
    pages,
    tables,
    themeMode = 'dark',
    includeHeader = true,
  } = options;

  const displayTitle = (dashboardTitle || projectName).replace(/_/g, ' ').trim() || 'Executive Analytics';

  // Extract all table rows from DuckDB engine
  const engine = ParallaxEngine.getInstance();
  const tablesData: Record<string, any[]> = {};

  for (const t of tables) {
    try {
      const res = await engine.rawQuery(`SELECT * FROM "${t.name.replace(/"/g, '""')}";`);
      tablesData[t.name] = res.rows;
    } catch {
      tablesData[t.name] = t.previewRows || [];
    }
  }

  const exportPayload = {
    projectName,
    dashboardTitle: displayTitle,
    subtitle: subtitle || undefined,
    generatedAt: new Date().toISOString(),
    pages,
    tables: tables.map((t) => ({
      name: t.name,
      columns: t.columns,
      rowCount: tablesData[t.name]?.length || t.rowCount,
    })),
    data: tablesData,
    themeMode,
  };

  const payloadJson = JSON.stringify(exportPayload).replace(/<\/script>/gi, '<\\/script>');

  return `<!DOCTYPE html>
<html lang="en" class="${themeMode}">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${escapeHtml(displayTitle)}${subtitle ? ' — ' + escapeHtml(subtitle) : ''}</title>
  <style>
    :root {
      --bg: #0b0c10;
      --surface: #12141a;
      --card: #181b22;
      --card-hover: #1f232c;
      --border: #262a35;
      --text: #f0f2f5;
      --text-muted: #8b949e;
      --primary: #38bdf8;
      --secondary: #818cf8;
      --prism-primary: #38bdf8;
      --prism-secondary: #818cf8;
      --primary-glow: rgba(56, 189, 248, 0.15);
      --success: #34d399;
      --accent: #a78bfa;
      --danger: #f87171;
      --font: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
      --font-mono: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
    }

    html.light {
      --bg: #f8fafc;
      --surface: #ffffff;
      --card: #f1f5f9;
      --card-hover: #e2e8f0;
      --border: #cbd5e1;
      --text: #0f172a;
      --text-muted: #64748b;
      --primary: #0284c7;
      --secondary: #6366f1;
      --prism-primary: #0284c7;
      --prism-secondary: #6366f1;
      --primary-glow: rgba(2, 132, 199, 0.15);
      --success: #16a34a;
      --accent: #7c3aed;
      --danger: #dc2626;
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
      padding: 0 20px;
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
      line-height: 1.2;
    }

    .header-meta {
      font-size: 11px;
      color: var(--text-muted);
      font-family: var(--font-mono);
      display: flex;
      align-items: center;
      gap: 12px;
    }

    /* Multi-Page Navigation Bar */
    .tab-bar {
      background: var(--surface);
      border-bottom: 1px solid var(--border);
      padding: 6px 20px;
      display: flex;
      gap: 8px;
      align-items: center;
      overflow-x: auto;
    }

    .tab-btn {
      padding: 6px 14px;
      border-radius: 8px;
      font-size: 12px;
      font-weight: 500;
      color: var(--text-muted);
      background: transparent;
      border: 1px solid transparent;
      cursor: pointer;
      display: flex;
      align-items: center;
      gap: 6px;
      transition: all 0.15s ease;
      white-space: nowrap;
    }

    .tab-btn:hover {
      color: var(--text);
      background: var(--card);
    }

    .tab-btn.active {
      color: var(--text);
      background: var(--card);
      border-color: rgba(56, 189, 248, 0.4);
      box-shadow: 0 2px 8px rgba(0, 0, 0, 0.2);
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
      max-width: 1520px;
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
      padding: 18px;
      display: flex;
      flex-direction: column;
      position: relative;
      box-shadow: 0 4px 16px rgba(0, 0, 0, 0.25);
      transition: border-color 0.15s ease, box-shadow 0.15s ease;
      box-sizing: border-box;
      overflow: hidden;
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

    .widget-title {
      font-size: 13px;
      font-weight: 600;
      color: var(--text);
      letter-spacing: 0.2px;
    }

    .widget-sub {
      font-size: 11px;
      color: var(--text-muted);
      font-family: var(--font-mono);
      margin-top: 2px;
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
    .widget-card.type-kpi {
      padding: 18px 20px;
    }

    .widget-card.type-kpi .widget-body {
      justify-content: center;
    }

    .kpi-container {
      display: flex;
      flex-direction: column;
      justify-content: center;
      align-items: flex-start;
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
      margin-top: 6px;
      font-family: var(--font-mono);
      font-weight: 600;
    }

    /* Slicer Controls */
    .slicer-card {
      background: linear-gradient(180deg, var(--card) 0%, rgba(24, 27, 34, 0.7) 100%);
      border-color: rgba(56, 189, 248, 0.25);
    }

    .slicer-label {
      font-size: 11px;
      font-family: var(--font-mono);
      color: var(--primary);
      text-transform: uppercase;
      letter-spacing: 0.5px;
      margin-bottom: 8px;
      display: flex;
      justify-content: space-between;
    }

    .slider-track-wrap {
      margin: 12px 0 8px;
      padding: 0 4px;
    }

    input[type=range] {
      width: 100%;
      accent-color: var(--primary);
      cursor: pointer;
    }

    .category-pills {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
      margin-top: 8px;
      max-height: 140px;
      overflow-y: auto;
    }

    .category-pill {
      font-size: 11px;
      padding: 4px 10px;
      border-radius: 6px;
      background: var(--surface);
      border: 1px solid var(--border);
      color: var(--text-muted);
      cursor: pointer;
      user-select: none;
      transition: all 0.15s ease;
    }

    .category-pill:hover {
      border-color: var(--primary);
      color: var(--text);
    }

    .category-pill.selected {
      background: rgba(56, 189, 248, 0.15);
      border-color: var(--primary);
      color: var(--primary);
      font-weight: 600;
    }

    /* SVG Chart Elements */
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
      transition: opacity 0.15s ease, fill 0.15s ease;
    }

    .chart-bar:hover {
      opacity: 1;
      fill: #7dd3fc;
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

    /* Table & Matrix */
    .data-table-wrap {
      overflow: auto;
      max-height: 280px;
      border-radius: 8px;
      border: 1px solid var(--border);
    }

    table.data-table {
      width: 100%;
      border-collapse: collapse;
      font-size: 12px;
      text-align: left;
    }

    table.data-table th {
      position: sticky;
      top: 0;
      background: var(--surface);
      padding: 8px 12px;
      color: var(--text-muted);
      font-weight: 600;
      border-bottom: 1px solid var(--border);
      font-family: var(--font-mono);
      font-size: 11px;
    }

    table.data-table td {
      padding: 8px 12px;
      border-bottom: 1px solid rgba(255, 255, 255, 0.05);
      color: var(--text);
      font-feature-settings: "tnum";
    }

    table.data-table tr:hover td {
      background: var(--card-hover);
    }

    /* Tooltip */
    #chart-tooltip {
      position: fixed;
      pointer-events: none;
      background: var(--surface);
      border: 1px solid var(--border);
      padding: 6px 10px;
      border-radius: 6px;
      font-size: 11px;
      font-family: var(--font-mono);
      color: var(--text);
      box-shadow: 0 4px 12px rgba(0, 0, 0, 0.5);
      z-index: 100;
      display: none;
    }
  </style>
</head>
<body>
  ${
    includeHeader
      ? `
  <header>
    <div class="brand">
      <div class="logo-badge" title="Parallax Analytics">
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
      </div>
      <div class="title-group">
        <h1 class="dashboard-title">${escapeHtml(displayTitle)}</h1>
        ${subtitle ? `<span class="dashboard-subtitle">${escapeHtml(subtitle)}</span>` : ''}
      </div>
    </div>
    <div class="header-meta">
      <span>${escapeHtml(new Date().toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' }))}</span>
    </div>
  </header>
  `
      : ''
  }

  <nav class="tab-bar" id="tab-bar"></nav>
  <main class="canvas" id="canvas-container"></main>
  <div id="chart-tooltip"></div>

  <script>
    // Embedded Self-Contained Project Payload
    window.__PARALLAX_DATA__ = ${payloadJson};

    // Global Interactive State
    let activePageId = window.__PARALLAX_DATA__.pages[0]?.id || 'page-1';
    const activeFilters = {};

    function init() {
      renderTabs();
      renderActivePage();
    }

    function renderTabs() {
      const bar = document.getElementById('tab-bar');
      bar.innerHTML = '';
      const pages = window.__PARALLAX_DATA__.pages;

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

    function renderActivePage() {
      const container = document.getElementById('canvas-container');
      container.innerHTML = '';

      const page = window.__PARALLAX_DATA__.pages.find(p => p.id === activePageId) || window.__PARALLAX_DATA__.pages[0];
      if (!page || !page.widgets || page.widgets.length === 0) {
        container.innerHTML = '<div style="grid-column: span 12; text-align: center; padding: 60px; color: var(--text-muted);">This page has no widgets.</div>';
        return;
      }

      page.widgets.forEach(widget => {
        const chartType = widget.config?.chartType || (widget.id.startsWith('kpi') ? 'kpi' : widget.id.startsWith('table') ? 'table' : 'bar');
        const card = document.createElement('div');
        card.className = 'widget-card' + (chartType.includes('slicer') ? ' slicer-card' : '') + ' type-' + chartType;
        
        // Responsive 12-column grid mapping based on widget dimensions
        const colSpan = Math.min(12, Math.max(3, Math.round((widget.width || 400) / 110)));
        card.style.gridColumn = 'span ' + colSpan;

        // Proportional, executive height matching widget role
        let cardHeight = 320;
        if (chartType === 'kpi') {
          cardHeight = 160;
        } else if (chartType.includes('slicer')) {
          cardHeight = 150;
        } else if (chartType === 'table' || chartType === 'pivot_matrix') {
          cardHeight = 380;
        } else if (widget.height && widget.height >= 160 && widget.height <= 500) {
          cardHeight = widget.height;
        }
        card.style.height = cardHeight + 'px';

        const header = document.createElement('div');
        header.className = 'widget-header';
        header.innerHTML = '<div><div class="widget-title">' + escapeHtml(widget.title || chartType) + '</div><div class="widget-sub">' + (widget.config?.table ? escapeHtml(widget.config.table) : '') + '</div></div>';
        card.appendChild(header);

        const body = document.createElement('div');
        body.className = 'widget-body';
        body.id = 'widget-body-' + widget.id;
        card.appendChild(body);

        container.appendChild(card);
        renderWidget(widget, body);
      });
    }

    // Query Evaluator & Interactive Visual Renderer
    function renderWidget(widget, container) {
      const chartType = widget.config?.chartType || (widget.id.startsWith('kpi') ? 'kpi' : widget.id.startsWith('table') ? 'table' : 'bar');
      const tableName = widget.config?.table || Object.keys(window.__PARALLAX_DATA__.data)[0] || 'fact_tasks';
      const rawRows = window.__PARALLAX_DATA__.data[tableName] || [];

      // Apply active global slicers to rows
      const rows = applyFilters(rawRows, tableName);

      switch (chartType) {
        case 'kpi':
          renderKpi(widget, rows, container);
          break;
        case 'bar':
        case 'line':
        case 'area':
        case 'radar':
          renderChart(widget, rows, container);
          break;
        case 'donut':
          renderDonut(widget, rows, container);
          break;
        case 'table':
          renderTable(widget, rows, container);
          break;
        case 'pivot_matrix':
          renderMatrix(widget, rows, container);
          break;
        case 'slicer_date':
        case 'date_range_slicer':
          renderDateSlicer(widget, rawRows, container);
          break;
        case 'slicer_category':
        case 'category_slicer':
          renderCategorySlicer(widget, rawRows, container);
          break;
        default:
          container.innerHTML = '<div class="kpi-value">' + rows.length.toLocaleString() + '</div><div class="kpi-label">Total Rows</div>';
      }
    }

    function applyFilters(rows, tableName) {
      return rows.filter(row => {
        for (const [key, filter] of Object.entries(activeFilters)) {
          if (filter.type === 'category' && filter.selected && filter.selected.size > 0) {
            const val = String(row[key] ?? '');
            if (!filter.selected.has(val)) return false;
          }
          if (filter.type === 'date_range') {
            const val = row[key];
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

    function renderKpi(widget, rows, container) {
      const measureField = widget.config?.metricField || widget.config?.measures?.[0] || widget.config?.measure;
      const agg = widget.config?.aggregation || 'SUM';
      let val = 0;

      if (!measureField || measureField === '*' || agg === 'COUNT') {
        val = rows.length;
      } else if (agg === 'AVG') {
        const sum = rows.reduce((s, r) => s + (Number(r[measureField]) || 0), 0);
        val = rows.length ? sum / rows.length : 0;
      } else if (agg === 'MIN') {
        val = rows.length ? Math.min(...rows.map(r => Number(r[measureField]) || 0)) : 0;
      } else if (agg === 'MAX') {
        val = rows.length ? Math.max(...rows.map(r => Number(r[measureField]) || 0)) : 0;
      } else {
        val = rows.reduce((sum, r) => sum + (Number(r[measureField]) || 0), 0);
      }

      const formatted = typeof val === 'number' && val > 1000 ? val.toLocaleString(undefined, { maximumFractionDigits: 1 }) : val.toLocaleString();
      container.innerHTML = '<div class="kpi-container"><div class="kpi-value">' + formatted + '</div><div class="kpi-label">' + escapeHtml(widget.title || measureField || 'Total Count') + '</div></div>';
    }

    function renderChart(widget, rows, container) {
      const chartType = widget.config?.chartType || 'bar';
      const sampleRow = rows[0] || {};
      const dim = widget.config?.dimensionField || widget.config?.dimensions?.[0] || Object.keys(sampleRow)[1] || Object.keys(sampleRow)[0] || 'category';
      const measure = widget.config?.metricField || widget.config?.measures?.[0] || Object.keys(sampleRow)[0] || 'value';
      const agg = widget.config?.aggregation || 'COUNT';

      // Group by dimension
      const groups = {};
      rows.forEach(r => {
        const k = String(r[dim] ?? 'Unknown');
        const v = Number(r[measure]) || 1;
        groups[k] = (groups[k] || 0) + (agg === 'COUNT' ? 1 : v);
      });

      const entries = Object.entries(groups).slice(0, 15);
      if (entries.length === 0) {
        container.innerHTML = '<div style="margin:auto; color:var(--text-muted); font-size:12px;">No data matching active filters</div>';
        return;
      }

      const maxVal = Math.max(...entries.map(e => e[1]), 1);
      const width = container.clientWidth || 360;
      const height = container.clientHeight || 230;
      const padBottom = 32;
      const padTop = 16;
      const padX = 24;

      if (chartType === 'bar') {
        const count = Math.max(1, entries.length);
        const availWidth = width - padX * 2;
        const slotWidth = availWidth / count;
        // Clean bar width with 12px to 38px limit and proportional padding
        const barWidth = Math.max(12, Math.min(38, slotWidth * 0.65));
        let svg = '<svg class="chart" viewBox="0 0 ' + width + ' ' + height + '">';
        svg += '<line x1="' + padX + '" y1="' + (height - padBottom) + '" x2="' + (width - padX) + '" y2="' + (height - padBottom) + '" class="axis-line" />';

        const chartHeight = height - padBottom - padTop;
        entries.forEach(([label, val], idx) => {
          const slotCenter = padX + (idx + 0.5) * slotWidth;
          const x = slotCenter - barWidth / 2;
          const h = Math.max(4, (val / maxVal) * chartHeight);
          const y = height - padBottom - h;
          svg += '<rect class="chart-bar" x="' + x + '" y="' + y + '" width="' + barWidth + '" height="' + h + '" rx="4" onmousemove="showTooltip(event, \\'' + escapeHtml(label) + ': ' + val.toLocaleString() + '\\')" onmouseleave="hideTooltip()" />';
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
        svg += '<defs><linearGradient id="area-grad" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="var(--primary)" stop-opacity="0.35"/><stop offset="100%" stop-color="var(--primary)" stop-opacity="0.0"/></linearGradient></defs>';
        svg += '<path d="' + areaPath + '" class="chart-area" />';
        svg += '<path d="' + path + '" class="chart-line" />';
        svg += '<line x1="' + padX + '" y1="' + (height - padBottom) + '" x2="' + (width - padX) + '" y2="' + (height - padBottom) + '" class="axis-line" />';
        pts.forEach(pt => {
          svg += '<circle cx="' + pt.x + '" cy="' + pt.y + '" r="3.5" fill="var(--primary)" onmousemove="showTooltip(event, \\'' + escapeHtml(pt.label) + ': ' + pt.val.toLocaleString() + '\\')" onmouseleave="hideTooltip()" style="cursor:pointer;" />';
          svg += '<text class="axis-text" x="' + pt.x + '" y="' + (height - 10) + '" text-anchor="middle">' + escapeHtml(pt.label.slice(0, 10)) + '</text>';
        });
        svg += '</svg>';
        container.innerHTML = svg;
      }
    }

    function renderDonut(widget, rows, container) {
      const dim = widget.config?.dimensions?.[0] || 'category';
      const measure = widget.config?.measures?.[0] || 'value';

      const groups = {};
      rows.forEach(r => {
        const k = String(r[dim] ?? 'Unknown');
        groups[k] = (groups[k] || 0) + (Number(r[measure]) || 1);
      });

      const entries = Object.entries(groups).slice(0, 6);
      const total = entries.reduce((s, e) => s + e[1], 0) || 1;
      const colors = ['#38bdf8', '#818cf8', '#c084fc', '#34d399', '#f472b6', '#fbbf24'];

      let svg = '<svg viewBox="0 0 160 160" style="width:130px; height:130px; margin:auto;">';
      let cumulative = 0;

      entries.forEach(([label, val], i) => {
        const pct = val / total;
        const strokeDash = pct * 314;
        const offset = -cumulative * 314;
        svg += '<circle cx="80" cy="80" r="50" fill="none" stroke="' + colors[i % colors.length] + '" stroke-width="20" stroke-dasharray="' + strokeDash + ' 314" stroke-dashoffset="' + offset + '" onmousemove="showTooltip(event, \\'' + escapeHtml(label) + ': ' + Math.round(pct * 100) + '% (' + val.toLocaleString() + ')\\')" onmouseleave="hideTooltip()" style="cursor:pointer; transform:rotate(-90deg); transform-origin:center;" />';
        cumulative += pct;
      });

      svg += '</svg>';

      let legend = '<div style="display:flex; flex-wrap:wrap; gap:8px; justify-content:center; margin-top:8px;">';
      entries.forEach(([label, val], i) => {
        legend += '<span style="font-size:10px; color:var(--text-muted); display:flex; align-items:center; gap:4px;"><span style="width:8px; height:8px; border-radius:50%; background:' + colors[i % colors.length] + '"></span>' + escapeHtml(label) + '</span>';
      });
      legend += '</div>';

      container.innerHTML = '<div style="display:flex; flex-direction:column; align-items:center; justify-content:center; height:100%;">' + svg + legend + '</div>';
    }

    function renderTable(widget, rows, container) {
      const cols = widget.config?.dimensions || Object.keys(rows[0] || {}).slice(0, 5);
      let html = '<div class="data-table-wrap"><table class="data-table"><thead><tr>';
      cols.forEach(c => html += '<th>' + escapeHtml(c) + '</th>');
      html += '</tr></thead><tbody>';

      rows.slice(0, 50).forEach(r => {
        html += '<tr>';
        cols.forEach(c => {
          const v = r[c];
          html += '<td>' + escapeHtml(typeof v === 'number' ? v.toLocaleString() : String(v ?? '')) + '</td>';
        });
        html += '</tr>';
      });

      html += '</tbody></table></div>';
      container.innerHTML = html;
    }

    function renderMatrix(widget, rows, container) {
      renderTable(widget, rows, container);
    }

    function renderDateSlicer(widget, rawRows, container) {
      const field = widget.config?.filterField || 'order_date';
      const vals = rawRows.map(r => r[field]).filter(v => v !== null && v !== undefined);
      const min = Math.min(...vals.map(v => typeof v === 'number' ? v : new Date(v).getTime()));
      const max = Math.max(...vals.map(v => typeof v === 'number' ? v : new Date(v).getTime()));

      const curMin = activeFilters[field]?.min ?? min;
      const curMax = activeFilters[field]?.max ?? max;

      container.innerHTML = \`
        <div class="slicer-label">
          <span>Date Range</span>
          <span style="color:var(--text)">\${new Date(curMin).toLocaleDateString()} — \${new Date(curMax).toLocaleDateString()}</span>
        </div>
        <div class="slider-track-wrap">
          <input type="range" min="\${min}" max="\${max}" value="\${curMax}" id="slicer-\${widget.id}" />
        </div>
        <div style="display:flex; justify-content:space-between; font-size:10px; color:var(--text-muted); font-family:var(--font-mono);">
          <span>\${new Date(min).toLocaleDateString()}</span>
          <span>\${new Date(max).toLocaleDateString()}</span>
        </div>
      \`;

      const input = document.getElementById('slicer-' + widget.id);
      input.oninput = (e) => {
        const val = Number(e.target.value);
        activeFilters[field] = { type: 'date_range', min, max: val };
        refreshWidgets();
      };
    }

    function renderCategorySlicer(widget, rawRows, container) {
      const field = widget.config?.filterField || widget.config?.dimensions?.[0] || 'category';
      const distinct = Array.from(new Set(rawRows.map(r => String(r[field] ?? '')))).filter(Boolean).sort();

      if (!activeFilters[field]) {
        activeFilters[field] = { type: 'category', selected: new Set() };
      }

      let html = '<div class="slicer-label"><span>Select Filter</span><span style="cursor:pointer; color:var(--text-muted);" onclick="clearFilter(\\'' + field + '\\')">Clear</span></div>';
      html += '<div class="category-pills">';
      distinct.forEach(cat => {
        const isSel = activeFilters[field].selected.has(cat);
        html += '<span class="category-pill' + (isSel ? ' selected' : '') + '" onclick="toggleFilter(\\'' + field + '\\', \\'' + escapeHtml(cat) + '\\')">' + escapeHtml(cat) + '</span>';
      });
      html += '</div>';

      container.innerHTML = html;
    }

    function toggleFilter(field, val) {
      if (!activeFilters[field]) {
        activeFilters[field] = { type: 'category', selected: new Set() };
      }
      if (activeFilters[field].selected.has(val)) {
        activeFilters[field].selected.delete(val);
      } else {
        activeFilters[field].selected.add(val);
      }
      refreshWidgets();
    }

    function clearFilter(field) {
      if (activeFilters[field]) {
        activeFilters[field].selected.clear();
        refreshWidgets();
      }
    }

    function refreshWidgets() {
      const page = window.__PARALLAX_DATA__.pages.find(p => p.id === activePageId);
      if (!page) return;
      page.widgets.forEach(w => {
        if (!w.type.includes('slicer')) {
          const body = document.getElementById('widget-body-' + w.id);
          if (body) renderWidget(w, body);
        }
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

    window.onload = init;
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
