import React, { useRef, useState } from 'react';
import {
  Bold,
  Italic,
  Underline as UnderlineIcon,
  Heading1,
  Heading2,
  Heading3,
  List,
  ListOrdered,
  Quote,
  Code,
  Eye,
  Edit2,
  Columns,
  Highlighter,
} from 'lucide-react';

interface RichTextEditorProps {
  value: string;
  onChange: (value: string) => void;
  onSave?: () => void;
  placeholder?: string;
  minRows?: number;
  compact?: boolean;
  className?: string;
  autoFocus?: boolean;
}

export const renderInlineStyles = (raw: string): React.ReactNode => {
  const tokens: React.ReactNode[] = [];
  let current = raw;
  let keyIdx = 0;

  while (current.length > 0) {
    // Bold: **text**
    const boldMatch = current.match(/^(\*\*|__)(.*?)\1/);
    if (boldMatch) {
      tokens.push(
        <strong key={keyIdx++} className="font-bold text-[var(--plx-text)]">
          {boldMatch[2]}
        </strong>
      );
      current = current.slice(boldMatch[0].length);
      continue;
    }

    // Italic: *text*
    const italicMatch = current.match(/^(\*|_)(.*?)\1/);
    if (italicMatch) {
      tokens.push(
        <em key={keyIdx++} className="italic text-[var(--plx-text)]/95">
          {italicMatch[2]}
        </em>
      );
      current = current.slice(italicMatch[0].length);
      continue;
    }

    // Underline: <u>text</u>
    const underlineMatch = current.match(/^<u>(.*?)<\/u>/i);
    if (underlineMatch) {
      tokens.push(
        <span
          key={keyIdx++}
          className="underline decoration-[var(--prism-primary)] underline-offset-2"
        >
          {underlineMatch[1]}
        </span>
      );
      current = current.slice(underlineMatch[0].length);
      continue;
    }

    // Highlight: ==text==
    const highlightMatch = current.match(/^==(.*?)==/);
    if (highlightMatch) {
      tokens.push(
        <mark
          key={keyIdx++}
          className="px-1.5 py-0.5 rounded bg-[var(--prism-primary)]/20 text-[var(--prism-primary)] font-medium border border-[var(--prism-primary)]/40"
        >
          {highlightMatch[1]}
        </mark>
      );
      current = current.slice(highlightMatch[0].length);
      continue;
    }

    // Metric Badge / Code: `code`
    const codeMatch = current.match(/^`([^`]+)`/);
    if (codeMatch) {
      tokens.push(
        <code
          key={keyIdx++}
          className="px-1.5 py-0.5 rounded bg-[var(--plx-bg)] border border-[var(--plx-border)] text-[var(--prism-warning)] font-mono text-[11px]"
        >
          {codeMatch[1]}
        </code>
      );
      current = current.slice(codeMatch[0].length);
      continue;
    }

    // Regular text chunk up to next formatting marker
    const nextSpecial = current.search(/[\*_<=`]/);
    if (nextSpecial === -1) {
      tokens.push(current);
      break;
    } else if (nextSpecial === 0) {
      tokens.push(current[0]);
      current = current.slice(1);
    } else {
      tokens.push(current.slice(0, nextSpecial));
      current = current.slice(nextSpecial);
    }
  }

  return <>{tokens}</>;
};

