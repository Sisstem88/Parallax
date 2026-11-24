import type { TableSummary } from '../../store/catalogStore';
import type { ActiveFilter } from '../../store/filterStore';

export interface DatePresetOption {
  id: string;
  label: string;
}

export const DATE_PRESETS: DatePresetOption[] = [
  { id: 'all', label: 'All Time' },
  { id: 'last30', label: 'Last 30 Days' },
  { id: 'last90', label: 'Last 90 Days' },
  { id: 'ytd', label: 'Year to Date' },
  { id: 'custom', label: 'Custom Range' },
];

/**
 * Finds all date/temporal columns across all catalog tables.
 */
export function findTemporalColumns(tables: TableSummary[]): { table: string; column: string; label: string }[] {
  const results: { table: string; column: string; label: string }[] = [];

  tables.forEach((t) => {
    t.columns.forEach((col) => {
      const typeLower = col.type.toLowerCase();
      const nameLower = col.name.toLowerCase();

      const isTemporal =
        typeLower.includes('date') ||
        typeLower.includes('timestamp') ||
        typeLower.includes('time') ||
        nameLower.includes('date') ||
        nameLower.includes('time') ||
        nameLower.endsWith('_at') ||
        nameLower === 'day' ||
        nameLower === 'month' ||
        nameLower === 'year';

      if (isTemporal) {
        results.push({
          table: t.name,
          column: col.name,
          label: `${t.name}.${col.name}`,
        });
      }
    });
  });

  return results;
}

/**
 * Finds categorical / dimension columns suitable for filtering.
 */
export function findFilterableColumns(tables: TableSummary[]): { table: string; column: string; label: string }[] {
  const results: { table: string; column: string; label: string }[] = [];

  tables.forEach((t) => {
    t.columns.forEach((col) => {
      const typeLower = col.type.toLowerCase();
      const nameLower = col.name.toLowerCase();

      // Exclude primary keys or pure metric numbers (unless low cardinality)
      const isString = typeLower.includes('varchar') || typeLower.includes('string') || typeLower.includes('text');
      const isLowCardinality = col.distinctCount > 0 && col.distinctCount <= 100;

      if ((isString || isLowCardinality) && !nameLower.endsWith('_id') && !nameLower.includes('guid')) {
        results.push({
          table: t.name,
          column: col.name,
          label: `${t.name}.${col.name}`,
        });
      }
    });
  });

  return results;
}

/**
 * Computes [startDate, endDate] based on a preset and dataset max date.
 */
export function computePresetRange(
  presetId: string,
  datasetMin: string,
  datasetMax: string
): { start: string; end: string } | null {
  if (!datasetMax || presetId === 'all') {
    return { start: datasetMin, end: datasetMax };
  }

  // Parse YYYY-MM-DD explicitly in UTC to avoid local timezone / DST shifts
  const parts = datasetMax.split('-').map(Number);
  if (parts.length < 3 || isNaN(parts[0])) {
    return { start: datasetMin, end: datasetMax };
  }
  const maxDate = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2]));

  if (presetId === 'last30') {
    const start = new Date(maxDate);
    start.setUTCDate(start.getUTCDate() - 30);
    const startStr = start.toISOString().slice(0, 10);
    return { start: startStr < datasetMin ? datasetMin : startStr, end: datasetMax };
  }

  if (presetId === 'last90') {
    const start = new Date(maxDate);
    start.setUTCDate(start.getUTCDate() - 90);
    const startStr = start.toISOString().slice(0, 10);
    return { start: startStr < datasetMin ? datasetMin : startStr, end: datasetMax };
  }

  if (presetId === 'ytd') {
    const year = maxDate.getUTCFullYear();
    const startStr = `${year}-01-01`;
    return { start: startStr < datasetMin ? datasetMin : startStr, end: datasetMax };
  }

  return null;
}

/**
 * Formats filter values for human-readable chip display.
 */
export function formatFilterDisplay(filter: ActiveFilter): { columnLabel: string; valueLabel: string } {
  const columnLabel = filter.column;

  if (filter.operator === 'BETWEEN') {
    const start = String(filter.values[0] || '').slice(0, 10);
    const end = String(filter.values[1] || '').slice(0, 10);
    return {
      columnLabel,
      valueLabel: `${start} → ${end}`,
    };
  }

  if (filter.operator === 'IN') {
    if (filter.values.length > 2) {
      return {
        columnLabel,
        valueLabel: `${filter.values.slice(0, 2).join(', ')} +${filter.values.length - 2}`,
      };
    }
    return {
      columnLabel,
      valueLabel: filter.values.join(', '),
    };
  }

  return {
    columnLabel,
    valueLabel: filter.values.join(', '),
  };
}
