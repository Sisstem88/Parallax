import { describe, test, before, after } from 'node:test';
import assert from 'node:assert';
import { parseCsvText, tokenizeCsvLine } from '../src/ingestion/csv.ts';
import { ParallaxEngine } from '../src/engine/ParallaxEngine.ts';

describe('CSV Ingestion Pipeline', () => {
  let engine: ParallaxEngine;

  before(async () => {
    engine = ParallaxEngine.getInstance();
    await engine.init();
  });

  after(async () => {
    await engine.close();
  });

  test('correctly tokenizes CSV line with commas inside quotes and escaped quotes', () => {
    const line = '101, "Acme, Inc.", "He said ""Hello, World!""", 450.50, true';
    const tokens = tokenizeCsvLine(line);

    assert.strictEqual(tokens.length, 5);
    assert.strictEqual(tokens[0], '101');
    assert.strictEqual(tokens[1], 'Acme, Inc.');
    assert.strictEqual(tokens[2], 'He said "Hello, World!"');
    assert.strictEqual(tokens[3], '450.50');
    assert.strictEqual(tokens[4], 'true');
  });

  test('parses full CSV text with types and registers into DuckDB', async () => {
    const csvData = `Employee ID, Full Name, Department, Base Salary, Is Active
E-101, "Smith, John", Engineering, 95000, true
E-102, "Doe, Jane", Product, 105000, true
E-103, "Brown, Charlie", Support, 62000, false
E-104, "Miller, Alice", Engineering, 115000, true`;

    const parsed = parseCsvText(csvData);

    assert.strictEqual(parsed.rowCount, 4);
    assert.deepStrictEqual(parsed.columns, [
      'employee_id',
      'full_name',
      'department',
      'base_salary',
      'is_active',
    ]);
    assert.strictEqual(parsed.rows[0].full_name, 'Smith, John');
    assert.strictEqual(parsed.rows[0].base_salary, 95000);
    assert.strictEqual(parsed.rows[0].is_active, true);
    assert.strictEqual(parsed.rows[2].is_active, false);

    await engine.registerTable('csv_employees', parsed.rows);

    const result = await engine.executeQuerySpec({
      table: 'csv_employees',
      dimensions: ['department'],
      measures: [
        { field: 'base_salary', aggregation: 'AVG', alias: 'avg_salary' },
        { field: 'employee_id', aggregation: 'COUNT', alias: 'headcount' },
      ],
      filters: [
        { field: 'is_active', operator: 'EQUALS', values: [true] },
      ],
      orderBy: [{ field: 'avg_salary', direction: 'DESC' }],
    });

    assert.strictEqual(result.rowCount, 2);
    assert.strictEqual(result.rows[0].department, 'Engineering');
    assert.strictEqual(result.rows[0].headcount, 2);
    assert.strictEqual(result.rows[0].avg_salary, 105000);

    assert.strictEqual(result.rows[1].department, 'Product');
    assert.strictEqual(result.rows[1].headcount, 1);
    assert.strictEqual(result.rows[1].avg_salary, 105000);
  });
});
