import * as XLSX from 'xlsx';

export interface ExcelParsedSheet {
  name: string;
  rowCount: number;
  columns: string[];
  rows: Record<string, any>[];
}

export interface ExcelWorkbookResult {
  sheetNames: string[];
  primarySheet: string;
  sheets: Record<string, ExcelParsedSheet>;
}

/**
 * Sanitizes a column name for SQL compatibility:
 * - Trims whitespace
 * - Replaces spaces and special characters with underscores
 * - Ensures name starts with a letter or underscore
 */
export function sanitizeColumnName(name: string, index: number): string {
  if (!name || typeof name !== 'string' || name.trim().length === 0) {
    return `col_${index + 1}`;
  }
  let sanitized = name
    .trim()
    .replace(/[^a-zA-Z0-9_]/g, '_')
    .replace(/_{2,}/g, '_')
    .replace(/^_|_$/g, '')
    .toLowerCase();

  if (/^[0-9]/.test(sanitized)) {
    sanitized = `col_${sanitized}`;
  }

  return sanitized || `col_${index + 1}`;
}

/**
 * Parses an Excel file (.xlsx, .xls) buffer into clean structured rows and column definitions.
 */
export function parseExcelBuffer(buffer: ArrayBuffer | Uint8Array): ExcelWorkbookResult {
  const workbook = XLSX.read(buffer, {
    type: buffer instanceof Uint8Array ? 'array' : 'buffer',
    cellDates: true,
  });

  const sheetNames = workbook.SheetNames || [];
  if (sheetNames.length === 0) {
    throw new Error('Excel workbook contains no visible sheets.');
  }

  const sheets: Record<string, ExcelParsedSheet> = {};

  sheetNames.forEach((sheetName) => {
    const worksheet = workbook.Sheets[sheetName];
    if (!worksheet) return;

    // Convert sheet to array of objects
    const rawRows = XLSX.utils.sheet_to_json<Record<string, any>>(worksheet, {
      defval: null,
      raw: false,
      dateNF: 'yyyy-mm-dd',
    });

    if (rawRows.length === 0) {
      sheets[sheetName] = {
        name: sheetName,
        rowCount: 0,
        columns: [],
        rows: [],
      };
      return;
    }

    // Inspect headers and sanitize
    const rawHeaders = Object.keys(rawRows[0]);
    const headerMap: Record<string, string> = {};
    const usedNames = new Set<string>();

    rawHeaders.forEach((origHeader, idx) => {
      let clean = sanitizeColumnName(origHeader, idx);
      let count = 1;
      while (usedNames.has(clean)) {
        clean = `${clean}_${count++}`;
      }
      usedNames.add(clean);
      headerMap[origHeader] = clean;
    });

    // Clean each row
    const rows = rawRows.map((rawRow) => {
      const cleanRow: Record<string, any> = {};
      rawHeaders.forEach((h) => {
        const cleanCol = headerMap[h];
        let val = rawRow[h];

        // Format dates or parse numbers if numeric string
        if (val instanceof Date) {
          cleanRow[cleanCol] = val.toISOString().slice(0, 10);
        } else if (typeof val === 'string') {
          const trimmed = val.trim();
          // Check if it's a numeric string (handles "$1,250.00", "95,000", "123.45")
          const cleanNumeric = trimmed.replace(/^[$€£¥]\s?/, '').replace(/,/g, '');
          if (/^-?\d+(\.\d+)?$/.test(cleanNumeric) && cleanNumeric !== '') {
            const num = Number(cleanNumeric);
            cleanRow[cleanCol] = isNaN(num) ? trimmed : num;
          } else if (trimmed.toLowerCase() === 'true') {
            cleanRow[cleanCol] = true;
          } else if (trimmed.toLowerCase() === 'false') {
            cleanRow[cleanCol] = false;
          } else {
            cleanRow[cleanCol] = trimmed;
          }
        } else {
          cleanRow[cleanCol] = val;
        }
      });
      return cleanRow;
    });

    sheets[sheetName] = {
      name: sheetName,
      rowCount: rows.length,
      columns: Array.from(usedNames),
      rows,
    };
  });

  const primarySheet = sheetNames[0];

  return {
    sheetNames,
    primarySheet,
    sheets,
  };
}
