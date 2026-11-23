import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  findTemporalColumns,
  findFilterableColumns,
  computePresetRange,
  formatFilterDisplay,
} from '../src/components/canvas/globalFilterLogic.ts';
import type { TableSummary } from '../src/store/catalogStore.ts';
import type { ActiveFilter } from '../src/store/filterStore.ts';

describe('Global Filter Bar & Date Slicer Logic', () => {
  const mockTables: TableSummary[] = [
    {
      name: 'fact_sales',
      type: 'fact',
      sourceFile: 'sales.csv',
      format: 'csv',
      rowCount: 1000,
      columnCount: 5,
      memorySize: '100 KB',
      loadedAt: new Date().toISOString(),
      columns: [
        { name: 'order_id', type: 'VARCHAR', nullPercentage: 0, distinctCount: 1000, isPrimaryKey: true },
        { name: 'order_date', type: 'DATE', nullPercentage: 0, distinctCount: 365 },
        { name: 'revenue', type: 'DOUBLE', nullPercentage: 0, distinctCount: 800 },
        { name: 'region', type: 'VARCHAR', nullPercentage: 0, distinctCount: 4 },
        { name: 'status', type: 'VARCHAR', nullPercentage: 0, distinctCount: 3 },
      ],
      previewRows: [],
    },
    {
      name: 'dim_customers',
      type: 'dimension',
      sourceFile: 'customers.csv',
      format: 'csv',
      rowCount: 200,
      columnCount: 3,
      memorySize: '20 KB',
      loadedAt: new Date().toISOString(),
      columns: [
        { name: 'customer_id', type: 'VARCHAR', nullPercentage: 0, distinctCount: 200 },
        { name: 'tier', type: 'VARCHAR', nullPercentage: 0, distinctCount: 3 },
        { name: 'created_at', type: 'TIMESTAMP', nullPercentage: 0, distinctCount: 150 },
      ],
      previewRows: [],
    },
  ];

  it('detects temporal columns across fact and dimension tables', () => {
    const temporal = findTemporalColumns(mockTables);
    assert.equal(temporal.length, 2);
    assert.deepEqual(temporal.map((t) => t.label), ['fact_sales.order_date', 'dim_customers.created_at']);
  });

  it('detects filterable categorical dimensions while excluding IDs and continuous metrics', () => {
    const filterable = findFilterableColumns(mockTables);
    const labels = filterable.map((f) => f.label);
    assert.ok(labels.includes('fact_sales.region'));
    assert.ok(labels.includes('fact_sales.status'));
    assert.ok(labels.includes('dim_customers.tier'));
    assert.ok(!labels.includes('fact_sales.revenue'));
    assert.ok(!labels.includes('fact_sales.order_id'));
    assert.ok(!labels.includes('dim_customers.customer_id'));
  });

  it('computes last30, last90, ytd presets accurately relative to dataset max date', () => {
    const datasetMin = '2024-01-01';
    const datasetMax = '2024-12-31';

    const last30 = computePresetRange('last30', datasetMin, datasetMax);
    assert.ok(last30);
    assert.equal(last30.end, '2024-12-31');
    assert.equal(last30.start, '2024-12-01');

    const last90 = computePresetRange('last90', datasetMin, datasetMax);
    assert.ok(last90);
    assert.equal(last90.end, '2024-12-31');
    assert.equal(last90.start, '2024-10-01');

    const ytd = computePresetRange('ytd', datasetMin, datasetMax);
    assert.ok(ytd);
    assert.equal(ytd.start, '2024-01-01');
    assert.equal(ytd.end, '2024-12-31');

    const all = computePresetRange('all', datasetMin, datasetMax);
    assert.ok(all);
    assert.equal(all.start, datasetMin);
    assert.equal(all.end, datasetMax);
  });

  it('formats BETWEEN and IN filter chips cleanly for human reading', () => {
    const betweenFilter: ActiveFilter = {
      sourceWidgetId: 'global',
      table: 'fact_sales',
      column: 'order_date',
      operator: 'BETWEEN',
      values: ['2024-01-01T00:00:00Z', '2024-06-30T00:00:00Z'],
    };
    const betweenDisplay = formatFilterDisplay(betweenFilter);
    assert.equal(betweenDisplay.columnLabel, 'order_date');
    assert.equal(betweenDisplay.valueLabel, '2024-01-01 → 2024-06-30');

    const inFilter: ActiveFilter = {
      sourceWidgetId: 'global',
      table: 'fact_sales',
      column: 'region',
      operator: 'IN',
      values: ['North America', 'EMEA', 'APAC', 'LATAM'],
    };
    const inDisplay = formatFilterDisplay(inFilter);
    assert.equal(inDisplay.columnLabel, 'region');
    assert.equal(inDisplay.valueLabel, 'North America, EMEA +2');
  });
});
