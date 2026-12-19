import { create } from 'zustand';
import { get as idbGet, set as idbSet } from 'idb-keyval';
import {
  parseExcelBuffer,
  parseCsvText,
  parseApogeeWorkspace,
  ParallaxEngine,
  quoteIdent,
  quoteLiteral,
  setCatalogTableResolver,
  setMemoryCatalogCache,
} from '@parallax/query-client';

const IDB_METADATA_KEY = 'parallax_catalog_metadata_v2';
const IDB_DATA_KEY = 'parallax_catalog_data_v2';

export function syncMemoryCacheFromCatalog(tables: TableSummary[], savedData?: Record<string, any[]>) {
  const cacheMap: Record<string, Record<string, any>[]> = {};
  for (const t of tables) {
    const rows = savedData?.[t.name] || t.previewRows;
    if (rows && rows.length > 0) {
      cacheMap[t.name] = rows;
    }
  }
  setMemoryCatalogCache(cacheMap, false);
}

async function persistCatalog(tables: TableSummary[], tableDataMap?: Record<string, any[]>) {
  try {
    await idbSet(IDB_METADATA_KEY, tables);
    if (tableDataMap) {
      const existing = (await idbGet<Record<string, any[]>>(IDB_DATA_KEY)) || {};
      await idbSet(IDB_DATA_KEY, { ...existing, ...tableDataMap });
    }
  } catch (err) {
    console.warn('Failed to persist catalog to IndexedDB:', err);
  }
}

export type ColumnDataType = 'INT' | 'BIGINT' | 'VARCHAR' | 'FLOAT' | 'DOUBLE' | 'TIMESTAMP' | 'BOOLEAN';

export interface ColumnProfile {
  name: string;
  type: ColumnDataType;
  nullPercentage: number;
  distinctCount: number;
  min?: number | string;
  max?: number | string;
  mean?: number;
  histogram?: number[]; // Distribution bins (0-100 values)
  isPrimaryKey?: boolean;
  isForeignKey?: boolean;
  fkTarget?: string;
}

export interface TableSummary {
  name: string;
  type: 'fact' | 'dimension';
  sourceFile: string;
  format: 'parquet' | 'csv' | 'apogee_sqlite' | 'arrow' | 'json' | 'excel' | 'apogee_workspace';
  rowCount: number;
  columnCount: number;
  memorySize: string;
  loadedAt: string;
  columns: ColumnProfile[];
  previewRows: Record<string, any>[];
}

/**
 * Computes realistic statistical column profiles from actual row data.
 */
export function buildColumnProfilesFromRows(rows: Record<string, any>[]): ColumnProfile[] {
  if (!rows || rows.length === 0) return [];

  const headers = Object.keys(rows[0]);
  const rowCount = rows.length;

  return headers.map((h, colIdx) => {
    let nullCount = 0;
    const valuesSet = new Set<any>();
    const numValues: number[] = [];
    let isBoolean = true;
    let isTimestamp = true;

    for (const row of rows) {
      const v = row[h];
      if (v === null || v === undefined || v === '') {
        nullCount++;
      } else {
        valuesSet.add(v);
        if (typeof v === 'number') {
          numValues.push(v);
          isBoolean = false;
          isTimestamp = false;
        } else if (typeof v === 'boolean') {
          isTimestamp = false;
        } else if (typeof v === 'string') {
          if (!/^\d{4}-\d{2}-\d{2}/.test(v)) {
            isTimestamp = false;
          }
          if (v !== 'true' && v !== 'false') {
            isBoolean = false;
          }
        }
      }
    }

    const nonNullCount = rowCount - nullCount;
    const nullPercentage = parseFloat(((nullCount / Math.max(1, rowCount)) * 100).toFixed(1));
    const distinctCount = valuesSet.size;

    let type: ColumnDataType = 'VARCHAR';
    let min: number | string | undefined = undefined;
    let max: number | string | undefined = undefined;
    let mean: number | undefined = undefined;
    let histogram: number[] | undefined = undefined;

    if (numValues.length > 0 && numValues.length === nonNullCount) {
      const allInts = numValues.every((n) => Number.isInteger(n));
      type = allInts ? 'INT' : 'FLOAT';

      const minNum = Math.min(...numValues);
      const maxNum = Math.max(...numValues);
      const sum = numValues.reduce((a, b) => a + b, 0);
      min = minNum;
      max = maxNum;
      mean = parseFloat((sum / numValues.length).toFixed(2));

      // Build 6-bin histogram
      const bins = [0, 0, 0, 0, 0, 0];
      const range = Math.max(0.001, maxNum - minNum);
      numValues.forEach((val) => {
        const binIdx = Math.min(5, Math.floor(((val - minNum) / range) * 6));
        bins[binIdx]++;
      });
      histogram = bins;
    } else if (isBoolean && nonNullCount > 0) {
      type = 'BOOLEAN';
      histogram = [valuesSet.has(true) ? 60 : 0, valuesSet.has(false) ? 40 : 0];
    } else if (isTimestamp && nonNullCount > 0) {
      type = 'TIMESTAMP';
    }

    const isPrimaryKey = colIdx === 0 && distinctCount === rowCount && rowCount > 1;

    return {
      name: h,
      type,
      nullPercentage,
      distinctCount,
      min,
      max,
      mean,
      histogram,
      isPrimaryKey,
    };
  });
}

