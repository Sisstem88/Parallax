import React, { useState } from 'react';
import {
  Info,
  AlertTriangle,
  CheckCircle2,
  Sparkles,
  Edit2,
  Check,
  Sliders,
} from 'lucide-react';
import type { WidgetBounds } from '../../canvas/canvasTypes';
import { useCanvasStore } from '../../../store/canvasStore';
import { RichTextEditor, RichTextRenderer } from './RichTextEditor';

interface StudioCalloutWidgetProps {
  widget: WidgetBounds;
  onOpenConfig?: (widget: WidgetBounds) => void;
}

type CalloutType = 'info' | 'warning' | 'success' | 'note';

const CALLOUT_THEMES: Record<
  CalloutType,
  {
    label: string;
    icon: React.FC<{ className?: string }>;
    borderColor: string;
    bgColor: string;
    iconColor: string;
    textColor: string;
    glow: string;
  }
> = {
  info: {
    label: 'Information',
    icon: Info,
    borderColor: 'border-sky-500/50',
    bgColor: 'bg-sky-500/10',
    iconColor: 'text-sky-400',
    textColor: 'text-sky-200',
    glow: '0 0 15px -3px rgba(56, 189, 248, 0.25)',
  },
  warning: {
    label: 'Attention Required',
    icon: AlertTriangle,
    borderColor: 'border-amber-500/50',
    bgColor: 'bg-amber-500/10',
    iconColor: 'text-amber-400',
    textColor: 'text-amber-200',
    glow: '0 0 15px -3px rgba(245, 158, 11, 0.25)',
  },
  success: {
    label: 'Key Achievement',
    icon: CheckCircle2,
    borderColor: 'border-emerald-500/50',
    bgColor: 'bg-emerald-500/10',
    iconColor: 'text-emerald-400',
    textColor: 'text-emerald-200',
    glow: '0 0 15px -3px rgba(16, 185, 129, 0.25)',
  },
  note: {
    label: 'Executive Note',
    icon: Sparkles,
    borderColor: 'border-indigo-500/50',
    bgColor: 'bg-indigo-500/10',
    iconColor: 'text-indigo-400',
    textColor: 'text-indigo-200',
    glow: '0 0 15px -3px rgba(99, 102, 241, 0.25)',
  },
};

