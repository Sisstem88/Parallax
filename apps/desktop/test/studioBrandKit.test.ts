import { test, describe } from 'node:test';
import assert from 'node:assert';
import { generateStandaloneHtml, sortWidgetsSpatially } from '../src/services/standaloneHtmlExportService.ts';
import { BRAND_PRESETS, DEFAULT_BRAND_KIT, useBrandKitStore } from '../src/store/brandKitStore.ts';
import type { CanvasPage, BrandKitConfig, WidgetBounds } from '../src/components/canvas/canvasTypes.ts';
import type { TableSummary } from '../src/store/catalogStore.ts';

describe('Studio Deliverable Designer & Corporate Brand Kit', () => {
  const dummyTables: TableSummary[] = [
    {
      name: 'fact_tasks',
      type: 'fact',
      columns: [
        { name: 'task_id', type: 'VARCHAR', nullable: false },
        { name: 'status', type: 'VARCHAR', nullable: false },
        { name: 'points', type: 'INTEGER', nullable: false },
      ],
      rowCount: 3,
      previewRows: [
        { task_id: 'T-101', status: 'Completed', points: 8 },
        { task_id: 'T-102', status: 'In Progress', points: 5 },
        { task_id: 'T-103', status: 'Completed', points: 13 },
      ],
    },
  ];

  test('brand kit presets provide comprehensive corporate, omarchy, and sensory palettes', () => {
    assert.ok(BRAND_PRESETS.length >= 6);
    const presetIds = BRAND_PRESETS.map((p) => p.id);
    assert.ok(presetIds.includes('cosmic'));
    assert.ok(presetIds.includes('emerald'));
    assert.ok(presetIds.includes('royal'));
    assert.ok(presetIds.includes('crimson'));
    assert.ok(presetIds.includes('gold'));
    assert.ok(presetIds.includes('minimal'));
    assert.ok(presetIds.includes('ristretto'));
    assert.ok(presetIds.includes('nord'));

    const cosmic = BRAND_PRESETS.find((p) => p.id === 'cosmic');
    assert.strictEqual(cosmic?.primaryColor, '#38bdf8');
    assert.strictEqual(cosmic?.accentColor, '#818cf8');
  });

  test('brand kit store supports logo upload, palette application, and reset', () => {
    const store = useBrandKitStore.getState();
    store.resetBrandKit();
    assert.strictEqual(store.brandKit.reportTitle, DEFAULT_BRAND_KIT.reportTitle);

    // Set custom client info
    store.updateBrandKit({
      clientName: 'Acme Aerospace Ltd',
      reportTitle: 'Mission Telemetry Dossier',
      reportSubtitle: 'Board Review • Strictly Confidential',
    });
    assert.strictEqual(useBrandKitStore.getState().brandKit.clientName, 'Acme Aerospace Ltd');

    // Set logo
    const dummyLogoUri = 'data:image/svg+xml;base64,PHN2Zz48Y2lyY2xlIHI9IjUiLz48L3N2Zz4=';
    store.setLogo(dummyLogoUri, 'acme_logo.svg');
    assert.strictEqual(useBrandKitStore.getState().brandKit.logoBase64, dummyLogoUri);
    assert.strictEqual(useBrandKitStore.getState().brandKit.logoFileName, 'acme_logo.svg');

    // Apply preset
    store.applyPresetPalette('emerald');
    assert.strictEqual(useBrandKitStore.getState().brandKit.primaryColor, '#10b981');
    assert.strictEqual(useBrandKitStore.getState().brandKit.accentColor, '#06b6d4');

    // Remove logo
    store.removeLogo();
    assert.strictEqual(useBrandKitStore.getState().brandKit.logoBase64, undefined);
  });

  test('generates Living HTML with custom corporate logo, client badge, and brand colors', async () => {
    const mockBrandKit: BrandKitConfig = {
      clientName: 'Apex Financial',
      reportTitle: 'Q3 Executive Dossier',
      reportSubtitle: 'Board of Directors • Strategic Review',
      primaryColor: '#10b981',
      accentColor: '#06b6d4',
      backgroundStyle: 'midnight',
      customBgColor: '#04140e',
      logoBase64: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
      logoFileName: 'apex_logo.png',
      footerDisclaimer: 'Confidential & Proprietary • Prepared for Apex Financial',
      showParallaxBadge: true,
    };

    const mockPages: CanvasPage[] = [
      {
        id: 'page-1',
        title: 'Executive Summary',
        widgets: [
          {
            id: 'div-1',
            title: '01. Executive Overview & Metrics',
            x: 0,
            y: 0,
            width: 800,
            height: 90,
            config: {
              chartType: 'annotation_divider',
              table: 'fact_tasks',
              dividerTitle: '01. Executive Overview & Metrics',
              dividerSubtitle: 'Strategic telemetry across global clusters',
            },
          },
          {
            id: 'text-1',
            title: 'Executive Takeaways',
            x: 0,
            y: 100,
            width: 500,
            height: 220,
            config: {
              chartType: 'annotation_text',
              table: 'fact_tasks',
              textContent: '## Strategic Observations\n• Operational velocity expanded 24%.\n• Disciplined capital allocation.',
            },
          },
          {
            id: 'callout-1',
            title: 'Attention Required',
            x: 520,
            y: 100,
            width: 380,
            height: 180,
            config: {
              chartType: 'annotation_callout',
              table: 'fact_tasks',
              calloutType: 'warning',
              textContent: 'Audit variance detected in secondary tier cluster.',
            },
          },
          {
            id: 'kpi-1',
            title: 'Total Sprint Points',
            x: 0,
            y: 340,
            width: 320,
            height: 220,
            config: {
              chartType: 'kpi',
              table: 'fact_tasks',
              metricField: 'points',
              aggregation: 'SUM',
            },
          },
        ],
        pan: { x: 0, y: 0 },
        zoom: 1,
      },
    ];

    const html = await generateStandaloneHtml({
      projectName: 'Apex_Q3_Dossier',
      pages: mockPages,
      tables: dummyTables,
      brandKit: mockBrandKit,
      themeMode: 'dark',
      includeHeader: true,
    });

    // 1. Verify custom corporate brand tokens in CSS
    assert.ok(html.includes('--primary: #10b981;'), 'Primary color token injected');
    assert.ok(html.includes('--secondary: #06b6d4;'), 'Secondary color token injected');
    assert.ok(html.includes('--bg: #04140e;'), 'Custom background color injected');

    // 2. Verify embedded base64 corporate logo
    assert.ok(html.includes('src="data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=="'), 'Base64 logo embedded in HTML header');

    // 3. Verify client pill and report title
    assert.ok(html.includes('Apex Financial</span>'), 'Client badge pill rendered');
    assert.ok(html.includes('Q3 Executive Dossier</h1>'), 'Custom report title rendered');
    assert.ok(html.includes('Board of Directors • Strategic Review</span>'), 'Custom subtitle rendered');

    // 4. Verify editorial widget renderers
    assert.ok(html.includes('function renderAnnotationDivider'), 'Section Divider renderer included');
    assert.ok(html.includes('function renderAnnotationText'), 'Narrative Text Box renderer included');
    assert.ok(html.includes('function renderAnnotationCallout'), 'Highlight Callout renderer included');

    // 5. Verify branded footer disclaimer
    assert.ok(html.includes('Confidential &amp; Proprietary • Prepared for Apex Financial'), 'Confidential footer disclaimer embedded');
    assert.ok(html.includes('⚡ Powered by Parallax'), 'Subtle Parallax watermark badge rendered');
  });

  test('sortWidgetsSpatially orders canvas widgets into visual reading rows regardless of creation order', async () => {
    // Mimic the exact scenario from the user:
    // Creation order:
    // 0: KPI (x: -34, y: 48)
    // 1: Bar chart (x: 474, y: 43)
    // 2: Table (x: -34, y: 356)
    // 3: Section Divider added in Studio (x: -34, y: -184)
    // 4: Callout added in Studio (x: 568, y: -186)
    const userWidgets: WidgetBounds[] = [
      { id: 'kpi-1', title: 'Total Amount', x: -34, y: 48, width: 490, height: 260, config: { chartType: 'kpi' } },
      { id: 'bar-1', title: 'Order Id Breakdown', x: 474, y: 43, width: 580, height: 260, config: { chartType: 'bar' } },
      { id: 'table-1', title: 'dim_order_dates', x: -34, y: 356, width: 1050, height: 380, config: { chartType: 'table' } },
      { id: 'divider-1', title: '01. Executive Overview & Metrics', x: -34, y: -184, width: 580, height: 180, config: { chartType: 'annotation_divider' } },
      { id: 'callout-1', title: 'Attention Required', x: 568, y: -186, width: 480, height: 180, config: { chartType: 'annotation_callout' } },
    ];

    const sorted = sortWidgetsSpatially(userWidgets);
    const sortedIds = sorted.map((w) => w.id);

    // Row 1 (top): Divider on left, Callout on right
    assert.strictEqual(sortedIds[0], 'divider-1', 'Divider at top-left is 1st');
    assert.strictEqual(sortedIds[1], 'callout-1', 'Callout at top-right is 2nd');

    // Row 2 (middle): KPI on left, Bar chart on right
    assert.strictEqual(sortedIds[2], 'kpi-1', 'KPI in middle-left is 3rd');
    assert.strictEqual(sortedIds[3], 'bar-1', 'Bar chart in middle-right is 4th');

    // Row 3 (bottom): Table is 5th
    assert.strictEqual(sortedIds[4], 'table-1', 'Table at bottom is 5th');

    // Also verify HTML export embeds them in the sorted spatial order and includes computePageRowLayouts
    const html = await generateStandaloneHtml({
      projectName: 'Spatial_Export_Test',
      pages: [
        {
          id: 'p1',
          title: 'Executive View',
          widgets: userWidgets,
          pan: { x: 0, y: 0 },
          zoom: 1,
        },
      ],
      tables: dummyTables,
    });

    assert.ok(html.includes('computePageRowLayouts'), 'computePageRowLayouts included in standalone HTML script');
    // Ensure the embedded payload has widgets spatially sorted
    const payloadMatch = html.match(/window\.__PARALLAX_DATA__\s*=\s*({[\s\S]*?});/);
    assert.ok(payloadMatch, 'Payload JSON found in HTML');
    const parsed = JSON.parse(payloadMatch[1]);
    const exportedIds = parsed.pages[0].widgets.map((w: any) => w.id);
    assert.deepStrictEqual(exportedIds, ['divider-1', 'callout-1', 'kpi-1', 'bar-1', 'table-1']);
  });
});

