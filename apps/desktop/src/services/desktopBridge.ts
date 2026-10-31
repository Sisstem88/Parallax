/**
 * Desktop Bridge & Native Tauri v2 Interop for Parallax
 * Provides native file dialogs, file reading, and Apogee workspace sync
 * with seamless fallback to standard browser Web APIs.
 */

export interface ApogeeSyncResult {
  success: boolean;
  sourcePath?: string;
  taskCount?: number;
  coreCount?: number;
  error?: string;
}

export function isTauri(): boolean {
  if (typeof window === 'undefined') return false;
  return Boolean((window as any).__TAURI_INTERNALS__ || (window as any).__TAURI__);
}

/**
 * Native file picker that opens system dialog in Tauri or fallback input in browser.
 */
export async function pickDataFile(): Promise<File | null> {
  if (isTauri()) {
    try {
      const { open } = await import('@tauri-apps/plugin-dialog');
      const { readFile } = await import('@tauri-apps/plugin-fs');

      const selected = await open({
        multiple: false,
        filters: [
          {
            name: 'Supported Datasets (*.xlsx, *.xls, *.csv, *.apogee, *.json, *.parquet)',
            extensions: ['xlsx', 'xls', 'csv', 'apogee', 'json', 'parquet'],
          },
          { name: 'Excel Workbooks (*.xlsx, *.xls)', extensions: ['xlsx', 'xls'] },
          { name: 'CSV Delimited (*.csv)', extensions: ['csv'] },
          { name: 'Apogee Workspaces (*.apogee, *.json)', extensions: ['apogee', 'json'] },
          { name: 'Apache Parquet (*.parquet)', extensions: ['parquet'] },
        ],
      });

      if (!selected || typeof selected !== 'string') return null;

      const bytes = await readFile(selected);
      const fileName = selected.split(/[\\/]/).pop() || 'dataset';
      return new File([bytes], fileName);
    } catch (err) {
      console.warn('Native dialog failed, falling back to browser picker:', err);
    }
  }

  // Web Browser Fallback
  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.xlsx,.xls,.csv,.apogee,.json,.parquet';
    input.style.display = 'none';

    input.onchange = () => {
      const file = input.files?.[0] || null;
      document.body.removeChild(input);
      resolve(file);
    };

    input.oncancel = () => {
      document.body.removeChild(input);
      resolve(null);
    };

    document.body.appendChild(input);
    input.click();
  });
}

/**
 * Discovers and syncs Apogee workspace directly from native file picker or prompt.
 */
export async function syncApogeeWorkspace(): Promise<{ file: File; path: string } | null> {
  // Open native or web file dialog filtered to Apogee files
  if (isTauri()) {
    try {
      const { open } = await import('@tauri-apps/plugin-dialog');
      const { readFile } = await import('@tauri-apps/plugin-fs');

      const selected = await open({
        multiple: false,
        title: 'Select Apogee Workspace File',
        filters: [
          { name: 'Apogee Workspace (*.apogee, *.json)', extensions: ['apogee', 'json'] },
        ],
      });

      if (selected && typeof selected === 'string') {
        const bytes = await readFile(selected);
        const fileName = selected.split(/[\\/]/).pop() || 'workspace.apogee';
        const file = new File([bytes], fileName, { type: 'application/json' });
        return { file, path: selected };
      }
    } catch (err) {
      console.warn('Native Apogee file picker failed, falling back to browser picker:', err);
    }
  }

  // Web Browser Fallback
  const file = await pickDataFile();
  if (file && (file.name.endsWith('.apogee') || file.name.endsWith('.json'))) {
    return { file, path: file.name };
  }

  return null;
}