// Generate realistic initial sample data
const generateFactTasks = (): TableSummary => {
  const rowCount = 1420;
  const statuses = ['DONE', 'IN_FLIGHT', 'BACKLOG', 'REVIEW', 'BLOCKED'];
  const orbits = ['Core', 'Inner Orbit', 'Outer Orbit', 'Lagrange'];
  const projects = [1, 2, 3, 4, 5, 6];

  const previewRows: Record<string, any>[] = [];
  for (let i = 1; i <= 100; i++) {
    previewRows.push({
      task_id: 1000 + i,
      title: `Telemetry Task #${1000 + i}: ${['DuckDB Session Pool', 'Arrow IPC Stream', 'Prism Kernel Tuning', 'Star-Schema Join Solver', 'Reticle Sweep Normalizer'][i % 5]}`,
      project_id: projects[i % projects.length],
      date_key: 20261000 + ((i % 30) + 1),
      orbit_level: orbits[i % orbits.length],
      burn_rate: parseFloat((1.2 + (i % 7) * 0.8).toFixed(2)),
      priority: (i % 4) + 1,
      status: statuses[i % statuses.length],
      created_at: `2026-10-${String((i % 22) + 1).padStart(2, '0')} 14:${String(i % 60).padStart(2, '0')}:00`,
    });
  }

  return {
    name: 'fact_tasks',
    type: 'fact',
    sourceFile: 'apogee_tasks.sqlite',
    format: 'apogee_sqlite',
    rowCount,
    columnCount: 9,
    memorySize: '4.8 MB',
    loadedAt: 'Just now',
    columns: [
      { name: 'task_id', type: 'INT', nullPercentage: 0, distinctCount: 1420, isPrimaryKey: true, histogram: [10, 20, 30, 40, 50, 60, 70, 80] },
      { name: 'title', type: 'VARCHAR', nullPercentage: 0, distinctCount: 890 },
      { name: 'project_id', type: 'INT', nullPercentage: 0, distinctCount: 6, isForeignKey: true, fkTarget: 'dim_projects.project_id', histogram: [30, 50, 20, 60, 40, 35] },
      { name: 'date_key', type: 'INT', nullPercentage: 0, distinctCount: 30, isForeignKey: true, fkTarget: 'dim_dates.date_key', histogram: [20, 35, 45, 60] },
      { name: 'orbit_level', type: 'VARCHAR', nullPercentage: 0, distinctCount: 4 },
      { name: 'burn_rate', type: 'FLOAT', nullPercentage: 0, distinctCount: 42, min: 1.2, max: 6.8, mean: 3.45, histogram: [15, 35, 65, 80, 50, 30, 20, 10] },
      { name: 'priority', type: 'INT', nullPercentage: 0, distinctCount: 4, min: 1, max: 4, histogram: [25, 35, 30, 10] },
      { name: 'status', type: 'VARCHAR', nullPercentage: 0, distinctCount: 5 },
      { name: 'created_at', type: 'TIMESTAMP', nullPercentage: 0, distinctCount: 1390 },
    ],
    previewRows,
  };
};

const generateDimProjects = (): TableSummary => {
  const previewRows: Record<string, any>[] = [
    { project_id: 1, project_name: 'Parallax Engine Alpha', lead_operator: 'Alex V.', tier: 'Core', target_velocity: 48.0 },
    { project_id: 2, project_name: 'Apogee Task Orchestrator', lead_operator: 'Sarah K.', tier: 'Mission', target_velocity: 36.5 },
    { project_id: 3, project_name: 'DuckDB Arrow Pipeline', lead_operator: 'Devon M.', tier: 'Core', target_velocity: 52.0 },
    { project_id: 4, project_name: 'Magnetic Coordinate Canvas', lead_operator: 'James P.', tier: 'UI/UX', target_velocity: 44.0 },
    { project_id: 5, project_name: 'Star-Path Join Solver', lead_operator: 'Liam T.', tier: 'Algorithm', target_velocity: 30.0 },
    { project_id: 6, project_name: 'Optical Prism Theme Studio', lead_operator: 'Elena R.', tier: 'Design', target_velocity: 28.5 },
  ];

  return {
    name: 'dim_projects',
    type: 'dimension',
    sourceFile: 'projects.parquet',
    format: 'parquet',
    rowCount: 6,
    columnCount: 5,
    memorySize: '128 KB',
    loadedAt: 'Just now',
    columns: [
      { name: 'project_id', type: 'INT', nullPercentage: 0, distinctCount: 6, isPrimaryKey: true, histogram: [10, 10, 10, 10, 10, 10] },
      { name: 'project_name', type: 'VARCHAR', nullPercentage: 0, distinctCount: 6 },
      { name: 'lead_operator', type: 'VARCHAR', nullPercentage: 0, distinctCount: 6 },
      { name: 'tier', type: 'VARCHAR', nullPercentage: 0, distinctCount: 4 },
      { name: 'target_velocity', type: 'FLOAT', nullPercentage: 0, distinctCount: 6, min: 28.5, max: 52.0, mean: 39.8, histogram: [20, 30, 40, 70, 50] },
    ],
    previewRows,
  };
};

