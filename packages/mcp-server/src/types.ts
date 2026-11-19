export interface TableColumnSummary {
  name: string;
  type: string;
}

export interface TableSummary {
  name: string;
  rowCount?: number;
  columns: TableColumnSummary[];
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
    | 'SET_WORKSPACE'
    | 'SHOW_TOAST'
    | 'GET_STATE';
  params?: Record<string, any>;
}

export interface BridgeMessageResponse {
  id: string;
  success: boolean;
  data?: any;
  error?: string;
}
