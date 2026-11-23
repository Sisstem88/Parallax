import { Component, ErrorInfo, ReactNode } from 'react';
import { AlertOctagon, RotateCcw, Download, RefreshCw, ChevronDown, ChevronUp } from 'lucide-react';
import { exportProjectToFile } from '../services/projectService';
import { deriveAppErrorState, AppErrorState } from './canvas/errorBoundaryLogic';

interface Props {
  children: ReactNode;
}

export class AppErrorBoundary extends Component<Props, AppErrorState> {
  public state: AppErrorState = {
    hasError: false,
    error: null,
    errorInfo: null,
    showDetails: false,
    isExporting: false,
  };

  public static getDerivedStateFromError(error: Error): AppErrorState {
    return deriveAppErrorState(error);
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('[AppErrorBoundary] Unhandled top-level error:', error, errorInfo);
    this.setState({ errorInfo });
  }

  private handleReload = () => {
    window.location.reload();
  };

  private handleResetDefaults = () => {
    if (window.confirm('Reset workspace to clean defaults? Current local layout cache will be refreshed.')) {
      localStorage.removeItem('parallax_canvas_widgets_v3');
      localStorage.removeItem('parallax_canvas_pages_v1');
      localStorage.removeItem('parallax_canvas_active_page_v1');
      window.location.reload();
    }
  };

  private handleEmergencyBackup = async () => {
    this.setState({ isExporting: true });
    try {
      await exportProjectToFile('Parallax_Emergency_Recovery_Backup');
    } catch (err) {
      console.error('Failed to create emergency backup:', err);
    } finally {
      this.setState({ isExporting: false });
    }
  };

  public render() {
    if (this.state.hasError) {
      const { error, showDetails, isExporting } = this.state;

      return (
        <div className="w-screen h-screen flex flex-col items-center justify-center bg-[var(--plx-bg,#0b0f19)] text-[var(--plx-text,#f3f4f6)] p-6 font-display select-none">
          <div className="w-full max-w-xl p-8 rounded-2xl border border-red-500/30 bg-[var(--plx-surface,#111827)]/90 backdrop-blur-xl shadow-2xl flex flex-col items-center text-center animate-in fade-in zoom-in-95 duration-200">
            {/* Pulsing Warning Shield */}
            <div className="w-16 h-16 rounded-2xl bg-red-500/15 border border-red-500/30 flex items-center justify-center text-red-400 mb-5 shadow-lg">
              <AlertOctagon className="w-8 h-8 animate-pulse text-red-400" />
            </div>

            <h1 className="text-xl font-bold tracking-wide mb-2">
              Workspace Recovery Mode
            </h1>
            <p className="text-xs text-[var(--plx-text-muted,#9ca3af)] leading-relaxed mb-6 max-w-md font-mono">
              Parallax encountered an unexpected runtime error. Your underlying DuckDB tables and saved models remain intact.
            </p>

            {/* Error Message Box */}
            <div className="w-full text-left p-3.5 rounded-xl bg-red-950/30 border border-red-500/20 text-xs font-mono text-red-300 mb-6">
              <div className="font-semibold text-red-400 mb-1">Error:</div>
              <div className="break-words line-clamp-3">
                {error?.message || 'Unknown runtime error occurred.'}
              </div>

              {error?.stack && (
                <div className="mt-2 pt-2 border-t border-red-500/20">
                  <button
                    onClick={() => this.setState((prev) => ({ showDetails: !prev.showDetails }))}
                    className="flex items-center gap-1 text-[10px] text-red-400 hover:text-red-300 transition-colors cursor-pointer"
                  >
                    <span>{showDetails ? 'Hide Stack Trace' : 'View Full Stack Trace'}</span>
                    {showDetails ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                  </button>
                  {showDetails && (
                    <pre className="mt-2 p-2 rounded bg-black/70 border border-red-500/20 text-[9px] text-red-200 max-h-36 overflow-auto whitespace-pre-wrap select-text">
                      {error.stack}
                    </pre>
                  )}
                </div>
              )}
            </div>

            {/* Recovery Action Buttons */}
            <div className="flex flex-col sm:flex-row items-center gap-2.5 w-full">
              <button
                onClick={this.handleReload}
                className="w-full sm:flex-1 py-2 px-4 rounded-xl bg-[var(--prism-primary,#38bdf8)] hover:opacity-90 text-[var(--plx-bg,#0b0f19)] font-semibold text-xs flex items-center justify-center gap-2 shadow-md transition-all cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Reload Application</span>
              </button>

              <button
                onClick={this.handleEmergencyBackup}
                disabled={isExporting}
                className="w-full sm:flex-1 py-2 px-4 rounded-xl bg-[var(--plx-card,#1f2937)] hover:bg-[var(--plx-surface,#111827)] border border-[var(--plx-border,#374151)] text-xs font-semibold flex items-center justify-center gap-2 transition-all cursor-pointer"
              >
                <Download className="w-3.5 h-3.5 text-[var(--prism-secondary,#818cf8)]" />
                <span>{isExporting ? 'Exporting...' : 'Emergency Backup (.plx)'}</span>
              </button>
            </div>

            <button
              onClick={this.handleResetDefaults}
              className="mt-4 text-[10px] font-mono text-[var(--plx-text-muted,#9ca3af)] hover:text-red-400 flex items-center gap-1 transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Reset Canvas to Safe Defaults</span>
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