export const StudioCalloutWidget: React.FC<StudioCalloutWidgetProps> = ({
  widget,
  onOpenConfig,
}) => {
  const { updateWidgetConfig, updateWidgetTitle, updateWidgetBounds } = useCanvasStore();
  const [isEditing, setIsEditing] = useState(false);

  const calloutType: CalloutType = widget.config?.calloutType || 'info';
  const theme = CALLOUT_THEMES[calloutType] || CALLOUT_THEMES.info;
  const Icon = theme.icon;

  const title = widget.title || theme.label;
  const message =
    widget.config?.textContent ||
    'Target SLA thresholds maintained at 99.8% across all primary endpoints throughout the cycle.';

  const autoFitCallout = (msgText: string) => {
    const w = widget.width || 380;
    const charsPerLine = Math.max(18, Math.floor((w - 56) / 7.2));
    const lines = msgText.split('\n').reduce((acc, l) => acc + Math.max(1, Math.ceil(l.length / charsPerLine)), 0);
    const naturalHeight = Math.max(100, Math.min(360, 92 + lines * 20));
    updateWidgetBounds(widget.id, widget.width, naturalHeight, widget.x, widget.y);
  };

  const handleTypeChange = (type: CalloutType) => {
    updateWidgetConfig(widget.id, { calloutType: type });
  };

  const handleTitleChange = (newTitle: string) => {
    updateWidgetTitle(widget.id, newTitle);
  };

  const handleMessageChange = (newMessage: string) => {
    updateWidgetConfig(widget.id, { textContent: newMessage });
  };

  const handleToggleEditing = () => {
    if (isEditing) {
      setIsEditing(false);
      autoFitCallout(message);
    } else {
      setIsEditing(true);
    }
  };

  return (
    <div
      className={`w-full h-full p-3.5 flex flex-col rounded-xl border ${theme.borderColor} ${theme.bgColor} transition-all duration-200`}
      style={{ boxShadow: theme.glow }}
    >
      {/* Header Bar */}
      <div className="flex items-center justify-between pb-1.5 mb-1 border-b border-[var(--plx-border)]/30 shrink-0">
        <div className="flex items-center gap-2">
          <Icon className={`w-4 h-4 ${theme.iconColor} shrink-0`} />
          {isEditing ? (
            <input
              type="text"
              value={title}
              onChange={(e) => handleTitleChange(e.target.value)}
              placeholder="Callout Title..."
              style={{
                backgroundColor: 'var(--plx-surface, #12141a)',
                color: 'var(--plx-text, #f0f2f5)',
              }}
              className="px-2 py-0.5 rounded border border-[var(--plx-border)] text-xs font-semibold focus:outline-none focus:ring-1 focus:ring-[var(--prism-primary)]"
            />
          ) : (
            <span className={`text-xs font-semibold ${theme.textColor} font-display`}>
              {title}
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          {/* Type Selector Pills */}
          <div
            className="flex items-center gap-0.5 p-0.5 rounded-lg border border-[var(--plx-border)]/50"
            style={{ backgroundColor: 'var(--plx-surface, #12141a)' }}
          >
            {(['info', 'warning', 'success', 'note'] as CalloutType[]).map((t) => (
              <button
                key={t}
                onClick={() => handleTypeChange(t)}
                title={`Switch to ${t}`}
                className={`px-1.5 py-0.5 rounded text-[9px] font-mono capitalize transition-all ${
                  calloutType === t
                    ? 'bg-[var(--plx-card)] text-[var(--plx-text)] shadow-sm font-bold border border-[var(--plx-border)]'
                    : 'text-[var(--plx-text-muted)] hover:text-[var(--plx-text)]'
                }`}
              >
                {t}
              </button>
            ))}
          </div>

          {onOpenConfig && (
            <button
              onClick={() => onOpenConfig(widget)}
              title="Open Editorial Settings"
              className="p-1 rounded hover:bg-[var(--plx-card)] text-[var(--plx-text-muted)] hover:text-[var(--prism-primary)] transition-colors"
            >
              <Sliders className="w-3.5 h-3.5" />
            </button>
          )}

          <button
            onClick={handleToggleEditing}
            title={isEditing ? 'Save Callout (Auto-Fit Height)' : 'Edit Callout Text'}
            className={`p-1 rounded transition-colors ${
              isEditing
                ? 'bg-[var(--prism-primary)] text-black'
                : 'hover:bg-[var(--plx-card)] text-[var(--plx-text-muted)] hover:text-[var(--plx-text)]'
            }`}
          >
            {isEditing ? <Check className="w-3.5 h-3.5" /> : <Edit2 className="w-3.5 h-3.5" />}
          </button>
        </div>
      </div>

      {/* Message Body */}
      <div className="flex-1 overflow-y-auto custom-scrollbar my-1 min-h-0">
        {isEditing ? (
          <RichTextEditor
            value={message}
            onChange={handleMessageChange}
            placeholder="Callout narrative message..."
            minRows={3}
            compact={true}
            className="h-full"
          />
        ) : (
          <div
            onDoubleClick={() => setIsEditing(true)}
            className="text-xs text-[var(--plx-text)]/90 leading-relaxed cursor-text"
            title="Double-click to edit message"
          >
            <RichTextRenderer content={message} placeholder="Callout message..." />
          </div>
        )}
      </div>

      {/* Footer Tag */}
      <div className="pt-1.5 mt-auto border-t border-[var(--plx-border)]/20 flex items-center justify-between text-[10px] text-[var(--plx-text-muted)] font-mono shrink-0">
        <span>STATUS: ACTIVE OBSERVATION</span>
        <span className="uppercase">{theme.label}</span>
      </div>
    </div>
  );
};
