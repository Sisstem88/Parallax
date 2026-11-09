import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

const memStore = new Map<string, string>();
const fakeStorage = {
  getItem: (key: string) => memStore.get(key) ?? null,
  setItem: (key: string, val: string) => { memStore.set(key, String(val)); },
  removeItem: (key: string) => { memStore.delete(key); },
  clear: () => { memStore.clear(); },
  key: (idx: number) => Array.from(memStore.keys())[idx] ?? null,
  get length() { return memStore.size; },
};

(globalThis as any).window = globalThis;
Object.defineProperty(globalThis, 'localStorage', {
  value: fakeStorage,
  configurable: true,
  writable: true,
});
Object.defineProperty(window, 'localStorage', {
  value: fakeStorage,
  configurable: true,
  writable: true,
});

import { resolveJoinChain, type SchemaRelationship } from '../src/store/relationshipStore.ts';
import { compileQuerySpecToSql, type QuerySpec } from '../../../packages/query-client/src/sql/queryBuilder.ts';

describe('Snowflake & Multi-Hop Relational Modeling', () => {
  const sampleRelationships: SchemaRelationship[] = [
    {
      id: 'rel-sales-products',
      fromTable: 'fact_sales',
      fromColumn: 'product_id',
      toTable: 'dim_products',
      toColumn: 'product_id',
      cardinality: 'N:1',
      joinType: 'LEFT',
    },
    {
      id: 'rel-products-categories',
      fromTable: 'dim_products',
      fromColumn: 'category_id',
      toTable: 'dim_categories',
      toColumn: 'category_id',
      cardinality: 'N:1',
      joinType: 'LEFT',
    },
    {
      id: 'rel-sales-customers',
      fromTable: 'fact_sales',
      fromColumn: 'customer_id',
      toTable: 'dim_customers',
      toColumn: 'customer_id',
      cardinality: 'N:1',
      joinType: 'LEFT',
    },
    {
      id: 'rel-customers-geography',
      fromTable: 'dim_customers',
      fromColumn: 'geo_id',
      toTable: 'dim_geography',
      toColumn: 'geo_id',
      cardinality: 'N:1',
      joinType: 'LEFT',
    },
  ];

  it('resolves direct 1-hop star join from fact_sales to dim_products', () => {
    const chain = resolveJoinChain('fact_sales', 'dim_products', sampleRelationships);
    assert.equal(chain.length, 1);
    assert.equal(chain[0].table, 'dim_products');
    assert.equal(chain[0].fromTable, 'fact_sales');
    assert.deepEqual(chain[0].on, ['product_id', 'product_id']);
  });

  it('resolves 2-hop snowflake join from fact_sales through dim_products to dim_categories', () => {
    const chain = resolveJoinChain('fact_sales', 'dim_categories', sampleRelationships);
    assert.equal(chain.length, 2);

    // Hop 1: fact_sales -> dim_products
    assert.equal(chain[0].table, 'dim_products');
    assert.equal(chain[0].fromTable, 'fact_sales');
    assert.deepEqual(chain[0].on, ['product_id', 'product_id']);

    // Hop 2: dim_products -> dim_categories
    assert.equal(chain[1].table, 'dim_categories');
    assert.equal(chain[1].fromTable, 'dim_products');
    assert.deepEqual(chain[1].on, ['category_id', 'category_id']);
  });

  it('resolves 2-hop snowflake join from fact_sales through dim_customers to dim_geography', () => {
    const chain = resolveJoinChain('fact_sales', 'dim_geography', sampleRelationships);
    assert.equal(chain.length, 2);
    assert.equal(chain[0].table, 'dim_customers');
    assert.equal(chain[1].table, 'dim_geography');
    assert.equal(chain[1].fromTable, 'dim_customers');
  });

  it('compiles multi-hop snowflake query with distinct source and target table clauses', () => {
    const spec: QuerySpec = {
      table: 'fact_sales',
      joins: [
        {
          table: 'dim_products',
          fromTable: 'fact_sales',
          on: ['product_id', 'product_id'],
          type: 'LEFT',
        },
        {
          table: 'dim_categories',
          fromTable: 'dim_products',
          on: ['category_id', 'category_id'],
          type: 'LEFT',
        },
      ],
      dimensions: ['dim_categories.category_name'],
      measures: [
        { field: 'total_amount', aggregation: 'SUM', alias: 'category_revenue' },
      ],
    };

    const sql = compileQuerySpecToSql(spec);
    assert.ok(sql.includes('LEFT JOIN "dim_products" ON "fact_sales"."product_id" = "dim_products"."product_id"'));
    assert.ok(sql.includes('LEFT JOIN "dim_categories" ON "dim_products"."category_id" = "dim_categories"."category_id"'));
    assert.ok(sql.includes('GROUP BY "dim_categories"."category_name"'));
  });
});