const generateDimDates = (): TableSummary => {
  const previewRows: Record<string, any>[] = [];
  for (let i = 1; i <= 30; i++) {
    previewRows.push({
      date_key: 20261000 + i,
      full_date: `2026-10-${String(i).padStart(2, '0')}`,
      cycle_number: 40 + Math.floor(i / 7),
      is_sprint_end: i % 7 === 0,
      quarter: 'Q4',
    });
  }

  return {
    name: 'dim_dates',
    type: 'dimension',
    sourceFile: 'calendar_cycles.csv',
    format: 'csv',
    rowCount: 365,
    columnCount: 5,
    memorySize: '64 KB',
    loadedAt: 'Just now',
    columns: [
      { name: 'date_key', type: 'INT', nullPercentage: 0, distinctCount: 365, isPrimaryKey: true, histogram: [20, 40, 60, 80] },
      { name: 'full_date', type: 'VARCHAR', nullPercentage: 0, distinctCount: 365 },
      { name: 'cycle_number', type: 'INT', nullPercentage: 0, distinctCount: 52, min: 1, max: 52, histogram: [20, 25, 30, 25] },
      { name: 'is_sprint_end', type: 'BOOLEAN', nullPercentage: 0, distinctCount: 2, histogram: [85, 15] },
      { name: 'quarter', type: 'VARCHAR', nullPercentage: 0, distinctCount: 4 },
    ],
    previewRows,
  };
};

const INITIAL_TABLES: TableSummary[] = [];

export const generateSampleSales = (): TableSummary => {
  const categories = ['Enterprise SaaS', 'Cloud Infra', 'Hardware Appliance', 'Support SLA'];
  const regions = ['Americas', 'EMEA', 'APAC', 'LATAM'];
  const previewRows: Record<string, any>[] = [];

  for (let i = 1; i <= 60; i++) {
    const day = (i % 28) + 1;
    const cat = categories[i % categories.length];
    const qty = (i % 5) + 1;
    const unitPrice = [2400, 1850, 4200, 950][i % 4];
    const total = qty * unitPrice;
    previewRows.push({
      order_id: 1000 + i,
      order_date: `2026-10-${String(day).padStart(2, '0')}`,
      customer_id: (i % 6) + 1,
      product_id: 101 + (i % 6),
      category: cat,
      quantity: qty,
      unit_price: unitPrice,
      total_amount: total,
      region: regions[i % regions.length],
    });
  }

  return {
    name: 'sample_sales_data',
    type: 'fact',
    sourceFile: 'b2b_sales_q4.parquet',
    format: 'parquet',
    rowCount: 2450,
    columnCount: 9,
    memorySize: '3.6 MB',
    loadedAt: 'Just now',
    columns: [
      { name: 'order_id', type: 'INT', nullPercentage: 0, distinctCount: 2450, isPrimaryKey: true, histogram: [10, 20, 30, 40, 50, 60, 70, 80] },
      { name: 'order_date', type: 'VARCHAR', nullPercentage: 0, distinctCount: 28, isForeignKey: true, fkTarget: 'dim_order_dates.order_date' },
      { name: 'customer_id', type: 'INT', nullPercentage: 0, distinctCount: 6, isForeignKey: true, fkTarget: 'dim_customers.customer_id', histogram: [30, 50, 20, 60, 40, 35] },
      { name: 'product_id', type: 'INT', nullPercentage: 0, distinctCount: 6, isForeignKey: true, fkTarget: 'dim_products.product_id' },
      { name: 'category', type: 'VARCHAR', nullPercentage: 0, distinctCount: 4 },
      { name: 'quantity', type: 'INT', nullPercentage: 0, distinctCount: 5, min: 1, max: 5, histogram: [20, 30, 25, 15, 10] },
      { name: 'unit_price', type: 'FLOAT', nullPercentage: 0, distinctCount: 4, min: 950, max: 4200, mean: 2350 },
      { name: 'total_amount', type: 'FLOAT', nullPercentage: 0, distinctCount: 18, min: 950, max: 21000, mean: 7150, histogram: [15, 35, 65, 80, 50, 30, 20, 10] },
      { name: 'region', type: 'VARCHAR', nullPercentage: 0, distinctCount: 4 },
    ],
    previewRows,
  };
};

export const generateDimOrderDates = (): TableSummary => {
  const previewRows: Record<string, any>[] = [];
  const days = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
  for (let i = 1; i <= 31; i++) {
    previewRows.push({
      order_date: `2026-10-${String(i).padStart(2, '0')}`,
      year: 2026,
      quarter: 'Q4',
      month_name: 'October',
      day_of_week: days[(i - 1) % 7],
    });
  }

  return {
    name: 'dim_order_dates',
    type: 'dimension',
    sourceFile: 'calendar_dates.csv',
    format: 'csv',
    rowCount: 365,
    columnCount: 5,
    memorySize: '64 KB',
    loadedAt: 'Just now',
    columns: [
      { name: 'order_date', type: 'VARCHAR', nullPercentage: 0, distinctCount: 365, isPrimaryKey: true },
      { name: 'year', type: 'INT', nullPercentage: 0, distinctCount: 1 },
      { name: 'quarter', type: 'VARCHAR', nullPercentage: 0, distinctCount: 4 },
      { name: 'month_name', type: 'VARCHAR', nullPercentage: 0, distinctCount: 12 },
      { name: 'day_of_week', type: 'VARCHAR', nullPercentage: 0, distinctCount: 7 },
    ],
    previewRows,
  };
};

