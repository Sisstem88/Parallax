import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  generateSampleSales,
  generateDimOrderDates,
  generateDimProducts,
  generateDimCustomers,
  generateSalesDataset,
} from '../src/store/catalogStore.ts';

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
});
