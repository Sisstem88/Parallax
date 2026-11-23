import type { WidgetBounds } from '../components/canvas/canvasTypes.ts';

/**
 * Pure functions for Canvas Multi-Selection, Marquee Box Intersection,
 * Synchronized Group Movement, and Batch Operations.
 */

/**
 * Toggles or sets selection for a widget.
 * If isMulti is true, toggles the targetId in the currentSelectedIds array.
 * If isMulti is false, selects only targetId.
 */
export function toggleSelect(
  currentSelectedIds: string[],
  targetId: string,
  isMulti: boolean
): string[] {
  if (!isMulti) {
    return [targetId];
  }
  if (currentSelectedIds.includes(targetId)) {
    return currentSelectedIds.filter((id) => id !== targetId);
  }
  return [...currentSelectedIds, targetId];
}

/**
 * Determines whether a widget's bounding box intersects with a marquee selection box.
 */
export function isIntersecting(
  widget: { x: number; y: number; width: number; height: number },
  box: { startX: number; startY: number; endX: number; endY: number }
): boolean {
  const minX = Math.min(box.startX, box.endX);
  const maxX = Math.max(box.startX, box.endX);
  const minY = Math.min(box.startY, box.endY);
  const maxY = Math.max(box.startY, box.endY);

  const wMinX = widget.x;
  const wMaxX = widget.x + widget.width;
  const wMinY = widget.y;
  const wMaxY = widget.y + widget.height;

  // No overlap if one rectangle is strictly to the side of the other
  if (wMaxX < minX || wMinX > maxX || wMaxY < minY || wMinY > maxY) {
    return false;
  }
  return true;
}

/**
 * Calculates new coordinates for all widgets in a group given an anchor delta (dx, dy).
 * Preserves exact relative gutters, layout, and spacing.
 */
export function calculateGroupMove(
  startPositions: Record<string, { x: number; y: number }>,
  deltaX: number,
  deltaY: number
): Record<string, { x: number; y: number }> {
  const newPositions: Record<string, { x: number; y: number }> = {};
  for (const [id, pos] of Object.entries(startPositions)) {
    newPositions[id] = {
      x: Math.round(pos.x + deltaX),
      y: Math.round(pos.y + deltaY),
    };
  }
  return newPositions;
}

/**
 * Duplicates all widgets specified by selectedIds with a layout offset.
 * Returns the augmented widget list and the IDs of the newly cloned widgets.
 */
export function duplicateWidgets(
  widgets: WidgetBounds[],
  selectedIds: string[],
  offset = 40
): { updatedWidgets: WidgetBounds[]; newSelectedIds: string[] } {
  if (selectedIds.length === 0) {
    return { updatedWidgets: widgets, newSelectedIds: [] };
  }

  const selectedSet = new Set(selectedIds);
  const targetsToClone = widgets.filter((w) => selectedSet.has(w.id));
  const newSelectedIds: string[] = [];

  const clones: WidgetBounds[] = targetsToClone.map((w) => {
    const newId = `widget-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    newSelectedIds.push(newId);
    return {
      ...w,
      id: newId,
      title: `${w.title} (Copy)`,
      x: w.x + offset,
      y: w.y + offset,
      locked: false,
    };
  });

  return {
    updatedWidgets: [...widgets, ...clones],
    newSelectedIds,
  };
}

/**
 * Removes all widgets matching selectedIds.
 */
export function removeWidgets(
  widgets: WidgetBounds[],
  selectedIds: string[]
): { updatedWidgets: WidgetBounds[] } {
  if (selectedIds.length === 0) {
    return { updatedWidgets: widgets };
  }
  const removeSet = new Set(selectedIds);
  return {
    updatedWidgets: widgets.filter((w) => !removeSet.has(w.id)),
  };
}
