import { compileQuerySpecToSql, type QuerySpec } from '../sql/queryBuilder.ts';

export interface ColumnVector<T = any> {
  name: string;
  type: string;
  data: T[];
}

export interface ArrowTable {
  rowCount: number;
  columns: ColumnVector[];
  rows: Record<string, any>[];
  latencyMs: number;
}

export interface TableColumnMetadata {
  name: string;
  type: string;
  nullable: boolean;
}

export interface TableSummaryProfile {
  name: string;
  rowCount: number;
  columns: TableColumnMetadata[];
}

// Convert BigInt to Number recursively for safe JSON and React rendering
function sanitizeRow(row: Record<string, any>): Record<string, any> {
  const clean: Record<string, any> = {};
  for (const key of Object.keys(row)) {
    const val = row[key];
    if (typeof val === 'bigint') {
      clean[key] = Number(val);
    } else if (val !== null && typeof val === 'object' && !(val instanceof Date)) {
      clean[key] = Array.isArray(val)
        ? val.map((v) => (typeof v === 'bigint' ? Number(v) : v))
        : sanitizeRow(val);
    } else {
      clean[key] = val;
    }
  }
  return clean;
}

export interface EngineInitOptions {
  /**
   * If true, allows falling back to jsDelivr CDN if local WASM bundles are missing.
   * Defaults to false to guarantee 100% offline, privacy-preserving execution.
   */
  allowCdnFallback?: boolean;
  /**
   * Custom local bundle directory path. Defaults to `/duckdb` relative to current origin.
   */
  localBundleBasePath?: string;
}

export type EngineRuntimeMode =
  | 'node-blocking'
  | 'browser-wasm-offline'
  | 'browser-wasm-cdn'
  | 'uninitialized';

export class ParallaxEngine {
  private static instance: ParallaxEngine | null = null;
  private db: any = null;
  private conn: any = null;
  private isInitialized = false;
  private initPromise: Promise<void> | null = null;
  private runtimeMode: EngineRuntimeMode = 'uninitialized';

  // In-memory registered tables cache for instant schema introspection
  private registeredTables = new Set<string>();

  public isTableRegistered(name: string): boolean {
    return this.registeredTables.has(name);
  }

  public getRuntimeMode(): EngineRuntimeMode {
    return this.runtimeMode;
  }

  public isOfflineMode(): boolean {
    return this.runtimeMode === 'node-blocking' || this.runtimeMode === 'browser-wasm-offline';
  }

  public static getInstance(): ParallaxEngine {
    if (!ParallaxEngine.instance) {
      ParallaxEngine.instance = new ParallaxEngine();
    }
    return ParallaxEngine.instance;
  }

