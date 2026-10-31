import { describe, test, before, after } from 'node:test';
import assert from 'node:assert';
import * as XLSX from 'xlsx';
import { parseExcelBuffer } from '../src/ingestion/excel.ts';
import { ParallaxEngine } from '../src/engine/ParallaxEngine.ts';

describe('Excel Ingestion Pipeline (.xlsx, .xls)', () => {
  let engine: ParallaxEngine;

  before(async () => {
    engine = ParallaxEngine.getInstance();
    await engine.init();
  });

  after(async () => {
    await engine.close();
  });

  test('parses multi-sheet Excel file buffer with dirty headers and types', () => {
    // 1. Synthesize an Excel workbook with messy headers and mixed types
    const wb = XLSX.utils.book_new();

    const salesData = [
      { 'Invoice ID #': 5001, 'Client Name': 'Acme Co.', 'Gross Revenue ($)': 1540.25, 'Fulfilled?': 'true', 'Order Date': '2026-05-12' },
      { 'Invoice ID #': 5002, 'Client Name': 'Wayne Enterprises', 'Gross Revenue ($)': 9200.0, 'Fulfilled?': 'true', 'Order Date': '2026-05-14' },
      { 'Invoice ID #': 5003, 'Client Name': 'Stark Ind.', 'Gross Revenue ($)': 4800.5, 'Fulfilled?': 'false', 'Order Date': '2026-05-18' },
    ];
    const wsSales = XLSX.utils.json_to_sheet(salesData);
    XLSX.utils.book_append_sheet(wb, wsSales, 'Monthly Invoices');

    const customerData = [
      { 'Client Name': 'Acme Co.', 'Region': 'EMEA', 'Tier': 'Enterprise' },
      { 'Client Name': 'Wayne Enterprises', 'Region': 'AMER', 'Tier': 'Enterprise' },
      { 'Client Name': 'Stark Ind.', 'Region': 'APAC', 'Tier': 'Startup' },
    ];
    const wsCustomers = XLSX.utils.json_to_sheet(customerData);
    XLSX.utils.book_append_sheet(wb, wsCustomers, 'Clients');

    const buf = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });

    // 2. Parse using Parallax Excel Ingestion
    const parsed = parseExcelBuffer(buf);

    assert.strictEqual(parsed.sheetNames.length, 2);
    assert.strictEqual(parsed.primarySheet, 'Monthly Invoices');

    const salesSheet = parsed.sheets['Monthly Invoices'];
    assert.strictEqual(salesSheet.rowCount, 3);

    // Verify sanitized column names
    assert.deepStrictEqual(salesSheet.columns, [
      'invoice_id',
      'client_name',
      'gross_revenue',
      'fulfilled',
      'order_date',
    ]);

    // Verify type coercion
    assert.strictEqual(salesSheet.rows[0].invoice_id, 5001);
    assert.strictEqual(salesSheet.rows[0].gross_revenue, 1540.25);
    assert.strictEqual(salesSheet.rows[0].fulfilled, true);
    assert.strictEqual(salesSheet.rows[2].fulfilled, false);
  });

  test('registers parsed Excel sheets into DuckDB and executes aggregations', async () => {
    const wb = XLSX.utils.book_new();
    const inventory = [
      { 'SKU Code': 'SKU-01', 'Item Name': 'Industrial Widget', 'Unit Cost': 25.5, 'In Stock Qty': 120 },
      { 'SKU Code': 'SKU-02', 'Item Name': 'Titanium Bolt', 'Unit Cost': 4.75, 'In Stock Qty': 850 },
      { 'SKU Code': 'SKU-03', 'Item Name': 'Carbon Fiber Strut', 'Unit Cost': 110.0, 'In Stock Qty': 45 },
    ];
    const ws = XLSX.utils.json_to_sheet(inventory);
    XLSX.utils.book_append_sheet(wb, ws, 'Inventory');
    const buf = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });

    const parsed = parseExcelBuffer(buf);
    const sheet = parsed.sheets['Inventory'];

    await engine.registerTable('excel_inventory', sheet.rows);

    const result = await engine.executeQuerySpec({
      table: 'excel_inventory',
      measures: [
        { field: 'in_stock_qty', aggregation: 'SUM', alias: 'total_units' },
        { field: 'sku_code', aggregation: 'COUNT', alias: 'total_skus' },
      ],
    });

    assert.strictEqual(result.rowCount, 1);
    assert.strictEqual(result.rows[0].total_skus, 3);
    assert.strictEqual(result.rows[0].total_units, 1015);
  });
});
