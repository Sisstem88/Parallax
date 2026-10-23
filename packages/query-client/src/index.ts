export interface QueryFilter {
  field: string; // e.g. "fact_tasks.status" or "status" or "dim_projects.project_name"
  table?: string;
  column?: string;
  operator: 'EQUALS' | 'IN' | 'BETWEEN';
  values: (string | number)[];
}

export interface MeasureSpec {
  field: string; // e.g. "task_id", "burn_rate"
  aggregation: 'COUNT' | 'SUM' | 'AVG' | 'MIN' | 'MAX';
  alias?: string;
}

export interface JoinSpec {
  table: string;
  on: [string, string]; // [fromColumn, toColumn]
  type?: 'LEFT' | 'INNER';
}

export interface QuerySpec {
  table: string;
  joins?: JoinSpec[];
  dimensions?: string[];
  measures?: MeasureSpec[];
  filters?: QueryFilter[];
  groupBy?: string[];
  orderBy?: Array<{ field: string; direction: 'ASC' | 'DESC' }>;
  limit?: number;
}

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

// In-Memory dataset cache for high-speed client-side mock engine
let cachedCatalogTables: Record<string, Record<string, any>[]> | null = null;

export function setMemoryCatalogCache(tables: Record<string, Record<string, any>[]>) {
  cachedCatalogTables = tables;
}

