import { describe, it, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { ParallaxEngine } from '../src/engine/ParallaxEngine.ts';

describe('Parquet Ingestion & High-Performance Execution', () => {
  const virtualExportPath = 'export_test.parquet';

  after(() => {
    try {
      if (fs.existsSync(virtualExportPath)) {
        fs.unlinkSync(virtualExportPath);
      }
    } catch {}
  });

  it('registers and executes OLAP aggregations from binary Parquet buffer', async () => {
    const engine = ParallaxEngine.getInstance();
    await engine.init();

    // 1. Create a reference table with rich data
    const sourceRows = [
      { id: 1, product: 'Widget Alpha', region: 'EMEA', revenue: 1200.5, units: 12, date: '2024-01-15' },
      { id: 2, product: 'Widget Beta', region: 'NA', revenue: 3400.0, units: 34, date: '2024-01-16' },
      { id: 3, product: 'Widget Gamma', region: 'EMEA', revenue: 850.25, units: 8, date: '2024-01-17' },
      { id: 4, product: 'Widget Delta', region: 'APAC', revenue: 5100.75, units: 50, date: '2024-01-18' },
      { id: 5, product: 'Widget Alpha', region: 'NA', revenue: 2200.0, units: 20, date: '2024-01-19' },
    ];
    await engine.registerTable('parquet_source_table', sourceRows);

    // 2. Export table to in-memory Parquet virtual file in DuckDB
    const virtualExportPath = 'export_test.parquet';
    await engine.rawQuery(`COPY "parquet_source_table" TO '${virtualExportPath}' (FORMAT PARQUET);`);

    // 3. Extract parquet bytes from DuckDB virtual filesystem
    const parquetBuffer = await engine.copyFileToBuffer(virtualExportPath);
    assert.ok(parquetBuffer instanceof Uint8Array, 'Parquet buffer must be a valid Uint8Array');
    assert.ok(parquetBuffer.byteLength > 100, 'Parquet file must contain binary parquet magic header');

    // Check Parquet magic bytes: 'PAR1'
    const magic = String.fromCharCode(...parquetBuffer.slice(0, 4));
    assert.equal(magic, 'PAR1', 'Parquet file must start with PAR1 magic header');

    // 4. Ingest parquet buffer as a new independent table
    const targetTableName = 'fact_imported_parquet';
    await engine.registerParquetBuffer(targetTableName, parquetBuffer);
    assert.ok(engine.isTableRegistered(targetTableName), 'Table must be registered in engine cache');

    // 5. Query the parquet-backed table with OLAP grouping and aggregations
    const queryRes = await engine.rawQuery(`
      SELECT 
        region, 
        COUNT(*)::INT as tx_count, 
        SUM(revenue) as total_revenue,
        SUM(units)::INT as total_units
      FROM "${targetTableName}"
      GROUP BY region
      ORDER BY total_revenue DESC;
    `);

    assert.equal(queryRes.rows.length, 3, 'Must aggregate into 3 distinct regions');
    
    // Top region should be NA (3400 + 2200 = 5600)
    assert.equal(queryRes.rows[0].region, 'NA');
    assert.equal(queryRes.rows[0].total_revenue, 5600);
    assert.equal(queryRes.rows[0].tx_count, 2);

    // APAC should be 5100.75
    assert.equal(queryRes.rows[1].region, 'APAC');
    assert.equal(queryRes.rows[1].total_revenue, 5100.75);

    // Total row count validation
    const countRes = await engine.rawQuery(`SELECT COUNT(*)::INT as cnt FROM "${targetTableName}";`);
    assert.equal(countRes.rows[0].cnt, 5);
  });
});
