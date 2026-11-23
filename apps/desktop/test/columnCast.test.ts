import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { ParallaxEngine } from '@parallax/query-client';

describe('Forge In-Process Column Type Casting', () => {
  let engine: ParallaxEngine;

  before(async () => {
    engine = ParallaxEngine.getInstance();
    await engine.init();
  });

  after(async () => {
    await engine.close();
  });

  it('casts VARCHAR text numbers into DOUBLE and executes aggregations', async () => {
    const rawData = [
      { item_id: 1, cost_str: '14.50' },
      { item_id: 2, cost_str: '25.00' },
      { item_id: 3, cost_str: '10.50' },
    ];

    await engine.registerTable('test_raw_costs', rawData);

    // Cast VARCHAR to DOUBLE using DuckDB TRY_CAST
    const castSql = `CREATE OR REPLACE TABLE "test_raw_costs" AS SELECT * EXCLUDE ("cost_str"), TRY_CAST("cost_str" AS DOUBLE) AS "cost_str" FROM "test_raw_costs";`;
    await engine.rawQuery(castSql);

    const { rows } = await engine.rawQuery(
      `SELECT sum(cost_str) as total_sum, avg(cost_str) as avg_cost FROM test_raw_costs;`
    );

    assert.equal(rows.length, 1);
    assert.equal(rows[0].total_sum, 50);
    assert.equal(rows[0].avg_cost, 16.666666666666668);
  });

  it('casts VARCHAR string dates to DATE and executes date truncation', async () => {
    const rawData = [
      { event_id: 101, event_date: '2026-10-01' },
      { event_id: 102, event_date: '2026-10-15' },
      { event_id: 103, event_date: '2026-11-01' },
    ];

    await engine.registerTable('test_raw_dates', rawData);

    const castSql = `CREATE OR REPLACE TABLE "test_raw_dates" AS SELECT * EXCLUDE ("event_date"), TRY_CAST("event_date" AS DATE) AS "event_date" FROM "test_raw_dates";`;
    await engine.rawQuery(castSql);

    const { rows } = await engine.rawQuery(
      `SELECT count(*) as count, date_trunc('month', event_date) as month_bucket FROM test_raw_dates GROUP BY 2 ORDER BY 2;`
    );

    assert.equal(rows.length, 2);
    assert.equal(rows[0].count, 2);
    assert.equal(rows[1].count, 1);
  });
});
