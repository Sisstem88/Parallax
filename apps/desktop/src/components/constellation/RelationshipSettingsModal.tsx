import React from 'react';
import { Trash2, GitCommit, X, Check, ArrowRight } from 'lucide-react';
import { SchemaRelationship } from '../../store/relationshipStore';

interface RelationshipSettingsModalProps {
  relationship: SchemaRelationship;
  position: { x: number; y: number };
  onClose: () => void;
  onDelete: () => void;
  onChangeJoinType: (joinType: 'LEFT' | 'INNER') => void;
}

export const RelationshipSettingsModal: React.FC<RelationshipSettingsModalProps> = ({
  relationship,
  position,
  onClose,
  onDelete,
  onChangeJoinType,
}) => {
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="relationship-settings-modal-title"
      data-no-pan="true"
      data-edge-element="true"
      onClick={(e) => e.stopPropagation()}
      onPointerDown={(e) => e.stopPropagation()}
      style={{
        position: 'absolute',
        left: `${position.x}px`,
        top: `${position.y + 18}px`,
        transform: 'translateX(-50%)',
        zIndex: 60,
      }}
      className="w-60 rounded-2xl border border-[var(--prism-primary)]/50 bg-[var(--plx-surface)]/95 p-3.5 shadow-2xl font-mono text-xs animate-in fade-in zoom-in-95 duration-150 backdrop-blur-md select-none"
    >
      {/* Header */}
      <div className="flex items-center justify-between pb-2 mb-2.5 border-b border-[var(--plx-border)]">
        <div className="flex items-center gap-1.5 text-[var(--prism-primary)] font-semibold text-[11px]">
          <GitCommit className="w-3.5 h-3.5" />
          <span id="relationship-settings-modal-title">Relationship Settings</span>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close relationship settings"
          className="text-[var(--plx-text-muted)] hover:text-[var(--plx-text)] hover:bg-[var(--plx-card)] p-1 rounded-md transition-colors cursor-pointer"
          title="Close Settings"
        >
          <X className="w-3 h-3" />
        </button>
      </div>

      {/* Relationship Endpoint Information */}
      <div className="text-[10px] text-[var(--plx-text-muted)] space-y-1.5 mb-3 bg-[var(--plx-card)] p-2.5 rounded-xl border border-[var(--plx-border)]/60">
        <div className="flex items-center justify-between">
          <span className="text-[9px] uppercase tracking-wider text-[var(--plx-text-muted)]">Source Port</span>
          <span className="font-semibold text-[var(--plx-text)]">{relationship.fromTable}</span>
        </div>
        <div className="text-[9px] text-[var(--prism-primary)] pl-2 font-mono">
          .{relationship.fromColumn}
        </div>

        <div className="flex items-center justify-center gap-1 text-[var(--prism-secondary)] text-[9px] py-0.5">
          <ArrowRight className="w-2.5 h-2.5" />
          <span>References ({relationship.cardinality})</span>
        </div>

        <div className="flex items-center justify-between">
          <span className="text-[9px] uppercase tracking-wider text-[var(--plx-text-muted)]">Target Port</span>
          <span className="font-semibold text-[var(--plx-text)]">{relationship.toTable}</span>
        </div>
        <div className="text-[9px] text-[var(--prism-secondary)] pl-2 font-mono">
          .{relationship.toColumn}
        </div>
      </div>

      {/* SQL Join Type Selector */}
      <div className="mb-3">
        <label className="block text-[9px] text-[var(--plx-text-muted)] uppercase tracking-wider mb-1.5">
          SQL Join Type:
        </label>
        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            onClick={() => onChangeJoinType('LEFT')}
            className={`py-1.5 px-2 rounded-lg text-[10px] font-semibold flex items-center justify-center gap-1 border transition-all cursor-pointer ${
              relationship.joinType === 'LEFT'
                ? 'bg-[var(--prism-primary)] text-[var(--plx-bg)] border-[var(--prism-primary)] shadow-sm'
                : 'bg-[var(--plx-card)] text-[var(--plx-text)] border-[var(--plx-border)] hover:bg-[var(--plx-surface)] hover:border-[var(--prism-primary)]/40'
            }`}
          >
            {relationship.joinType === 'LEFT' && <Check className="w-2.5 h-2.5" />}
            LEFT JOIN
          </button>
          <button
            type="button"
            onClick={() => onChangeJoinType('INNER')}
            className={`py-1.5 px-2 rounded-lg text-[10px] font-semibold flex items-center justify-center gap-1 border transition-all cursor-pointer ${
              relationship.joinType === 'INNER'
                ? 'bg-[var(--prism-primary)] text-[var(--plx-bg)] border-[var(--prism-primary)] shadow-sm'
                : 'bg-[var(--plx-card)] text-[var(--plx-text)] border-[var(--plx-border)] hover:bg-[var(--plx-surface)] hover:border-[var(--prism-primary)]/40'
            }`}
          >
            {relationship.joinType === 'INNER' && <Check className="w-2.5 h-2.5" />}
            INNER JOIN
          </button>
        </div>
      </div>

      {/* Delete Button */}
      <button
        type="button"
        onClick={onDelete}
        className="w-full py-1.5 px-2.5 rounded-xl bg-[var(--prism-danger)]/15 hover:bg-[var(--prism-danger)]/25 text-[var(--prism-danger)] border border-[var(--prism-danger)]/30 font-semibold text-[10px] flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
      >
        <Trash2 className="w-3.5 h-3.5" />
        <span>Delete Relationship</span>
      </button>
    </div>
  );
};

