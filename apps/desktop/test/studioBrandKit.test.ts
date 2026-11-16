import { test, describe } from 'node:test';
import assert from 'node:assert';
import { generateStandaloneHtml } from '../src/services/standaloneHtmlExportService.ts';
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

  test('brand kit presets provide 6 distinctive palettes', () => {
    assert.strictEqual(BRAND_PRESETS.length, 6);
    const presetIds = BRAND_PRESETS.map((p) => p.id);
    assert.deepStrictEqual(presetIds, ['cosmic', 'emerald', 'royal', 'crimson', 'gold', 'minimal']);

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
});

