import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  deriveWidgetErrorState,
  deriveAppErrorState,
} from '../src/components/canvas/errorBoundaryLogic.ts';

describe('React Error Boundaries (Widget & Application Level)', () => {
  it('WidgetErrorBoundary derives error state accurately on component crash', () => {
    const mockError = new Error('DuckDB WebAssembly out of memory simulated crash');
    const state = deriveWidgetErrorState(mockError);

    assert.equal(state.hasError, true);
    assert.equal(state.error?.message, 'DuckDB WebAssembly out of memory simulated crash');
    assert.equal(state.showDetails, false);
  });

  it('AppErrorBoundary derives full recovery state on unhandled top-level exception', () => {
    const mockTopError = new Error('Canvas render tree synchronization failure');
    const state = deriveAppErrorState(mockTopError);

    assert.equal(state.hasError, true);
    assert.equal(state.error?.message, 'Canvas render tree synchronization failure');
    assert.equal(state.showDetails, false);
    assert.equal(state.isExporting, false);
  });
});
