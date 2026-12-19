import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import {
  X,
  Check,
  FileText,
  AlertTriangle,
  Info,
  CheckCircle2,
  Sparkles,
  AlignLeft,
  AlignCenter,
  AlignRight,
  Maximize2,
} from 'lucide-react';
import { RichTextEditor } from './RichTextEditor';
import type { WidgetBounds } from '../../canvas/canvasTypes';

export type CalloutType = 'info' | 'warning' | 'success' | 'note';

const CALLOUT_THEMES: Record<
  CalloutType,
  {
    label: string;
    icon: React.FC<{ className?: string }>;
    colorClass: string;
    activeClass: string;
  }
> = {
  info: {
    label: 'Information',
    icon: Info,
    colorClass: 'text-sky-400',
    activeClass: 'bg-sky-500/15 border-sky-500 text-sky-300 font-semibold shadow-xs',
  },
  warning: {
    label: 'Attention Required',
    icon: AlertTriangle,
    colorClass: 'text-amber-400',
    activeClass: 'bg-amber-500/15 border-amber-500 text-amber-300 font-semibold shadow-xs',
  },
  success: {
    label: 'Key Achievement',
    icon: CheckCircle2,
    colorClass: 'text-emerald-400',
    activeClass: 'bg-emerald-500/15 border-emerald-500 text-emerald-300 font-semibold shadow-xs',
  },
  note: {
    label: 'Executive Note',
    icon: Sparkles,
    colorClass: 'text-indigo-400',
    activeClass: 'bg-indigo-500/15 border-indigo-500 text-indigo-300 font-semibold shadow-xs',
  },
};

export interface FocusedEditorialEditorModalProps {
  isOpen: boolean;
  onClose: () => void;
  widget: WidgetBounds;
  mode: 'annotation_text' | 'annotation_callout';
  initialTitle?: string;
  initialText: string;
  initialFontSize?: 'sm' | 'base' | 'lg' | 'xl';
  initialTextAlignment?: 'left' | 'center' | 'right';
  initialCalloutType?: CalloutType;
  onSave: (payload: {
    title?: string;
    text: string;
    fontSize?: 'sm' | 'base' | 'lg' | 'xl';
    textAlignment?: 'left' | 'center' | 'right';
    calloutType?: CalloutType;
    autoFit?: boolean;
  }) => void;
}