export const generateDimProducts = (): TableSummary => {
  const previewRows = [
    { product_id: 101, product_name: 'Parallax Studio Enterprise', category: 'Enterprise SaaS', unit_cost: 1200 },
    { product_id: 102, product_name: 'DuckDB Multi-Node Cluster', category: 'Cloud Infra', unit_cost: 900 },
    { product_id: 103, product_name: 'Constellation Graph Neural Core', category: 'Hardware Appliance', unit_cost: 2100 },
    { product_id: 104, product_name: '24/7 Mission Ops Support', category: 'Support SLA', unit_cost: 450 },
    { product_id: 105, product_name: 'Optical Prism Theme Kit', category: 'Enterprise SaaS', unit_cost: 600 },
    { product_id: 106, product_name: 'Vault Formula Compiler Pro', category: 'Cloud Infra', unit_cost: 1100 },
  ];

  return {
    name: 'dim_products',
    type: 'dimension',
    sourceFile: 'products_master.csv',
    format: 'csv',
    rowCount: 6,
    columnCount: 4,
    memorySize: '32 KB',
    loadedAt: 'Just now',
    columns: [
      { name: 'product_id', type: 'INT', nullPercentage: 0, distinctCount: 6, isPrimaryKey: true },
      { name: 'product_name', type: 'VARCHAR', nullPercentage: 0, distinctCount: 6 },
      { name: 'category', type: 'VARCHAR', nullPercentage: 0, distinctCount: 4 },
      { name: 'unit_cost', type: 'FLOAT', nullPercentage: 0, distinctCount: 6 },
    ],
    previewRows,
  };
};

export const generateDimCustomers = (): TableSummary => {
  const previewRows = [
    { customer_id: 1, customer_name: 'Apex Orbital Dynamics', segment: 'Enterprise', region: 'Americas' },
    { customer_id: 2, customer_name: 'Caelum Quantum Systems', segment: 'Mid-Market', region: 'EMEA' },
    { customer_id: 3, customer_name: 'Vanguard Deep Bio', segment: 'Enterprise', region: 'Americas' },
    { customer_id: 4, customer_name: 'Hyperion Energy Labs', segment: 'Strategic', region: 'APAC' },
    { customer_id: 5, customer_name: 'Zenith Aerodynamics', segment: 'Mid-Market', region: 'LATAM' },
    { customer_id: 6, customer_name: 'Terraform Global Networks', segment: 'Strategic', region: 'EMEA' },
  ];

  return {
    name: 'dim_customers',
    type: 'dimension',
    sourceFile: 'customers_crm.parquet',
    format: 'parquet',
    rowCount: 6,
    columnCount: 4,
    memorySize: '32 KB',
    loadedAt: 'Just now',
    columns: [
      { name: 'customer_id', type: 'INT', nullPercentage: 0, distinctCount: 6, isPrimaryKey: true },
      { name: 'customer_name', type: 'VARCHAR', nullPercentage: 0, distinctCount: 6 },
      { name: 'segment', type: 'VARCHAR', nullPercentage: 0, distinctCount: 3 },
      { name: 'region', type: 'VARCHAR', nullPercentage: 0, distinctCount: 4 },
    ],
    previewRows,
  };
};

export const generateSalesDataset = () => ({
  sales: generateSampleSales(),
  dates: generateDimOrderDates(),
  products: generateDimProducts(),
  customers: generateDimCustomers(),
});

export interface ExtractDimensionParams {
  sourceTableName: string;
  dimensionTableName: string;
  primaryKey: string;
  selectedColumns: string[];
  removeFromSource: boolean;
  autoWire: boolean;
}

interface CatalogState {
  tables: TableSummary[];
  selectedTableName: string | null;
  activeInspectorView: 'data' | 'schema';
  isIngesting: boolean;
  isInitialized: boolean;
  filterQuery: string;

  // Actions
  selectTable: (name: string) => void;
  setInspectorView: (view: 'data' | 'schema') => void;
  setFilterQuery: (query: string) => void;
  loadSampleDataset: (datasetId?: 'apogee' | 'sales') => Promise<void>;
  castColumnType: (tableName: string, colName: string, newType: string) => Promise<{ success: boolean; error?: string }>;
  unloadTable: (name: string) => void;
  createComputedColumn: (tableName: string, colName: string, expr: string) => Promise<void>;
  extractDimension: (params: ExtractDimensionParams) => Promise<{ success: boolean; newTableName?: string; rowCount?: number; error?: string }>;
  registerUploadedFile: (file: File) => Promise<{ success: boolean; tableName?: string; error?: string }>;
}

