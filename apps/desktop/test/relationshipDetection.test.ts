import { describe, it, beforeEach } from 'node:test';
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

import { useRelationshipStore } from '../src/store/relationshipStore.ts';

interface TableSummary {
  name: string;
  type: 'fact' | 'dimension';
  rowCount: number;
  columnCount: number;
  columns: {
    name: string;
    type: 'INT' | 'BIGINT' | 'VARCHAR' | 'FLOAT' | 'DOUBLE' | 'TIMESTAMP' | 'BOOLEAN';
    nullPercentage: number;
    distinctCount: number;
    isPrimaryKey?: boolean;
    isForeignKey?: boolean;
    fkTarget?: string;
  }[];
  previewRows: any[];
  sourceFile: string;
  format: 'parquet' | 'csv' | 'json' | 'sqlite' | 'apogee_sqlite' | 'excel' | 'arrow';
  memorySize: string;
  loadedAt: string;
}

describe('useRelationshipStore auto-detection and persistence', () => {
  beforeEach(() => {
    useRelationshipStore.setState({
      nodes: {},
      relationships: [],
      selectedEdgeId: null,
    });
  });

  const sampleSalesData: TableSummary = {
    name: 'sample_sales_data',
    type: 'fact',
    rowCount: 20,
    columnCount: 4,
    columns: [
      { name: 'order_date', type: 'INT', nullPercentage: 0, distinctCount: 20, isPrimaryKey: true },
      { name: 'customer_id', type: 'VARCHAR', nullPercentage: 0, distinctCount: 10 },
      { name: 'product_id', type: 'VARCHAR', nullPercentage: 0, distinctCount: 6 },
      { name: 'unit_price', type: 'INT', nullPercentage: 0, distinctCount: 15 },
    ],
    previewRows: [],
    sourceFile: 'sample_sales_data.json',
    format: 'json',
    memorySize: '2 KB',
    loadedAt: 'Just now',
  };

  const dimOrderDates: TableSummary = {
    name: 'dim_order_dates',
    type: 'dimension',
    rowCount: 20,
    columnCount: 4,
    columns: [
      { name: 'order_date', type: 'INT', nullPercentage: 0, distinctCount: 20, isPrimaryKey: true },
      { name: 'order_id', type: 'INT', nullPercentage: 0, distinctCount: 20 },
      { name: 'quantity', type: 'INT', nullPercentage: 0, distinctCount: 5 },
      { name: 'total_amount', type: 'INT', nullPercentage: 0, distinctCount: 18 },
    ],
    previewRows: [],
    sourceFile: 'extracted',
    format: 'json',
    memorySize: '2 KB',
    loadedAt: 'Just now',
  };

  const dimCustomers: TableSummary = {
    name: 'dim_customers',
    type: 'dimension',
    rowCount: 10,
    columnCount: 4,
    columns: [
      { name: 'customer_id', type: 'VARCHAR', nullPercentage: 0, distinctCount: 10, isPrimaryKey: true },
      { name: 'customer_name', type: 'VARCHAR', nullPercentage: 0, distinctCount: 10 },
      { name: 'customer_segment', type: 'VARCHAR', nullPercentage: 0, distinctCount: 3 },
      { name: 'customer_city', type: 'VARCHAR', nullPercentage: 0, distinctCount: 8 },
    ],
    previewRows: [],
    sourceFile: 'extracted',
    format: 'json',
    memorySize: '1 KB',
    loadedAt: 'Just now',
  };

  const dimProducts: TableSummary = {
    name: 'dim_products',
    type: 'dimension',
    rowCount: 6,
    columnCount: 3,
    columns: [
      { name: 'product_id', type: 'VARCHAR', nullPercentage: 0, distinctCount: 6, isPrimaryKey: true },
      { name: 'product_name', type: 'VARCHAR', nullPercentage: 0, distinctCount: 6 },
      { name: 'product_category', type: 'VARCHAR', nullPercentage: 0, distinctCount: 3 },
    ],
    previewRows: [],
    sourceFile: 'extracted',
    format: 'json',
    memorySize: '1 KB',
    loadedAt: 'Just now',
  };

  const allTables = [sampleSalesData, dimOrderDates, dimCustomers, dimProducts];

  it('automatically detects 3 star-schema relationships between sample_sales_data and dimensions', () => {
    const store = useRelationshipStore.getState();
    store.ensureNodesExist(allTables.map((t) => ({ name: t.name, type: t.type })));
    store.pruneOrphanedRelationships(allTables);

    assert.equal(useRelationshipStore.getState().relationships.length, 0);

    const count = store.autoDetectRelationships(allTables);
    assert.equal(count, 3);

    const rels = useRelationshipStore.getState().relationships;
    assert.equal(rels.length, 3);

    // Verify order_date wire
    const orderDateRel = rels.find(
      (r) =>
        (r.fromTable === 'sample_sales_data' && r.toTable === 'dim_order_dates') ||
        (r.fromTable === 'dim_order_dates' && r.toTable === 'sample_sales_data')
    );
    assert.ok(orderDateRel);
    assert.equal(orderDateRel.fromColumn, 'order_date');
    assert.equal(orderDateRel.toColumn, 'order_date');
    assert.equal(orderDateRel.cardinality, 'N:1');

    // Verify customer_id wire
    const customerRel = rels.find(
      (r) =>
        (r.fromTable === 'sample_sales_data' && r.toTable === 'dim_customers') ||
        (r.fromTable === 'dim_customers' && r.toTable === 'sample_sales_data')
    );
    assert.ok(customerRel);
    assert.equal(customerRel.fromColumn, 'customer_id');
    assert.equal(customerRel.toColumn, 'customer_id');

    // Verify product_id wire
    const productRel = rels.find(
      (r) =>
        (r.fromTable === 'sample_sales_data' && r.toTable === 'dim_products') ||
        (r.fromTable === 'dim_products' && r.toTable === 'sample_sales_data')
    );
    assert.ok(productRel);
    assert.equal(productRel.fromColumn, 'product_id');
    assert.equal(productRel.toColumn, 'product_id');
  });

  it('heuristically infers anchor fact table if none has type fact or starts with fact', () => {
    const untypedSales = { ...sampleSalesData, name: 'raw_sales', type: 'dimension' as const };
    const untypedTables = [untypedSales, dimCustomers, dimProducts];

    const store = useRelationshipStore.getState();
    const count = store.autoDetectRelationships(untypedTables);
    assert.ok(count > 0);

    const rels = useRelationshipStore.getState().relationships;
    assert.ok(rels.some((r) => r.fromTable === 'raw_sales' && r.toTable === 'dim_customers'));
    assert.ok(rels.some((r) => r.fromTable === 'raw_sales' && r.toTable === 'dim_products'));
  });

  it('does not duplicate existing relationships on subsequent calls', () => {
    const store = useRelationshipStore.getState();
    const firstCount = store.autoDetectRelationships(allTables);
    assert.equal(firstCount, 3);

    const secondCount = store.autoDetectRelationships(allTables);
    assert.equal(secondCount, 0);
    assert.equal(useRelationshipStore.getState().relationships.length, 3);
  });
});