  /**
   * Initializes the in-process DuckDB engine.
   * Uses duckdb-node-blocking in Node environments and AsyncDuckDB with local offline WASM in browsers.
   * Guarantees 100% offline startup with zero CDN requests by default.
   */
  public async init(options: EngineInitOptions = {}): Promise<void> {
    if (this.isInitialized) return;
    if (this.initPromise) return this.initPromise;

    const { allowCdnFallback = false, localBundleBasePath } = options;

    this.initPromise = (async () => {
      const isNode = typeof window === 'undefined' && typeof process !== 'undefined' && process.versions != null && process.versions.node != null;

      if (isNode) {
        try {
          // Dynamic module import via Function prevents browser bundlers (Vite) from analyzing node cjs
          const dynamicImport = new Function('modulePath', 'return import(modulePath)');
          const { createRequire } = await dynamicImport('node:module');
          const require = createRequire(import.meta.url);
          const path = await dynamicImport('node:path');
          const duckdbModule = await dynamicImport('@duckdb/duckdb-wasm/dist/duckdb-node-blocking.cjs');
          const duckdb = duckdbModule.default || duckdbModule;

          const duckdbPkgPath = path.dirname(
            require.resolve('@duckdb/duckdb-wasm/dist/duckdb-node-blocking.cjs')
          );

          const logger = new duckdb.VoidLogger();
          const bundles = {
            eh: {
              mainModule: path.join(duckdbPkgPath, 'duckdb-eh.wasm'),
              mainWorker: path.join(duckdbPkgPath, 'duckdb-node-eh.worker.cjs'),
            },
            mvp: {
              mainModule: path.join(duckdbPkgPath, 'duckdb-mvp.wasm'),
              mainWorker: path.join(duckdbPkgPath, 'duckdb-node-mvp.worker.cjs'),
            },
          };

          this.db = await duckdb.createDuckDB(bundles, logger, duckdb.NODE_RUNTIME);
          await this.db.instantiate();
          this.conn = this.db.connect();
          this.runtimeMode = 'node-blocking';
          this.isInitialized = true;
          return;
        } catch (nodeErr) {
          console.warn('Failed to load DuckDB node-blocking runtime:', nodeErr);
        }
      }

      // Browser Environment Initialization: 100% Offline Static Bundles
      try {
        const duckdb = await import('@duckdb/duckdb-wasm');
        let bundle: any;
        let worker: any;

        // Resolve local static bundle path candidates
        const origin = typeof window !== 'undefined' ? window.location.origin : '';
        const pathname = typeof window !== 'undefined' ? window.location.pathname.replace(/\/[^/]*$/, '') : '';
        const basePath = localBundleBasePath || `${origin}${pathname}/duckdb`.replace(/\/+/g, '/').replace(':/', '://');
        const fallbackPath = `${origin}/duckdb`;

        const bundlePaths = [
          basePath,
          fallbackPath,
          '/duckdb',
          './duckdb',
        ];

        let loadedLocally = false;
        let lastLocalError: any = null;

        for (const p of Array.from(new Set(bundlePaths))) {
          try {
            const cleanPath = p.replace(/\/$/, '');
            const LOCAL_BUNDLES = {
              eh: {
                mainModule: `${cleanPath}/duckdb-eh.wasm`,
                mainWorker: `${cleanPath}/duckdb-browser-eh.worker.js`,
              },
              mvp: {
                mainModule: `${cleanPath}/duckdb-mvp.wasm`,
                mainWorker: `${cleanPath}/duckdb-browser-mvp.worker.js`,
              },
            };

            bundle = await duckdb.selectBundle(LOCAL_BUNDLES);
            worker = await duckdb.createWorker(bundle.mainWorker!);
            loadedLocally = true;
            this.runtimeMode = 'browser-wasm-offline';
            break;
          } catch (err) {
            lastLocalError = err;
          }
        }

        if (!loadedLocally) {
          if (allowCdnFallback) {
            console.warn('[ParallaxEngine] Local DuckDB WASM bundle failed, attempting CDN fallback:', lastLocalError);
            const JSDELIVR_BUNDLES = duckdb.getJsDelivrBundles();
            bundle = await duckdb.selectBundle(JSDELIVR_BUNDLES);
            worker = await duckdb.createWorker(bundle.mainWorker!);
            this.runtimeMode = 'browser-wasm-cdn';
          } else {
            throw new Error(
              `[ParallaxEngine] Strict Offline Mode: Failed to load local DuckDB-WASM bundles from ${basePath}. ` +
              `Ensure 'duckdb-eh.wasm' and 'duckdb-browser-eh.worker.js' exist in your public/duckdb/ directory and MIME types are configured. ` +
              `Internal error: ${lastLocalError?.message || lastLocalError}`
            );
          }
        }

        const logger = new duckdb.VoidLogger();
        const db = new duckdb.AsyncDuckDB(logger, worker);
        await db.instantiate(bundle.mainModule, bundle.pthreadWorker);
        this.db = db;
        this.conn = await db.connect();
        this.isInitialized = true;
      } catch (browserErr) {
        console.warn('DuckDB-WASM browser worker initialization warning:', browserErr);
        this.isInitialized = true;
      }
    })();

    return this.initPromise;
  }

  /**
   * Registers a binary file buffer into DuckDB virtual filesystem.
   */
  public async registerFileBuffer(fileName: string, buffer: Uint8Array): Promise<void> {
    await this.init();
    if (this.db && typeof this.db.registerFileBuffer === 'function') {
      await this.db.registerFileBuffer(fileName, buffer);
    } else {
      throw new Error('registerFileBuffer is not supported in this runtime.');
    }
  }

  /**
   * Registers a Parquet file buffer as a DuckDB table.
   */
  public async registerParquetBuffer(tableName: string, buffer: Uint8Array): Promise<void> {
    await this.init();
    const fileName = `${tableName}_${Date.now()}.parquet`;
    if (this.db && typeof this.db.registerFileBuffer === 'function') {
      await this.db.registerFileBuffer(fileName, buffer);
      await this.rawQuery(`CREATE OR REPLACE TABLE "${tableName}" AS SELECT * FROM read_parquet('${fileName}');`);
      this.registeredTables.add(tableName);
    } else {
      throw new Error('Parquet file buffer registration is not supported.');
    }
  }

  /**
   * Registers a table in DuckDB from an array of JSON objects.
   */
  public async registerTable(tableName: string, rows: Record<string, any>[]): Promise<void> {
    await this.init();

    if (!rows || rows.length === 0) {
      // Create empty table
      await this.rawQuery(`CREATE OR REPLACE TABLE "${tableName}" (id INT);`);
      this.registeredTables.add(tableName);
      return;
    }

    const jsonStr = JSON.stringify(rows);
    const fileName = `${tableName}_${Date.now()}.json`;

    if (this.db && typeof this.db.registerFileText === 'function') {
      await this.db.registerFileText(fileName, jsonStr);
      await this.rawQuery(`CREATE OR REPLACE TABLE "${tableName}" AS SELECT * FROM read_json_auto('${fileName}');`);
    } else {
      // Client-side fallback: In-Memory JSON table injection
      await this.insertViaValues(tableName, rows);
    }

    this.registeredTables.add(tableName);
  }