export const useCatalogStore = create<CatalogState>((set, get) => ({
  tables: INITIAL_TABLES,
  selectedTableName: null,
  activeInspectorView: 'data',
  isIngesting: false,
  isInitialized: false,
  filterQuery: '',

  selectTable: (name) => set({ selectedTableName: name }),
  setInspectorView: (view) => set({ activeInspectorView: view }),
  setFilterQuery: (query) => set({ filterQuery: query }),

  loadSampleDataset: async (datasetId = 'apogee') => {
    const engine = ParallaxEngine.getInstance();
    await engine.init();

    if (datasetId === 'sales') {
      const { sales, dates, products, customers } = generateSalesDataset();
      await engine.registerTable('sample_sales_data', sales.previewRows);
      await engine.registerTable('dim_order_dates', dates.previewRows);
      await engine.registerTable('dim_products', products.previewRows);
      await engine.registerTable('dim_customers', customers.previewRows);

      const initial = [sales, dates, products, customers];
      set({
        tables: initial,
        selectedTableName: 'sample_sales_data',
      });
      persistCatalog(initial, {
        sample_sales_data: sales.previewRows,
        dim_order_dates: dates.previewRows,
        dim_products: products.previewRows,
        dim_customers: customers.previewRows,
      });
      syncMemoryCacheFromCatalog(initial, {
        sample_sales_data: sales.previewRows,
        dim_order_dates: dates.previewRows,
        dim_products: products.previewRows,
        dim_customers: customers.previewRows,
      });
    } else {
      const fact = generateFactTasks();
      const dimP = generateDimProjects();
      const dimD = generateDimDates();

      await engine.registerTable('fact_tasks', fact.previewRows);
      await engine.registerTable('dim_projects', dimP.previewRows);
      await engine.registerTable('dim_dates', dimD.previewRows);

      const initial = [fact, dimP, dimD];
      set({
        tables: initial,
        selectedTableName: 'fact_tasks',
      });
      persistCatalog(initial, {
        fact_tasks: fact.previewRows,
        dim_projects: dimP.previewRows,
        dim_dates: dimD.previewRows,
      });
      syncMemoryCacheFromCatalog(initial, {
        fact_tasks: fact.previewRows,
        dim_projects: dimP.previewRows,
        dim_dates: dimD.previewRows,
      });
    }
  },

  castColumnType: async (tableName: string, colName: string, newType: string): Promise<{ success: boolean; error?: string }> => {
    try {
      const safeType = newType.trim();
      if (!/^[A-Za-z][A-Za-z0-9_(),\s]*$/.test(safeType)) {
        return { success: false, error: `Invalid target column type: ${newType}` };
      }
      const engine = ParallaxEngine.getInstance();
      await engine.init();
      const qTable = quoteIdent(tableName);
      const qCol = quoteIdent(colName);
      // DuckDB idiomatic column cast replacing the table with TRY_CAST
      const castSql = `CREATE OR REPLACE TABLE ${qTable} AS SELECT * EXCLUDE (${qCol}), TRY_CAST(${qCol} AS ${safeType}) AS ${qCol} FROM ${qTable};`;
      await engine.rawQuery(castSql);

      const { rows: allRows } = await engine.rawQuery(`SELECT * FROM ${qTable};`);
      const previewRows = allRows.slice(0, 100);
      const colProfiles = buildColumnProfilesFromRows(previewRows);

      const tables = get().tables.map((t) => {
        if (t.name !== tableName) return t;
        return {
          ...t,
          rowCount: allRows.length,
          columnCount: colProfiles.length,
          columns: colProfiles,
          previewRows: previewRows,
        };
      });

      set({ tables });
      persistCatalog(tables, { [tableName]: allRows });
      return { success: true };
    } catch (err: any) {
      console.error('Failed to cast column in DuckDB:', err);
      return { success: false, error: err?.message || 'Cast failed' };
    }
  },

  unloadTable: (name) => {
    const updated = get().tables.filter((t) => t.name !== name);
    set({
      tables: updated,
      selectedTableName: updated.length > 0 ? updated[0].name : null,
    });
    syncMemoryCacheFromCatalog(updated);
    persistCatalog(updated);
    // Clean deleted table rows out of IndexedDB data store and in-process DuckDB
    idbGet<Record<string, any[]>>(IDB_DATA_KEY)
      .then((existing) => {
        if (existing && name in existing) {
          const copy = { ...existing };
          delete copy[name];
          return idbSet(IDB_DATA_KEY, copy);
        }
      })
      .catch(() => {});
    ParallaxEngine.getInstance()
      .rawQuery(`DROP TABLE IF EXISTS ${quoteIdent(name)};`)
      .catch(() => {});
  },

  createComputedColumn: async (tableName, colName, expr) => {
    try {
      const engine = ParallaxEngine.getInstance();
      await engine.init();
      const qTable = quoteIdent(tableName);
      const qCol = quoteIdent(colName);
      // Real DuckDB table transformation with computed expression
      await engine.rawQuery(`CREATE OR REPLACE TABLE ${qTable} AS SELECT *, (${expr}) AS ${qCol} FROM ${qTable};`);

      const { rows: allRows } = await engine.rawQuery(`SELECT * FROM ${qTable};`);
      const previewRows = allRows.slice(0, 100);
      const colProfiles = buildColumnProfilesFromRows(previewRows);

      const tables = get().tables.map((t) => {
        if (t.name !== tableName) return t;
        return {
          ...t,
          rowCount: allRows.length,
          columnCount: colProfiles.length,
          columns: colProfiles,
          previewRows: previewRows,
        };
      });

      set({ tables });
      persistCatalog(tables, { [tableName]: allRows });
    } catch (err: any) {
      console.error('Failed to create computed column:', err);
      throw err;
    }
  },

  extractDimension: async (params: ExtractDimensionParams) => {
    try {
      const {
        sourceTableName,
        dimensionTableName,
        primaryKey,
        selectedColumns,
        removeFromSource,
      } = params;

      const engine = ParallaxEngine.getInstance();
      await engine.init();

      const quote = quoteIdent;

      // 1. Ensure PK is included in selected columns
      const allDimCols = selectedColumns.includes(primaryKey)
        ? selectedColumns
        : [primaryKey, ...selectedColumns];

      const dimColsSql = allDimCols.map(quote).join(', ');

      // 2. Execute DuckDB DDL: Extract distinct records into the new dimension satellite
      await engine.rawQuery(`
        CREATE OR REPLACE TABLE ${quote(dimensionTableName)} AS
        SELECT DISTINCT ${dimColsSql}
        FROM ${quote(sourceTableName)}
        WHERE ${quote(primaryKey)} IS NOT NULL;
      `);

      // 3. Introspect the new dimension table
      const dimPreviewRes = await engine.rawQuery(`SELECT * FROM ${quote(dimensionTableName)} LIMIT 100;`);
      const dimCountRes = await engine.rawQuery(`SELECT COUNT(*)::INT as cnt FROM ${quote(dimensionTableName)};`);
      const dimTotalCount = dimCountRes.rows[0]?.cnt || dimPreviewRes.rows.length;
      const dimProfiles = buildColumnProfilesFromRows(dimPreviewRes.rows);

      // Flag PK metadata
      dimProfiles.forEach((p) => {
        if (p.name === primaryKey) {
          p.isPrimaryKey = true;
        }
      });

      const newDimTable: TableSummary = {
        name: dimensionTableName,
        type: 'dimension',
        sourceFile: `Extracted from ${sourceTableName}`,
        format: 'json',
        rowCount: dimTotalCount,
        columnCount: dimProfiles.length,
        memorySize: `${Math.max(1, Math.round((dimTotalCount * dimProfiles.length * 24) / 1024))} KB`,
        loadedAt: 'Just now',
        columns: dimProfiles,
        previewRows: dimPreviewRes.rows,
      };

      // 4. Update source table (if removeFromSource is true)
      let updatedSourceTable: TableSummary | null = null;
      const sourceTable = get().tables.find((t) => t.name === sourceTableName);

      if (sourceTable) {
        if (removeFromSource) {
          // Columns to drop: any extracted column other than the primary key
          const colsToDrop = allDimCols.filter((c) => c !== primaryKey);
          const remainingCols = sourceTable.columns
            .map((c) => c.name)
            .filter((c) => !colsToDrop.includes(c));

          if (remainingCols.length > 0) {
            const srcColsSql = remainingCols.map(quote).join(', ');
            await engine.rawQuery(`
              CREATE OR REPLACE TABLE ${quote(sourceTableName)} AS
              SELECT ${srcColsSql}
              FROM ${quote(sourceTableName)};
            `);

            const srcPreviewRes = await engine.rawQuery(`SELECT * FROM ${quote(sourceTableName)} LIMIT 100;`);
            const srcCountRes = await engine.rawQuery(`SELECT COUNT(*)::INT as cnt FROM ${quote(sourceTableName)};`);
            const srcTotalCount = srcCountRes.rows[0]?.cnt || srcPreviewRes.rows.length;
            const srcProfiles = buildColumnProfilesFromRows(srcPreviewRes.rows);

            // Flag FK link on source table
            srcProfiles.forEach((p) => {
              if (p.name === primaryKey) {
                p.isForeignKey = true;
                p.fkTarget = `${dimensionTableName}.${primaryKey}`;
              }
            });

            updatedSourceTable = {
              ...sourceTable,
              type: 'fact',
              rowCount: srcTotalCount,
              columnCount: srcProfiles.length,
              columns: srcProfiles,
              previewRows: srcPreviewRes.rows,
            };
          }
        } else {
          // Flag FK link on source table without dropping columns
          const srcProfiles = sourceTable.columns.map((p) => {
            if (p.name === primaryKey) {
              return { ...p, isForeignKey: true, fkTarget: `${dimensionTableName}.${primaryKey}` };
            }
            return p;
          });
          updatedSourceTable = {
            ...sourceTable,
            type: 'fact',
            columns: srcProfiles,
          };
        }
      }

      // 5. Update catalog state
      const currentTables = get().tables;
      const updatedTables = currentTables.map((t) => {
        if (updatedSourceTable && t.name === sourceTableName) {
          return updatedSourceTable;
        }
        return t;
      });

      // Insert new dimension table at the beginning of the list
      updatedTables.unshift(newDimTable);

      set({
        tables: updatedTables,
        selectedTableName: dimensionTableName,
      });

      // 6. Persist full table datasets to IndexedDB for complete offline restoration
      const dimAllRes = await engine.rawQuery(`SELECT * FROM ${quote(dimensionTableName)};`);
      const dataMap: Record<string, any[]> = {
        [dimensionTableName]: dimAllRes.rows,
      };
      if (updatedSourceTable) {
        const srcAllRes = await engine.rawQuery(`SELECT * FROM ${quote(sourceTableName)};`);
        dataMap[sourceTableName] = srcAllRes.rows;
      }
      persistCatalog(updatedTables, dataMap);
      syncMemoryCacheFromCatalog(updatedTables, dataMap);

      return { success: true, newTableName: dimensionTableName, rowCount: dimTotalCount };
    } catch (err: any) {
      console.error('Failed to extract dimension:', err);
      return { success: false, error: err.message || 'Failed to extract dimension' };
    }
  },

  registerUploadedFile: async (file: File) => {
    set({ isIngesting: true });

    try {
      const fileName = file.name;
      const baseName = fileName.replace(/\.[^/.]+$/, '').toLowerCase().replace(/[^a-z0-9_]/g, '_');
      const ext = fileName.split('.').pop()?.toLowerCase() || '';

      const engine = ParallaxEngine.getInstance();
      await engine.init();

      const newTablesToAdd: TableSummary[] = [];

      // 1. EXCEL WORKBOOK INGESTION (.xlsx, .xls)
      if (ext === 'xlsx' || ext === 'xls') {
        const buffer = await file.arrayBuffer();
        const workbook = parseExcelBuffer(buffer);

        for (const sheetName of workbook.sheetNames) {
          const sheet = workbook.sheets[sheetName];
          if (sheet.rowCount === 0) continue;

          const sheetTableName = workbook.sheetNames.length > 1
            ? `${baseName}_${sheetName.toLowerCase().replace(/[^a-z0-9_]/g, '_')}`
            : baseName;

          // Register in DuckDB
          await engine.registerTable(sheetTableName, sheet.rows);

          // Build statistical profiles
          const colProfiles = buildColumnProfilesFromRows(sheet.rows);
          const isFact = sheetTableName.startsWith('fact_') || sheet.rowCount > 200;

          newTablesToAdd.push({
            name: sheetTableName,
            type: isFact ? 'fact' : 'dimension',
            sourceFile: `${fileName} [${sheetName}]`,
            format: 'excel',
            rowCount: sheet.rowCount,
            columnCount: colProfiles.length,
            memorySize: `${Math.max(1, Math.round(file.size / 1024))} KB`,
            loadedAt: 'Just now',
            columns: colProfiles,
            previewRows: sheet.rows.slice(0, 100),
          });
        }
      }
      // 2. CSV INGESTION (.csv)
      else if (ext === 'csv') {
        const text = await file.text();
        const parsed = parseCsvText(text);

        await engine.registerTable(baseName, parsed.rows);
        const colProfiles = buildColumnProfilesFromRows(parsed.rows);
        const isFact = baseName.startsWith('fact_') || parsed.rowCount > 200;

        newTablesToAdd.push({
          name: baseName,
          type: isFact ? 'fact' : 'dimension',
          sourceFile: fileName,
          format: 'csv',
          rowCount: parsed.rowCount,
          columnCount: colProfiles.length,
          memorySize: `${Math.max(1, Math.round(file.size / 1024))} KB`,
          loadedAt: 'Just now',
          columns: colProfiles,
          previewRows: parsed.rows.slice(0, 100),
        });
      }
      // 3. APOGEE WORKSPACE INGESTION (.apogee or JSON)
      else if (ext === 'apogee' || ext === 'json') {
        const text = await file.text();

        try {
          const apogee = parseApogeeWorkspace(text);

          // Register Cores table
          if (apogee.cores.length > 0) {
            const coresName = `${baseName}_cores`;
            await engine.registerTable(coresName, apogee.cores);
            const coreProfiles = buildColumnProfilesFromRows(apogee.cores);
            newTablesToAdd.push({
              name: coresName,
              type: 'dimension',
              sourceFile: `${fileName} (Cores)`,
              format: 'apogee_workspace',
              rowCount: apogee.cores.length,
              columnCount: coreProfiles.length,
              memorySize: `${Math.max(1, Math.round(file.size / 2048))} KB`,
              loadedAt: 'Just now',
              columns: coreProfiles,
              previewRows: apogee.cores.slice(0, 100),
            });
          }

          // Register Tasks table
          if (apogee.tasks.length > 0) {
            const tasksName = `${baseName}_tasks`;
            await engine.registerTable(tasksName, apogee.tasks);
            const taskProfiles = buildColumnProfilesFromRows(apogee.tasks);
            newTablesToAdd.push({
              name: tasksName,
              type: 'fact',
              sourceFile: `${fileName} (Tasks)`,
              format: 'apogee_workspace',
              rowCount: apogee.tasks.length,
              columnCount: taskProfiles.length,
              memorySize: `${Math.max(1, Math.round(file.size / 1024))} KB`,
              loadedAt: 'Just now',
              columns: taskProfiles,
              previewRows: apogee.tasks.slice(0, 100),
            });
          }
        } catch (jsonErr) {
          // Standard JSON array fallback
          const raw = JSON.parse(text);
          if (Array.isArray(raw) && raw.length > 0) {
            await engine.registerTable(baseName, raw);
            const colProfiles = buildColumnProfilesFromRows(raw);
            newTablesToAdd.push({
              name: baseName,
              type: baseName.startsWith('fact_') ? 'fact' : 'dimension',
              sourceFile: fileName,
              format: 'json',
              rowCount: raw.length,
              columnCount: colProfiles.length,
              memorySize: `${Math.max(1, Math.round(file.size / 1024))} KB`,
              loadedAt: 'Just now',
              columns: colProfiles,
              previewRows: raw.slice(0, 100),
            });
          } else {
            throw jsonErr;
          }
        }
      }
      // 4. PARQUET INGESTION (.parquet)
      else if (ext === 'parquet') {
        const buffer = await file.arrayBuffer();
        const uint8 = new Uint8Array(buffer);

        await engine.registerParquetBuffer(baseName, uint8);

        const previewRes = await engine.rawQuery(`SELECT * FROM ${quoteIdent(baseName)} LIMIT 100;`);
        const countRes = await engine.rawQuery(`SELECT COUNT(*)::INT as cnt FROM ${quoteIdent(baseName)};`);
        const totalCount = countRes.rows[0]?.cnt || previewRes.rows.length;
        const colProfiles = buildColumnProfilesFromRows(previewRes.rows);

        newTablesToAdd.push({
          name: baseName,
          type: baseName.startsWith('fact_') || totalCount > 200 ? 'fact' : 'dimension',
          sourceFile: fileName,
          format: 'parquet',
          rowCount: totalCount,
          columnCount: colProfiles.length,
          memorySize: `${Math.max(1, Math.round(file.size / 1024))} KB`,
          loadedAt: 'Just now',
          columns: colProfiles,
          previewRows: previewRes.rows,
        });
      }
      // 5. ARROW / IPC INGESTION (.arrow)
      else if (ext === 'arrow') {
        const buffer = await file.arrayBuffer();
        const uint8 = new Uint8Array(buffer);
        const virtualFileName = `${baseName}_${Date.now()}.arrow`;

        await engine.registerFileBuffer(virtualFileName, uint8);
        await engine.rawQuery(`CREATE OR REPLACE TABLE ${quoteIdent(baseName)} AS SELECT * FROM read_ipc(${quoteLiteral(virtualFileName)});`);

        const previewRes = await engine.rawQuery(`SELECT * FROM ${quoteIdent(baseName)} LIMIT 100;`);
        const countRes = await engine.rawQuery(`SELECT COUNT(*)::INT as cnt FROM ${quoteIdent(baseName)};`);
        const totalCount = countRes.rows[0]?.cnt || previewRes.rows.length;
        const colProfiles = buildColumnProfilesFromRows(previewRes.rows);

        newTablesToAdd.push({
          name: baseName,
          type: baseName.startsWith('fact_') || totalCount > 200 ? 'fact' : 'dimension',
          sourceFile: fileName,
          format: 'arrow',
          rowCount: totalCount,
          columnCount: colProfiles.length,
          memorySize: `${Math.max(1, Math.round(file.size / 1024))} KB`,
          loadedAt: 'Just now',
          columns: colProfiles,
          previewRows: previewRes.rows,
        });
      }

      if (newTablesToAdd.length === 0) {
        throw new Error('No valid tables or records were found in this file.');
      }

      // Merge new tables into existing catalog state
      const currentTables = get().tables;
      const updatedTables = [...currentTables];

      newTablesToAdd.forEach((newT) => {
        const idx = updatedTables.findIndex((t) => t.name === newT.name);
        if (idx >= 0) {
          updatedTables[idx] = newT;
        } else {
          updatedTables.unshift(newT);
        }
      });

      set({
        tables: updatedTables,
        selectedTableName: newTablesToAdd[0].name,
        isIngesting: false,
      });

      // Persist metadata and full table data to IndexedDB
      const dataMap: Record<string, any[]> = {};
      for (const t of newTablesToAdd) {
        try {
          const allRowsRes = await engine.rawQuery(`SELECT * FROM ${quoteIdent(t.name)};`);
          dataMap[t.name] = allRowsRes.rows;
        } catch {
          dataMap[t.name] = t.previewRows;
        }
      }
      persistCatalog(updatedTables, dataMap);
      syncMemoryCacheFromCatalog(updatedTables, dataMap);

      return { success: true, tableName: newTablesToAdd[0].name };
    } catch (err: any) {
      set({ isIngesting: false });
      return { success: false, error: err.message || 'Failed to ingest file' };
    }
  },
}));

