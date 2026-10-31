import { describe, test, before, after } from 'node:test';
import assert from 'node:assert';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseApogeeWorkspace } from '../src/ingestion/apogee.ts';
import { ParallaxEngine } from '../src/engine/ParallaxEngine.ts';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const fixtureApogeePath = path.join(__dirname, 'fixtures/sample.apogee');

describe('Apogee JSON Workspace Adapter', () => {
  let engine: ParallaxEngine;

  before(async () => {
    engine = ParallaxEngine.getInstance();
    await engine.init();
  });

  after(async () => {
    await engine.close();
  });

  test('parses real .apogee file from disk', () => {
    const rawContent = fs.readFileSync(fixtureApogeePath, 'utf8');
    const parsed = parseApogeeWorkspace(rawContent);

    assert.strictEqual(parsed.signature, 'APOGEE_WORKSPACE');
    assert.ok(parsed.cores.length >= 1, 'Should extract cores');
    assert.strictEqual(parsed.cores[0].title, 'Test');
    assert.strictEqual(parsed.cores[0].category, 'Engineering');

    assert.ok(parsed.sprintInfo !== null);
    assert.strictEqual(parsed.sprintInfo?.currentSprint, 1);
    assert.strictEqual(parsed.sprintInfo?.targetPoints, 40);
  });

  test('unpacks Apogee workspace into relational DuckDB tables and joins cores with tasks', async () => {
    const mockApogee = {
      apogeeSignature: 'APOGEE_WORKSPACE',
      savedAt: '2026-10-25T12:00:00.000Z',
      state: {
        cores: [
          { id: 'core-alpha', title: 'Payment Engine', category: 'Backend', status: 'In Progress', valAmount: 50000 },
          { id: 'core-beta', title: 'Mobile Checkout', category: 'Frontend', status: 'Completed', valAmount: 25000 },
        ],
        tasks: [
          { id: 'task-1', title: 'Stripe Webhook Handler', category: 'Backend', phase: 'Focus', status: 'Done', coreIds: ['core-alpha'], oeiFib: 5, dependsOn: [] },
          { id: 'task-2', title: 'Apple Pay Integration', category: 'Frontend', phase: 'Focus', status: 'In Progress', coreIds: ['core-beta'], oeiFib: 8, dependsOn: [] },
          { id: 'task-3', title: 'Idempotency Keys', category: 'Backend', phase: 'Focus', status: 'Blocked', coreIds: ['core-alpha'], oeiFib: 3, dependsOn: ['task-1'] },
        ],
        sprint: { number: 4, targetPoints: 50, startDate: '2026-10-15', endDate: '2026-10-30' },
      },
    };

    const parsed = parseApogeeWorkspace(mockApogee);

    // Register into DuckDB as relational tables
    await engine.registerTable('apogee_cores', parsed.cores);
    await engine.registerTable('apogee_tasks', parsed.tasks);

    // Query 1: Task aggregations by Core
    const result = await engine.executeQuerySpec({
      table: 'apogee_tasks',
      joins: [
        { table: 'apogee_cores', on: ['core_id', 'core_id'], type: 'LEFT' },
      ],
      dimensions: ['apogee_cores.title'],
      measures: [
        { field: 'story_points', aggregation: 'SUM', alias: 'total_points' },
        { field: 'task_id', aggregation: 'COUNT', alias: 'task_count' },
        { field: 'burn_rate', aggregation: 'SUM', alias: 'total_burn' },
      ],
      orderBy: [{ field: 'total_points', direction: 'DESC' }],
    });

    assert.strictEqual(result.rowCount, 2);

    // Payment Engine has 2 tasks (5 pts + 3 pts = 8 pts)
    const paymentCore = result.rows.find((r) => r['apogee_cores.title'] === 'Payment Engine');
    assert.ok(paymentCore);
    assert.strictEqual(paymentCore.task_count, 2);
    assert.strictEqual(paymentCore.total_points, 8);

    // Mobile Checkout has 1 task (8 pts)
    const mobileCore = result.rows.find((r) => r['apogee_cores.title'] === 'Mobile Checkout');
    assert.ok(mobileCore);
    assert.strictEqual(mobileCore.task_count, 1);
    assert.strictEqual(mobileCore.total_points, 8);
  });
});
