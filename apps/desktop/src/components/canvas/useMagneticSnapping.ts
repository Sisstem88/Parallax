import { useCallback } from 'react';
import { WidgetBounds, SnapGuide, SnapResult } from './canvasTypes';

export interface UseMagneticSnappingOptions {
  snapThreshold?: number; // default 8px
  gutters?: number[];     // default [16, 24]
}

export function useMagneticSnapping(options: UseMagneticSnappingOptions = {}) {
  const snapThreshold = options.snapThreshold ?? 8;
  const standardGutters = options.gutters ?? [16, 24];

  const computeSnap = useCallback(
    (
      proposedX: number,
      proposedY: number,
      activeWidget: WidgetBounds,
      stationaryWidgets: WidgetBounds[],
      isAltPressed: boolean
    ): SnapResult => {
      // If Alt / Option is held, bypass all snapping for pixel-by-pixel micro placement
      if (isAltPressed || stationaryWidgets.length === 0) {
        return {
          snappedX: proposedX,
          snappedY: proposedY,
          guides: [],
        };
      }

      let snappedX = proposedX;
      let snappedY = proposedY;
      const guides: SnapGuide[] = [];

      const w = activeWidget.width;
      const h = activeWidget.height;

      // ----------------------------------------------------
      // VERTICAL SNAPPING (X AXIS)
      // ----------------------------------------------------
      let minDeltaX = snapThreshold + 1;
      let bestGuideX: SnapGuide | null = null;

      // Moving reference points
      const movingLeft = proposedX;
      const movingCenterX = proposedX + w / 2;
      const movingRight = proposedX + w;

      for (const s of stationaryWidgets) {
        const sLeft = s.x;
        const sCenter = s.x + s.width / 2;
        const sRight = s.x + s.width;

        // 1. Edge-to-Edge & Center alignments
        const xChecks: {
          movingVal: number;
          stationaryVal: number;
          calcSnappedX: number;
          type: 'edge' | 'center';
        }[] = [
          // Left edge aligns
          { movingVal: movingLeft, stationaryVal: sLeft, calcSnappedX: sLeft, type: 'edge' },
          { movingVal: movingLeft, stationaryVal: sCenter, calcSnappedX: sCenter, type: 'center' },
          { movingVal: movingLeft, stationaryVal: sRight, calcSnappedX: sRight, type: 'edge' },

          // Center aligns
          { movingVal: movingCenterX, stationaryVal: sLeft, calcSnappedX: sLeft - w / 2, type: 'edge' },
          { movingVal: movingCenterX, stationaryVal: sCenter, calcSnappedX: sCenter - w / 2, type: 'center' },
          { movingVal: movingCenterX, stationaryVal: sRight, calcSnappedX: sRight - w / 2, type: 'edge' },

          // Right edge aligns
          { movingVal: movingRight, stationaryVal: sLeft, calcSnappedX: sLeft - w, type: 'edge' },
          { movingVal: movingRight, stationaryVal: sCenter, calcSnappedX: sCenter - w, type: 'center' },
          { movingVal: movingRight, stationaryVal: sRight, calcSnappedX: sRight - w, type: 'edge' },
        ];

        for (const check of xChecks) {
          const delta = Math.abs(check.movingVal - check.stationaryVal);
          if (delta <= snapThreshold && delta < minDeltaX) {
            minDeltaX = delta;
            snappedX = check.calcSnappedX;
            bestGuideX = {
              id: `v-${s.id}-${check.stationaryVal}`,
              orientation: 'vertical',
              position: check.stationaryVal,
              type: check.type,
            };
          }
        }

        // 2. Standard Gutter alignments (e.g. 16px or 24px)
        for (const g of standardGutters) {
          // Snap right of stationary widget with gutter
          const targetXRight = sRight + g;
          const deltaRight = Math.abs(movingLeft - targetXRight);
          if (deltaRight <= snapThreshold && deltaRight < minDeltaX) {
            minDeltaX = deltaRight;
            snappedX = targetXRight;
            bestGuideX = {
              id: `v-gutter-${s.id}-${targetXRight}`,
              orientation: 'vertical',
              position: targetXRight,
              type: 'gutter',
              label: `${g}px`,
              gapStart: sRight,
              gapEnd: targetXRight,
            };
          }

          // Snap left of stationary widget with gutter
          const targetXLeft = sLeft - g - w;
          const deltaLeft = Math.abs(movingRight - (sLeft - g));
          if (deltaLeft <= snapThreshold && deltaLeft < minDeltaX) {
            minDeltaX = deltaLeft;
            snappedX = targetXLeft;
            bestGuideX = {
              id: `v-gutter-${s.id}-${targetXLeft}`,
              orientation: 'vertical',
              position: sLeft - g,
              type: 'gutter',
              label: `${g}px`,
              gapStart: sLeft - g,
              gapEnd: sLeft,
            };
          }
        }
      }

      // 3. Equidistant Gutter Snapping between two stationary widgets
      if (stationaryWidgets.length >= 2) {
        for (let i = 0; i < stationaryWidgets.length; i++) {
          for (let j = 0; j < stationaryWidgets.length; j++) {
            if (i === j) continue;
            const leftWidget = stationaryWidgets[i];
            const rightWidget = stationaryWidgets[j];

            if (leftWidget.x + leftWidget.width < rightWidget.x) {
              const availableSpace = rightWidget.x - (leftWidget.x + leftWidget.width);
              if (availableSpace > w) {
                const equalGutter = (availableSpace - w) / 2;
                const targetX = leftWidget.x + leftWidget.width + equalGutter;
                const delta = Math.abs(proposedX - targetX);
                if (delta <= snapThreshold && delta < minDeltaX) {
                  minDeltaX = delta;
                  snappedX = targetX;
                  bestGuideX = {
                    id: `v-equidistant-${leftWidget.id}-${rightWidget.id}`,
                    orientation: 'vertical',
                    position: targetX,
                    type: 'gutter',
                    label: `${Math.round(equalGutter)}px`,
                  };
                }
              }
            }
          }
        }
      }

      if (bestGuideX) {
        guides.push(bestGuideX);
      }

      // ----------------------------------------------------
      // HORIZONTAL SNAPPING (Y AXIS)
      // ----------------------------------------------------
      let minDeltaY = snapThreshold + 1;
      let bestGuideY: SnapGuide | null = null;

      const movingTop = proposedY;
      const movingCenterY = proposedY + h / 2;
      const movingBottom = proposedY + h;

      for (const s of stationaryWidgets) {
        const sTop = s.y;
        const sCenter = s.y + s.height / 2;
        const sBottom = s.y + s.height;

        const yChecks: {
          movingVal: number;
          stationaryVal: number;
          calcSnappedY: number;
          type: 'edge' | 'center';
        }[] = [
          // Top edge aligns
          { movingVal: movingTop, stationaryVal: sTop, calcSnappedY: sTop, type: 'edge' },
          { movingVal: movingTop, stationaryVal: sCenter, calcSnappedY: sCenter, type: 'center' },
          { movingVal: movingTop, stationaryVal: sBottom, calcSnappedY: sBottom, type: 'edge' },

          // Center aligns
          { movingVal: movingCenterY, stationaryVal: sTop, calcSnappedY: sTop - h / 2, type: 'edge' },
          { movingVal: movingCenterY, stationaryVal: sCenter, calcSnappedY: sCenter - h / 2, type: 'center' },
          { movingVal: movingCenterY, stationaryVal: sBottom, calcSnappedY: sBottom - h / 2, type: 'edge' },

          // Bottom edge aligns
          { movingVal: movingBottom, stationaryVal: sTop, calcSnappedY: sTop - h, type: 'edge' },
          { movingVal: movingBottom, stationaryVal: sCenter, calcSnappedY: sCenter - h, type: 'center' },
          { movingVal: movingBottom, stationaryVal: sBottom, calcSnappedY: sBottom - h, type: 'edge' },
        ];

        for (const check of yChecks) {
          const delta = Math.abs(check.movingVal - check.stationaryVal);
          if (delta <= snapThreshold && delta < minDeltaY) {
            minDeltaY = delta;
            snappedY = check.calcSnappedY;
            bestGuideY = {
              id: `h-${s.id}-${check.stationaryVal}`,
              orientation: 'horizontal',
              position: check.stationaryVal,
              type: check.type,
            };
          }
        }

        // Standard Gutter alignments (16px, 24px)
        for (const g of standardGutters) {
          // Snap below stationary widget
          const targetYBelow = sBottom + g;
          const deltaBelow = Math.abs(movingTop - targetYBelow);
          if (deltaBelow <= snapThreshold && deltaBelow < minDeltaY) {
            minDeltaY = deltaBelow;
            snappedY = targetYBelow;
            bestGuideY = {
              id: `h-gutter-${s.id}-${targetYBelow}`,
              orientation: 'horizontal',
              position: targetYBelow,
              type: 'gutter',
              label: `${g}px`,
              gapStart: sBottom,
              gapEnd: targetYBelow,
            };
          }

          // Snap above stationary widget
          const targetYAbove = sTop - g - h;
          const deltaAbove = Math.abs(movingBottom - (sTop - g));
          if (deltaAbove <= snapThreshold && deltaAbove < minDeltaY) {
            minDeltaY = deltaAbove;
            snappedY = targetYAbove;
            bestGuideY = {
              id: `h-gutter-${s.id}-${targetYAbove}`,
              orientation: 'horizontal',
              position: sTop - g,
              type: 'gutter',
              label: `${g}px`,
              gapStart: sTop - g,
              gapEnd: sTop,
            };
          }
        }
      }

      // Equidistant Gutter Snapping vertically
      if (stationaryWidgets.length >= 2) {
        for (let i = 0; i < stationaryWidgets.length; i++) {
          for (let j = 0; j < stationaryWidgets.length; j++) {
            if (i === j) continue;
            const topWidget = stationaryWidgets[i];
            const bottomWidget = stationaryWidgets[j];

            if (topWidget.y + topWidget.height < bottomWidget.y) {
              const availableSpace = bottomWidget.y - (topWidget.y + topWidget.height);
              if (availableSpace > h) {
                const equalGutter = (availableSpace - h) / 2;
                const targetY = topWidget.y + topWidget.height + equalGutter;
                const delta = Math.abs(proposedY - targetY);
                if (delta <= snapThreshold && delta < minDeltaY) {
                  minDeltaY = delta;
                  snappedY = targetY;
                  bestGuideY = {
                    id: `h-equidistant-${topWidget.id}-${bottomWidget.id}`,
                    orientation: 'horizontal',
                    position: targetY,
                    type: 'gutter',
                    label: `${Math.round(equalGutter)}px`,
                  };
                }
              }
            }
          }
        }
      }

      if (bestGuideY) {
        guides.push(bestGuideY);
      }

      return {
        snappedX,
        snappedY,
        guides,
      };
    },
    [snapThreshold, standardGutters]
  );

  return { computeSnap };
}
