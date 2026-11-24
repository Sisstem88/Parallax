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

export type TableDataResolver = (tableName: string) => Promise<Record<string, any>[] | null> | Record<string, any>[] | null;
let catalogTableResolver: TableDataResolver | null = null;

export function setCatalogTableResolver(resolver: TableDataResolver | null) {
  catalogTableResolver = resolver;
}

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
    const errMsg = err?.message || String(err);
    const isTableMissing = errMsg.includes('does not exist') || errMsg.includes('Catalog Error');

    // If table doesn't exist yet in DuckDB, check if we have it in memory cache or resolver to auto-mount
    if (isTableMissing || cachedCatalogTables || catalogTableResolver) {
      try {
        let mountedAny = false;
        const tablesToMount = [spec.table, ...(spec.joins?.map((j) => j.table) || [])];

        for (const tbl of tablesToMount) {
          if (!engine.isTableRegistered(tbl) || isTableMissing) {
            let rows: Record<string, any>[] | null = cachedCatalogTables?.[tbl] || null;
            if (!rows && catalogTableResolver) {
              rows = await catalogTableResolver(tbl);
            }
            if (rows && rows.length > 0) {
              await engine.registerTable(tbl, rows);
              mountedAny = true;
            }
          }
        }

        if (mountedAny) {
          return await engine.executeQuerySpec(spec);
        }
      } catch (retryErr) {
        console.error('Engine auto-mount query retry failed:', retryErr);
      }
    }

    throw new Error(`DuckDB query execution error on table '${spec.table}': ${err.message || err}`);
  }
}
