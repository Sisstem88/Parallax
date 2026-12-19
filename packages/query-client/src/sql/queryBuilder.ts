export interface QueryFilter {
  field: string;
  table?: string;
  column?: string;
  operator: 'EQUALS' | 'NOT_EQUALS' | 'IN' | 'BETWEEN' | 'GREATER_THAN' | 'LESS_THAN';
  values: (string | number | boolean)[];
}

export interface MeasureSpec {
  field?: string;
  aggregation?: 'COUNT' | 'SUM' | 'AVG' | 'MIN' | 'MAX' | 'COUNT_DISTINCT';
  alias?: string;
  sqlExpression?: string;
}

export interface JoinSpec {
  table: string;
  fromTable?: string;
  on: [string, string];
  type?: 'LEFT' | 'INNER';
}

export type DateTruncInterval = 'YEAR' | 'QUARTER' | 'MONTH' | 'WEEK' | 'DAY';

export interface DimensionSpec {
  field: string;
  alias?: string;
  dateTrunc?: DateTruncInterval;
}

export type DimensionItem = string | DimensionSpec;

export interface QuerySpec {
  table: string;
  joins?: JoinSpec[];
  dimensions?: DimensionItem[];
  measures?: MeasureSpec[];
  filters?: QueryFilter[];
  parameters?: Record<string, number | string>;
  groupBy?: string[];
  orderBy?: Array<{ field: string; direction: 'ASC' | 'DESC' }>;
  limit?: number;
}

/**
 * Quotes a single SQL identifier (table, column, or alias) safely for DuckDB SQL.
 */
export function quoteIdent(ident: string): string {
  return `"${String(ident).replace(/"/g, '""')}"`;
}

/**
 * Quotes a potentially dot-qualified SQL identifier (`table.column`) safely for DuckDB SQL.
 */
export function quoteQualifiedIdent(ident: string): string {
  if (ident.includes('.')) {
    return ident.split('.').map((p) => quoteIdent(p)).join('.');
  }
  return quoteIdent(ident);
}

/**
 * Quotes a SQL literal value safely.
 */
export function quoteLiteral(val: string | number | boolean | null | undefined): string {
  if (val === null || val === undefined) return 'NULL';
  if (typeof val === 'number') return Number.isFinite(val) ? String(val) : 'NULL';
  if (typeof val === 'boolean') return val ? 'TRUE' : 'FALSE';
  return `'${String(val).replace(/'/g, "''")}'`;
}

/**
 * Builds an ANSI SQL aggregation expression from a MeasureSpec.
 */
function buildMeasureSql(measure: MeasureSpec): string {
  const alias = measure.alias ? ` AS ${quoteIdent(measure.alias)}` : '';

  if (measure.sqlExpression) {
    return `${measure.sqlExpression}${alias}`;
  }

  const col = !measure.field || measure.field === '*' ? '*' : quoteQualifiedIdent(measure.field);

  switch (measure.aggregation) {
    case 'COUNT':
      return `COUNT(${col})${alias}`;
    case 'COUNT_DISTINCT':
      return `COUNT(DISTINCT ${col})${alias}`;
    case 'SUM':
      return `CAST(COALESCE(SUM(${col}), 0) AS DOUBLE)${alias}`;
    case 'AVG':
      return `ROUND(CAST(AVG(${col}) AS DOUBLE), 2)${alias}`;
    case 'MIN':
      return `MIN(${col})${alias}`;
    case 'MAX':
      return `MAX(${col})${alias}`;
    default:
      return `COUNT(${col})${alias}`;
  }
}

/**
 * Builds a WHERE condition predicate from a QueryFilter.
 */
function buildFilterSql(filter: QueryFilter): string {
  const colIdent = quoteQualifiedIdent(filter.field || `${filter.table}.${filter.column}`);
  const vals = filter.values;

  if (!vals || vals.length === 0) return '1=1';

  switch (filter.operator) {
    case 'EQUALS':
      return `${colIdent} = ${quoteLiteral(vals[0])}`;
    case 'NOT_EQUALS':
      return `${colIdent} != ${quoteLiteral(vals[0])}`;
    case 'IN':
      return `${colIdent} IN (${vals.map(quoteLiteral).join(', ')})`;
    case 'BETWEEN':
      if (vals.length >= 2) {
        return `${colIdent} BETWEEN ${quoteLiteral(vals[0])} AND ${quoteLiteral(vals[1])}`;
      }
      return `${colIdent} >= ${quoteLiteral(vals[0])}`;
    case 'GREATER_THAN':
      return `${colIdent} > ${quoteLiteral(vals[0])}`;
    case 'LESS_THAN':
      return `${colIdent} < ${quoteLiteral(vals[0])}`;
    default:
      return `${colIdent} = ${quoteLiteral(vals[0])}`;
  }
}

/**
 * Compiles a declarative QuerySpec into standard DuckDB ANSI SQL.
 */
