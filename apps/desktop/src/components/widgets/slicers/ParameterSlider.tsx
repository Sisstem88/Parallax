import React, { useCallback, useMemo } from 'react';
import { Sliders, RotateCcw, Zap } from 'lucide-react';
import { WidgetBounds } from '../../canvas/canvasTypes';
import { useFilterStore } from '../../../store/filterStore';

interface ParameterSliderProps {
  widget: WidgetBounds;
  onOpenConfig?: () => void;
}

export const ParameterSlider: React.FC<ParameterSliderProps> = ({ widget }) => {
  const { config } = widget;
  const { parameters, setParameter, resetParameter } = useFilterStore();

  const paramName = config?.paramName || widget.id.replace(/[^a-zA-Z0-9_]/g, '_') || 'multiplier';
  const min = config?.paramMin ?? 0;
  const max = config?.paramMax ?? 2.0;
  const step = config?.paramStep ?? 0.05;
  const defaultVal = config?.paramDefault ?? 1.0;
  const unit = config?.paramUnit || 'x';

  // Read current value from store or fallback to default
  const currentValue = parameters[paramName] !== undefined ? parameters[paramName] : defaultVal;

  const handleSliderChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const val = parseFloat(e.target.value);
      setParameter(paramName, val);
    },
    [paramName, setParameter]
  );

  const handleReset = useCallback(() => {
    resetParameter(paramName, defaultVal);
  }, [paramName, defaultVal, resetParameter]);

  // Percentage position of the thumb along the track for gradient fill
  const progressPercent = useMemo(() => {
    const range = max - min;
    if (range <= 0) return 0;
    return Math.max(0, Math.min(100, ((currentValue - min) / range) * 100));
  }, [currentValue, min, max]);

  const displayFormatted = useMemo(() => {
    if (unit === '%') {
      return `${Math.round(currentValue * 100)}%`;
    }
    if (unit === '$') {
      return `$${currentValue.toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`;
    }
    // Default multiplier e.g. "1.25x"
    return `${Number(currentValue).toFixed(step < 0.1 ? 2 : 1)}${unit}`;
  }, [currentValue, unit, step]);

  return (
    <div className="w-full h-full flex flex-col justify-between p-3.5 bg-[var(--plx-card)] border border-[var(--plx-border)] rounded-xl select-none group hover:border-[var(--plx-border-hover)] transition-all">
      {/* Top Header */}
      <div className="flex items-center justify-between pb-2 border-b border-[var(--plx-border)]/50">
        <div className="flex items-center gap-1.5 min-w-0">
          <div className="p-1 rounded bg-[var(--prism-primary)]/10 text-[var(--prism-primary)]">
            <Sliders className="w-3.5 h-3.5" />
          </div>
          <span className="text-xs font-semibold text-[var(--plx-text)] truncate font-mono">
            {widget.title || paramName}
          </span>
          <span className="text-[9px] px-1.5 py-0.2 rounded bg-[var(--plx-surface)] border border-[var(--plx-border)] text-[var(--prism-secondary)] font-mono">
            {`{{${paramName}}}`}
          </span>
        </div>

        {currentValue !== defaultVal && (
          <button
            type="button"
            onClick={handleReset}
            className="flex items-center gap-1 text-[10px] text-[var(--prism-warning)] hover:text-[var(--plx-text)] hover:bg-[var(--prism-warning)]/10 px-1.5 py-0.5 rounded transition-colors"
            title="Reset to default"
          >
            <RotateCcw className="w-2.5 h-2.5" />
            <span>Reset</span>
          </button>
        )}
      </div>

      {/* Value Display Hero */}
      <div className="my-auto py-2 text-center">
        <div className="text-2xl font-bold font-mono tracking-tight text-[var(--prism-primary)] drop-shadow-[0_0_12px_rgba(56,189,248,0.25)]">
          {displayFormatted}
        </div>
        <div className="text-[10px] text-[var(--plx-text-muted)] flex items-center justify-center gap-1 mt-0.5">
          <Zap className="w-2.5 h-2.5 text-[var(--prism-warning)]" />
          <span>60 FPS Live Query Multiplier</span>
        </div>
      </div>

      {/* Slider Controls */}
      <div className="space-y-1.5">
        <div className="relative flex items-center">
          <input
            type="range"
            min={min}
            max={max}
            step={step}
            value={currentValue}
            onChange={handleSliderChange}
            className="w-full h-2 rounded-lg appearance-none cursor-pointer bg-[var(--plx-surface)] outline-none border border-[var(--plx-border)] accent-[var(--prism-primary)] focus:border-[var(--prism-primary)] transition-all"
            style={{
              background: `linear-gradient(to right, var(--prism-primary) 0%, var(--prism-secondary) ${progressPercent}%, var(--plx-surface) ${progressPercent}%, var(--plx-surface) 100%)`,
            }}
          />
        </div>

        {/* Min / Max Labels & Quick Presets */}
        <div className="flex items-center justify-between text-[10px] text-[var(--plx-text-muted)] font-mono px-0.5">
          <span>{min}{unit}</span>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setParameter(paramName, defaultVal)}
              className={`px-1.5 py-0.2 rounded border text-[9px] transition-colors ${
                currentValue === defaultVal
                  ? 'bg-[var(--prism-primary)]/20 border-[var(--prism-primary)] text-[var(--prism-primary)] font-bold'
                  : 'bg-[var(--plx-surface)] border-[var(--plx-border)] hover:text-[var(--plx-text)]'
              }`}
            >
              Default ({defaultVal}{unit})
            </button>
          </div>
          <span>{max}{unit}</span>
        </div>
      </div>
    </div>
  );
};
