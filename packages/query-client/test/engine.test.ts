import { describe, test, before, after } from 'node:test';
import assert from 'node:assert';
import { ParallaxEngine } from '../src/engine/ParallaxEngine.ts';
import { compileQuerySpecToSql } from '../src/sql/queryBuilder.ts';
import { runQuery, setCatalogTableResolver, setMemoryCatalogCache } from '../src/index.ts';

describe('ParallaxEngine & DuckDB In-Process OLAP', () => {
  let engine: ParallaxEngine;

  before(async () => {
    engine = ParallaxEngine.getInstance();
    await engine.init();
  });

  after(async () => {
    await engine.close();
  });

  test('registers table from JSON rows and queries raw SQL', async () => {
    const orders = [
      { order_id: 1, customer: 'Acme', region: 'North', amount: 1200.5 },
      { order_id: 2, customer: 'Globex', region: 'South', amount: 2500.0 },
      { order_id: 3, customer: 'Initech', region: 'North', amount: 800.25 },
      { order_id: 4, customer: 'Umbrella', region: 'East', amount: 3100.0 },
    ];

    await engine.registerTable('fact_orders', orders);

    const { rows, latencyMs } = await engine.rawQuery('SELECT count(*) as total_orders, sum(amount) as total_rev FROM fact_orders;');

    assert.strictEqual(rows.length, 1);
    assert.strictEqual(rows[0].total_orders, 4);
    assert.strictEqual(rows[0].total_rev, 7600.75);
    assert.ok(latencyMs >= 0, 'Latency should be measured');
  });

  test('compiles and executes declarative QuerySpec with aggregations, grouping, and filters', async () => {
    const sales = [
      { id: 1, category: 'Hardware', revenue: 100, active: true },
      { id: 2, category: 'Hardware', revenue: 150, active: true },
      { id: 3, category: 'Software', revenue: 300, active: true },
      { id: 4, category: 'Software', revenue: 50, active: false }, // inactive
      { id: 5, category: 'Services', revenue: 400, active: true },
    ];

    await engine.registerTable('fact_sales', sales);

    const result = await engine.executeQuerySpec({
      table: 'fact_sales',
      dimensions: ['category'],
      measures: [
        { field: 'revenue', aggregation: 'SUM', alias: 'total_revenue' },
        { field: 'id', aggregation: 'COUNT', alias: 'sale_count' },
      ],
      filters: [
        { field: 'active', operator: 'EQUALS', values: [true] },
      ],
      orderBy: [{ field: 'total_revenue', direction: 'DESC' }],
    });

    assert.strictEqual(result.rowCount, 3);
    assert.strictEqual(result.rows[0].category, 'Services');
    assert.strictEqual(result.rows[0].total_revenue, 400);

    assert.strictEqual(result.rows[1].category, 'Software');
    assert.strictEqual(result.rows[1].total_revenue, 300); // Excluded inactive 50
    assert.strictEqual(result.rows[1].sale_count, 1);

    assert.strictEqual(result.rows[2].category, 'Hardware');
    assert.strictEqual(result.rows[2].total_revenue, 250);
  });

  test('executes Star-Schema JOIN between fact and dimension tables', async () => {
    const dimProjects = [
      { project_id: 10, project_name: 'Core System', tier: 'P0' },
      { project_id: 20, project_name: 'Dashboard UI', tier: 'P1' },
    ];
    const factTasks = [
      { task_id: 101, project_id: 10, hours: 5.5 },
      { task_id: 102, project_id: 10, hours: 3.5 },
      { task_id: 103, project_id: 20, hours: 8.0 },
    ];

    await engine.registerTable('dim_test_projects', dimProjects);
    await engine.registerTable('fact_test_tasks', factTasks);

    const result = await engine.executeQuerySpec({
      table: 'fact_test_tasks',
      joins: [
        { table: 'dim_test_projects', on: ['project_id', 'project_id'], type: 'LEFT' },
      ],
      dimensions: ['dim_test_projects.project_name'],
      measures: [
        { field: 'hours', aggregation: 'SUM', alias: 'total_hours' },
        { field: 'task_id', aggregation: 'COUNT', alias: 'task_count' },
      ],
      orderBy: [{ field: 'total_hours', direction: 'DESC' }],
    });

    assert.strictEqual(result.rowCount, 2);
    assert.strictEqual(result.rows[0]['dim_test_projects.project_name'], 'Core System');
    assert.strictEqual(result.rows[0].total_hours, 9.0);
    assert.strictEqual(result.rows[0].task_count, 2);

    assert.strictEqual(result.rows[1]['dim_test_projects.project_name'], 'Dashboard UI');
    assert.strictEqual(result.rows[1].total_hours, 8.0);
    assert.strictEqual(result.rows[1].task_count, 1);
  });

  test('executes custom SQL expression measures (Vault tier)', async () => {
    const records = [
      { id: 1, status: 'DONE', velocity: 10 },
      { id: 2, status: 'DONE', velocity: 20 },
      { id: 3, status: 'BLOCKED', velocity: 15 },
      { id: 4, status: 'IN_PROGRESS', velocity: 5 },
    ];

    await engine.registerTable('test_vault_tasks', records);

    const result = await engine.executeQuerySpec({
      table: 'test_vault_tasks',
      measures: [
        {
          sqlExpression: "ROUND(COUNT(CASE WHEN status = 'DONE' THEN 1 END)::FLOAT / COUNT(id) * 100, 1)",
          alias: 'completion_ratio',
        },
      ],
    });

    assert.strictEqual(result.rowCount, 1);
    assert.strictEqual(result.rows[0].completion_ratio, 50.0);
  });

  test('extracts dimension satellite from flat table and executes Star-Schema query', async () => {
    // 1. Ingest single denormalized flat CSV/table
    const flatOrders = [
      { order_id: 1, customer_id: 'C10', customer_name: 'Acme Corp', customer_segment: 'Enterprise', amount: 5000 },
      { order_id: 2, customer_id: 'C10', customer_name: 'Acme Corp', customer_segment: 'Enterprise', amount: 3000 },
      { order_id: 3, customer_id: 'C20', customer_name: 'Beta LLC', customer_segment: 'SMB', amount: 1500 },
      { order_id: 4, customer_id: 'C30', customer_name: 'Gamma Inc', customer_segment: 'SMB', amount: 2000 },
    ];

    await engine.registerTable('raw_flat_orders', flatOrders);

    // 2. Extract dimension satellite 'dim_customers'
    await engine.rawQuery(`
      CREATE OR REPLACE TABLE "dim_customers" AS
      SELECT DISTINCT "customer_id", "customer_name", "customer_segment"
      FROM "raw_flat_orders"
      WHERE "customer_id" IS NOT NULL;
    `);

    // 3. Normalize source into lean fact table 'fact_orders' retaining FK 'customer_id'
    await engine.rawQuery(`
      CREATE OR REPLACE TABLE "fact_orders" AS
      SELECT "order_id", "customer_id", "amount"
      FROM "raw_flat_orders";
    `);

    // Verify dimension table contents
    const dimCheck = await engine.rawQuery('SELECT count(*) as cnt FROM dim_customers;');
    assert.strictEqual(dimCheck.rows[0].cnt, 3); // 3 unique customers

    // 4. Execute Star-Schema Join Query across extracted dimension and fact
    const queryResult = await engine.executeQuerySpec({
      table: 'fact_orders',
      joins: [
        { table: 'dim_customers', on: ['customer_id', 'customer_id'], type: 'LEFT' },
      ],
      dimensions: ['dim_customers.customer_segment'],
      measures: [
        { field: 'amount', aggregation: 'SUM', alias: 'total_spend' },
        { field: 'order_id', aggregation: 'COUNT', alias: 'order_count' },
      ],
      orderBy: [{ field: 'total_spend', direction: 'DESC' }],
    });

    assert.strictEqual(queryResult.rowCount, 2);
    assert.strictEqual(queryResult.rows[0]['dim_customers.customer_segment'], 'Enterprise');
    assert.strictEqual(queryResult.rows[0].total_spend, 8000);
    assert.strictEqual(queryResult.rows[0].order_count, 2);

    assert.strictEqual(queryResult.rows[1]['dim_customers.customer_segment'], 'SMB');
    assert.strictEqual(queryResult.rows[1].total_spend, 3500);
    assert.strictEqual(queryResult.rows[1].order_count, 2);
  });

  test('runQuery automatically resolves and mounts missing catalog tables on demand', async () => {
    const unmountedRows = [
      { id: 101, name: 'Alpha Device', count: 15 },
      { id: 102, name: 'Beta Device', count: 25 },
      { id: 103, name: 'Gamma Device', count: 40 },
    ];

    // Configure the catalog table resolver
    setCatalogTableResolver((tableName: string) => {
      if (tableName === 'unmounted_device_telemetry') {
        return unmountedRows;
      }
      return null;
    });

    // Verify DuckDB does not yet have this table
    assert.strictEqual(engine.isTableRegistered('unmounted_device_telemetry'), false);

    // Execute runQuery on the unmounted table — should automatically resolve, register, and query
    const res = await runQuery({
      table: 'unmounted_device_telemetry',
      dimensions: ['name'],
      measures: [{ field: 'count', aggregation: 'SUM', alias: 'total_count' }],
      orderBy: [{ field: 'total_count', direction: 'DESC' }],
    });

    assert.strictEqual(res.rowCount, 3);
    assert.strictEqual(res.rows[0].name, 'Gamma Device');
    assert.strictEqual(res.rows[0].total_count, 40);
    assert.strictEqual(engine.isTableRegistered('unmounted_device_telemetry'), true);

    // Clean up resolver
    setCatalogTableResolver(null);
  });

  test('compileQuerySpecToSql safely handles regex characters and dollar signs in parameters', () => {
    const sql = compileQuerySpecToSql({
      table: 'orders',
      measures: [{ sqlExpression: 'COUNT(*)', alias: 'cnt' }],
      filters: [{ field: 'note', operator: 'EQUALS', values: ['{{tag}}'] }],
      parameters: { tag: '$100$&value' },
    });
    assert.ok(sql.includes("'$100$&value'"));
  });
});