export function compileQuerySpecToSql(spec: QuerySpec): string {
  if (!spec.table) {
    throw new Error('QuerySpec must specify a base table.');
  }

  const selectParts: string[] = [];
  const dims = spec.dimensions || [];
  const measures = spec.measures || [];
  const autoGroupByParts: string[] = [];

  // Add dimensions
  dims.forEach((d) => {
    if (typeof d === 'string') {
      if (d.includes('.')) {
        selectParts.push(`${quoteQualifiedIdent(d)} AS ${quoteIdent(d)}`);
      } else {
        selectParts.push(quoteIdent(d));
      }
      autoGroupByParts.push(quoteQualifiedIdent(d));
    } else {
      const alias = d.alias || d.field;
      const colIdent = quoteQualifiedIdent(d.field);
      if (d.dateTrunc) {
        let dateExpr = '';
        switch (d.dateTrunc) {
          case 'YEAR':
            dateExpr = `STRFTIME(TRY_CAST(${colIdent} AS TIMESTAMP), '%Y')`;
            break;
          case 'QUARTER':
            dateExpr = `CONCAT(STRFTIME(TRY_CAST(${colIdent} AS TIMESTAMP), '%Y'), '-Q', QUARTER(TRY_CAST(${colIdent} AS TIMESTAMP)))`;
            break;
          case 'MONTH':
            dateExpr = `STRFTIME(TRY_CAST(${colIdent} AS TIMESTAMP), '%Y-%m')`;
            break;
          case 'WEEK':
            dateExpr = `STRFTIME(TRY_CAST(${colIdent} AS TIMESTAMP), '%Y-W%W')`;
            break;
          case 'DAY':
            dateExpr = `STRFTIME(TRY_CAST(${colIdent} AS TIMESTAMP), '%Y-%m-%d')`;
            break;
          default:
            dateExpr = `STRFTIME(TRY_CAST(${colIdent} AS TIMESTAMP), '%Y-%m-%d')`;
        }
        selectParts.push(`${dateExpr} AS ${quoteIdent(alias)}`);
        autoGroupByParts.push(dateExpr);
      } else if (d.alias) {
        selectParts.push(`${colIdent} AS ${quoteIdent(d.alias)}`);
        autoGroupByParts.push(quoteIdent(d.alias));
      } else if (d.field.includes('.')) {
        selectParts.push(`${colIdent} AS ${quoteIdent(d.field)}`);
        autoGroupByParts.push(colIdent);
      } else {
        selectParts.push(colIdent);
        autoGroupByParts.push(colIdent);
      }
    }
  });

  // Add measures
  measures.forEach((m) => {
    selectParts.push(buildMeasureSql(m));
  });

  // Fallback if neither dimensions nor measures specified
  if (selectParts.length === 0) {
    selectParts.push('*');
  }

  let sql = `SELECT ${selectParts.join(', ')}\nFROM ${quoteIdent(spec.table)}`;

  // Add JOINs
  if (spec.joins && spec.joins.length > 0) {
    spec.joins.forEach((j) => {
      const joinType = j.type || 'LEFT';
      const [fromCol, toCol] = j.on;
      const sourceTable = j.fromTable || spec.table;
      sql += `\n${joinType} JOIN ${quoteIdent(j.table)} ON ${quoteIdent(sourceTable)}.${quoteIdent(fromCol)} = ${quoteIdent(j.table)}.${quoteIdent(toCol)}`;
    });
  }

  // Add WHERE filters
  if (spec.filters && spec.filters.length > 0) {
    const whereClauses = spec.filters.map(buildFilterSql);
    sql += `\nWHERE ${whereClauses.join(' AND ')}`;
  }

  // Add GROUP BY
  const groupByCols = spec.groupBy
    ? spec.groupBy.map(quoteQualifiedIdent)
    : (measures.length > 0 && autoGroupByParts.length > 0 ? autoGroupByParts : []);
  if (groupByCols.length > 0) {
    sql += `\nGROUP BY ${groupByCols.join(', ')}`;
  }

  // Add ORDER BY
  if (spec.orderBy && spec.orderBy.length > 0) {
    const orderClauses = spec.orderBy.map((o) => `${quoteQualifiedIdent(o.field)} ${o.direction}`);
    sql += `\nORDER BY ${orderClauses.join(', ')}`;
  }

  // Add LIMIT
  if (spec.limit && spec.limit > 0) {
    sql += `\nLIMIT ${spec.limit}`;
  }

  // Inject dynamic numeric/string parameters (What-If 60 FPS simulations)
  if (spec.parameters && Object.keys(spec.parameters).length > 0) {
    const escapeRegex = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    Object.entries(spec.parameters).forEach(([key, val]) => {
      const escapedKey = escapeRegex(key);
      const sanitizedVal = typeof val === 'number' ? (Number.isFinite(val) ? String(val) : '0') : quoteLiteral(val);
      // Replace {{param}}, :param, and $param safely using callback to prevent $ backreferences
      sql = sql.replace(new RegExp(`\\{\\{\\s*${escapedKey}\\s*\\}\\}`, 'g'), () => sanitizedVal);
      sql = sql.replace(new RegExp(`:${escapedKey}\\b`, 'g'), () => sanitizedVal);
      sql = sql.replace(new RegExp(`\\$${escapedKey}\\b`, 'g'), () => sanitizedVal);
    });
  }

  return `${sql};`;
}
