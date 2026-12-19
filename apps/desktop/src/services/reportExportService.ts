import html2canvas from 'html2canvas';
import { jsPDF } from 'jspdf';
import * as XLSX from 'xlsx';
import { useCanvasStore } from '../store/canvasStore';
import { useCatalogStore } from '../store/catalogStore';
import { useThemeStore } from '../store/themeStore';
import { useFilterStore } from '../store/filterStore';
import { useBrandKitStore } from '../store/brandKitStore';
import { ParallaxEngine, quoteIdent } from '@parallax/query-client';
import { generateStandaloneHtml } from './standaloneHtmlExportService';

export interface ExportReportOptions {
  projectName?: string;
  dashboardTitle?: string;
  subtitle?: string;
  scope: 'current' | 'all_pages';
  format: 'pdf' | 'png' | 'xlsx' | 'html';
  resolutionScale?: 1 | 2 | 3;
  includeHeader?: boolean;
  themeMode?: 'dark' | 'light';
  onProgress?: (progress: { current: number; total: number; message: string }) => void;
}

/**
 * Captures an HTML element to an HTML5 Canvas using html2canvas.
 */
async function captureElementToCanvas(
  element: HTMLElement,
  scale: number,
  bgColor: string
): Promise<HTMLCanvasElement> {
  return await html2canvas(element, {
    scale,
    backgroundColor: bgColor,
    useCORS: true,
    logging: false,
    allowTaint: true,
    ignoreElements: (el) => {
      // Exclude floating toolbars, tabs, and zoom controls from the clean printout
      return (
        el.hasAttribute('data-export-ignore') ||
        el.classList.contains('canvas-tab-bar') ||
        el.classList.contains('canvas-quick-controls')
      );
    },
  });
}

/**
 * Downloads a canvas as a PNG image file using native binary Blob.
 */
function downloadCanvasAsPng(canvas: HTMLCanvasElement, filename: string): Promise<void> {
  return new Promise((resolve) => {
    canvas.toBlob((blob) => {
      if (!blob) {
        // Fallback to dataURL if toBlob is unsupported
        const url = canvas.toDataURL('image/png');
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        resolve();
        return;
      }
      downloadBlob(blob, filename);
      resolve();
    }, 'image/png');
  });
}

/**
 * Downloads a Blob as a file in the browser.
 */
function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

/**
 * Downloads arbitrary string content as a client-side file.
 */
