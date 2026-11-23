import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  createHistoryStack,
  pushHistorySnapshot,
  undoHistory,
  redoHistory,
} from '../src/store/canvasHistoryLogic.ts';
import type { WidgetBounds } from '../src/components/canvas/canvasTypes.ts';

describe('Canvas Undo / Redo History Stack', () => {
  const initialWidgets: WidgetBounds[] = [
    {
      id: 'kpi_1',
      title: 'Initial KPI',
      x: 60,
      y: 60,
      width: 380,
      height: 230,
    },
  ];

  it('initializes empty history stack with canUndo=false and canRedo=false', () => {
    const stack = createHistoryStack<WidgetBounds[]>(40);
    assert.equal(stack.past.length, 0);
    assert.equal(stack.future.length, 0);

    const undoRes = undoHistory(stack, initialWidgets);
    assert.equal(undoRes, null);

    const redoRes = redoHistory(stack, initialWidgets);
    assert.equal(redoRes, null);
  });

  it('records snapshots and ignores duplicate consecutive states', () => {
    const stack = createHistoryStack<WidgetBounds[]>(40);

    // Push initial snapshot
    const p1 = pushHistorySnapshot(stack, initialWidgets);
    assert.equal(p1, true);
    assert.equal(stack.past.length, 1);

    // Push identical state -> should be ignored (no redundant history)
    const p2 = pushHistorySnapshot(stack, initialWidgets);
    assert.equal(p2, false);
    assert.equal(stack.past.length, 1);
  });

  it('executes multi-step undo and redo cleanly', () => {
    const stack = createHistoryStack<WidgetBounds[]>(40);

    let currentWidgets = [...initialWidgets];

    // Action 1: Add a second widget
    pushHistorySnapshot(stack, currentWidgets);
    const addedWidgets: WidgetBounds[] = [
      ...currentWidgets,
      {
        id: 'bar_2',
        title: 'Throughput',
        x: 480,
        y: 60,
        width: 520,
        height: 290,
      },
    ];
    currentWidgets = addedWidgets;

    // Action 2: Move the second widget
    pushHistorySnapshot(stack, currentWidgets);
    const movedWidgets = currentWidgets.map((w) =>
      w.id === 'bar_2' ? { ...w, x: 500, y: 100 } : w
    );
    currentWidgets = movedWidgets;

    // Stack should now have 2 snapshots in past
    assert.equal(stack.past.length, 2);

    // Undo 1: Reverts move
    const undo1 = undoHistory(stack, currentWidgets);
    assert.ok(undo1);
    assert.equal(undo1.newState.length, 2);
    assert.equal(undo1.newState.find((w) => w.id === 'bar_2')?.x, 480);
    assert.equal(undo1.canUndo, true);
    assert.equal(undo1.canRedo, true);
    currentWidgets = undo1.newState;

    // Undo 2: Reverts addition (back to 1 widget)
    const undo2 = undoHistory(stack, currentWidgets);
    assert.ok(undo2);
    assert.equal(undo2.newState.length, 1);
    assert.equal(undo2.newState[0].id, 'kpi_1');
    assert.equal(undo2.canUndo, false);
    assert.equal(undo2.canRedo, true);
    currentWidgets = undo2.newState;

    // Undo 3: Already at beginning -> returns null
    const undo3 = undoHistory(stack, currentWidgets);
    assert.equal(undo3, null);

    // Redo 1: Re-applies addition (back to 2 widgets)
    const redo1 = redoHistory(stack, currentWidgets);
    assert.ok(redo1);
    assert.equal(redo1.newState.length, 2);
    assert.equal(redo1.canUndo, true);
    assert.equal(redo1.canRedo, true);
    currentWidgets = redo1.newState;

    // Redo 2: Re-applies move (x: 500)
    const redo2 = redoHistory(stack, currentWidgets);
    assert.ok(redo2);
    assert.equal(redo2.newState.length, 2);
    assert.equal(redo2.newState.find((w) => w.id === 'bar_2')?.x, 500);
    assert.equal(redo2.canUndo, true);
    assert.equal(redo2.canRedo, false);
    currentWidgets = redo2.newState;
  });

  it('clears future stack when a new mutation is made after an undo (forking history)', () => {
    const stack = createHistoryStack<WidgetBounds[]>(40);

    // State A
    pushHistorySnapshot(stack, initialWidgets);
    // State B
    const stateB = [{ ...initialWidgets[0], title: 'State B' }];
    // Undo back to State A
    const undoRes = undoHistory(stack, stateB);
    assert.ok(undoRes);
    assert.equal(stack.future.length, 1);

    // Make new modification (State C)
    const stateC = [{ ...initialWidgets[0], title: 'State C' }];
    pushHistorySnapshot(stack, undoRes.newState);

    // Future stack must be invalidated
    assert.equal(stack.future.length, 0);
  });

  it('respects maxHistory buffer capacity without memory leaks', () => {
    const stack = createHistoryStack<number>(5);

    for (let i = 0; i < 10; i++) {
      pushHistorySnapshot(stack, i);
    }

    assert.equal(stack.past.length, 5);
    // The oldest states 0..4 should have been shifted out
    assert.deepEqual(stack.past, [5, 6, 7, 8, 9]);
  });
});