export const FocusedEditorialEditorModal: React.FC<FocusedEditorialEditorModalProps> = ({
  isOpen,
  onClose,
  widget,
  mode,
  initialTitle = '',
  initialText,
  initialFontSize = 'base',
  initialTextAlignment = 'left',
  initialCalloutType = 'info',
  onSave,
}) => {
  const [text, setText] = useState(initialText);
  const [title, setTitle] = useState(initialTitle);
  const [fontSize, setFontSize] = useState<'sm' | 'base' | 'lg' | 'xl'>(initialFontSize);
  const [textAlignment, setTextAlignment] = useState<'left' | 'center' | 'right'>(
    initialTextAlignment
  );
  const [calloutType, setCalloutType] = useState<CalloutType>(initialCalloutType);
  const [autoFit, setAutoFit] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setText(initialText);
      setTitle(initialTitle);
      setFontSize(initialFontSize);
      setTextAlignment(initialTextAlignment);
      setCalloutType(initialCalloutType);
      setAutoFit(false);
    }
  }, [isOpen, initialText, initialTitle, initialFontSize, initialTextAlignment, initialCalloutType]);

  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
        e.preventDefault();
        handleApply();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, text, title, fontSize, textAlignment, calloutType, autoFit]);

  if (!isOpen) return null;

  const handleApply = () => {
    onSave({
      title: title.trim(),
      text,
      fontSize,
      textAlignment,
      calloutType,
      autoFit,
    });
    onClose();
  };

  const isCallout = mode === 'annotation_callout';
  const CurrentCalloutIcon = CALLOUT_THEMES[calloutType]?.icon || AlertTriangle;

  const modalContent = (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/65 backdrop-blur-xs font-sans select-none animate-in fade-in duration-150">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="focused-editorial-modal-title"
        className="relative w-full max-w-2xl bg-[var(--plx-surface)] border border-[var(--plx-border)] rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[92vh] animate-in zoom-in-95 duration-150"
        style={{
          backgroundColor: 'var(--plx-surface, #12141a)',
          borderColor: 'var(--plx-border, #2a2e39)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header Bar */}
        <div
          className="p-4 border-b border-[var(--plx-border)] flex items-center justify-between"
          style={{ backgroundColor: 'var(--plx-card-header, #171922)' }}
        >
          <div className="flex items-center gap-3">
            <div
              className={`w-8 h-8 rounded-xl flex items-center justify-center border shadow-xs ${
                isCallout
                  ? 'bg-amber-500/10 border-amber-500/30 text-amber-400'
                  : 'bg-[var(--prism-primary)]/15 border-[var(--prism-primary)]/30 text-[var(--prism-primary)]'
              }`}
            >
              {isCallout ? (
                <CurrentCalloutIcon className="w-4 h-4" />
              ) : (
                <FileText className="w-4 h-4" />
              )}
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 id="focused-editorial-modal-title" className="font-display font-semibold text-sm text-[var(--plx-text)] tracking-wide">
                  {isCallout ? 'Focused Callout Editor' : 'Focused Narrative Editor'}
                </h3>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-[var(--plx-card)] border border-[var(--plx-border)] text-[var(--plx-text-muted)]">
                  {widget.width} × {widget.height || 160}px (Shape Preserved)
                </span>
              </div>
              <p className="text-[11px] text-[var(--plx-text-muted)] font-mono mt-0.5">
                Spacious markdown editing • Your custom canvas card shape remains 100% intact
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <kbd className="hidden sm:inline-block text-[10px] font-mono px-2 py-0.5 rounded bg-[var(--plx-card)] border border-[var(--plx-border)] text-[var(--plx-text-muted)]">
              Esc to cancel
            </kbd>
            <button
              onClick={onClose}
              aria-label="Close editorial editor"
              title="Close without saving"
              className="p-1.5 rounded-lg text-[var(--plx-text-muted)] hover:text-[var(--plx-text)] hover:bg-[var(--plx-card)] transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Quick Styling Strip */}
        <div
          className="px-4 py-2.5 border-b border-[var(--plx-border)]/60 flex items-center justify-between gap-3 flex-wrap"
          style={{ backgroundColor: 'var(--plx-card, #171922)' }}
        >
          {isCallout ? (
            <div className="flex items-center gap-3 flex-1 flex-wrap">
              {/* Callout Title Input */}
              <div className="flex-1 min-w-[200px]">
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Callout Title..."
                  style={{
                    backgroundColor: 'var(--plx-surface, #12141a)',
                    color: 'var(--plx-text, #f0f2f5)',
                  }}
                  className="w-full px-2.5 py-1 rounded-lg border border-[var(--plx-border)] text-xs font-semibold focus:outline-none focus:border-[var(--prism-primary)] transition-colors"
                />
              </div>

              {/* Status Variant Pills */}
              <div className="flex items-center gap-1">
                {(['info', 'warning', 'success', 'note'] as CalloutType[]).map((t) => {
                  const theme = CALLOUT_THEMES[t];
                  const Icon = theme.icon;
                  const isActive = calloutType === t;
                  return (
                    <button
                      key={t}
                      type="button"
                      onClick={() => setCalloutType(t)}
                      className={`flex items-center gap-1 px-2 py-1 rounded-lg border text-[11px] font-mono transition-all cursor-pointer ${
                        isActive
                          ? theme.activeClass
                          : 'bg-[var(--plx-surface)] border-[var(--plx-border)] text-[var(--plx-text-muted)] hover:text-[var(--plx-text)]'
                      }`}
                    >
                      <Icon className={`w-3 h-3 ${theme.colorClass}`} />
                      <span>{t}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="flex items-center justify-between w-full">
              {/* Font Size Pills */}
              <div className="flex items-center gap-1.5">
                <span className="text-[10px] font-mono uppercase text-[var(--plx-text-muted)] tracking-wider">
                  Font Size
                </span>
                <div className="flex items-center gap-0.5 p-0.5 rounded-lg bg-[var(--plx-surface)] border border-[var(--plx-border)]">
                  {(['sm', 'base', 'lg', 'xl'] as const).map((sz) => (
                    <button
                      key={sz}
                      type="button"
                      onClick={() => setFontSize(sz)}
                      className={`px-2 py-0.5 rounded text-[10px] font-mono uppercase transition-colors cursor-pointer ${
                        fontSize === sz
                          ? 'bg-[var(--plx-card)] text-[var(--prism-primary)] font-bold shadow-xs border border-[var(--plx-border)]'
                          : 'text-[var(--plx-text-muted)] hover:text-[var(--plx-text)]'
                      }`}
                    >
                      {sz}
                    </button>
                  ))}
                </div>
              </div>

              {/* Text Alignment */}
              <div className="flex items-center gap-1.5">
                <span className="text-[10px] font-mono uppercase text-[var(--plx-text-muted)] tracking-wider">
                  Alignment
                </span>
                <div className="flex items-center gap-0.5 p-0.5 rounded-lg bg-[var(--plx-surface)] border border-[var(--plx-border)]">
                  {[
                    { align: 'left' as const, icon: AlignLeft, title: 'Left' },
                    { align: 'center' as const, icon: AlignCenter, title: 'Center' },
                    { align: 'right' as const, icon: AlignRight, title: 'Right' },
                  ].map(({ align, icon: AIcon, title: aTitle }) => (
                    <button
                      key={align}
                      type="button"
                      onClick={() => setTextAlignment(align)}
                      title={`Align ${aTitle}`}
                      className={`p-1 rounded transition-colors cursor-pointer ${
                        textAlignment === align
                          ? 'bg-[var(--plx-card)] text-[var(--prism-primary)] shadow-xs border border-[var(--plx-border)]'
                          : 'text-[var(--plx-text-muted)] hover:text-[var(--plx-text)]'
                      }`}
                    >
                      <AIcon className="w-3.5 h-3.5" />
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Spacious Rich Text Area */}
        <div className="p-4 flex-1 flex flex-col min-h-[300px] overflow-hidden">
          <RichTextEditor
            value={text}
            onChange={setText}
            onSave={handleApply}
            placeholder={
              isCallout
                ? 'Type callout message (# heading, **bold**, ==highlight==)...'
                : 'Type narrative insights (# heading, • bullet points, > quotes, `metric` tags)...'
            }
            minRows={8}
            compact={false}
            autoFocus={true}
            className="flex-1 min-h-[280px]"
          />
        </div>

        {/* Footer */}
        <div
          className="p-4 border-t border-[var(--plx-border)] flex items-center justify-between gap-3"
          style={{ backgroundColor: 'var(--plx-card-header, #171922)' }}
        >
          {/* Explicit Opt-in Auto-fit Checkbox */}
          <label className="flex items-center gap-2 cursor-pointer text-xs font-mono text-[var(--plx-text-muted)] hover:text-[var(--plx-text)] transition-colors select-none">
            <input
              type="checkbox"
              checked={autoFit}
              onChange={(e) => setAutoFit(e.target.checked)}
              className="rounded border-[var(--plx-border)] text-[var(--prism-primary)] focus:ring-0 cursor-pointer"
            />
            <span className="flex items-center gap-1.5">
              <Maximize2 className="w-3 h-3 text-[var(--prism-primary)]" />
              <span>Auto-fit canvas card height to content</span>
            </span>
            <span className="text-[10px] text-[var(--plx-text-muted)] hidden sm:inline">
              (Unchecked keeps your exact card shape)
            </span>
          </label>

          {/* Action Buttons */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-1.5 rounded-xl border border-[var(--plx-border)] text-xs text-[var(--plx-text-muted)] hover:text-[var(--plx-text)] hover:bg-[var(--plx-card)] transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleApply}
              className="px-4 py-1.5 rounded-xl bg-[var(--prism-primary)] text-black font-semibold text-xs flex items-center gap-1.5 shadow-md hover:brightness-110 transition-all cursor-pointer"
            >
              <Check className="w-3.5 h-3.5" />
              <span>Save & Apply</span>
              <span className="text-[10px] opacity-75 font-mono hidden sm:inline">
                (Ctrl+Enter)
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );

  return createPortal(modalContent, document.body);
};