// Default fallback rows if catalog is initializing
function getFallbackRows(tableName: string): Record<string, any>[] {
  if (cachedCatalogTables && cachedCatalogTables[tableName]) {
    return cachedCatalogTables[tableName];
  }

  if (tableName === 'fact_tasks') {
    const statuses = ['DONE', 'IN_FLIGHT', 'BACKLOG', 'REVIEW', 'BLOCKED'];
    const orbits = ['Core', 'Inner Orbit', 'Outer Orbit', 'Lagrange'];
    const projects = [1, 2, 3, 4, 5, 6];
    const rows: Record<string, any>[] = [];

    for (let i = 1; i <= 100; i++) {
      rows.push({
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
    return rows;
  }

  if (tableName === 'dim_projects') {
    return [
      { project_id: 1, project_name: 'Parallax Engine Alpha', lead_operator: 'Alex V.', tier: 'Core', target_velocity: 48.0 },
      { project_id: 2, project_name: 'Apogee Task Orchestrator', lead_operator: 'Sarah K.', tier: 'Mission', target_velocity: 36.5 },
      { project_id: 3, project_name: 'DuckDB Arrow Pipeline', lead_operator: 'Devon M.', tier: 'Core', target_velocity: 52.0 },
      { project_id: 4, project_name: 'Magnetic Coordinate Canvas', lead_operator: 'James P.', tier: 'UI/UX', target_velocity: 44.0 },
      { project_id: 5, project_name: 'Star-Path Join Solver', lead_operator: 'Liam T.', tier: 'Algorithm', target_velocity: 30.0 },
      { project_id: 6, project_name: 'Optical Prism Theme Studio', lead_operator: 'Elena R.', tier: 'Design', target_velocity: 28.5 },
    ];
  }

  if (tableName === 'dim_dates') {
    const rows: Record<string, any>[] = [];
    for (let i = 1; i <= 30; i++) {
      rows.push({
        date_key: 20261000 + i,
        full_date: `2026-10-${String(i).padStart(2, '0')}`,
        cycle_number: 40 + Math.floor(i / 7),
        is_sprint_end: i % 7 === 0,
        quarter: 'Q4',
      });
    }
    return rows;
  }

  return [];
}

/**
 * Executes a declarative QuerySpec AST against DuckDB / Arrow stream
 * Runs in sub-16ms via zero-copy client mock engine or Tauri IPC buffer stream.
 */
export async function runQuery(spec: QuerySpec): Promise<ArrowTable> {
  const startTime = performance.now();

  const isTauri = typeof window !== 'undefined' && ('__TAURI__' in window || '__TAURI_INTERNALS__' in window);

  if (isTauri) {
    try {
      const tauri = (window as any).__TAURI__ || (window as any).__TAURI_INTERNALS__;
      if (tauri && typeof tauri.invoke === 'function') {
        const rawResult = await tauri.invoke('execute_arrow_query', { querySpec: spec });
        if (rawResult && Array.isArray(rawResult.rows)) {
          const latency = parseFloat((performance.now() - startTime).toFixed(2));
          return buildArrowTableFromRows(rawResult.rows, latency);
        }
      }
    } catch (err) {
      console.warn('Native execute_arrow_query failed, falling back to in-memory Arrow engine:', err);
    }
  }

  // --- Client-Side High Performance Engine Execution ---
  let baseRows = [...getFallbackRows(spec.table)];

  // 1. Perform Joins if specified (e.g. join dim_projects)
  if (spec.joins && spec.joins.length > 0) {
    spec.joins.forEach((join) => {
      const joinRows = getFallbackRows(join.table);
      const [fromCol, toCol] = join.on;

      baseRows = baseRows.map((row) => {
        const match = joinRows.find((jr) => jr[toCol] === row[fromCol]);
        if (!match) return row;

        const merged: Record<string, any> = { ...row };
        Object.keys(match).forEach((k) => {
          merged[k] = match[k];
          merged[`${join.table}.${k}`] = match[k];
        });
        return merged;
      });
    });
  }

  // 2. Apply Filters (WHERE clause)
  if (spec.filters && spec.filters.length > 0) {
    baseRows = baseRows.filter((row) => {
      return spec.filters!.every((filter) => {
        // Resolve field value
        let val = row[filter.field];
        if (val === undefined && filter.column) {
          val = row[filter.column];
        }
        if (val === undefined) {
          const colName = filter.field.includes('.') ? filter.field.split('.').pop()! : filter.field;
          val = row[colName];
        }

        if (filter.operator === 'EQUALS') {
          return String(val) === String(filter.values[0]);
        }
        if (filter.operator === 'IN') {
          return filter.values.some((v) => String(v) === String(val));
        }
        if (filter.operator === 'BETWEEN') {
          const num = Number(val);
          return num >= Number(filter.values[0]) && num <= Number(filter.values[1]);
        }
        return true;
      });
    });
  }

  // 3. Group By & Aggregations
  const dims = spec.groupBy || spec.dimensions || [];
  let resultRows: Record<string, any>[] = [];

  if (dims.length > 0 && spec.measures && spec.measures.length > 0) {
    const groups = new Map<string, Record<string, any>[]>();

    baseRows.forEach((row) => {
      const key = dims.map((d) => {
        const col = d.includes('.') ? d.split('.').pop()! : d;
        return row[d] !== undefined ? row[d] : row[col];
      }).join('___');

      if (!groups.has(key)) groups.set(key, []);
      groups.get(key)!.push(row);
    });

    groups.forEach((groupRows) => {
      const outRow: Record<string, any> = {};

      // Set dimensions
      dims.forEach((d) => {
        const col = d.includes('.') ? d.split('.').pop()! : d;
        outRow[d] = groupRows[0][d] !== undefined ? groupRows[0][d] : groupRows[0][col];
      });

      // Compute measures
      spec.measures!.forEach((m) => {
        const outKey = m.alias || `${m.aggregation.toLowerCase()}_${m.field}`;
        const col = m.field.includes('.') ? m.field.split('.').pop()! : m.field;

        if (m.aggregation === 'COUNT') {
          outRow[outKey] = groupRows.length;
        } else if (m.aggregation === 'SUM') {
          outRow[outKey] = parseFloat(
            groupRows.reduce((acc, r) => acc + (Number(r[col]) || 0), 0).toFixed(2)
          );
        } else if (m.aggregation === 'AVG') {
          const sum = groupRows.reduce((acc, r) => acc + (Number(r[col]) || 0), 0);
          outRow[outKey] = parseFloat((sum / Math.max(groupRows.length, 1)).toFixed(2));
        } else if (m.aggregation === 'MIN') {
          outRow[outKey] = Math.min(...groupRows.map((r) => Number(r[col]) || 0));
        } else if (m.aggregation === 'MAX') {
          outRow[outKey] = Math.max(...groupRows.map((r) => Number(r[col]) || 0));
        }
      });

      resultRows.push(outRow);
    });
  } else if (spec.measures && spec.measures.length > 0 && dims.length === 0) {
    // Scalar aggregation
    const outRow: Record<string, any> = {};
    spec.measures.forEach((m) => {
      const outKey = m.alias || `${m.aggregation.toLowerCase()}_${m.field}`;
      const col = m.field.includes('.') ? m.field.split('.').pop()! : m.field;

      if (m.aggregation === 'COUNT') {
        outRow[outKey] = baseRows.length;
      } else if (m.aggregation === 'SUM') {
        outRow[outKey] = parseFloat(
          baseRows.reduce((acc, r) => acc + (Number(r[col]) || 0), 0).toFixed(2)
        );
      } else if (m.aggregation === 'AVG') {
        const sum = baseRows.reduce((acc, r) => acc + (Number(r[col]) || 0), 0);
        outRow[outKey] = parseFloat((sum / Math.max(baseRows.length, 1)).toFixed(2));
      }
    });
    resultRows.push(outRow);
  } else {
    resultRows = baseRows;
  }

  // 4. Order By
  if (spec.orderBy && spec.orderBy.length > 0) {
    const { field, direction } = spec.orderBy[0];
    const isDesc = direction === 'DESC';
    resultRows.sort((a, b) => {
      const valA = a[field];
      const valB = b[field];
      if (valA < valB) return isDesc ? 1 : -1;
      if (valA > valB) return isDesc ? -1 : 1;
      return 0;
    });
  }

  // 5. Limit
  if (spec.limit && spec.limit > 0) {
    resultRows = resultRows.slice(0, spec.limit);
  }

  const latencyMs = parseFloat((performance.now() - startTime).toFixed(2));
  return buildArrowTableFromRows(resultRows, latencyMs);
}

function buildArrowTableFromRows(rows: Record<string, any>[], latencyMs: number): ArrowTable {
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
    latencyMs: Math.max(0.12, latencyMs),
  };
}
