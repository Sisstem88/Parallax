export * from './sql/queryBuilder.ts';
export * from './engine/ParallaxEngine.ts';
export * from './ingestion/excel.ts';
export * from './ingestion/csv.ts';
export * from './ingestion/apogee.ts';

import type { QuerySpec } from './sql/queryBuilder.ts';
import type { ArrowTable } from './engine/ParallaxEngine.ts';
import { ParallaxEngine } from './engine/ParallaxEngine.ts';

// Default initial mock dataset cache for fallback during early bootstrap
let cachedCatalogTables: Record<string, Record<string, any>[]> | null = null;

export function setMemoryCatalogCache(tables: Record<string, Record<string, any>[]>, overwrite = false) {
  cachedCatalogTables = tables;
  // Automatically sync tables into ParallaxEngine only if not already registered
  const engine = ParallaxEngine.getInstance();
  Object.entries(tables).forEach(([name, rows]) => {
    if (overwrite || !engine.isTableRegistered(name)) {
      engine.registerTable(name, rows).catch((err) => {
        console.warn(`Failed to sync table '${name}' into ParallaxEngine:`, err);
      });
    }
  });
}

/**
 * Executes a declarative QuerySpec AST against the in-process DuckDB engine.
 * Computes aggregations, joins, filters, and projections in sub-millisecond speeds.
 */
export async function runQuery(spec: QuerySpec): Promise<ArrowTable> {
  const engine = ParallaxEngine.getInstance();

  try {
    return await engine.executeQuerySpec(spec);
  } catch (err: any) {
    // If table doesn't exist yet in DuckDB, check if we have it in memory cache to auto-register
    if (cachedCatalogTables && cachedCatalogTables[spec.table]) {
      try {
        await engine.registerTable(spec.table, cachedCatalogTables[spec.table]);
        // Also register any joined tables
        if (spec.joins) {
          for (const j of spec.joins) {
            if (cachedCatalogTables[j.table]) {
              await engine.registerTable(j.table, cachedCatalogTables[j.table]);
            }
          }
        }
        return await engine.executeQuerySpec(spec);
      } catch (retryErr) {
        console.error('Engine query retry failed:', retryErr);
      }
    }

    throw new Error(`DuckDB query execution error on table '${spec.table}': ${err.message || err}`);
  }
}