  /**
   * Registers a table directly from CSV text content.
   */
  public async registerCsv(tableName: string, csvContent: string): Promise<void> {
    await this.init();

    const fileName = `${tableName}_${Date.now()}.csv`;
    if (this.db && typeof this.db.registerFileText === 'function') {
      await this.db.registerFileText(fileName, csvContent);
      await this.rawQuery(`CREATE OR REPLACE TABLE "${tableName}" AS SELECT * FROM read_csv_auto('${fileName}');`);
      this.registeredTables.add(tableName);
    } else {
      const { parseCsvText } = await import('../ingestion/csv.ts');
      const parsed = parseCsvText(csvContent);
      await this.registerTable(tableName, parsed.rows);
    }
  }

  /**
   * Executes a raw SQL query against DuckDB and returns typed records and execution latency.
   */
  public async rawQuery(sql: string): Promise<{ rows: Record<string, any>[]; latencyMs: number }> {
    await this.init();
    const startTime = performance.now();

    if (!this.conn) {
      throw new Error('ParallaxEngine connection is not active.');
    }

    // Check if conn.query is synchronous (node-blocking) or async
    let result: any;
    if (typeof this.conn.query === 'function') {
      result = this.conn.query(sql);
      if (result instanceof Promise) {
        result = await result;
      }
    } else {
      throw new Error('Active DuckDB connection does not support query execution.');
    }

    const latencyMs = parseFloat((performance.now() - startTime).toFixed(2));

    // Convert Arrow table to array of JavaScript objects
    let rows: Record<string, any>[] = [];
    if (result && typeof result.toArray === 'function') {
      rows = result.toArray().map((r: any) => sanitizeRow(r.toJSON()));
    } else if (Array.isArray(result)) {
      rows = result.map(sanitizeRow);
    }

    return { rows, latencyMs };
  }

  /**
   * Executes a high-level declarative QuerySpec AST by compiling to DuckDB SQL.
   */
  public async executeQuerySpec(spec: QuerySpec): Promise<ArrowTable> {
    const sql = compileQuerySpecToSql(spec);
    const { rows, latencyMs } = await this.rawQuery(sql);

    // Build Arrow columnar vectors
    const columnNames = rows.length > 0 ? Object.keys(rows[0]) : [];
    const columns: ColumnVector[] = columnNames.map((name) => {
      const sample = rows[0]?.[name];
      const type = typeof sample === 'number' ? 'FLOAT64' : typeof sample === 'boolean' ? 'BOOL' : 'UTF8';
      return {
        name,
        type,
        data: rows.map((r) => r[name]),
      };
    });

    return {
      rowCount: rows.length,
      columns,
      rows,
      latencyMs,
    };
  }

  /**
   * Returns metadata and column definitions for a registered table.
   */
  public async getTableColumns(tableName: string): Promise<TableColumnMetadata[]> {
    const { rows } = await this.rawQuery(`PRAGMA table_info("${tableName}");`);
    return rows.map((r) => ({
      name: r.name,
      type: r.type,
      nullable: !r.notnull,
    }));
  }

  /**
   * Closes the engine and cleans up connections.
   */
  public async close(): Promise<void> {
    if (this.conn) {
      if (typeof this.conn.close === 'function') {
        const closeRes = this.conn.close();
        if (closeRes instanceof Promise) await closeRes;
      }
      this.conn = null;
    }
    this.isInitialized = false;
    this.initPromise = null;
  }

  /**
   * Fallback insert using batch INSERT statements if file registration isn't supported.
   */
  private async insertViaValues(tableName: string, rows: Record<string, any>[]): Promise<void> {
    if (rows.length === 0) return;
    const cols = Object.keys(rows[0]);

    // Create table with types inferred from first non-null values
    const colDefs = cols.map((c) => {
      const sampleVal = rows.find((r) => r[c] !== null && r[c] !== undefined)?.[c];
      const type = typeof sampleVal === 'number' ? 'DOUBLE' : typeof sampleVal === 'boolean' ? 'BOOLEAN' : 'VARCHAR';
      return `"${c}" ${type}`;
    });

    await this.rawQuery(`CREATE OR REPLACE TABLE "${tableName}" (${colDefs.join(', ')});`);

    // Insert rows in batches of 50
    const batchSize = 50;
    for (let i = 0; i < rows.length; i += batchSize) {
      const batch = rows.slice(i, i + batchSize);
      const valuesSql = batch
        .map((r) => {
          const vals = cols.map((c) => {
            const v = r[c];
            if (v === null || v === undefined) return 'NULL';
            if (typeof v === 'number') return String(v);
            if (typeof v === 'boolean') return v ? 'TRUE' : 'FALSE';
            return `'${String(v).replace(/'/g, "''")}'`;
          });
          return `(${vals.join(', ')})`;
        })
        .join(',\n');

      await this.rawQuery(`INSERT INTO "${tableName}" VALUES ${valuesSql};`);
    }
  }
}