/**
 * Initializes catalog from IndexedDB persistence or defaults on app startup.
 */
export async function initCatalogPersistence(): Promise<void> {
  const engine = ParallaxEngine.getInstance();
  await engine.init();

  try {
    const savedTables = await idbGet<TableSummary[]>(IDB_METADATA_KEY);
    const savedData = await idbGet<Record<string, any[]>>(IDB_DATA_KEY);

    if (savedTables && savedTables.length > 0) {
      for (const t of savedTables) {
        const rows = savedData?.[t.name] || t.previewRows;
        if (rows && rows.length > 0) {
          try {
            await engine.registerTable(t.name, rows);
          } catch (tblErr) {
            console.warn(`[initCatalogPersistence] Warning registering table '${t.name}':`, tblErr);
          }
        }
      }
      syncMemoryCacheFromCatalog(savedTables, savedData);
      useCatalogStore.setState({
        tables: savedTables,
        selectedTableName: savedTables[0].name,
        isInitialized: true,
      });
      return;
    }
  } catch (err) {
    console.warn('Catalog restore from IndexedDB failed, loading defaults:', err);
  }

  // Register initial sample tables if configured
  if (INITIAL_TABLES.length > 0) {
    for (const t of INITIAL_TABLES) {
      try {
        await engine.registerTable(t.name, t.previewRows);
      } catch (tblErr) {
        console.warn(`[initCatalogPersistence] Warning registering initial table '${t.name}':`, tblErr);
      }
    }
    syncMemoryCacheFromCatalog(INITIAL_TABLES);
    useCatalogStore.setState({
      tables: [...INITIAL_TABLES],
      selectedTableName: INITIAL_TABLES[0].name,
      isInitialized: true,
    });
  } else {
    useCatalogStore.setState({
      tables: [],
      selectedTableName: null,
      isInitialized: true,
    });
  }
}

// Automatically resolve catalog table rows on demand when queries are executed
setCatalogTableResolver(async (tableName: string) => {
  const tables = useCatalogStore.getState().tables;
  const t = tables.find((item) => item.name === tableName);
  if (!t) return null;

  try {
    const savedData = await idbGet<Record<string, any[]>>(IDB_DATA_KEY);
    if (savedData?.[tableName] && savedData[tableName].length > 0) {
      return savedData[tableName];
    }
  } catch {}

  if (t.previewRows && t.previewRows.length > 0) {
    return t.previewRows;
  }
  return null;
});

if (typeof window !== 'undefined') {
  (window as any).__catalogStore = useCatalogStore;
}
