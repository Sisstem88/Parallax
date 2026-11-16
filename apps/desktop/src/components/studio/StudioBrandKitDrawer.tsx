import React, { useRef } from 'react';
import {
  X,
  Palette,
  Upload,
  Trash2,
  Sparkles,
  Building,
  FileText,
  Shield,
  RotateCcw,
  Check,
  Image as ImageIcon,
} from 'lucide-react';
import {
  useBrandKitStore,
  BRAND_PRESETS,
  BrandPresetKey,
} from '../../store/brandKitStore';
import { useThemeStore } from '../../store/themeStore';

export const StudioBrandKitDrawer: React.FC = () => {
  const {
    brandKit,
    isDrawerOpen,
    setDrawerOpen,
    updateBrandKit,
    setLogo,
    removeLogo,
    applyPresetPalette,
    resetBrandKit,
  } = useBrandKitStore();
  const { setToast } = useThemeStore();
  const fileInputRef = useRef<HTMLInputElement>(null);

  if (!isDrawerOpen) return null;

  const handleFileUpload = (file: File) => {
    if (!file.type.startsWith('image/')) {
      setToast('Please upload an image file (PNG, SVG, JPG, or WebP).');
      return;
    }
    const reader = new FileReader();
    reader.onload = (e) => {
      const dataUri = e.target?.result as string;
      if (dataUri) {
        setLogo(dataUri, file.name);
        setToast(`Applied corporate logo: ${file.name}`);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleFileDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleFileUpload(e.dataTransfer.files[0]);
    }
  };

  return (
    <div className="fixed inset-y-0 right-0 z-50 w-96 bg-[var(--plx-surface)] border-l border-[var(--plx-border)] shadow-2xl flex flex-col font-sans select-none animate-in slide-in-from-right duration-200">
      {/* Header */}
      <div className="h-14 px-4 border-b border-[var(--plx-border)] flex items-center justify-between shrink-0 bg-[var(--plx-surface)]/80 backdrop-blur">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-[var(--prism-primary)]/15 border border-[var(--prism-primary)]/30 flex items-center justify-center">
            <Palette className="w-4 h-4 text-[var(--prism-primary)]" />
          </div>
          <div>
            <h2 className="text-xs font-bold text-[var(--plx-text)] tracking-tight font-display">
              Corporate Brand Kit
            </h2>
            <p className="text-[10px] text-[var(--plx-text-muted)] font-mono">
              Deliverable White-Labeling & Styling
            </p>
          </div>
        </div>

        <button
          onClick={() => setDrawerOpen(false)}
          className="p-1.5 rounded-lg hover:bg-[var(--plx-card)] text-[var(--plx-text-muted)] hover:text-[var(--plx-text)] transition-colors"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Drawer Content */}
      <div className="flex-1 overflow-y-auto custom-scrollbar p-4 space-y-5 text-xs">
        {/* 1. Logo Section */}
        <div className="space-y-2">
          <label className="text-[11px] font-bold uppercase tracking-wider text-[var(--plx-text-muted)] flex items-center gap-1.5">
            <ImageIcon className="w-3.5 h-3.5 text-[var(--prism-primary)]" />
            <span>Corporate Logo</span>
          </label>

          {brandKit.logoBase64 ? (
            <div className="p-3 rounded-xl bg-[var(--plx-card)] border border-[var(--plx-border)] flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-12 h-12 rounded-lg bg-black/40 border border-white/10 p-1 flex items-center justify-center shrink-0 overflow-hidden">
                  <img
                    src={brandKit.logoBase64}
                    alt="Uploaded Logo"
                    className="max-w-full max-h-full object-contain"
                  />
                </div>
                <div className="min-w-0">
                  <div className="font-semibold text-xs text-[var(--plx-text)] truncate">
                    {brandKit.logoFileName || 'Corporate Logo'}
                  </div>
                  <div className="text-[10px] text-[var(--prism-success)] font-mono flex items-center gap-1">
                    <Check className="w-3 h-3" />
                    <span>Embedded (Offline Ready)</span>
                  </div>
                </div>
              </div>

              <button
                onClick={() => {
                  removeLogo();
                  setToast('Removed custom logo. Reverted to Parallax Prism.');
                }}
                title="Remove Logo"
                className="p-2 rounded-lg hover:bg-rose-500/15 text-rose-400 transition-colors shrink-0"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <div
              onDragOver={(e) => e.preventDefault()}
              onDrop={handleFileDrop}
              onClick={() => fileInputRef.current?.click()}
              className="border-2 border-dashed border-[var(--plx-border-hover)] hover:border-[var(--prism-primary)] rounded-xl p-4 text-center cursor-pointer bg-[var(--plx-card)]/50 hover:bg-[var(--plx-card)] transition-all group"
            >
              <input
                ref={fileInputRef}
                type="file"
                accept="image/png,image/svg+xml,image/jpeg,image/webp"
                className="hidden"
                onChange={(e) => {
                  if (e.target.files && e.target.files[0]) {
                    handleFileUpload(e.target.files[0]);
                  }
                }}
              />
              <Upload className="w-6 h-6 mx-auto mb-2 text-[var(--plx-text-muted)] group-hover:text-[var(--prism-primary)] group-hover:scale-110 transition-all" />
              <div className="font-semibold text-xs text-[var(--plx-text)]">
                Click or Drop Logo Here
              </div>
              <div className="text-[10px] text-[var(--plx-text-muted)] mt-1 font-mono">
                PNG, SVG, JPG, or WebP • Base64 embedded
              </div>
            </div>
          )}
        </div>

        {/* 2. Client & Dossier Identity */}
        <div className="space-y-3">
          <label className="text-[11px] font-bold uppercase tracking-wider text-[var(--plx-text-muted)] flex items-center gap-1.5">
            <Building className="w-3.5 h-3.5 text-[var(--prism-secondary)]" />
            <span>Client & Header Identity</span>
          </label>

          <div className="space-y-2">
            <div>
              <span className="text-[10px] font-mono text-[var(--plx-text-muted)] block mb-1">
                Client / Company Name
              </span>
              <input
                type="text"
                value={brandKit.clientName || ''}
                onChange={(e) => updateBrandKit({ clientName: e.target.value })}
                placeholder="e.g., Acme Corporation"
                className="w-full px-3 py-1.5 rounded-lg bg-[var(--plx-card)] border border-[var(--plx-border)] text-xs text-[var(--plx-text)] placeholder-[var(--plx-text-muted)] focus:outline-none focus:ring-1 focus:ring-[var(--prism-primary)]"
              />
            </div>

            <div>
              <span className="text-[10px] font-mono text-[var(--plx-text-muted)] block mb-1">
                Report Title
              </span>
              <input
                type="text"
                value={brandKit.reportTitle || ''}
                onChange={(e) => updateBrandKit({ reportTitle: e.target.value })}
                placeholder="Executive Analytics & Operations Dossier"
                className="w-full px-3 py-1.5 rounded-lg bg-[var(--plx-card)] border border-[var(--plx-border)] text-xs text-[var(--plx-text)] placeholder-[var(--plx-text-muted)] focus:outline-none focus:ring-1 focus:ring-[var(--prism-primary)]"
              />
            </div>

            <div>
              <span className="text-[10px] font-mono text-[var(--plx-text-muted)] block mb-1">
                Subtitle / Classification
              </span>
              <input
                type="text"
                value={brandKit.reportSubtitle || ''}
                onChange={(e) => updateBrandKit({ reportSubtitle: e.target.value })}
                placeholder="Board of Directors • Strategic Telemetry"
                className="w-full px-3 py-1.5 rounded-lg bg-[var(--plx-card)] border border-[var(--plx-border)] text-xs text-[var(--plx-text)] placeholder-[var(--plx-text-muted)] focus:outline-none focus:ring-1 focus:ring-[var(--prism-primary)]"
              />
            </div>
          </div>
        </div>

        {/* 3. Corporate Color Presets */}
        <div className="space-y-2.5">
          <label className="text-[11px] font-bold uppercase tracking-wider text-[var(--plx-text-muted)] flex items-center justify-between">
            <span className="flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-[var(--prism-warning)]" />
              <span>Color Themes & Presets</span>
            </span>
          </label>

          <div className="grid grid-cols-2 gap-2">
            {BRAND_PRESETS.map((preset) => {
              const isSelected =
                brandKit.primaryColor?.toLowerCase() === preset.primaryColor.toLowerCase();
              return (
                <button
                  key={preset.id}
                  onClick={() => {
                    applyPresetPalette(preset.id as BrandPresetKey);
                    setToast(`Applied preset palette: ${preset.name}`);
                  }}
                  className={`p-2 rounded-xl text-left border transition-all cursor-pointer flex flex-col justify-between gap-1.5 ${
                    isSelected
                      ? 'bg-[var(--plx-card)] border-[var(--prism-primary)] shadow-[0_0_12px_rgba(56,189,248,0.2)]'
                      : 'bg-[var(--plx-card)]/40 hover:bg-[var(--plx-card)] border-[var(--plx-border)]'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-xs text-[var(--plx-text)]">
                      {preset.name}
                    </span>
                    {isSelected && <Check className="w-3.5 h-3.5 text-[var(--prism-primary)]" />}
                  </div>
                  <div className="flex items-center gap-1.5">
                    <div
                      className="w-4 h-4 rounded-full border border-black/30 shadow-sm"
                      style={{ backgroundColor: preset.primaryColor }}
                    />
                    <div
                      className="w-4 h-4 rounded-full border border-black/30 shadow-sm"
                      style={{ backgroundColor: preset.accentColor }}
                    />
                    <div
                      className="w-4 h-4 rounded-full border border-white/20 shadow-sm"
                      style={{ backgroundColor: preset.customBgColor }}
                    />
                  </div>
                </button>
              );
            })}
          </div>

          {/* Custom Hex Inputs */}
          <div className="grid grid-cols-2 gap-2 pt-1">
            <div>
              <span className="text-[10px] font-mono text-[var(--plx-text-muted)] block mb-1">
                Primary Brand Color
              </span>
              <div className="flex items-center gap-2 p-1.5 rounded-lg bg-[var(--plx-card)] border border-[var(--plx-border)]">
                <input
                  type="color"
                  value={brandKit.primaryColor || '#38bdf8'}
                  onChange={(e) => updateBrandKit({ primaryColor: e.target.value })}
                  className="w-6 h-6 rounded cursor-pointer border-0 bg-transparent p-0"
                />
                <input
                  type="text"
                  value={brandKit.primaryColor || '#38bdf8'}
                  onChange={(e) => updateBrandKit({ primaryColor: e.target.value })}
                  className="w-full bg-transparent text-xs font-mono text-[var(--plx-text)] uppercase focus:outline-none"
                />
              </div>
            </div>

            <div>
              <span className="text-[10px] font-mono text-[var(--plx-text-muted)] block mb-1">
                Secondary Accent Color
              </span>
              <div className="flex items-center gap-2 p-1.5 rounded-lg bg-[var(--plx-card)] border border-[var(--plx-border)]">
                <input
                  type="color"
                  value={brandKit.accentColor || '#818cf8'}
                  onChange={(e) => updateBrandKit({ accentColor: e.target.value })}
                  className="w-6 h-6 rounded cursor-pointer border-0 bg-transparent p-0"
                />
                <input
                  type="text"
                  value={brandKit.accentColor || '#818cf8'}
                  onChange={(e) => updateBrandKit({ accentColor: e.target.value })}
                  className="w-full bg-transparent text-xs font-mono text-[var(--plx-text)] uppercase focus:outline-none"
                />
              </div>
            </div>
          </div>
        </div>

        {/* 4. Canvas Background Style */}
        <div className="space-y-2">
          <label className="text-[11px] font-bold uppercase tracking-wider text-[var(--plx-text-muted)] flex items-center gap-1.5">
            <FileText className="w-3.5 h-3.5 text-[var(--prism-primary)]" />
            <span>Canvas Background Mode</span>
          </label>

          <div className="grid grid-cols-3 gap-1.5">
            {[
              { id: 'midnight', label: 'Midnight' },
              { id: 'dark', label: 'Obsidian' },
              { id: 'light', label: 'Crisp Light' },
            ].map((mode) => (
              <button
                key={mode.id}
                onClick={() =>
                  updateBrandKit({
                    backgroundStyle: mode.id as any,
                  })
                }
                className={`py-1.5 px-2 rounded-lg text-xs font-medium border text-center transition-all ${
                  brandKit.backgroundStyle === mode.id
                    ? 'bg-[var(--prism-primary)]/15 border-[var(--prism-primary)] text-[var(--prism-primary)]'
                    : 'bg-[var(--plx-card)] hover:bg-[var(--plx-card)]/80 border-[var(--plx-border)] text-[var(--plx-text-muted)]'
                }`}
              >
                {mode.label}
              </button>
            ))}
          </div>
        </div>

        {/* 5. Legal & Confidentiality Footer */}
        <div className="space-y-2">
          <label className="text-[11px] font-bold uppercase tracking-wider text-[var(--plx-text-muted)] flex items-center gap-1.5">
            <Shield className="w-3.5 h-3.5 text-[var(--prism-secondary)]" />
            <span>Deliverable Confidentiality Footer</span>
          </label>

          <textarea
            value={brandKit.footerDisclaimer || ''}
            onChange={(e) => updateBrandKit({ footerDisclaimer: e.target.value })}
            placeholder="Confidential & Proprietary • Parallax Analytics Platform"
            rows={2}
            className="w-full px-3 py-2 rounded-lg bg-[var(--plx-card)] border border-[var(--plx-border)] text-xs text-[var(--plx-text)] placeholder-[var(--plx-text-muted)] resize-none focus:outline-none focus:ring-1 focus:ring-[var(--prism-primary)] font-mono leading-relaxed"
          />

          <label className="flex items-center gap-2 pt-1 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={brandKit.showParallaxBadge !== false}
              onChange={(e) => updateBrandKit({ showParallaxBadge: e.target.checked })}
              className="rounded bg-[var(--plx-card)] border-[var(--plx-border)] text-[var(--prism-primary)] focus:ring-0"
            />
            <span className="text-[11px] text-[var(--plx-text)]/90">
              Display subtle "Powered by Parallax" badge in deliverables
            </span>
          </label>
        </div>
      </div>

      {/* Drawer Footer Actions */}
      <div className="p-4 border-t border-[var(--plx-border)] bg-[var(--plx-surface)]/80 flex items-center justify-between gap-2 shrink-0">
        <button
          onClick={() => {
            resetBrandKit();
            setToast('Reset Brand Kit to default settings.');
          }}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[var(--plx-border)] hover:bg-[var(--plx-card)] text-xs text-[var(--plx-text-muted)] hover:text-[var(--plx-text)] transition-colors cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>Reset</span>
        </button>

        <button
          onClick={() => {
            setDrawerOpen(false);
            setToast('Brand Kit styling saved and ready for deliverables.');
          }}
          className="flex-1 flex items-center justify-center gap-2 px-4 py-1.5 rounded-lg bg-[var(--prism-primary)] text-black font-semibold text-xs shadow-md hover:brightness-110 transition-all cursor-pointer"
        >
          <Check className="w-3.5 h-3.5" />
          <span>Apply to Deliverables</span>
        </button>
      </div>
    </div>
  );
};
