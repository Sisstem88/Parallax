import React, { useState } from 'react';
import {
  Edit2,
  AlignLeft,
  AlignCenter,
  AlignRight,
  Type,
  Sliders,
} from 'lucide-react';
import type { WidgetBounds } from '../../canvas/canvasTypes';
import { useCanvasStore } from '../../../store/canvasStore';
import { RichTextRenderer } from './RichTextEditor';
import { FocusedEditorialEditorModal } from './FocusedEditorialEditorModal';

interface StudioTextBoxWidgetProps {
  widget: WidgetBounds;
  onOpenConfig?: (widget: WidgetBounds) => void;
}

export const StudioTextBoxWidget: React.FC<StudioTextBoxWidgetProps> = ({
  widget,
  onOpenConfig,
}) => {
  const { updateWidgetConfig, updateWidgetBounds } = useCanvasStore();
  const [isEditorModalOpen, setIsEditorModalOpen] = useState(false);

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

  const handleModalSave = (payload: {
    text: string;
    fontSize?: 'sm' | 'base' | 'lg' | 'xl';
    textAlignment?: 'left' | 'center' | 'right';
    autoFit?: boolean;
  }) => {
    updateWidgetConfig(widget.id, {
      textContent: payload.text,
      fontSize: payload.fontSize,
      textAlignment: payload.textAlignment,
    });

    if (payload.autoFit) {
      autoFitTextBox(payload.text);
    }
  };

  const cycleFontSize = (e: React.MouseEvent) => {
    e.stopPropagation();
    const sizes: ('sm' | 'base' | 'lg' | 'xl')[] = ['sm', 'base', 'lg', 'xl'];
    const nextIdx = (sizes.indexOf(fontSize) + 1) % sizes.length;
    updateWidgetConfig(widget.id, { fontSize: sizes[nextIdx] });
  };

  const cycleAlignment = (e: React.MouseEvent) => {
    e.stopPropagation();
    const aligns: ('left' | 'center' | 'right')[] = ['left', 'center', 'right'];
    const nextIdx = (aligns.indexOf(textAlignment) + 1) % aligns.length;
    updateWidgetConfig(widget.id, { textAlignment: aligns[nextIdx] });
  };

  return (
    <div className="w-full h-full flex flex-col p-4 bg-transparent select-text overflow-hidden">
      {/* Quick Toolbar */}
      <div className="flex items-center justify-between pb-2 mb-2 border-b border-[var(--plx-border)]/40 select-none shrink-0">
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
              className="p-1 rounded hover:bg-[var(--plx-card)] text-[var(--plx-text-muted)] hover:text-[var(--prism-primary)] transition-colors cursor-pointer"
            >
              <Sliders className="w-3.5 h-3.5" />
            </button>
          )}
          <button
            onClick={cycleFontSize}
            aria-label={`Cycle font size (current: ${fontSize})`}
            title={`Font size: ${fontSize} (click to cycle)`}
            className="p-1 rounded hover:bg-[var(--plx-card)] text-[var(--plx-text-muted)] hover:text-[var(--plx-text)] transition-colors cursor-pointer"
          >
            <Type className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={cycleAlignment}
            aria-label={`Cycle text alignment (current: ${textAlignment})`}
            title={`Alignment: ${textAlignment} (click to cycle)`}
            className="p-1 rounded hover:bg-[var(--plx-card)] text-[var(--plx-text-muted)] hover:text-[var(--plx-text)] transition-colors cursor-pointer"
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
            onClick={() => setIsEditorModalOpen(true)}
            title="Open Focused Narrative Editor (Spacious modal, preserves card shape)"
            className="flex items-center gap-1 px-2.5 py-0.5 rounded text-[11px] font-medium bg-[var(--prism-primary)]/15 text-[var(--prism-primary)] border border-[var(--prism-primary)]/35 hover:bg-[var(--prism-primary)]/25 transition-all cursor-pointer shadow-xs"
          >
            <Edit2 className="w-3 h-3" />
            <span>Edit</span>
          </button>
        </div>
      </div>

      {/* Main Body: Clean Formatted Renderer with Smooth Scrolling */}
      <div
        onDoubleClick={() => setIsEditorModalOpen(true)}
        className="flex-1 overflow-y-auto custom-scrollbar cursor-text select-text pr-1"
        title="Double-click to edit narrative text (or click Edit above)"
      >
        <RichTextRenderer
          content={rawText}
          fontSize={fontSize}
          textAlignment={textAlignment}
          placeholder="Double click or click Edit to add executive commentary..."
        />
      </div>

      {/* Dedicated Focused Narrative Editor Modal */}
      {isEditorModalOpen && (
        <FocusedEditorialEditorModal
          isOpen={isEditorModalOpen}
          onClose={() => setIsEditorModalOpen(false)}
          widget={widget}
          mode="annotation_text"
          initialText={rawText}
          initialFontSize={fontSize}
          initialTextAlignment={textAlignment}
          onSave={handleModalSave}
        />
      )}
    </div>
  );
};
