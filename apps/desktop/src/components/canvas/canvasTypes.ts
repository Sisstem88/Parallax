export type ChartType =
  | 'bar'
  | 'line'
  | 'area'
  | 'donut'
  | 'kpi'
  | 'table'
  | 'radar'
  | 'slicer_date'
  | 'slicer_category'
  | 'pivot_matrix'
  | 'slider_parameter'
  | 'annotation_text'
  | 'annotation_callout'
  | 'annotation_divider';
export type DateTruncInterval = 'YEAR' | 'QUARTER' | 'MONTH' | 'WEEK' | 'DAY';

export interface BrandKitConfig {
  logoBase64?: string;          // Offline base64 data URI (PNG/SVG/WebP)
  logoFileName?: string;
  clientName?: string;          // e.g. "Acme Corp"
  reportTitle?: string;         // e.g. "Executive Analytics & Operations Dossier"
  reportSubtitle?: string;      // e.g. "Board of Directors • Confidential"
  primaryColor?: string;        // e.g. "#38bdf8"
  accentColor?: string;         // e.g. "#818cf8"
  backgroundStyle?: 'midnight' | 'dark' | 'light' | 'custom';
  customBgColor?: string;
  cardBgColor?: string;
  cardBorderColor?: string;
  footerDisclaimer?: string;    // e.g. "Confidential & Proprietary • Prepared for Acme Corp"
  showParallaxBadge?: boolean;  // default true
}

export interface WidgetConfig {
  chartType: ChartType;
  table: string;
  dimensionField?: string;
  dateTrunc?: DateTruncInterval;
  metricField?: string;
  aggregation?: 'SUM' | 'AVG' | 'COUNT' | 'MIN' | 'MAX' | 'COUNT_DISTINCT';
  secondaryMetricField?: string;
  secondaryAggregation?: 'SUM' | 'AVG' | 'COUNT';
  limit?: number;
  sortBy?: 'dimension' | 'metric';
  sortDirection?: 'ASC' | 'DESC';
  format?: 'number' | 'currency' | 'percentage' | 'duration';
  prefix?: string;
  suffix?: string;
  colorScheme?: string;

  // Pivot Table / Hierarchical Matrix visual fields
  rowFields?: string[];         // Hierarchical row groups (e.g. ['product_category', 'product_name'])
  columnPivotField?: string;    // Transposed column pivot (e.g. 'customer_segment')
  showSubtotals?: boolean;      // Toggle row group subtotals (default: true)
  showGrandTotals?: boolean;    // Toggle grand total row & column (default: true)
  showHeatmap?: boolean;        // Toggle cell heatmap glow (default: true)

  // Interactive Parameter Slider fields (What-If Scenario Simulation)
  paramName?: string;           // Variable name, e.g. "velocity_multiplier" or "growth_rate"
  paramMin?: number;            // Minimum slider bounds (default: 0)
  paramMax?: number;            // Maximum slider bounds (default: 2 or 100)
  paramStep?: number;           // Step increment (default: 0.05 or 1)
  paramDefault?: number;        // Default reset value (default: 1.0)
  paramUnit?: string;           // Display suffix/prefix e.g. "x", "%", "$"

  // Editorial & Annotation fields (Studio Deliverable Designer)
  textContent?: string;
  calloutType?: 'info' | 'warning' | 'success' | 'note';
  dividerTitle?: string;
  dividerSubtitle?: string;
  fontSize?: 'sm' | 'base' | 'lg' | 'xl';
  textAlignment?: 'left' | 'center' | 'right';
}

export interface WidgetBounds {
  id: string;
  title: string;
  x: number;
  y: number;
  width: number;
  height: number;
  locked?: boolean;
  badge?: string;
  badgeColor?: string;
  measureId?: string;
  config?: WidgetConfig;
}

export interface CanvasPage {
  id: string;
  title: string;
  widgets: WidgetBounds[];
  pan: { x: number; y: number };
  zoom: number;
}

export type SnapOrientation = 'vertical' | 'horizontal';

export interface SnapGuide {
  id: string;
  orientation: SnapOrientation;
  position: number; // x for vertical, y for horizontal in canvas space
  start?: number;   // coordinate span start
  end?: number;     // coordinate span end
  type?: 'edge' | 'center' | 'gutter';
  label?: string;   // e.g., "16px"
  gapStart?: number;
  gapEnd?: number;
}

export interface SnapResult {
  snappedX: number;
  snappedY: number;
  guides: SnapGuide[];
}
