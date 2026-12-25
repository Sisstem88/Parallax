export interface TableColumnSummary {
  name: string;
  type: string;
  isPrimaryKey?: boolean;
  isForeignKey?: boolean;
  fkTarget?: string;
}

export interface TableSummary {
  name: string;
  type?: 'fact' | 'dimension';
  rowCount?: number;
  columns: TableColumnSummary[];
}

export interface RelationshipSummary {
  id: string;
  fromTable: string;
  fromColumn: string;
  toTable: string;
  toColumn: string;
  cardinality: '1:1' | '1:N' | 'N:1';
  joinType: 'LEFT' | 'INNER';
}

export interface MeasureSummary {
  id: string;
  name: string;
  category: string;
  type: 'visual' | 'sql';
  baseTable: string;
  column?: string;
  aggregation?: string;
  sqlExpression?: string;
  description?: string;
}

export interface WidgetSummary {
  id: string;
  title: string;
  chartType: string;
  table?: string;
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface ParallaxDesktopState {
  activeWorkspace: 'lens' | 'forge' | 'constellation' | 'studio';
  tables: TableSummary[];
  widgets: WidgetSummary[];
  relationships?: RelationshipSummary[];
  measures?: MeasureSummary[];
  activeBrandPreset?: string;
  brandKit?: Record<string, any>;
  lastUpdated: number;
}

export interface BridgeMessageRequest {
  id: string;
  action:
    | 'EXECUTE_SQL'
    | 'ADD_WIDGET'
    | 'ADD_NARRATIVE'
    | 'REMOVE_WIDGET'
    | 'CLEAR_CANVAS'
    | 'ARRANGE_CANVAS'
    | 'SET_THEME'
    | 'UPDATE_BRAND_KIT'
    | 'SET_WORKSPACE'
    | 'SHOW_TOAST'
    | 'LOAD_SAMPLE_DATASET'
    | 'EXTRACT_DIMENSION'
    | 'CREATE_COMPUTED_COLUMN'
    | 'UNLOAD_TABLE'
    | 'GET_STAR_SCHEMA'
    | 'BUILD_STAR_SCHEMA'
    | 'REMOVE_RELATIONSHIP'
    | 'LIST_MEASURES'
    | 'CREATE_MEASURE'
    | 'DELETE_MEASURE'
    | 'GET_STATE';
  params?: Record<string, any>;
}

export interface BridgeMessageResponse {
  id: string;
  success: boolean;
  data?: any;
  error?: string;
}
