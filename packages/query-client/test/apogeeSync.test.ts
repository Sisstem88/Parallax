import { describe, test, before, after } from 'node:test';
import assert from 'node:assert';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ParallaxEngine } from '../src/engine/ParallaxEngine.ts';
import { parseApogeeWorkspace } from '../src/ingestion/apogee.ts';
import type { QuerySpec } from '../src/sql/queryBuilder.ts';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const apogeeFilePath = path.join(__dirname, 'fixtures/sample.apogee');

describe('Apogee Live Workspace Sync & Executive Dashboard Queries', () => {
  let engine: ParallaxEngine;

  before(async () => {
    engine = ParallaxEngine.getInstance();
    await engine.init();
  });

  after(async () => {
    await engine.close();
  });

  test('Syncs real Apogee workspace file and populates DuckDB OLAP engine', async () => {
    assert.ok(fs.existsSync(apogeeFilePath), `File '${apogeeFilePath}' should exist on machine`);

    const jsonText = fs.readFileSync(apogeeFilePath, 'utf-8');
    const apogee = parseApogeeWorkspace(jsonText);

    assert.strictEqual(apogee.signature, 'APOGEE_WORKSPACE');
    assert.ok(apogee.tasks.length > 0, 'Workspace must contain tasks');
    assert.ok(apogee.cores.length > 0, 'Workspace must contain cores');

    // Register into DuckDB
    await engine.registerTable('apogee_tasks', apogee.tasks);
    await engine.registerTable('apogee_cores', apogee.cores);

    // 1. Executive KPI: Total Tasks
    const kpiSpec: QuerySpec = {
      table: 'apogee_tasks',
      measures: [
        { field: 'task_id', aggregation: 'COUNT', alias: 'total_tasks' },
      ],
    };
    const kpiRes = await engine.executeQuerySpec(kpiSpec);
    assert.strictEqual(kpiRes.rowCount, 1);
    assert.strictEqual(kpiRes.rows[0].total_tasks, apogee.tasks.length);

    // 2. Bar Chart: Tasks by Status
    const statusSpec: QuerySpec = {
      table: 'apogee_tasks',
      dimensions: ['status'],
      measures: [
        { field: 'task_id', aggregation: 'COUNT', alias: 'task_count' },
      ],
      orderBy: [{ field: 'task_count', direction: 'DESC' }],
    };
    const statusRes = await engine.executeQuerySpec(statusSpec);
    assert.ok(statusRes.rowCount >= 1);
    const sumStatus = statusRes.rows.reduce((acc, r) => acc + (Number(r.task_count) || 0), 0);
    assert.strictEqual(sumStatus, apogee.tasks.length);

    // 3. Relational Cross-Join: Tasks by Core Title
    const coreSpec: QuerySpec = {
      table: 'apogee_tasks',
      joins: [
        { table: 'apogee_cores', on: ['core_id', 'core_id'] },
      ],
      dimensions: ['apogee_cores.title'],
      measures: [
        { field: 'apogee_tasks.task_id', aggregation: 'COUNT', alias: 'tasks_per_core' },
      ],
      orderBy: [{ field: 'tasks_per_core', direction: 'DESC' }],
    };
    const coreRes = await engine.executeQuerySpec(coreSpec);
    assert.ok(coreRes.rowCount >= 1);
    assert.ok(coreRes.latencyMs < 100, 'OLAP execution must be sub-100ms');

    // 4. Live Task Grid
    const gridSpec: QuerySpec = {
      table: 'apogee_tasks',
      limit: 10,
    };
    const gridRes = await engine.executeQuerySpec(gridSpec);
    assert.ok(gridRes.rowCount <= 10);
    assert.ok('title' in gridRes.rows[0]);
    assert.ok('status' in gridRes.rows[0]);
  });
});
