import { describe, test, before, after } from 'node:test';
import assert from 'node:assert';
import { ParallaxEngine } from '../src/engine/ParallaxEngine.ts';
import type { QuerySpec } from '../src/sql/queryBuilder.ts';

describe('Universal Chart Configuration & OLAP Execution', () => {
  let engine: ParallaxEngine;

  before(async () => {
    engine = ParallaxEngine.getInstance();
    await engine.init();

    // Register a realistic small business dataset (Sales / Invoices)
    const salesData = [
      { order_id: 101, region: 'North', category: 'Laptops', amount: 1200.0, order_date: '2026-01-05' },
      { order_id: 102, region: 'North', category: 'Monitors', amount: 350.0, order_date: '2026-01-08' },
      { order_id: 103, region: 'South', category: 'Laptops', amount: 1500.0, order_date: '2026-01-12' },
      { order_id: 104, region: 'South', category: 'Printers', amount: 450.0, order_date: '2026-01-15' },
      { order_id: 105, region: 'East', category: 'Monitors', amount: 700.0, order_date: '2026-02-01' },
      { order_id: 106, region: 'East', category: 'Laptops', amount: 2400.0, order_date: '2026-02-10' },
      { order_id: 107, region: 'West', category: 'Printers', amount: 250.0, order_date: '2026-02-14' },
      { order_id: 108, region: 'West', category: 'Laptops', amount: 1100.0, order_date: '2026-02-20' },
    ];

    await engine.registerTable('fact_business_sales', salesData);
  });

  after(async () => {
    await engine.close();
  });

  test('KPI Card Query: single aggregation measure', async () => {
    const kpiSpec: QuerySpec = {
      table: 'fact_business_sales',
      measures: [
        { field: 'amount', aggregation: 'SUM', alias: 'metric_val' },
      ],
    };

    const res = await engine.executeQuerySpec(kpiSpec);
    assert.strictEqual(res.rowCount, 1);
    assert.strictEqual(res.rows[0].metric_val, 7950.0);
    assert.ok(res.latencyMs >= 0);
  });

  test('Bar Chart Query: categorical dimension grouped with metric', async () => {
    const barSpec: QuerySpec = {
      table: 'fact_business_sales',
      dimensions: ['category'],
      measures: [
        { field: 'amount', aggregation: 'SUM', alias: 'metric_val' },
      ],
      orderBy: [{ field: 'metric_val', direction: 'DESC' }],
      limit: 10,
    };

    const res = await engine.executeQuerySpec(barSpec);
    assert.strictEqual(res.rowCount, 3);
    // Highest category is Laptops: 1200 + 1500 + 2400 + 1100 = 6200
    assert.strictEqual(res.rows[0].category, 'Laptops');
    assert.strictEqual(res.rows[0].metric_val, 6200.0);
    // Second is Monitors: 350 + 700 = 1050
    assert.strictEqual(res.rows[1].category, 'Monitors');
    assert.strictEqual(res.rows[1].metric_val, 1050.0);
    // Third is Printers: 450 + 250 = 700
    assert.strictEqual(res.rows[2].category, 'Printers');
    assert.strictEqual(res.rows[2].metric_val, 700.0);
  });

  test('Line & Area Chart Query: temporal grouping ordered by timeline', async () => {
    const lineSpec: QuerySpec = {
      table: 'fact_business_sales',
      dimensions: ['order_date'],
      measures: [
        { field: 'amount', aggregation: 'SUM', alias: 'metric_val' },
      ],
      orderBy: [{ field: 'order_date', direction: 'ASC' }],
      limit: 20,
    };

    const res = await engine.executeQuerySpec(lineSpec);
    assert.strictEqual(res.rowCount, 8);
    const firstDate = new Date(res.rows[0].order_date).toISOString().slice(0, 10);
    const lastDate = new Date(res.rows[7].order_date).toISOString().slice(0, 10);
    assert.strictEqual(firstDate, '2026-01-05');
    assert.strictEqual(lastDate, '2026-02-20');
  });

  test('Donut Chart Query: regional breakdown with COUNT', async () => {
    const donutSpec: QuerySpec = {
      table: 'fact_business_sales',
      dimensions: ['region'],
      measures: [
        { field: 'order_id', aggregation: 'COUNT', alias: 'metric_val' },
      ],
      orderBy: [{ field: 'metric_val', direction: 'DESC' }],
    };

    const res = await engine.executeQuerySpec(donutSpec);
    assert.strictEqual(res.rowCount, 4);
    // All 4 regions have 2 orders
    for (const row of res.rows) {
      assert.strictEqual(row.metric_val, 2);
    }
  });

  test('Table View Query: paginated flat rows', async () => {
    const tableSpec: QuerySpec = {
      table: 'fact_business_sales',
      limit: 4,
    };

    const res = await engine.executeQuerySpec(tableSpec);
    assert.strictEqual(res.rowCount, 4);
    assert.ok('order_id' in res.rows[0]);
    assert.ok('region' in res.rows[0]);
    assert.ok('amount' in res.rows[0]);
  });

  test('Auto-Date Grouping: groups by MONTH and aggregates revenue', async () => {
    const monthSpec: QuerySpec = {
      table: 'fact_business_sales',
      dimensions: [{ field: 'order_date', dateTrunc: 'MONTH' }],
      measures: [
        { field: 'amount', aggregation: 'SUM', alias: 'total_revenue' },
      ],
      orderBy: [{ field: 'order_date', direction: 'ASC' }],
    };

    const res = await engine.executeQuerySpec(monthSpec);
    assert.strictEqual(res.rowCount, 2);
    // Jan: 1200 + 350 + 1500 + 450 = 3500
    assert.strictEqual(res.rows[0].order_date, '2026-01');
    assert.strictEqual(res.rows[0].total_revenue, 3500.0);
    // Feb: 700 + 2400 + 250 + 1100 = 4450
    assert.strictEqual(res.rows[1].order_date, '2026-02');
    assert.strictEqual(res.rows[1].total_revenue, 4450.0);
  });

  test('Auto-Date Grouping: groups by QUARTER and YEAR', async () => {
    const quarterSpec: QuerySpec = {
      table: 'fact_business_sales',
      dimensions: [{ field: 'order_date', dateTrunc: 'QUARTER' }],
      measures: [
        { field: 'amount', aggregation: 'SUM', alias: 'total_revenue' },
      ],
    };

    const qRes = await engine.executeQuerySpec(quarterSpec);
    assert.strictEqual(qRes.rowCount, 1);
    assert.strictEqual(qRes.rows[0].order_date, '2026-Q1');
    assert.strictEqual(qRes.rows[0].total_revenue, 7950.0);

    const yearSpec: QuerySpec = {
      table: 'fact_business_sales',
      dimensions: [{ field: 'order_date', dateTrunc: 'YEAR' }],
      measures: [
        { field: 'amount', aggregation: 'SUM', alias: 'total_revenue' },
      ],
    };

    const yRes = await engine.executeQuerySpec(yearSpec);
    assert.strictEqual(yRes.rowCount, 1);
    assert.strictEqual(yRes.rows[0].order_date, '2026');
    assert.strictEqual(yRes.rows[0].total_revenue, 7950.0);
  });

  test('Auto-Date Grouping: groups by DAY and WEEK', async () => {
    const daySpec: QuerySpec = {
      table: 'fact_business_sales',
      dimensions: [{ field: 'order_date', dateTrunc: 'DAY' }],
      measures: [
        { field: 'amount', aggregation: 'SUM', alias: 'daily_rev' },
      ],
      orderBy: [{ field: 'order_date', direction: 'ASC' }],
    };

    const dRes = await engine.executeQuerySpec(daySpec);
    assert.strictEqual(dRes.rowCount, 8);
    assert.strictEqual(dRes.rows[0].order_date, '2026-01-05');
    assert.strictEqual(dRes.rows[0].daily_rev, 1200.0);

    const weekSpec: QuerySpec = {
      table: 'fact_business_sales',
      dimensions: [{ field: 'order_date', dateTrunc: 'WEEK' }],
      measures: [
        { field: 'amount', aggregation: 'SUM', alias: 'weekly_rev' },
      ],
      orderBy: [{ field: 'order_date', direction: 'ASC' }],
    };

    const wRes = await engine.executeQuerySpec(weekSpec);
    assert.ok(wRes.rowCount >= 4);
    assert.ok(wRes.rows[0].order_date.startsWith('2026-W'));
  });

  test('Interactive Parameter Multipliers: injects dynamic numeric variables into queries at 60 FPS', async () => {
    // 1. Double-curly template syntax {{multiplier}}
    const paramSpec: QuerySpec = {
      table: 'fact_business_sales',
      measures: [
        { sqlExpression: 'CAST(ROUND(SUM(amount) * {{multiplier}}, 2) AS DOUBLE)', alias: 'projected_sales' },
      ],
      parameters: {
        multiplier: 1.5,
      },
    };

    const res = await engine.executeQuerySpec(paramSpec);
    assert.strictEqual(res.rowCount, 1);
    // 7950.0 * 1.5 = 11925.0
    assert.strictEqual(Number(res.rows[0].projected_sales), 11925.0);

    // 2. Colon syntax :rate
    const colonSpec: QuerySpec = {
      table: 'fact_business_sales',
      measures: [
        { sqlExpression: 'CAST(ROUND(SUM(amount) * :growth_factor, 2) AS DOUBLE)', alias: 'forecast' },
      ],
      parameters: {
        growth_factor: 2.0,
      },
    };

    const colonRes = await engine.executeQuerySpec(colonSpec);
    assert.strictEqual(Number(colonRes.rows[0].forecast), 15900.0);
  });
});
