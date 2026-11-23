import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  toggleSelect,
  isIntersecting,
  calculateGroupMove,
  duplicateWidgets,
  removeWidgets,
} from '../src/store/canvasSelectionLogic.ts';
import type { WidgetBounds } from '../src/components/canvas/canvasTypes.ts';

describe('Canvas Multi-Select & Group Manipulation Logic', () => {
  const sampleWidgets: WidgetBounds[] = [
    {
      id: 'w1',
      title: 'Card 1',
      x: 100,
      y: 100,
      width: 200,
      height: 150,
    },
    {
      id: 'w2',
      title: 'Card 2',
      x: 350,
      y: 100,
      width: 200,
      height: 150,
    },
    {
      id: 'w3',
      title: 'Card 3',
      x: 100,
      y: 300,
      width: 200,
      height: 150,
    },
  ];

  describe('toggleSelect', () => {
    it('sets single selection when isMulti is false', () => {
      const selected = toggleSelect(['w1', 'w2'], 'w3', false);
      assert.deepEqual(selected, ['w3']);
    });

    it('adds item to selection when isMulti is true and item is not in list', () => {
      const selected = toggleSelect(['w1'], 'w2', true);
      assert.deepEqual(selected, ['w1', 'w2']);
    });

    it('removes item from selection when isMulti is true and item is already selected', () => {
      const selected = toggleSelect(['w1', 'w2', 'w3'], 'w2', true);
      assert.deepEqual(selected, ['w1', 'w3']);
    });
  });

  describe('isIntersecting (Marquee Box Collision)', () => {
    it('detects intersection when marquee covers widget', () => {
      const box = { startX: 50, startY: 50, endX: 320, endY: 280 };
      const hits = sampleWidgets.filter((w) => isIntersecting(w, box));
      assert.equal(hits.length, 1);
      assert.equal(hits[0].id, 'w1');
    });

    it('works with inverted marquee dragging (bottom-right to top-left)', () => {
      const box = { startX: 600, startY: 500, endX: 50, endY: 50 };
      const hits = sampleWidgets.filter((w) => isIntersecting(w, box));
      assert.equal(hits.length, 3);
    });

    it('returns false when marquee does not touch widget', () => {
      const box = { startX: 0, startY: 0, endX: 50, endY: 50 };
      const hits = sampleWidgets.filter((w) => isIntersecting(w, box));
      assert.equal(hits.length, 0);
    });

    it('detects partial edge overlaps', () => {
      // Box just touches right edge of w1 (x: 100..300)
      const box = { startX: 290, startY: 120, endX: 400, endY: 200 };
      const hits = sampleWidgets.filter((w) => isIntersecting(w, box));
      // Touches both w1 (up to x=300) and w2 (starts at x=350)
      assert.equal(hits.some((w) => w.id === 'w1'), true);
      assert.equal(hits.some((w) => w.id === 'w2'), true);
    });
  });

  describe('calculateGroupMove', () => {
    it('shifts all selected widgets by deltaX, deltaY preserving relative layout', () => {
      const startPositions = {
        w1: { x: 100, y: 100 },
        w2: { x: 350, y: 100 },
      };
      const deltaX = 45;
      const deltaY = -20;

      const newPositions = calculateGroupMove(startPositions, deltaX, deltaY);
      assert.deepEqual(newPositions, {
        w1: { x: 145, y: 80 },
        w2: { x: 395, y: 80 },
      });

      // Relative distance between w1 and w2 remains exactly 250px
      assert.equal(newPositions.w2.x - newPositions.w1.x, 250);
    });
  });

  describe('duplicateWidgets', () => {
    it('duplicates only the selected widgets with layout offset', () => {
      const { updatedWidgets, newSelectedIds } = duplicateWidgets(sampleWidgets, ['w1', 'w3'], 50);

      assert.equal(updatedWidgets.length, 5); // 3 original + 2 clones
      assert.equal(newSelectedIds.length, 2);

      const clone1 = updatedWidgets.find((w) => w.id === newSelectedIds[0]);
      const clone2 = updatedWidgets.find((w) => w.id === newSelectedIds[1]);

      assert.ok(clone1);
      assert.ok(clone2);
      assert.equal(clone1.x, 150);
      assert.equal(clone1.y, 150);
      assert.equal(clone1.title, 'Card 1 (Copy)');
      assert.equal(clone2.x, 150);
      assert.equal(clone2.y, 350);
      assert.equal(clone2.title, 'Card 3 (Copy)');
    });

    it('returns original widgets untouched if selectedIds is empty', () => {
      const { updatedWidgets, newSelectedIds } = duplicateWidgets(sampleWidgets, []);
      assert.equal(updatedWidgets.length, 3);
      assert.equal(newSelectedIds.length, 0);
    });
  });

  describe('removeWidgets', () => {
    it('removes selected widgets from list', () => {
      const { updatedWidgets } = removeWidgets(sampleWidgets, ['w1', 'w2']);
      assert.equal(updatedWidgets.length, 1);
      assert.equal(updatedWidgets[0].id, 'w3');
    });

    it('returns all widgets if selectedIds is empty', () => {
      const { updatedWidgets } = removeWidgets(sampleWidgets, []);
      assert.equal(updatedWidgets.length, 3);
    });
  });
});