function downloadStringAsFile(content: string, filename: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

/**
 * Spatially clusters and sorts widgets by visual reading order:
 * Top-to-bottom (Y rows) and Left-to-right (X columns).
 */
export function sortWidgetsSpatially<T extends { x?: number; y?: number; width?: number; height?: number }>(
  widgets: T[]
): T[] {
  if (!widgets || widgets.length <= 1) return widgets ? [...widgets] : [];

  const list = [...widgets].sort((a, b) => (a.y ?? 0) - (b.y ?? 0));
  const rows: { y: number; height: number; items: T[] }[] = [];

  for (const item of list) {
    const iy = item.y ?? 0;
    const ih = item.height ?? 200;
    const ix = item.x ?? 0;
    const iw = item.width ?? 400;

    let matchedRow: { y: number; height: number; items: T[] } | null = null;
    let minDistance = Infinity;

    for (const r of rows) {
      const overlap = Math.min(iy + ih, r.y + r.height) - Math.max(iy, r.y);
      const minH = Math.min(ih, r.height);
      const yDiff = Math.abs(iy - r.y);

      // Check if this item horizontally overlaps heavily with an existing item in the row (indicating vertical stacking)
      const hasHorizConflict = r.items.some((existing) => {
        const ex = existing.x ?? 0;
        const ew = existing.width ?? 400;
        const overlapX = Math.min(ix + iw, ex + ew) - Math.max(ix, ex);
        return overlapX > 0.4 * Math.min(iw, ew);
      });

      if (!hasHorizConflict && (overlap > minH * 0.3 || yDiff < 75)) {
        if (yDiff < minDistance) {
          minDistance = yDiff;
          matchedRow = r;
        }
      }
    }

    if (matchedRow) {
      matchedRow.items.push(item);
      const minY = Math.min(matchedRow.y, iy);
      const maxY = Math.max(matchedRow.y + matchedRow.height, iy + ih);
      matchedRow.y = minY;
      matchedRow.height = maxY - minY;
    } else {
      rows.push({
        y: iy,
        height: ih,
        items: [item],
      });
    }
  }

  rows.sort((a, b) => a.y - b.y);

  const result: T[] = [];
  for (const r of rows) {
    r.items.sort((a, b) => (a.x ?? 0) - (b.x ?? 0));
    result.push(...r.items);
  }

  return result;
}

/**
 * Main Report Export Service orchestrating PDF, High-Res PNG, and Excel data generation.
 */
export async function exportExecutiveReport(options: ExportReportOptions): Promise<{
  success: boolean;
  filename?: string;
  error?: string;
}> {
  const {
    projectName = 'Parallax_Executive_Report',
    dashboardTitle,
    subtitle,
    scope = 'current',
    format = 'pdf',
    resolutionScale = 2,
    includeHeader = true,
    themeMode = 'dark',
    onProgress,
  } = options;

  const timestamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
  const rawTitle = dashboardTitle?.trim() || projectName.replace(/_/g, ' ').trim() || 'Executive Analytics';
  const cleanProj = (dashboardTitle || projectName).trim().replace(/[^a-zA-Z0-9_-]/g, '_') || 'Executive_Analytics';

  // 1. EXCEL EXPORT (.xlsx)
  if (format === 'xlsx') {
    try {
      if (onProgress) onProgress({ current: 1, total: 2, message: 'Extracting DuckDB tables...' });
      const engine = ParallaxEngine.getInstance();
      await engine.init();

      const { tables } = useCatalogStore.getState();
      const wb = XLSX.utils.book_new();

      for (let i = 0; i < tables.length; i++) {
        const t = tables[i];
        if (onProgress) {
          onProgress({
            current: i + 1,
            total: tables.length,
            message: `Exporting sheet '${t.name}'...`,
          });
        }

        let rows: any[] = [];
        try {
          const res = await engine.rawQuery(`SELECT * FROM ${quoteIdent(t.name)};`);
          rows = res.rows || t.previewRows || [];
        } catch {
          rows = t.previewRows || [];
        }

        const ws = XLSX.utils.json_to_sheet(rows);
        const sheetName = t.name.slice(0, 31); // Excel sheet names max 31 chars
        XLSX.utils.book_append_sheet(wb, ws, sheetName);
      }

      const filename = `${cleanProj}_Dataset_${timestamp}.xlsx`;
      XLSX.writeFile(wb, filename);

      if (onProgress) onProgress({ current: tables.length, total: tables.length, message: 'Done!' });
      return { success: true, filename };
    } catch (err: any) {
      console.error('Excel export failed:', err);
      return { success: false, error: err.message || 'Excel export failed' };
    }
  }

  // 2. STANDALONE HTML WEB APP EXPORT (.html)
  if (format === 'html') {
    try {
      if (onProgress) onProgress({ current: 1, total: 3, message: 'Bundling DuckDB tables and canvas state...' });
      const { pages, activePageId, widgets } = useCanvasStore.getState();
      const { tables } = useCatalogStore.getState();

      // Ensure active page is strictly synchronized and spatially sorted with current live canvas layout
      const syncedPages = pages.map((p) => {
        const rawWidgets = p.id === activePageId ? [...widgets] : (p.widgets || []);
        return {
          ...p,
          widgets: sortWidgetsSpatially(rawWidgets),
        };
      });

      const exportPages = scope === 'all_pages'
        ? syncedPages
        : [syncedPages.find((p) => p.id === activePageId) || syncedPages[0]];

      if (onProgress) onProgress({ current: 2, total: 3, message: 'Generating interactive standalone HTML bundle...' });

      const brandKit = useBrandKitStore.getState().brandKit;
      const htmlContent = await generateStandaloneHtml({
        projectName: cleanProj,
        dashboardTitle: brandKit.reportTitle || rawTitle,
        subtitle: brandKit.reportSubtitle || subtitle?.trim(),
        pages: exportPages,
        tables,
        themeMode: brandKit.backgroundStyle === 'light' ? 'light' : themeMode,
        includeHeader,
        brandKit,
      });

      const filename = `${cleanProj}_Standalone_${timestamp}.html`;
      downloadStringAsFile(htmlContent, filename, 'text/html');

      if (onProgress) onProgress({ current: 3, total: 3, message: 'Done!' });
      return { success: true, filename };
    } catch (err: any) {
      console.error('HTML export failed:', err);
      return { success: false, error: err.message || 'HTML export failed' };
    }
  }

  // 3. VISUAL CANVAS EXPORT (PNG & PDF)
  const allContainers = Array.from(
    document.querySelectorAll<HTMLElement>(
      '#parallax-canvas-container, [data-export-container="true"], .parallax-canvas-container'
    )
  );
  const canvasElement =
    allContainers.find((el) => el.offsetWidth > 0 && el.offsetHeight > 0) || allContainers[0];

  if (!canvasElement || canvasElement.offsetWidth === 0 || canvasElement.offsetHeight === 0) {
    return { success: false, error: 'Active canvas stage element was not found in DOM.' };
  }

  const canvasStore = useCanvasStore.getState();
  const originalPageId = canvasStore.activePageId;
  const pagesToExport = scope === 'all_pages' ? canvasStore.pages : [
    canvasStore.pages.find((p) => p.id === originalPageId) || canvasStore.pages[0],
  ];

  const themeState = useThemeStore.getState();
  const activeBg = themeState.activeTokens['--plx-bg'] || '#0b0f19';
  const bgColor = themeMode === 'light' ? '#f8fafc' : activeBg;
  const textColor = themeMode === 'light' ? '#0f172a' : '#f8fafc';
  const mutedColor = themeMode === 'light' ? '#64748b' : '#94a3b8';

  const originalPan = canvasStore.pan;
  const originalZoom = canvasStore.zoom;
  const originalSelectedId = canvasStore.selectedId;

  try {
    // Deselect active widget and reset pan & zoom to ensure unclipped 1:1 crisp render
    canvasStore.setSelectedId(null);
    canvasStore.setPan({ x: 0, y: 0 });
    canvasStore.setZoom(1.0);
    await new Promise((resolve) => setTimeout(resolve, 80));

    // 2A. SINGLE HIGH-RES PNG EXPORT
    if (format === 'png') {
      if (onProgress) onProgress({ current: 1, total: 1, message: 'Rasterizing high-resolution canvas...' });
      const renderedCanvas = await captureElementToCanvas(canvasElement, resolutionScale, bgColor);
      if (!renderedCanvas || renderedCanvas.width === 0 || renderedCanvas.height === 0) {
        throw new Error('Canvas rasterization failed or returned empty image dimensions.');
      }
      const activePage = pagesToExport[0];
      const pageTitle = (activePage?.title || 'Canvas').replace(/[^a-zA-Z0-9_-]/g, '_');
      const filename = `${cleanProj}_${pageTitle}_${timestamp}.png`;
      await downloadCanvasAsPng(renderedCanvas, filename);
      return { success: true, filename };
    }

    // 2B. MULTI-PAGE EXECUTIVE PDF REPORT
    // Standard A4 Landscape: 297mm x 210mm
    const pdf = new jsPDF({
      orientation: 'landscape',
      unit: 'mm',
      format: 'a4',
      compress: true,
    });

    const pdfWidth = 297;
    const pdfHeight = 210;
    const headerHeight = includeHeader ? 22 : 8;
    const margin = 8;
    const contentWidth = pdfWidth - margin * 2;
    const contentHeight = pdfHeight - headerHeight - margin;

    const filterStore = useFilterStore.getState();
    const activeFilters = filterStore.activeFilters;
    const activeFilterCount = Object.keys(activeFilters).length;
    const brandKit = useBrandKitStore.getState().brandKit;

    for (let i = 0; i < pagesToExport.length; i++) {
      const page = pagesToExport[i];

      if (onProgress) {
        onProgress({
          current: i + 1,
          total: pagesToExport.length,
          message: `Rendering Page ${i + 1} of ${pagesToExport.length}: "${page.title}"...`,
        });
      }

      // Switch to target page if multi-page export
      if (scope === 'all_pages' && page.id !== useCanvasStore.getState().activePageId) {
        useCanvasStore.getState().setActivePage(page.id);
        useCanvasStore.getState().setPan({ x: 0, y: 0 });
        useCanvasStore.getState().setZoom(1.0);
        // Wait for React re-render & chart layouts
        await new Promise((resolve) => setTimeout(resolve, 200));
      }

      // Rasterize the canvas
      const renderedCanvas = await captureElementToCanvas(canvasElement, resolutionScale, bgColor);
      if (!renderedCanvas || renderedCanvas.width === 0 || renderedCanvas.height === 0) {
        throw new Error(`Page ${i + 1} render produced invalid empty dimensions.`);
      }

      const imgData = renderedCanvas.toDataURL('image/png');
      if (!imgData || imgData.length < 50 || imgData === 'data:,') {
        throw new Error(`Page ${i + 1} canvas image data is invalid.`);
      }

      if (i > 0) {
        pdf.addPage('a4', 'landscape');
      }

      // Fill background
      pdf.setFillColor(bgColor);
      pdf.rect(0, 0, pdfWidth, pdfHeight, 'F');

      // Draw Executive Header
      if (includeHeader) {
        const brandTitle = brandKit.reportTitle || dashboardTitle || projectName.replace(/_/g, ' ') || 'Executive Analytics';
        const brandClient = brandKit.clientName;
        const brandSubtitle = brandKit.reportSubtitle || subtitle || page.title;

        // Brand Title
        pdf.setFont('helvetica', 'bold');
        pdf.setFontSize(12);
        pdf.setTextColor(textColor);
        pdf.text(brandTitle.toUpperCase(), margin, 9);

        // Subtitle / Page Title
        pdf.setFont('helvetica', 'normal');
        pdf.setFontSize(8);
        pdf.setTextColor(mutedColor);
        const subText = brandClient ? `${brandClient}  •  ${brandSubtitle}` : `${brandSubtitle}`;
        pdf.text(subText, margin, 14);

        // Right side: Timestamp & Filter Status
        const dateStr = new Date().toLocaleDateString(undefined, {
          year: 'numeric',
          month: 'short',
          day: 'numeric',
          hour: '2-digit',
          minute: '2-digit',
        });
        const filterStr = activeFilterCount > 0 ? `(${activeFilterCount} active filters)` : '';
        const rightMeta = `${dateStr}  ${filterStr}  |  Page ${i + 1} of ${pagesToExport.length}`;
        pdf.setFontSize(8);
        pdf.text(rightMeta, pdfWidth - margin, 11, { align: 'right' });

        // Subtle separator line
        pdf.setDrawColor(mutedColor);
        pdf.setLineWidth(0.2);
        pdf.line(margin, 17, pdfWidth - margin, 17);
      }

      // Calculate aspect-ratio fitted image dimensions
      const canvasAspect = renderedCanvas.width / renderedCanvas.height;
      const targetAspect = contentWidth / contentHeight;

      let drawW = contentWidth;
      let drawH = contentHeight;
      let offsetX = margin;
      let offsetY = headerHeight;

      if (canvasAspect > targetAspect) {
        // Wider than target box
        drawW = contentWidth;
        drawH = contentWidth / canvasAspect;
        offsetY = headerHeight + (contentHeight - drawH) / 2;
      } else {
        // Taller than target box
        drawH = contentHeight;
        drawW = contentHeight * canvasAspect;
        offsetX = margin + (contentWidth - drawW) / 2;
      }

      // Insert image
      pdf.addImage(imgData, 'PNG', offsetX, offsetY, drawW, drawH, undefined, 'FAST');

      // Draw footer disclaimer
      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(7);
      pdf.setTextColor(mutedColor);
      const footerDisclaimer = brandKit.footerDisclaimer || 'Confidential & Proprietary • Parallax Analytics Platform';
      pdf.text(footerDisclaimer, margin, pdfHeight - 4);
      if (brandKit.showParallaxBadge !== false) {
        pdf.text('POWERED BY PARALLAX', pdfWidth - margin, pdfHeight - 4, { align: 'right' });
      }
    }

    // Restore original active page
    if (scope === 'all_pages' && originalPageId !== useCanvasStore.getState().activePageId) {
      useCanvasStore.getState().setActivePage(originalPageId);
    }

    const filename = `${cleanProj}_Executive_Report_${timestamp}.pdf`;
    try {
      const pdfBlob = pdf.output('blob');
      downloadBlob(pdfBlob, filename);
    } catch {
      pdf.save(filename);
    }

    if (onProgress) onProgress({ current: pagesToExport.length, total: pagesToExport.length, message: 'Done!' });
    return { success: true, filename };
  } catch (err: any) {
    console.error('Visual export failed:', err);
    return { success: false, error: err.message || 'Visual export failed' };
  } finally {
    // Restore original pan, zoom, selection, and active page
    canvasStore.setPan(originalPan);
    canvasStore.setZoom(originalZoom);
    if (originalSelectedId) {
      canvasStore.setSelectedId(originalSelectedId);
    }
    if (scope === 'all_pages' && originalPageId !== useCanvasStore.getState().activePageId) {
      useCanvasStore.getState().setActivePage(originalPageId);
    }
  }
}
