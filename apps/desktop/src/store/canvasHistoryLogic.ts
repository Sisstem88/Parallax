export interface HistoryStack<T> {
  past: T[];
  future: T[];
  maxHistory: number;
}

export function createHistoryStack<T>(maxHistory = 40): HistoryStack<T> {
  return {
    past: [],
    future: [],
    maxHistory,
  };
}

export function pushHistorySnapshot<T>(
  stack: HistoryStack<T>,
  currentState: T
): boolean {
  if (currentState === undefined || currentState === null) return false;
  const clone = JSON.parse(JSON.stringify(currentState));
  const last = stack.past[stack.past.length - 1];
  if (!last || JSON.stringify(last) !== JSON.stringify(clone)) {
    stack.past.push(clone);
    if (stack.past.length > stack.maxHistory) {
      stack.past.shift();
    }
    stack.future = [];
    return true;
  }
  return false;
}

export function undoHistory<T>(
  stack: HistoryStack<T>,
  currentState: T
): { newState: T; canUndo: boolean; canRedo: boolean } | null {
  if (stack.past.length === 0) return null;
  const previous = stack.past.pop();
  if (!previous) return null;

  stack.future.push(JSON.parse(JSON.stringify(currentState)));
  return {
    newState: previous,
    canUndo: stack.past.length > 0,
    canRedo: true,
  };
}

export function redoHistory<T>(
  stack: HistoryStack<T>,
  currentState: T
): { newState: T; canUndo: boolean; canRedo: boolean } | null {
  if (stack.future.length === 0) return null;
  const next = stack.future.pop();
  if (!next) return null;

  stack.past.push(JSON.parse(JSON.stringify(currentState)));
  return {
    newState: next,
    canUndo: true,
    canRedo: stack.future.length > 0,
  };
}
