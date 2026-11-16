import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { useMeasureStore } from '../src/store/measureStore.ts';

describe('Vault 1-Click Window Function Presets', () => {
  beforeEach(() => {
    // Reset measure store state
    useMeasureStore.setState({
      measures: {
        m_burn_rate: {
          id: 'm_burn_rate',
          name: 'Burn Rate',
          category: 'Operations',
          type: 'visual',
          baseTable: 'fact_tasks',
          column: 'burn_rate',
          aggregation: 'SUM',
          format: { type: 'number', precision: 1 },
        },
      },
    });
  });

  it('synthesizes YoY Growth window formula', () => {
    const store = useMeasureStore.getState();
    const yoy = store.createTimeIntelligenceMeasure('m_burn_rate', 'YOY_GROWTH', 'created_at');

    assert.ok(yoy);
    assert.strictEqual(yoy.name, 'Burn Rate YoY %');
    assert.strictEqual(yoy.format.type, 'percentage');
    assert.strictEqual(yoy.category, 'Time Intelligence');
    assert.ok(yoy.sqlExpression?.includes("LAG(SUM(burn_rate), 12) OVER (ORDER BY date_trunc('month', created_at))"));
  });

  it('synthesizes 7-Day and 30-Day Moving Average window formulas', () => {
    const store = useMeasureStore.getState();
    const ma7 = store.createTimeIntelligenceMeasure('m_burn_rate', 'MOVING_AVG_7D', 'created_at');
    const ma30 = store.createTimeIntelligenceMeasure('m_burn_rate', 'MOVING_AVG_30D', 'created_at');

    assert.ok(ma7);
    assert.strictEqual(ma7.name, 'Burn Rate 7D Moving Avg');
    assert.ok(ma7.sqlExpression?.includes("AVG(SUM(burn_rate)) OVER (ORDER BY date_trunc('day', created_at) ROWS BETWEEN 6 PRECEDING AND CURRENT ROW)"));

    assert.ok(ma30);
    assert.strictEqual(ma30.name, 'Burn Rate 30D Moving Avg');
    assert.ok(ma30.sqlExpression?.includes("AVG(SUM(burn_rate)) OVER (ORDER BY date_trunc('day', created_at) ROWS BETWEEN 29 PRECEDING AND CURRENT ROW)"));
  });

  it('synthesizes Cumulative Running Total formula across all time', () => {
    const store = useMeasureStore.getState();
    const running = store.createTimeIntelligenceMeasure('m_burn_rate', 'RUNNING_TOTAL', 'created_at');

    assert.ok(running);
    assert.strictEqual(running.name, 'Burn Rate Running Total');
    assert.ok(running.sqlExpression?.includes("SUM(SUM(burn_rate)) OVER (ORDER BY created_at ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW)"));
  });
});

