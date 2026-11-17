import React, { useState } from 'react';
import {
  Edit2,
  Check,
  AlignLeft,
  AlignCenter,
  AlignRight,
  Type,
  Sliders,
} from 'lucide-react';
import type { WidgetBounds } from '../../canvas/canvasTypes';
import { useCanvasStore } from '../../../store/canvasStore';
import { RichTextEditor, RichTextRenderer } from './RichTextEditor';

interface StudioTextBoxWidgetProps {
  widget: WidgetBounds;
  onOpenConfig?: (widget: WidgetBounds) => void;
}

export const StudioTextBoxWidget: React.FC<StudioTextBoxWidgetProps> = ({
  widget,
  onOpenConfig,
}) => {
  const { updateWidgetConfig, updateWidgetBounds } = useCanvasStore();
  const [isEditing, setIsEditing] = useState(false);

  const rawText =
    widget.config?.textContent ??
    `## Executive Summary & Findings
• Operational velocity expanded 24% following the rollout of core optimizations.
• Resource allocation remains disciplined with minimal variance against baseline benchmarks.
• Strategic recommendation: Maintain current trajectory for upcoming reporting periods.`;

  const fontSize = widget.config?.fontSize || 'base';
  const textAlignment = widget.config?.textAlignment || 'left';

  const autoFitTextBox = (content: string) => {
    const w = widget.width || 500;
    const charsPerLine = Math.max(22, Math.floor((w - 48) / 7.8));
    const lines = content.split('\n').reduce((acc, l) => acc + Math.max(1, Math.ceil(l.length / charsPerLine)), 0);
    const naturalHeight = Math.max(120, Math.min(500, 84 + lines * 22));
    updateWidgetBounds(widget.id, widget.width, naturalHeight, widget.x, widget.y);
  };

  const handleSave = (newText: string) => {
    updateWidgetConfig(widget.id, { textContent: newText });
  };

  const handleToggleEditing = () => {
    if (isEditing) {
      setIsEditing(false);
      autoFitTextBox(rawText);
    } else {
      setIsEditing(true);
    }
  };

  const cycleFontSize = () => {
    const sizes: ('sm' | 'base' | 'lg' | 'xl')[] = ['sm', 'base', 'lg', 'xl'];
    const nextIdx = (sizes.indexOf(fontSize) + 1) % sizes.length;
    updateWidgetConfig(widget.id, { fontSize: sizes[nextIdx] });
  };

  const cycleAlignment = () => {
    const aligns: ('left' | 'center' | 'right')[] = ['left', 'center', 'right'];
    const nextIdx = (aligns.indexOf(textAlignment) + 1) % aligns.length;
    updateWidgetConfig(widget.id, { textAlignment: aligns[nextIdx] });
  };

  return (
    <div className="w-full h-full flex flex-col p-4 bg-transparent select-text overflow-hidden">
      {/* Quick Toolbar */}
      <div className="flex items-center justify-between pb-2 mb-2 border-b border-[var(--plx-border)]/40 select-none">
        <div className="flex items-center gap-1.5">
          <span className="text-[10px] font-mono uppercase text-[var(--plx-text-muted)] tracking-wider">
            Narrative Text Box
          </span>
          <span className="text-[9px] px-1.5 py-0.5 rounded bg-[var(--plx-card)] border border-[var(--plx-border)] text-[var(--plx-text-muted)] font-mono">
            {fontSize.toUpperCase()}
          </span>
        </div>

        <div className="flex items-center gap-1">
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
            onClick={cycleFontSize}
            title={`Font size: ${fontSize} (click to cycle)`}
            className="p-1 rounded hover:bg-[var(--plx-card)] text-[var(--plx-text-muted)] hover:text-[var(--plx-text)] transition-colors"
          >
            <Type className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={cycleAlignment}
            title={`Alignment: ${textAlignment} (click to cycle)`}
            className="p-1 rounded hover:bg-[var(--plx-card)] text-[var(--plx-text-muted)] hover:text-[var(--plx-text)] transition-colors"
          >
            {textAlignment === 'center' ? (
              <AlignCenter className="w-3.5 h-3.5" />
            ) : textAlignment === 'right' ? (
              <AlignRight className="w-3.5 h-3.5" />
            ) : (
              <AlignLeft className="w-3.5 h-3.5" />
            )}
          </button>
          <button
            onClick={handleToggleEditing}
            title={isEditing ? 'Save formatted text (Auto-Fit Height)' : 'Edit narrative text'}
            className={`flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-medium transition-all ${
              isEditing
                ? 'bg-[var(--prism-primary)] text-black font-semibold shadow-sm'
                : 'hover:bg-[var(--plx-card)] text-[var(--plx-text-muted)] hover:text-[var(--plx-text)]'
            }`}
          >
            {isEditing ? (
              <>
                <Check className="w-3 h-3" />
                <span>Done</span>
              </>
            ) : (
              <>
                <Edit2 className="w-3 h-3" />
                <span>Edit</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Main Body: Rich Markdown Editor or Formatted Renderer */}
      <div className="flex-1 overflow-y-auto custom-scrollbar">
        {isEditing ? (
          <RichTextEditor
            value={rawText}
            onChange={handleSave}
            placeholder="Type executive takeaways, bullet points (# for title, • for bullets)..."
            minRows={5}
            compact={false}
            className="h-full"
          />
        ) : (
          <div
            onDoubleClick={() => setIsEditing(true)}
            className="w-full h-full cursor-text"
            title="Double-click to edit text"
          >
            <RichTextRenderer
              content={rawText}
              fontSize={fontSize}
              textAlignment={textAlignment}
              placeholder="Double click to add executive commentary..."
            />
          </div>
        )}
      </div>
    </div>
  );
};
