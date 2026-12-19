import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import {
  quoteIdent,
  quoteQualifiedIdent,
  quoteLiteral,
  compileQuerySpecToSql,
} from '../src/sql/queryBuilder.ts';

describe('SQL Identifier and Literal Escaping', () => {
  test('quoteIdent escapes double quotes and preserves dots in single identifiers', () => {
    assert.strictEqual(quoteIdent('fact_sales'), '"fact_sales"');
    assert.strictEqual(quoteIdent('sales"2026'), '"sales""2026"');
    assert.strictEqual(quoteIdent('my.dotted.table'), '"my.dotted.table"');
    assert.strictEqual(quoteIdent('t"; DROP TABLE users;--'), '"t""; DROP TABLE users;--"');
  });

  test('quoteQualifiedIdent quotes table and column segments independently', () => {
    assert.strictEqual(quoteQualifiedIdent('dim_users.full"name'), '"dim_users"."full""name"');
    assert.strictEqual(quoteQualifiedIdent('revenue'), '"revenue"');
  });

  test('quoteLiteral escapes single quotes and handles primitives safely', () => {
    assert.strictEqual(quoteLiteral("O'Reilly"), "'O''Reilly'");
    assert.strictEqual(quoteLiteral("x'; DROP TABLE t;--"), "'x''; DROP TABLE t;--'");
    assert.strictEqual(quoteLiteral(42.5), '42.5');
    assert.strictEqual(quoteLiteral(Number.NaN), 'NULL');
    assert.strictEqual(quoteLiteral(true), 'TRUE');
    assert.strictEqual(quoteLiteral(false), 'FALSE');
    assert.strictEqual(quoteLiteral(null), 'NULL');
  });

  test('compileQuerySpecToSql escapes identifiers, aliases, and literals', () => {
    const sql = compileQuerySpecToSql({
      table: 'fact"orders',
      dimensions: [{ field: 'cust"name', alias: 'Customer "Alias"' }],
      measures: [{ field: 'gross"amt', aggregation: 'SUM', alias: 'Total "GBP"' }],
      filters: [
        {
          field: 'region',
          operator: 'EQUALS',
          values: ["UK'North"],
        },
      ],
    });

    assert.ok(sql.includes('FROM "fact""orders"'));
    assert.ok(sql.includes('"cust""name" AS "Customer ""Alias"""'));
    assert.ok(sql.includes('SUM("gross""amt")'));
    assert.ok(sql.includes('AS "Total ""GBP"""'));
    assert.ok(sql.includes(`"region" = 'UK''North'`));
  });
});
