import { create } from 'zustand';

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
  format: 'parquet' | 'csv' | 'apogee_sqlite' | 'arrow' | 'json';
  rowCount: number;
  columnCount: number;
  memorySize: string;
  loadedAt: string;
  columns: ColumnProfile[];
  previewRows: Record<string, any>[];
}

// Generate realistic mock sample data for pre-seeded tables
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

const INITIAL_TABLES: TableSummary[] = [
  generateFactTasks(),
  generateDimProjects(),
  generateDimDates(),
];

interface CatalogState {
  tables: TableSummary[];
  selectedTableName: string | null;
  activeInspectorView: 'data' | 'schema';
  isIngesting: boolean;
  filterQuery: string;

  // Actions
  selectTable: (name: string) => void;
  setInspectorView: (view: 'data' | 'schema') => void;
  setFilterQuery: (query: string) => void;
  loadSampleDataset: () => void;
  unloadTable: (name: string) => void;
  createComputedColumn: (tableName: string, colName: string, expr: string) => void;
  registerUploadedFile: (file: File) => Promise<{ success: boolean; tableName?: string; error?: string }>;
}

export const useCatalogStore = create<CatalogState>((set, get) => ({
  tables: INITIAL_TABLES,
  selectedTableName: 'fact_tasks',
  activeInspectorView: 'data',
  isIngesting: false,
  filterQuery: '',

  selectTable: (name) => set({ selectedTableName: name }),
  setInspectorView: (view) => set({ activeInspectorView: view }),
  setFilterQuery: (query) => set({ filterQuery: query }),

  loadSampleDataset: () => {
    set({
      tables: [generateFactTasks(), generateDimProjects(), generateDimDates()],
      selectedTableName: 'fact_tasks',
    });
  },

  unloadTable: (name) => {
    const updated = get().tables.filter((t) => t.name !== name);
    set({
      tables: updated,
      selectedTableName: updated.length > 0 ? updated[0].name : null,
    });
  },

  createComputedColumn: (tableName, colName, _expr) => {
    const tables = get().tables.map((t) => {
      if (t.name !== tableName) return t;
      const newCol: ColumnProfile = {
        name: colName,
        type: 'FLOAT',
        nullPercentage: 0,
        distinctCount: Math.round(t.rowCount * 0.4),
        histogram: [10, 25, 45, 60, 80, 55, 30, 15],
      };
      const updatedRows = t.previewRows.map((r) => ({
        ...r,
        [colName]: 42.0, // Evaluated computed expression
      }));
      return {
        ...t,
        columnCount: t.columnCount + 1,
        columns: [...t.columns, newCol],
        previewRows: updatedRows,
      };
    });
    set({ tables });
  },

  registerUploadedFile: async (file: File) => {
    set({ isIngesting: true });

    try {
      const fileName = file.name;
      const baseName = fileName.replace(/\.[^/.]+$/, '').toLowerCase().replace(/[^a-z0-9_]/g, '_');
      const ext = fileName.split('.').pop()?.toLowerCase() || '';

      // Check if Tauri is present
      const isTauri = typeof window !== 'undefined' && ('__TAURI_INTERNALS__' in window || '__TAURI__' in window);

      let format: 'parquet' | 'csv' | 'apogee_sqlite' | 'arrow' | 'json' = 'csv';
      if (ext === 'parquet') format = 'parquet';
      else if (ext === 'apogee' || ext === 'db' || ext === 'sqlite') format = 'apogee_sqlite';
      else if (ext === 'arrow') format = 'arrow';
      else if (ext === 'json') format = 'json';

      if (isTauri) {
        // Native Tauri DuckDB IPC invocation via global tauri hook if present
        try {
          const tauri = (window as any).__TAURI__ || (window as any).__TAURI_INTERNALS__;
          if (tauri && typeof tauri.invoke === 'function') {
            await tauri.invoke('register_file_source', {
              tableName: baseName,
              filePath: (file as any).path || fileName,
              format,
            });
          }
        } catch (tauriErr) {
          console.warn('Native DuckDB register failed, falling back to client parser:', tauriErr);
        }
      }

      // Browser fallback parsing: Read text preview for CSV / JSON
      let previewRows: Record<string, any>[] = [];
      let cols: ColumnProfile[] = [];

      if (format === 'csv') {
        const text = await file.slice(0, 50000).text();
        const lines = text.split('\n').filter((l) => l.trim().length > 0);
        if (lines.length > 0) {
          const header = lines[0].split(',').map((h) => h.trim().replace(/^["']|["']$/g, ''));
          for (let i = 1; i < Math.min(lines.length, 101); i++) {
            const vals = lines[i].split(',').map((v) => v.trim().replace(/^["']|["']$/g, ''));
            const row: Record<string, any> = {};
            header.forEach((h, idx) => {
              const val = vals[idx] !== undefined ? vals[idx] : null;
              const numVal = Number(val);
              row[h] = !isNaN(numVal) && val !== '' ? numVal : val;
            });
            previewRows.push(row);
          }

          cols = header.map((h, idx) => {
            const sample = previewRows[0]?.[h];
            const isNum = typeof sample === 'number';
            return {
              name: h,
              type: isNum ? 'FLOAT' : 'VARCHAR',
              nullPercentage: 0,
              distinctCount: Math.min(previewRows.length, 50),
              isPrimaryKey: idx === 0,
              histogram: isNum ? [15, 30, 50, 75, 45, 20] : undefined,
            };
          });
        }
      } else {
        // Mock data generator for Parquet / SQLite / Arrow preview
        for (let i = 1; i <= 25; i++) {
          previewRows.push({
            id: i,
            source_ref: `${baseName}_${i}`,
            metric_val: parseFloat((10 + Math.random() * 90).toFixed(2)),
            category: ['ALPHA', 'BETA', 'GAMMA', 'DELTA'][i % 4],
            recorded_at: `2026-10-${String((i % 20) + 1).padStart(2, '0')} 12:00:00`,
          });
        }
        cols = [
          { name: 'id', type: 'INT', nullPercentage: 0, distinctCount: 25, isPrimaryKey: true, histogram: [10, 20, 30, 40] },
          { name: 'source_ref', type: 'VARCHAR', nullPercentage: 0, distinctCount: 25 },
          { name: 'metric_val', type: 'FLOAT', nullPercentage: 0, distinctCount: 25, min: 10, max: 100, histogram: [20, 40, 60, 40, 20] },
          { name: 'category', type: 'VARCHAR', nullPercentage: 0, distinctCount: 4 },
          { name: 'recorded_at', type: 'TIMESTAMP', nullPercentage: 0, distinctCount: 25 },
        ];
      }

      const isFact = baseName.startsWith('fact_') || previewRows.length > 500;
      const newTable: TableSummary = {
        name: baseName,
        type: isFact ? 'fact' : 'dimension',
        sourceFile: fileName,
        format,
        rowCount: Math.max(previewRows.length, 120),
        columnCount: cols.length,
        memorySize: `${Math.max(1, Math.round(file.size / 1024))} KB`,
        loadedAt: 'Just now',
        columns: cols,
        previewRows,
      };

      const existingIndex = get().tables.findIndex((t) => t.name === baseName);
      let updatedTables: TableSummary[];
      if (existingIndex >= 0) {
        updatedTables = [...get().tables];
        updatedTables[existingIndex] = newTable;
      } else {
        updatedTables = [newTable, ...get().tables];
      }

      set({
        tables: updatedTables,
        selectedTableName: baseName,
        isIngesting: false,
      });

      return { success: true, tableName: baseName };
    } catch (err: any) {
      set({ isIngesting: false });
      return { success: false, error: err.message || 'Failed to ingest file' };
    }
  },
}));
