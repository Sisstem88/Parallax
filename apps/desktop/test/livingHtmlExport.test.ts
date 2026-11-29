import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { generateStandaloneHtml } from '../src/services/standaloneHtmlExportService.ts';

describe('Living HTML Application Export Engine', () => {
  const samplePages = [
    {
      id: 'page-executive',
      title: 'Executive Mission Overview',
      widgets: [
        {
          id: 'kpi-burn',
          title: 'Burn Rate KPI',
          config: { chartType: 'kpi', table: 'fact_tasks', metricField: 'burn_rate', aggregation: 'SUM' },
        },
        {
          id: 'bar-project',
          title: 'Throughput by Project',
          config: { chartType: 'bar', table: 'fact_tasks', dimensionField: 'project_name', metricField: 'task_id', aggregation: 'COUNT' },
        },
        {
          id: 'slicer-status',
          title: 'Status Filter',
          config: { chartType: 'slicer_category', table: 'fact_tasks', dimensionField: 'status' },
        },
        {
          id: 'slicer-dates',
          title: 'Date Filter',
          config: { chartType: 'slicer_date', table: 'fact_tasks', dimensionField: 'created_at' },
        },
        {
          id: 'matrix-summary',
          title: 'Project vs Orbit Matrix',
          config: { chartType: 'pivot_matrix', table: 'fact_tasks', rowDimension: 'project_name', columnDimension: 'orbit_level', metricField: 'burn_rate' },
        },
      ],
    },
  ];

  const sampleTables = [
    {
      name: 'fact_tasks',
      type: 'fact' as const,
      sourceFile: 'tasks.csv',
      format: 'csv' as const,
      rowCount: 3,
      columnCount: 5,
      memorySize: '4 KB',
      loadedAt: 'now',
      columns: [
        { name: 'task_id', type: 'INT' as const, nullPercentage: 0, distinctCount: 3 },
        { name: 'project_name', type: 'VARCHAR' as const, nullPercentage: 0, distinctCount: 2 },
        { name: 'orbit_level', type: 'VARCHAR' as const, nullPercentage: 0, distinctCount: 2 },
        { name: 'burn_rate', type: 'FLOAT' as const, nullPercentage: 0, distinctCount: 3 },
        { name: 'status', type: 'VARCHAR' as const, nullPercentage: 0, distinctCount: 2 },
      ],
      previewRows: [],
    },
  ];

  const preloadedData = {
    fact_tasks: [
      { task_id: 1, project_name: 'Alpha', orbit_level: 'Core', burn_rate: 10.5, status: 'DONE', created_at: '2026-10-01' },
      { task_id: 2, project_name: 'Alpha', orbit_level: 'Lagrange', burn_rate: 15.0, status: 'IN_FLIGHT', created_at: '2026-10-05' },
      { task_id: 3, project_name: 'Beta', orbit_level: 'Core', burn_rate: 20.0, status: 'DONE', created_at: '2026-10-10' },
    ],
  };

  it('generates a 100% offline self-contained Living HTML bundle with Scenario Dropzone', async () => {
    const html = await generateStandaloneHtml({
      projectName: 'Mission_Telemetry',
      dashboardTitle: 'Executive Mission Telemetry',
      subtitle: 'Living Interactive Report',
      pages: samplePages as any,
      tables: sampleTables as any,
      preloadedData,
      themeMode: 'dark',
      includeHeader: true,
    });

    assert.ok(html.includes('<!DOCTYPE html>'));
    assert.ok(html.includes('window.__PARALLAX_DATA__ ='));
    assert.ok(html.includes('window.__PARALLAX_BASELINE_DATA__ ='));

    // Scenario Dropzone & Offline CSV Engine
    assert.ok(html.includes('id="drag-drop-overlay"'));
    assert.ok(html.includes('id="scenario-banner"'));
    assert.ok(html.includes('id="scenario-modal-container"'));
    assert.ok(html.includes('parseCsvString'));
    assert.ok(html.includes('setupDragDrop'));
    assert.ok(html.includes('executeScenarioApply'));
    assert.ok(html.includes('toggleScenarioView'));
    assert.ok(html.includes('revertToBaseline'));

    // Theme Toggle
    assert.ok(html.includes('toggleReportTheme'));

    // Native Slicers and Pivot Matrix
    assert.ok(html.includes('renderCategorySlicer'));
    assert.ok(html.includes('renderDateSlicer'));
    assert.ok(html.includes('renderPivotMatrix'));
    assert.ok(html.includes('pivot-wrapper'));
    assert.ok(html.includes('slicer-pills-list'));
  });

  it('exports light theme correctly and embeds complete dataset with zero external dependencies', async () => {
    const html = await generateStandaloneHtml({
      projectName: 'Finance_Overview',
      pages: samplePages as any,
      tables: sampleTables as any,
      preloadedData,
      themeMode: 'light',
    });

    assert.ok(html.includes('<html lang="en" class="light">'));
    assert.ok(html.includes('window.__PARALLAX_DATA__ ='));
    assert.ok(html.includes('"burn_rate":10.5'));
    // Ensures zero external script or style dependencies (100% offline self-contained)
    assert.ok(!html.includes('<script src="http'));
    assert.ok(!html.includes('<link rel="stylesheet" href="http'));
    assert.ok(!html.includes('<link rel=\'stylesheet\' href=\'http'));
  });

  it('renders editorial callouts and text boxes with content-hugging natural height and zero dead space', async () => {
    const editorialPages = [
      {
        id: 'page-editorial',
        title: 'Editorial Overview',
        widgets: [
          {
            id: 'divider-1',
            title: '01. Executive Overview & Metrics',
            x: 0,
            y: 0,
            width: 480,
            height: 80,
            config: {
              chartType: 'annotation_divider',
              dividerSubtitle: 'Strategic telemetry across reporting periods',
            },
          },
          {
            id: 'callout-1',
            title: 'Attention Required',
            x: 500,
            y: 0,
            width: 380,
            height: 180, // Legacy/unfitted height should hug to natural height
            config: {
              chartType: 'annotation_callout',
              calloutType: 'warning',
              textContent: 'TEst',
            },
          },
          {
            id: 'text-1',
            title: 'Executive Summary',
            x: 0,
            y: 120,
            width: 800,
            height: 220,
            config: {
              chartType: 'annotation_text',
              textContent: '## Key Findings\nOperational velocity improved across primary pipelines.',
            },
          },
        ],
      },
    ];

    const html = await generateStandaloneHtml({
      projectName: 'Editorial_Test',
      dashboardTitle: 'Editorial Suite',
      pages: editorialPages as any,
      tables: sampleTables as any,
      preloadedData,
      themeMode: 'dark',
    });

    assert.ok(html.includes('type-annotation_callout'));
    assert.ok(html.includes('type-annotation_divider'));
    assert.ok(html.includes('type-annotation_text'));
    // Natural hugging CSS rules
    assert.ok(html.includes('justify-content: flex-start;'));
    assert.ok(html.includes('margin-top: auto;'));
    assert.ok(html.includes('word-break: break-word;'));
    // Content should be present
    assert.ok(html.includes('Attention Required'));
    assert.ok(html.includes('TEst'));
    assert.ok(html.includes('Operational velocity improved'));
  });

  it('escapes closing script tags inside embedded payload data to prevent XSS breakout', async () => {
    const unsafeData = {
      fact_tasks: [
        { task_id: 1, title: '</script ><script>alert(1)</script>', status: 'DONE', burn_rate: 1 },
      ],
    };
    const html = await generateStandaloneHtml({
      projectName: 'XSS_Guard_Test',
      pages: samplePages as any,
      tables: sampleTables as any,
      preloadedData: unsafeData,
      themeMode: 'dark',
    });

    assert.ok(!html.includes('</script ><script>alert(1)</script>'));
    assert.ok(html.includes('\\u003c/script >\\u003cscript>alert(1)\\u003c/script>'));
  });
});
