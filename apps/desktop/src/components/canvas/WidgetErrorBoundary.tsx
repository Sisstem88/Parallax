import { Component, ErrorInfo, ReactNode } from 'react';
import { AlertTriangle, RefreshCw, Sliders, Trash2, ChevronDown, ChevronUp } from 'lucide-react';
import { WidgetBounds } from './canvasTypes';
import { deriveWidgetErrorState, WidgetErrorState } from './errorBoundaryLogic';

interface Props {
  widget: WidgetBounds;
  onConfigure?: (id: string) => void;
  onRemove?: (id: string) => void;
  children: ReactNode;
}

export class WidgetErrorBoundary extends Component<Props, WidgetErrorState> {
  public state: WidgetErrorState = {
    hasError: false,
    error: null,
    showDetails: false,
  };

  public static getDerivedStateFromError(error: Error): WidgetErrorState {
    return deriveWidgetErrorState(error);
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error(`[WidgetErrorBoundary] Caught rendering error in widget "${this.props.widget.id}":`, error, errorInfo);
  }

  private handleRetry = () => {
    this.setState({ hasError: false, error: null });
  };

  public render() {
    if (this.state.hasError) {
      const { widget, onConfigure, onRemove } = this.props;
      const { error, showDetails } = this.state;

      return (
        <div className="w-full h-full flex flex-col justify-between p-3.5 rounded-xl bg-red-950/20 border border-red-500/30 text-[var(--plx-text)] font-mono select-none">
          {/* Header */}
          <div>
            <div className="flex items-center gap-2 text-red-400 font-semibold text-xs mb-1.5">
              <AlertTriangle className="w-4 h-4 shrink-0 animate-pulse text-red-400" />
              <span>Visualization Error</span>
            </div>
            <p className="text-[11px] text-[var(--plx-text-muted)] leading-relaxed break-words line-clamp-3">
              {error?.message || 'An unexpected rendering error occurred inside this card.'}
            </p>
          </div>

          {/* Collapsible Details */}
          {error?.stack && (
            <div className="my-2">
              <button
                onClick={() => this.setState((prev) => ({ showDetails: !prev.showDetails }))}
                className="flex items-center gap-1 text-[10px] text-[var(--plx-text-muted)] hover:text-[var(--plx-text)] transition-colors cursor-pointer"
              >
                <span>{showDetails ? 'Hide Technical Details' : 'Show Technical Details'}</span>
                {showDetails ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
              </button>
              {showDetails && (
                <pre className="mt-1.5 p-2 rounded bg-black/60 border border-red-500/20 text-[9px] text-red-300 max-h-24 overflow-auto whitespace-pre-wrap select-text">
                  {error.stack}
                </pre>
              )}
            </div>
          )}

          {/* Action Toolbar */}
          <div className="flex items-center justify-between gap-1.5 pt-2 border-t border-red-500/20 mt-auto">
            <div className="flex items-center gap-1.5">
              <button
                onClick={this.handleRetry}
                className="flex items-center gap-1 px-2.5 py-1 rounded bg-red-500/15 hover:bg-red-500/25 border border-red-500/30 text-red-300 text-[10px] font-semibold transition-colors cursor-pointer"
                title="Retry rendering widget"
              >
                <RefreshCw className="w-3 h-3" />
                <span>Retry</span>
              </button>

              {onConfigure && (
                <button
                  onClick={() => onConfigure(widget.id)}
                  className="flex items-center gap-1 px-2 py-1 rounded bg-[var(--plx-card)] hover:bg-[var(--plx-surface)] border border-[var(--plx-border)] text-[var(--plx-text)] text-[10px] transition-colors cursor-pointer"
                  title="Configure Chart Settings & Query"
                >
                  <Sliders className="w-3 h-3 text-[var(--prism-primary)]" />
                  <span>Configure</span>
                </button>
              )}
            </div>

            {onRemove && (
              <button
                onClick={() => onRemove(widget.id)}
                className="p-1 rounded text-red-400 hover:text-red-300 hover:bg-red-500/20 transition-colors cursor-pointer"
                title="Remove Broken Card"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