export const RichTextRenderer: React.FC<{
  content: string;
  placeholder?: string;
  className?: string;
  fontSize?: 'sm' | 'base' | 'lg' | 'xl';
  textAlignment?: 'left' | 'center' | 'right';
}> = ({
  content,
  placeholder = 'No content provided',
  className = '',
  fontSize = 'base',
  textAlignment = 'left',
}) => {
  if (!content.trim()) {
    return (
      <span className="text-[var(--plx-text-muted)] italic text-xs">
        {placeholder}
      </span>
    );
  }

  const lines = content.split('\n');
  const sizeClass =
    fontSize === 'sm'
      ? 'text-xs'
      : fontSize === 'lg'
      ? 'text-base'
      : fontSize === 'xl'
      ? 'text-lg'
      : 'text-sm';

  const alignClass =
    textAlignment === 'center'
      ? 'text-center'
      : textAlignment === 'right'
      ? 'text-right'
      : 'text-left';

  return (
    <div
      className={`space-y-1 select-text leading-relaxed break-words ${sizeClass} ${alignClass} ${className}`}
    >
      {lines.map((line, idx) => {
        const trimmed = line.trim();
        if (!trimmed) {
          return <div key={idx} className="h-2" />;
        }

        if (trimmed.startsWith('# ')) {
          return (
            <h1
              key={idx}
              className="text-base font-bold text-[var(--plx-text)] tracking-tight font-display border-b border-[var(--plx-border)]/40 pb-1 mt-2 mb-1"
            >
              {renderInlineStyles(trimmed.slice(2))}
            </h1>
          );
        }
        if (trimmed.startsWith('## ')) {
          return (
            <h2
              key={idx}
              className="text-sm font-semibold text-[var(--prism-primary)] tracking-wide font-display mt-1.5 mb-0.5"
            >
              {renderInlineStyles(trimmed.slice(3))}
            </h2>
          );
        }
        if (trimmed.startsWith('### ')) {
          return (
            <h3
              key={idx}
              className="text-xs font-semibold text-[var(--plx-text)] font-display mt-1 mb-0.5"
            >
              {renderInlineStyles(trimmed.slice(4))}
            </h3>
          );
        }
        if (trimmed.startsWith('> ')) {
          return (
            <blockquote
              key={idx}
              className="border-l-2 border-[var(--prism-primary)] pl-2.5 py-0.5 italic text-[var(--plx-text-muted)] bg-[var(--prism-primary)]/5 rounded-r my-1"
            >
              {renderInlineStyles(trimmed.slice(2))}
            </blockquote>
          );
        }
        if (
          trimmed.startsWith('• ') ||
          trimmed.startsWith('- ') ||
          trimmed.startsWith('* ')
        ) {
          return (
            <div key={idx} className="flex items-start gap-2 my-0.5">
              <span className="text-[var(--prism-primary)] font-bold shrink-0 mt-0.5">
                •
              </span>
              <span className="text-[var(--plx-text)]/90">
                {renderInlineStyles(trimmed.slice(2))}
              </span>
            </div>
          );
        }
        const numMatch = trimmed.match(/^(\d+)\.\s+(.*)/);
        if (numMatch) {
          return (
            <div key={idx} className="flex items-start gap-2 my-0.5">
              <span className="font-mono text-[10px] text-[var(--prism-secondary)] font-bold shrink-0 mt-0.5">
                {numMatch[1]}.
              </span>
              <span className="text-[var(--plx-text)]/90">
                {renderInlineStyles(numMatch[2])}
              </span>
            </div>
          );
        }

        return (
          <p key={idx} className="my-0.5 text-[var(--plx-text)]/90">
            {renderInlineStyles(line)}
          </p>
        );
      })}
    </div>
  );
};

