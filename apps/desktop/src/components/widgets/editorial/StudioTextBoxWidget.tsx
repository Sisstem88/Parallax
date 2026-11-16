import React, { useState, useRef, useEffect } from 'react';
import { Edit2, Check, AlignLeft, AlignCenter, AlignRight, Type } from 'lucide-react';
import type { WidgetBounds } from '../../canvas/canvasTypes';
import { useCanvasStore } from '../../../store/canvasStore';

interface StudioTextBoxWidgetProps {
  widget: WidgetBounds;
  onOpenConfig?: (widget: WidgetBounds) => void;
}

export const StudioTextBoxWidget: React.FC<StudioTextBoxWidgetProps> = ({ widget }) => {
  const { updateWidgetConfig } = useCanvasStore();
  const [isEditing, setIsEditing] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const rawText =
    widget.config?.textContent ??
    `## Executive Summary & Findings
• Operational velocity expanded 24% following the rollout of core optimizations.
• Resource allocation remains disciplined with minimal variance against baseline benchmarks.
• Strategic recommendation: Maintain current trajectory for upcoming reporting periods.`;

  const fontSize = widget.config?.fontSize || 'base';
  const textAlignment = widget.config?.textAlignment || 'left';

  useEffect(() => {
    if (isEditing && textareaRef.current) {
      textareaRef.current.focus();
      textareaRef.current.selectionStart = textareaRef.current.value.length;
      textareaRef.current.selectionEnd = textareaRef.current.value.length;
    }
  }, [isEditing]);

  const handleSave = (newText: string) => {
    updateWidgetConfig(widget.id, { textContent: newText });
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

  const renderFormattedContent = (content: string) => {
    const lines = content.split('\n');
    return lines.map((line, idx) => {
      const trimmed = line.trim();
      if (!trimmed) {
        return <div key={idx} className="h-2" />;
      }
      if (trimmed.startsWith('# ')) {
        return (
          <h1 key={idx} className="text-lg font-bold text-[var(--plx-text)] tracking-tight mb-1 font-display">
            {trimmed.slice(2)}
          </h1>
        );
      }
      if (trimmed.startsWith('## ')) {
        return (
          <h2 key={idx} className="text-base font-semibold text-[var(--prism-primary)] tracking-wide mb-1 font-display">
            {trimmed.slice(3)}
          </h2>
        );
      }
      if (trimmed.startsWith('### ')) {
        return (
          <h3 key={idx} className="text-sm font-semibold text-[var(--plx-text)] mb-0.5 font-display">
            {trimmed.slice(4)}
          </h3>
        );
      }
      if (trimmed.startsWith('• ') || trimmed.startsWith('- ') || trimmed.startsWith('* ')) {
        return (
          <div key={idx} className="flex items-start gap-2 my-0.5 text-[var(--plx-text)]/90 leading-relaxed">
            <span className="text-[var(--prism-primary)] font-bold shrink-0 mt-0.5">•</span>
            <span>{trimmed.slice(2)}</span>
          </div>
        );
      }
      return (
        <p key={idx} className="my-1 text-[var(--plx-text)]/90 leading-relaxed">
          {line}
        </p>
      );
    });
  };

  const textSizeClass =
    fontSize === 'sm'
      ? 'text-xs'
      : fontSize === 'lg'
      ? 'text-base'
      : fontSize === 'xl'
      ? 'text-lg'
      : 'text-sm';

  const textAlignClass =
    textAlignment === 'center'
      ? 'text-center'
      : textAlignment === 'right'
      ? 'text-right'
      : 'text-left';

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
            onClick={() => setIsEditing(!isEditing)}
            title={isEditing ? 'Save and preview formatted text' : 'Edit narrative text'}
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

      {/* Main Body: Markdown Rendering or Textarea */}
      <div className="flex-1 overflow-y-auto custom-scrollbar">
        {isEditing ? (
          <textarea
            ref={textareaRef}
            value={rawText}
            onChange={(e) => handleSave(e.target.value)}
            placeholder="Type executive takeaways, bullet points (# for title, • for bullets)..."
            className="w-full h-full p-2.5 rounded-lg bg-[var(--plx-bg)]/80 border border-[var(--plx-border-hover)] text-[var(--plx-text)] font-sans text-xs resize-none focus:outline-none focus:ring-1 focus:ring-[var(--prism-primary)] leading-relaxed"
          />
        ) : (
          <div
            onDoubleClick={() => setIsEditing(true)}
            className={`w-full h-full cursor-text ${textSizeClass} ${textAlignClass}`}
            title="Double-click to edit text"
          >
            {renderFormattedContent(rawText)}
          </div>
        )}
      </div>
    </div>
  );
};
