import React, { useState, useRef } from 'react';
import { Upload, FileSpreadsheet, Database, Cpu, Sparkles, FolderUp } from 'lucide-react';
import { useCatalogStore } from '../../store/catalogStore';
import { useThemeStore } from '../../store/themeStore';

interface FileDropzoneProps {
  isModal?: boolean;
  onClose?: () => void;
}

export const FileDropzone: React.FC<FileDropzoneProps> = ({ isModal = false, onClose }) => {
  const { registerUploadedFile, loadSampleDataset, isIngesting } = useCatalogStore();
  const { setToast } = useThemeStore();
  const [isDragOver, setIsDragOver] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragOver(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragOver(false);
  };

  const processFile = async (file: File) => {
    const ext = file.name.split('.').pop()?.toLowerCase();
    const validExtensions = ['xlsx', 'xls', 'parquet', 'csv', 'arrow', 'json', 'apogee'];
    if (!ext || !validExtensions.includes(ext)) {
      setToast(`Unsupported file extension: .${ext || 'unknown'}. Allowed: ${validExtensions.join(', ')}`);
      return;
    }

    setToast(`Ingesting ${file.name} into DuckDB catalog...`);
    const res = await registerUploadedFile(file);
    if (res.success) {
      setToast(`Successfully mounted table '${res.tableName}' in DuckDB catalog`);
      if (onClose) onClose();
    } else {
      setToast(`Ingestion error: ${res.error || 'Failed to parse source'}`);
    }
  };

  const handleDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragOver(false);

    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      const file = e.dataTransfer.files[0];
      await processFile(file);
    }
  };

  const handleFileInputChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      const file = e.target.files[0];
      await processFile(file);
    }
  };

  const handleTriggerBrowse = () => {
    fileInputRef.current?.click();
  };

  const handleLoadSample = () => {
    loadSampleDataset();
    setToast('Sample Apogee star-schema dataset loaded into DuckDB catalog (fact_tasks, dim_projects, dim_dates)');
    if (onClose) onClose();
  };

  return (
    <div className={`w-full flex flex-col items-center justify-center ${isModal ? 'p-6' : 'p-8 flex-1 min-h-[460px]'}`}>
      <input
        ref={fileInputRef}
        type="file"
        accept=".xlsx,.xls,.parquet,.csv,.arrow,.json,.apogee"
        onChange={handleFileInputChange}
        className="hidden"
      />

      {/* Drop Zone Box */}
      <div
        role="button"
        tabIndex={0}
        aria-label="Upload analytical data file"
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        onClick={handleTriggerBrowse}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            handleTriggerBrowse();
          }
        }}
        className={`w-full max-w-2xl rounded-2xl border-2 border-dashed transition-all cursor-pointer flex flex-col items-center text-center p-8 sm:p-10 relative overflow-hidden group ${
          isDragOver
            ? 'border-[var(--prism-primary)] bg-[var(--prism-primary)]/10 shadow-[0_0_30px_var(--prism-primary)] scale-[1.01]'
            : 'border-[var(--plx-border)] bg-[var(--plx-card)]/40 hover:border-[var(--plx-border-hover)] hover:bg-[var(--plx-card)]/70'
        }`}
      >
        {/* Background optical sheen */}
        <div className="absolute inset-0 bg-gradient-to-b from-[var(--prism-primary)]/5 via-transparent to-[var(--prism-secondary)]/5 opacity-40 pointer-events-none" />

        {/* Upload Icon & Prism Reticle */}
        <div className="relative mb-5">
          <div className="w-16 h-16 rounded-2xl bg-[var(--plx-surface)] border border-[var(--plx-border)] flex items-center justify-center shadow-lg group-hover:border-[var(--prism-primary)]/50 group-hover:scale-105 transition-all">
            <Upload className="w-7 h-7 text-[var(--prism-primary)] group-hover:translate-y-[-2px] transition-transform" />
          </div>
          <div className="absolute -top-1 -right-1 w-3.5 h-3.5 rounded-full bg-[var(--prism-success)] border-2 border-[var(--plx-bg)]" />
        </div>

        <h3 className="font-display font-semibold text-lg text-[var(--plx-text)] mb-2">
          {isIngesting ? 'Mounting Table in DuckDB...' : 'Drop Parquet, CSV, or Apogee Workspace files here'}
        </h3>

        <p className="font-mono text-xs text-[var(--plx-text-muted)] max-w-md mb-6 leading-relaxed">
          Zero-copy Arrow streaming & DuckDB in-memory registration. Drag and drop any analytical data file or browse your local file system.
        </p>

        {/* Action Buttons */}
        <div className="flex flex-wrap items-center justify-center gap-3 relative z-10" onClick={(e) => e.stopPropagation()}>
          <button
            type="button"
            onClick={handleTriggerBrowse}
            disabled={isIngesting}
            className="flex items-center gap-2 px-4 py-2 rounded-lg bg-[var(--prism-primary)] text-[var(--plx-bg)] font-semibold font-mono text-xs hover:opacity-95 active:scale-95 transition-all shadow-md"
          >
            <FolderUp className="w-3.5 h-3.5" />
            <span>Browse Local Files</span>
          </button>

          <button
            type="button"
            onClick={handleLoadSample}
            disabled={isIngesting}
            className="flex items-center gap-2 px-4 py-2 rounded-lg bg-[var(--plx-surface)] hover:bg-[var(--plx-surface)]/80 border border-[var(--plx-border)] hover:border-[var(--prism-secondary)] font-mono text-xs text-[var(--plx-text)] transition-all shadow-sm"
          >
            <Sparkles className="w-3.5 h-3.5 text-[var(--prism-secondary)]" />
            <span>Load Sample Apogee Dataset</span>
          </button>
        </div>

        {/* Ingesting loader overlay */}
        {isIngesting && (
          <div className="absolute inset-0 bg-[var(--plx-bg)]/85 backdrop-blur-sm flex flex-col items-center justify-center z-20">
            <div className="w-8 h-8 rounded-full border-2 border-[var(--prism-primary)] border-t-transparent animate-spin mb-3" />
            <span className="font-mono text-xs text-[var(--prism-primary)]">DuckDB Engine Ingestion in progress...</span>
          </div>
        )}
      </div>

      {/* Supported Engine Connectors Grid */}
      <div className="w-full max-w-2xl mt-6 grid grid-cols-2 sm:grid-cols-4 gap-2.5">
        <div className="p-2.5 rounded-lg border border-[var(--plx-border)] bg-[var(--plx-surface)]/40 flex items-center gap-2.5">
          <FileSpreadsheet className="w-4 h-4 text-[var(--prism-success)] shrink-0" />
          <div className="min-w-0">
            <div className="font-mono text-[11px] font-semibold text-[var(--plx-text)] truncate">.xlsx / .xls</div>
            <div className="font-mono text-[9px] text-[var(--plx-text-muted)] truncate">Excel Workbooks</div>
          </div>
        </div>

        <div className="p-2.5 rounded-lg border border-[var(--plx-border)] bg-[var(--plx-surface)]/40 flex items-center gap-2.5">
          <Database className="w-4 h-4 text-[var(--prism-secondary)] shrink-0" />
          <div className="min-w-0">
            <div className="font-mono text-[11px] font-semibold text-[var(--plx-text)] truncate">.csv</div>
            <div className="font-mono text-[9px] text-[var(--plx-text-muted)] truncate">read_csv_auto</div>
          </div>
        </div>

        <div className="p-2.5 rounded-lg border border-[var(--plx-border)] bg-[var(--plx-surface)]/40 flex items-center gap-2.5">
          <Cpu className="w-4 h-4 text-[var(--prism-primary)] shrink-0" />
          <div className="min-w-0">
            <div className="font-mono text-[11px] font-semibold text-[var(--plx-text)] truncate">.apogee</div>
            <div className="font-mono text-[9px] text-[var(--plx-text-muted)] truncate">Workspace JSON</div>
          </div>
        </div>

        <div className="p-2.5 rounded-lg border border-[var(--plx-border)] bg-[var(--plx-surface)]/40 flex items-center gap-2.5">
          <Sparkles className="w-4 h-4 text-[var(--prism-warning)] shrink-0" />
          <div className="min-w-0">
            <div className="font-mono text-[11px] font-semibold text-[var(--plx-text)] truncate">.parquet / .arrow</div>
            <div className="font-mono text-[9px] text-[var(--plx-text-muted)] truncate">Columnar OLAP</div>
          </div>
        </div>
      </div>
    </div>
  );
};
