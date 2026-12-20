import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {
  generateSampleSales,
  generateDimOrderDates,
  generateDimProducts,
  generateDimCustomers,
  generateSalesDataset,
} from '../src/store/catalogStore.ts';

// Install an isolated in-memory localStorage shim before workspaceStore evaluates
const memStore = new Map<string, string>();
const memoryStorage = {
  getItem: (key: string) => memStore.get(key) ?? null,
  setItem: (key: string, val: string) => {
    memStore.set(key, String(val));
  },
  removeItem: (key: string) => {
    memStore.delete(key);
  },
  clear: () => {
    memStore.clear();
  },
  key: (idx: number) => Array.from(memStore.keys())[idx] ?? null,
  get length() {
    return memStore.size;
  },
};

Object.defineProperty(globalThis, 'localStorage', {
  value: memoryStorage,
  configurable: true,
  writable: true,
});
if (typeof window !== 'undefined') {
  Object.defineProperty(window, 'localStorage', {
    value: memoryStorage,
    configurable: true,
    writable: true,
  });
}

const { useWorkspaceStore } = await import('../src/store/workspaceStore.ts');

describe('First-Run Onboarding Starter Datasets', () => {
  it('generates fully populated B2B SaaS revenue fact table', () => {
    const sales = generateSampleSales();
    assert.equal(sales.name, 'sample_sales_data');
    assert.equal(sales.type, 'fact');
    assert.ok(sales.previewRows.length >= 50);

    const firstRow = sales.previewRows[0];
    assert.ok(firstRow.order_id);
    assert.ok(firstRow.order_date);
    assert.ok(firstRow.customer_id);
    assert.ok(firstRow.product_id);
    assert.ok(firstRow.total_amount > 0);
    assert.ok(firstRow.category);
    assert.ok(firstRow.region);

    const pkCol = sales.columns.find((c) => c.name === 'order_id');
    assert.equal(pkCol?.isPrimaryKey, true);

    const fkDate = sales.columns.find((c) => c.name === 'order_date');
    assert.equal(fkDate?.isForeignKey, true);
    assert.equal(fkDate?.fkTarget, 'dim_order_dates.order_date');
  });

  it('generates relational dimensions for order dates, products, and customers', () => {
    const dates = generateDimOrderDates();
    assert.equal(dates.name, 'dim_order_dates');
    assert.equal(dates.columns.find((c) => c.name === 'order_date')?.isPrimaryKey, true);
    assert.ok(dates.previewRows.length >= 30);

    const products = generateDimProducts();
    assert.equal(products.name, 'dim_products');
    assert.equal(products.columns.find((c) => c.name === 'product_id')?.isPrimaryKey, true);
    assert.equal(products.previewRows.length, 6);

    const customers = generateDimCustomers();
    assert.equal(customers.name, 'dim_customers');
    assert.equal(customers.columns.find((c) => c.name === 'customer_id')?.isPrimaryKey, true);
    assert.equal(customers.previewRows.length, 6);
  });

  it('assembles complete multi-table dataset bundle with 4 relational tables', () => {
    const dataset = generateSalesDataset();
    assert.ok(dataset.sales);
    assert.ok(dataset.dates);
    assert.ok(dataset.products);
    assert.ok(dataset.customers);

    assert.equal(dataset.sales.name, 'sample_sales_data');
    assert.equal(dataset.dates.name, 'dim_order_dates');
    assert.equal(dataset.products.name, 'dim_products');
    assert.equal(dataset.customers.name, 'dim_customers');
  });

  it('persists skipping and resetting the welcome overlay', async () => {
    const store = useWorkspaceStore.getState();
    store.resetWelcome();
    assert.equal(useWorkspaceStore.getState().welcomeDismissed, false);
    assert.equal(localStorage.getItem('parallax_welcome_dismissed_v1'), null);

    store.dismissWelcome();
    assert.equal(useWorkspaceStore.getState().welcomeDismissed, true);
    assert.equal(localStorage.getItem('parallax_welcome_dismissed_v1'), 'true');

    store.resetWelcome();
    assert.equal(useWorkspaceStore.getState().welcomeDismissed, false);

    const overlaySource = await fs.readFile(
      new URL('../src/components/onboarding/FirstRunWelcomeOverlay.tsx', import.meta.url),
      'utf8'
    );
    assert.match(overlaySource, /dismissWelcome/);
    assert.match(overlaySource, /Skip tutorial/);

    const canvasSource = await fs.readFile(
      new URL('../src/components/canvas/MagneticCanvas.tsx', import.meta.url),
      'utf8'
    );
    assert.match(canvasSource, /!welcomeDismissed\s*&&\s*<FirstRunWelcomeOverlay/);
  });
});
