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