export const RichTextEditor: React.FC<RichTextEditorProps> = ({
  value,
  onChange,
  onSave,
  placeholder = 'Type rich executive narrative (# heading, **bold**, • bullets, > quote)...',
  minRows = 4,
  compact = false,
  className = '',
  autoFocus = false,
}) => {
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const [viewMode, setViewMode] = useState<'edit' | 'preview' | 'split'>('edit');

  const applyFormatting = (before: string, after: string = '', defaultText: string = 'text') => {
    const textarea = textareaRef.current;
    if (!textarea) return;

    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;
    const selected = value.slice(start, end);
    const contentToWrap = selected || defaultText;

    const nextValue =
      value.slice(0, start) + before + contentToWrap + after + value.slice(end);
    onChange(nextValue);

    setTimeout(() => {
      textarea.focus();
      if (selected) {
        textarea.setSelectionRange(start + before.length, end + before.length);
      } else {
        textarea.setSelectionRange(
          start + before.length,
          start + before.length + defaultText.length
        );
      }
    }, 0);
  };

  const applyLinePrefix = (prefix: string) => {
    const textarea = textareaRef.current;
    if (!textarea) return;

    const start = textarea.selectionStart;
    const lastNewline = value.lastIndexOf('\n', start - 1);
    const lineStart = lastNewline === -1 ? 0 : lastNewline + 1;

    const nextValue = value.slice(0, lineStart) + prefix + value.slice(lineStart);
    onChange(nextValue);

    setTimeout(() => {
      textarea.focus();
      textarea.setSelectionRange(start + prefix.length, start + prefix.length);
    }, 0);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.ctrlKey || e.metaKey) {
      if (e.key === 'Enter') {
        e.preventDefault();
        onSave?.();
        return;
      }
      if (e.key.toLowerCase() === 'b') {
        e.preventDefault();
        applyFormatting('**', '**', 'bold');
      } else if (e.key.toLowerCase() === 'i') {
        e.preventDefault();
        applyFormatting('*', '*', 'italic');
      } else if (e.key.toLowerCase() === 'u') {
        e.preventDefault();
        applyFormatting('<u>', '</u>', 'underlined');
      }
    }
  };

  return (
    <div
      className={`rounded-xl border border-[var(--plx-border)] overflow-hidden flex flex-col font-sans transition-colors ${className}`}
      style={{
        backgroundColor: 'var(--plx-surface, #12141a)',
        borderColor: 'var(--plx-border, #2a2e39)',
      }}
    >
      {/* Rich Formatting Toolbar */}
      <div
        className="px-2 py-1.5 border-b border-[var(--plx-border)] flex items-center justify-between gap-1 select-none flex-wrap"
        style={{ backgroundColor: 'var(--plx-card, #171922)' }}
      >
        <div className="flex items-center gap-0.5 flex-wrap">
          {/* Bold */}
          <button
            type="button"
            onClick={() => applyFormatting('**', '**', 'bold text')}
            title="Bold (Ctrl+B)"
            className="p-1 rounded hover:bg-[var(--plx-surface)] text-[var(--plx-text-muted)] hover:text-[var(--plx-text)] transition-colors"
          >
            <Bold className="w-3.5 h-3.5" />
          </button>

          {/* Italic */}
          <button
            type="button"
            onClick={() => applyFormatting('*', '*', 'italic text')}
            title="Italic (Ctrl+I)"
            className="p-1 rounded hover:bg-[var(--plx-surface)] text-[var(--plx-text-muted)] hover:text-[var(--plx-text)] transition-colors"
          >
            <Italic className="w-3.5 h-3.5" />
          </button>

          {/* Underline */}
          <button
            type="button"
            onClick={() => applyFormatting('<u>', '</u>', 'underlined text')}
            title="Underline (Ctrl+U)"
            className="p-1 rounded hover:bg-[var(--plx-surface)] text-[var(--plx-text-muted)] hover:text-[var(--plx-text)] transition-colors"
          >
            <UnderlineIcon className="w-3.5 h-3.5" />
          </button>

          {/* Highlight Badge */}
          <button
            type="button"
            onClick={() => applyFormatting('==', '==', 'highlighted text')}
            title="Highlight Takeaway (==text==)"
            className="p-1 rounded hover:bg-[var(--plx-surface)] text-[var(--prism-warning)] hover:text-[var(--prism-warning)] transition-colors"
          >
            <Highlighter className="w-3.5 h-3.5" />
          </button>

          <div className="w-[1px] h-3.5 bg-[var(--plx-border)] mx-1" />

          {/* Headings */}
          <button
            type="button"
            onClick={() => applyLinePrefix('# ')}
            title="Heading 1 (#)"
            className="p-1 rounded hover:bg-[var(--plx-surface)] text-[var(--plx-text-muted)] hover:text-[var(--plx-text)] transition-colors"
          >
            <Heading1 className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={() => applyLinePrefix('## ')}
            title="Heading 2 (##)"
            className="p-1 rounded hover:bg-[var(--plx-surface)] text-[var(--plx-text-muted)] hover:text-[var(--prism-primary)] transition-colors"
          >
            <Heading2 className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={() => applyLinePrefix('### ')}
            title="Heading 3 (###)"
            className="p-1 rounded hover:bg-[var(--plx-surface)] text-[var(--plx-text-muted)] hover:text-[var(--plx-text)] transition-colors"
          >
            <Heading3 className="w-3.5 h-3.5" />
          </button>

          <div className="w-[1px] h-3.5 bg-[var(--plx-border)] mx-1" />

          {/* Bullet List */}
          <button
            type="button"
            onClick={() => applyLinePrefix('• ')}
            title="Bullet List (• )"
            className="p-1 rounded hover:bg-[var(--plx-surface)] text-[var(--plx-text-muted)] hover:text-[var(--plx-text)] transition-colors"
          >
            <List className="w-3.5 h-3.5" />
          </button>

          {/* Numbered List */}
          <button
            type="button"
            onClick={() => applyLinePrefix('1. ')}
            title="Numbered List (1. )"
            className="p-1 rounded hover:bg-[var(--plx-surface)] text-[var(--plx-text-muted)] hover:text-[var(--plx-text)] transition-colors"
          >
            <ListOrdered className="w-3.5 h-3.5" />
          </button>

          {/* Quote Callout */}
          <button
            type="button"
            onClick={() => applyLinePrefix('> ')}
            title="Executive Quote (> )"
            className="p-1 rounded hover:bg-[var(--plx-surface)] text-[var(--plx-text-muted)] hover:text-[var(--plx-text)] transition-colors"
          >
            <Quote className="w-3.5 h-3.5" />
          </button>

          {/* Metric Pill */}
          <button
            type="button"
            onClick={() => applyFormatting('`', '`', 'metric_value')}
            title="Metric / Code Tag (`val`)"
            className="p-1 rounded hover:bg-[var(--plx-surface)] text-[var(--plx-text-muted)] hover:text-[var(--prism-warning)] transition-colors"
          >
            <Code className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* View Mode Toggle: Edit | Split | Preview */}
        <div
          className="flex items-center gap-0.5 p-0.5 rounded-lg border border-[var(--plx-border)]"
          style={{ backgroundColor: 'var(--plx-surface, #12141a)' }}
        >
          <button
            type="button"
            onClick={() => setViewMode('edit')}
            title="Edit Raw Text"
            className={`px-1.5 py-0.5 rounded text-[10px] font-mono flex items-center gap-1 transition-all ${
              viewMode === 'edit'
                ? 'bg-[var(--plx-card)] text-[var(--plx-text)] font-semibold border border-[var(--plx-border)] shadow-xs'
                : 'text-[var(--plx-text-muted)] hover:text-[var(--plx-text)]'
            }`}
          >
            <Edit2 className="w-2.5 h-2.5" />
            <span>Edit</span>
          </button>

          {!compact && (
            <button
              type="button"
              onClick={() => setViewMode('split')}
              title="Split Editor & Live Formatted Preview"
              className={`px-1.5 py-0.5 rounded text-[10px] font-mono flex items-center gap-1 transition-all ${
                viewMode === 'split'
                  ? 'bg-[var(--plx-card)] text-[var(--plx-text)] font-semibold border border-[var(--plx-border)] shadow-xs'
                  : 'text-[var(--plx-text-muted)] hover:text-[var(--plx-text)]'
              }`}
            >
              <Columns className="w-2.5 h-2.5" />
              <span>Split</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setViewMode('preview')}
            title="Rendered Rich Preview"
            className={`px-1.5 py-0.5 rounded text-[10px] font-mono flex items-center gap-1 transition-all ${
              viewMode === 'preview'
                ? 'bg-[var(--plx-card)] text-[var(--prism-primary)] font-semibold border border-[var(--plx-border)] shadow-xs'
                : 'text-[var(--plx-text-muted)] hover:text-[var(--plx-text)]'
            }`}
          >
            <Eye className="w-2.5 h-2.5" />
            <span>Preview</span>
          </button>
        </div>
      </div>

      {/* Editor & Preview Viewport */}
      <div
        className="flex-1 flex overflow-hidden min-h-[120px]"
        style={{
          backgroundColor: 'var(--plx-surface, #12141a)',
        }}
      >
        {/* Left: Input Textarea */}
        {(viewMode === 'edit' || viewMode === 'split') && (
          <div className="flex-1 p-3 flex flex-col relative bg-transparent">
            <textarea
              ref={textareaRef}
              value={value}
              onChange={(e) => onChange(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder={placeholder}
              rows={minRows}
              autoFocus={autoFocus}
              style={{
                backgroundColor: 'transparent',
                color: 'var(--plx-text, #f0f2f5)',
              }}
              className="w-full flex-1 resize-none text-xs font-mono leading-relaxed focus:outline-none border-0 p-0 placeholder-[var(--plx-text-muted)]"
            />
          </div>
        )}

        {/* Vertical Splitter */}
        {viewMode === 'split' && (
          <div className="w-[1px] bg-[var(--plx-border)] shrink-0" />
        )}

        {/* Right: Rendered Typography Preview */}
        {(viewMode === 'preview' || viewMode === 'split') && (
          <div
            className="flex-1 p-3.5 overflow-y-auto custom-scrollbar border-l border-transparent"
            style={{
              backgroundColor:
                viewMode === 'split' ? 'rgba(0, 0, 0, 0.2)' : 'transparent',
            }}
          >
            <RichTextRenderer content={value} placeholder={placeholder} />
          </div>
        )}
      </div>

      {/* Bottom Status & Formatting Tips */}
      <div
        className="px-3 py-1 border-t border-[var(--plx-border)]/50 flex items-center justify-between text-[10px] font-mono text-[var(--plx-text-muted)]"
        style={{ backgroundColor: 'var(--plx-card, #171922)' }}
      >
        <span className="flex items-center gap-2">
          <span>Shortcuts: **bold**, *italic*, ==highlight==, # title, • bullet, Ctrl+Enter to save</span>
        </span>
        <span>{value.length} chars</span>
      </div>
    </div>
  );
};
