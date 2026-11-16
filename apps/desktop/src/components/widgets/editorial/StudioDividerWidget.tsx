import React, { useState } from 'react';
import { Bookmark, Edit2, Check } from 'lucide-react';
import type { WidgetBounds } from '../../canvas/canvasTypes';
import { useCanvasStore } from '../../../store/canvasStore';

interface StudioDividerWidgetProps {
  widget: WidgetBounds;
  onOpenConfig?: (widget: WidgetBounds) => void;
}

export const StudioDividerWidget: React.FC<StudioDividerWidgetProps> = ({ widget }) => {
  const { updateWidgetConfig, updateWidgetTitle } = useCanvasStore();
  const [isEditing, setIsEditing] = useState(false);

  const title = widget.title || widget.config?.dividerTitle || '01. Executive Overview & Metrics';
  const subtitle =
    widget.config?.dividerSubtitle ?? 'Strategic telemetry and operational KPI performance across reporting periods';

  const handleTitleChange = (newTitle: string) => {
    updateWidgetTitle(widget.id, newTitle);
    updateWidgetConfig(widget.id, { dividerTitle: newTitle });
  };

  const handleSubtitleChange = (newSub: string) => {
    updateWidgetConfig(widget.id, { dividerSubtitle: newSub });
  };

  return (
    <div className="w-full h-full p-4 flex flex-col justify-center relative select-none">
      <div className="flex items-center justify-between mb-1.5">
        <div className="flex items-center gap-2.5 flex-1 mr-4">
          <div className="w-6 h-6 rounded-md bg-[var(--prism-primary)]/15 border border-[var(--prism-primary)]/40 flex items-center justify-center shrink-0 shadow-sm">
            <Bookmark className="w-3.5 h-3.5 text-[var(--prism-primary)]" />
          </div>

          {isEditing ? (
            <div className="flex-1 flex flex-col gap-1">
              <input
                type="text"
                value={title}
                onChange={(e) => handleTitleChange(e.target.value)}
                placeholder="Section Title (e.g., 01. Operational Telemetry)..."
                className="px-2 py-1 rounded bg-[var(--plx-bg)] border border-[var(--plx-border-hover)] text-sm font-bold text-[var(--plx-text)] font-display focus:outline-none focus:ring-1 focus:ring-[var(--prism-primary)]"
              />
              <input
                type="text"
                value={subtitle}
                onChange={(e) => handleSubtitleChange(e.target.value)}
                placeholder="Section Subtitle / Context..."
                className="px-2 py-0.5 rounded bg-[var(--plx-bg)] border border-[var(--plx-border-hover)] text-xs text-[var(--plx-text-muted)] font-mono focus:outline-none focus:ring-1 focus:ring-[var(--prism-primary)]"
              />
            </div>
          ) : (
            <div onDoubleClick={() => setIsEditing(true)} className="cursor-text group">
              <div className="text-base font-bold font-display tracking-tight text-[var(--plx-text)] group-hover:text-[var(--prism-primary)] transition-colors">
                {title}
              </div>
              {subtitle && (
                <div className="text-xs text-[var(--plx-text-muted)] font-mono tracking-wide mt-0.5">
                  {subtitle}
                </div>
              )}
            </div>
          )}
        </div>

        <button
          onClick={() => setIsEditing(!isEditing)}
          title={isEditing ? 'Save Section Header' : 'Edit Section Header'}
          className={`p-1.5 rounded transition-colors shrink-0 ${
            isEditing
              ? 'bg-[var(--prism-primary)] text-black'
              : 'hover:bg-[var(--plx-card)] text-[var(--plx-text-muted)] hover:text-[var(--plx-text)]'
          }`}
        >
          {isEditing ? <Check className="w-3.5 h-3.5" /> : <Edit2 className="w-3.5 h-3.5" />}
        </button>
      </div>

      {/* Decorative Gradient Divider Line */}
      <div className="w-full h-[2px] bg-gradient-to-r from-[var(--prism-primary)] via-[var(--prism-secondary)] to-transparent opacity-80 mt-1 shadow-sm" />
    </div>
  );
};
