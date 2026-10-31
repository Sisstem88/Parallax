import { sanitizeColumnName } from './excel.ts';

export interface CsvParsedResult {
  columns: string[];
  rows: Record<string, any>[];
  rowCount: number;
}

/**
 * Standard RFC 4180 compliant CSV line tokenizer.
 * Correctly handles quotes, commas inside quotes, and escaped quotes.
 */
export function tokenizeCsvLine(line: string): string[] {
  const fields: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const char = line[i];

    if (char === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++; // skip next quote
      } else {
        inQuotes = !inQuotes;
      }
    } else if (char === ',' && !inQuotes) {
      fields.push(current.trim());
      current = '';
    } else {
      current += char;
    }
  }

  fields.push(current.trim());
  return fields;
}

/**
 * Parses CSV text into clean, structured records with type inference.
 */
export function parseCsvText(csvText: string): CsvParsedResult {
  if (!csvText || csvText.trim().length === 0) {
    return { columns: [], rows: [], rowCount: 0 };
  }

  // Handle CRLF and LF newlines while preserving quoted newlines
  const lines: string[] = [];
  let currentLine = '';
  let inQuotes = false;

  for (let i = 0; i < csvText.length; i++) {
    const char = csvText[i];
    if (char === '"') {
      inQuotes = !inQuotes;
      currentLine += char;
    } else if ((char === '\n' || char === '\r') && !inQuotes) {
      if (char === '\r' && csvText[i + 1] === '\n') {
        i++; // skip LF
      }
      if (currentLine.trim().length > 0) {
        lines.push(currentLine);
      }
      currentLine = '';
    } else {
      currentLine += char;
    }
  }
  if (currentLine.trim().length > 0) {
    lines.push(currentLine);
  }

  if (lines.length === 0) {
    return { columns: [], rows: [], rowCount: 0 };
  }

  // Extract and sanitize headers
  const rawHeaders = tokenizeCsvLine(lines[0]);
  const headerMap: Record<number, string> = {};
  const usedNames = new Set<string>();

  rawHeaders.forEach((h, idx) => {
    let clean = sanitizeColumnName(h.replace(/^["']|["']$/g, ''), idx);
    let count = 1;
    while (usedNames.has(clean)) {
      clean = `${clean}_${count++}`;
    }
    usedNames.add(clean);
    headerMap[idx] = clean;
  });

  const columns = Array.from(usedNames);
  const rows: Record<string, any>[] = [];

  for (let l = 1; l < lines.length; l++) {
    const vals = tokenizeCsvLine(lines[l]);
    const row: Record<string, any> = {};

    columns.forEach((col, idx) => {
      let rawVal = vals[idx] !== undefined ? vals[idx].replace(/^["']|["']$/g, '').trim() : null;
      if (rawVal === '' || rawVal === null) {
        row[col] = null;
      } else if (/^-?\d+(\.\d+)?$/.test(rawVal)) {
        const num = Number(rawVal);
        row[col] = isNaN(num) ? rawVal : num;
      } else if (rawVal.toLowerCase() === 'true') {
        row[col] = true;
      } else if (rawVal.toLowerCase() === 'false') {
        row[col] = false;
      } else {
        row[col] = rawVal;
      }
    });

    rows.push(row);
  }

  return {
    columns,
    rows,
    rowCount: rows.length,
  };
}
