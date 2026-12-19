import { compileQuerySpecToSql, quoteIdent, quoteLiteral, type QuerySpec } from '../sql/queryBuilder.ts';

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
  | 'native-rust-64bit'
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

  public isNativeMode(): boolean {
    return this.runtimeMode === 'native-rust-64bit';
  }

  public isOfflineMode(): boolean {
    return (
      this.runtimeMode === 'native-rust-64bit' ||
      this.runtimeMode === 'node-blocking' ||
      this.runtimeMode === 'browser-wasm-offline'
    );
  }

  private getTauriInvoke(): (<T = any>(cmd: string, args?: any) => Promise<T>) | null {
    if (typeof window === 'undefined') return null;
    const win = window as any;
    if (win.__TAURI__?.core?.invoke) {
      return win.__TAURI__.core.invoke;
    }
    if (win.__TAURI_INTERNALS__?.invoke) {
      return win.__TAURI_INTERNALS__.invoke;
    }
    return null;
  }

  public static getInstance(): ParallaxEngine {
    if (!ParallaxEngine.instance) {
      ParallaxEngine.instance = new ParallaxEngine();
    }
    return ParallaxEngine.instance;
  }

  /**
   * Initializes the in-process DuckDB engine.
   * Auto-detects runtime environment:
   * 1. Tauri Desktop: Native 64-bit multi-threaded DuckDB Rust engine (no 4GB WASM wall).
   * 2. Node.js CI/Tests: duckdb-node-blocking runtime.
   * 3. Browser/Web: AsyncDuckDB with 100% offline pre-bundled WASM files.
   */
  public async init(options: EngineInitOptions = {}): Promise<void> {
    if (this.isInitialized) return;
    if (this.initPromise) return this.initPromise;

    const { allowCdnFallback = false, localBundleBasePath } = options;

    this.initPromise = (async () => {
      // 1. Check for Tauri Native 64-bit DuckDB Rust Backend
      if (typeof window !== 'undefined') {
        const win = window as any;
        const isTauri = Boolean(win.__TAURI_INTERNALS__) || Boolean(win.__TAURI__);
        if (isTauri) {
          try {
            let invokeFn = this.getTauriInvoke();
            if (!invokeFn) {
              try {
                // Dynamic import to avoid static bundler resolution in pure web
                const dynamicImport = new Function('mod', 'return import(mod)');
                const tauriModule = await dynamicImport('@tauri-apps/api/core');
                invokeFn = tauriModule.invoke;
              } catch {}
            }
            if (invokeFn) {
              const isNative = await invokeFn<boolean>('duckdb_is_native').catch(() => false);
              if (isNative) {
                this.runtimeMode = 'native-rust-64bit';
                this.isInitialized = true;
                console.info('[ParallaxEngine] Activated Native DuckDB 64-bit Multi-Threaded Rust Engine');
                return;
              }
            }
          } catch (tauriErr) {
            console.info('[ParallaxEngine] Tauri native engine check skipped:', tauriErr);
          }
        }
      }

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
      return;
    }
    if (this.runtimeMode === 'native-rust-64bit') {
      const invoke = this.getTauriInvoke();
      if (invoke) {
        await invoke('duckdb_load_file_bytes', {
          fileName,
          bytes: Array.from(buffer),
        });
        return;
      }
    }
    throw new Error('registerFileBuffer is not supported in this runtime.');
  }

  /**
   * Reads a file buffer from DuckDB virtual filesystem.
   */
  public async copyFileToBuffer(fileName: string): Promise<Uint8Array> {
    await this.init();
    if (this.db && typeof this.db.copyFileToBuffer === 'function') {
      return await this.db.copyFileToBuffer(fileName);
    }
    throw new Error('copyFileToBuffer is not supported in this runtime.');
  }

  /**
   * Registers a Parquet file buffer as a DuckDB table.
   */
  public async registerParquetBuffer(tableName: string, buffer: Uint8Array): Promise<void> {
    await this.init();
    if (this.runtimeMode === 'native-rust-64bit') {
      const invoke = this.getTauriInvoke();
      if (invoke) {
        const filePath = await invoke<string>('duckdb_load_file_bytes', {
          fileName: `${tableName}_${Date.now()}.parquet`,
          bytes: Array.from(buffer),
        });
        await invoke('duckdb_load_parquet_file', {
          tableName,
          filePath,
        });
        this.registeredTables.add(tableName);
        return;
      }
    }

    const fileName = `${tableName}_${Date.now()}.parquet`;
    if (this.db && typeof this.db.registerFileBuffer === 'function') {
      await this.db.registerFileBuffer(fileName, buffer);
      await this.rawQuery(`CREATE OR REPLACE TABLE ${quoteIdent(tableName)} AS SELECT * FROM read_parquet(${quoteLiteral(fileName)});`);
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

    // Native 64-bit Rust DuckDB Engine path
    if (this.runtimeMode === 'native-rust-64bit') {
      const invoke = this.getTauriInvoke();
      if (invoke) {
        if (!rows || rows.length === 0) {
          await invoke('duckdb_execute', {
            sql: `CREATE OR REPLACE TABLE ${quoteIdent(tableName)} (id INT);`,
          });
        } else {
          try {
            await invoke('duckdb_load_json_text', {
              tableName,
              jsonContent: JSON.stringify(rows),
            });
          } catch (jsonErr) {
            console.warn(`[ParallaxEngine] duckdb_load_json_text failed for '${tableName}', falling back to insertViaValues:`, jsonErr);
            await this.insertViaValues(tableName, rows);
          }
        }
        this.registeredTables.add(tableName);
        return;
      }
    }

    if (!rows || rows.length === 0) {
      // Create empty table
      await this.rawQuery(`CREATE OR REPLACE TABLE ${quoteIdent(tableName)} (id INT);`);
      this.registeredTables.add(tableName);
      return;
    }

    const jsonStr = JSON.stringify(rows);
    const fileName = `${tableName}_${Date.now()}.json`;

    if (this.db && typeof this.db.registerFileText === 'function') {
      await this.db.registerFileText(fileName, jsonStr);
      await this.rawQuery(`CREATE OR REPLACE TABLE ${quoteIdent(tableName)} AS SELECT * FROM read_json_auto(${quoteLiteral(fileName)});`);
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

    // Native 64-bit Rust DuckDB Engine path
    if (this.runtimeMode === 'native-rust-64bit') {
      const invoke = this.getTauriInvoke();
      if (invoke) {
        await invoke('duckdb_load_csv_text', {
          tableName,
          csvContent,
        });
        this.registeredTables.add(tableName);
        return;
      }
    }

    const fileName = `${tableName}_${Date.now()}.csv`;
    if (this.db && typeof this.db.registerFileText === 'function') {
      await this.db.registerFileText(fileName, csvContent);
      await this.rawQuery(`CREATE OR REPLACE TABLE ${quoteIdent(tableName)} AS SELECT * FROM read_csv_auto(${quoteLiteral(fileName)});`);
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

    // Native 64-bit Rust DuckDB Engine path
    if (this.runtimeMode === 'native-rust-64bit') {
      const invoke = this.getTauriInvoke();
      if (invoke) {
        const res = await invoke<{
          rows: Record<string, any>[];
          columns: { name: string; data_type: string }[];
          row_count: number;
          latency_ms: number;
        }>('duckdb_query', { sql });

        const latencyMs = res.latency_ms ?? parseFloat((performance.now() - startTime).toFixed(2));
        return {
          rows: (res.rows || []).map(sanitizeRow),
          latencyMs,
        };
      }
    }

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
    const { rows } = await this.rawQuery(`PRAGMA table_info(${quoteIdent(tableName)});`);
    return rows.map((r) => ({
      name: r.name,
      type: r.type,
      nullable: !r.notnull,
    }));
  }

  /**
   * Returns live engine architecture statistics (version, 64-bit status, thread count, memory limit).
   */
  public async getEngineStats(): Promise<{
    engineType: string;
    version: string;
    is64Bit: boolean;
    threads?: number;
    memoryLimit?: string;
  }> {
    await this.init();

    if (this.runtimeMode === 'native-rust-64bit') {
      const invoke = this.getTauriInvoke();
      if (invoke) {
        try {
          const stats = await invoke<any>('duckdb_get_stats');
          return {
            engineType: stats.engine_type,
            version: stats.duckdb_version,
            is64Bit: stats.is_64bit,
            threads: stats.num_threads,
            memoryLimit: stats.memory_limit,
          };
        } catch {}
      }
    }

    return {
      engineType:
        this.runtimeMode === 'node-blocking'
          ? 'DuckDB Node'
          : this.runtimeMode === 'browser-wasm-offline'
          ? 'DuckDB WASM (100% Offline Local)'
          : 'DuckDB WASM',
      version: '1.33.1',
      is64Bit: false,
      threads: 1,
      memoryLimit: '4GB (32-bit WASM)',
    };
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
      return `${quoteIdent(c)} ${type}`;
    });

    await this.rawQuery(`CREATE OR REPLACE TABLE ${quoteIdent(tableName)} (${colDefs.join(', ')});`);

    // Insert rows in batches of 50
    const batchSize = 50;
    for (let i = 0; i < rows.length; i += batchSize) {
      const batch = rows.slice(i, i + batchSize);
      const valuesSql = batch
        .map((r) => {
          const vals = cols.map((c) => {
            const v = r[c];
            if (v === null || v === undefined) return 'NULL';
            if (typeof v === 'number') return Number.isFinite(v) ? String(v) : 'NULL';
            if (typeof v === 'boolean') return v ? 'TRUE' : 'FALSE';
            return quoteLiteral(String(v));
          });
          return `(${vals.join(', ')})`;
        })
        .join(',\n');

      await this.rawQuery(`INSERT INTO ${quoteIdent(tableName)} VALUES ${valuesSql};`);
    }
  }
}
