export interface WidgetErrorState {
  hasError: boolean;
  error: Error | null;
  showDetails: boolean;
}

export interface AppErrorState {
  hasError: boolean;
  error: Error | null;
  errorInfo: any | null;
  showDetails: boolean;
  isExporting: boolean;
}

export function deriveWidgetErrorState(error: Error): WidgetErrorState {
  return {
    hasError: true,
    error,
    showDetails: false,
  };
}

export function deriveAppErrorState(error: Error): AppErrorState {
  return {
    hasError: true,
    error,
    errorInfo: null,
    showDetails: false,
    isExporting: false,
  };
}
