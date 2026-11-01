import { describe, it } from 'node:test';
import assert from 'node:assert';
import { ParallaxEngine } from '../src/engine/ParallaxEngine.ts';

describe('ParallaxEngine Offline & Local Execution', () => {
  it('initializes in local node-blocking offline mode in Node', async () => {
    const engine = ParallaxEngine.getInstance();
    await engine.init({ allowCdnFallback: false });

    assert.strictEqual(engine.isOfflineMode(), true);
    assert.strictEqual(engine.getRuntimeMode(), 'node-blocking');

    // Run simple query to verify live execution
    const res = await engine.rawQuery('SELECT 42 as answer, CURRENT_DATE as today;');
    assert.strictEqual(res.rows[0].answer, 42);
  });
});

