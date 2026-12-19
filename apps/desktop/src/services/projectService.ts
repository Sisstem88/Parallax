import { ParallaxEngine, quoteIdent } from '@parallax/query-client';
import { useCatalogStore, TableSummary, syncMemoryCacheFromCatalog } from '../store/catalogStore';
import { useRelationshipStore, TableNodePosition, SchemaRelationship } from '../store/relationshipStore';
import { useMeasureStore, MetricDefinition } from '../store/measureStore';
import { useCanvasStore } from '../store/canvasStore';
import { CanvasPage, BrandKitConfig } from '../components/canvas/canvasTypes';
import { useThemeStore, ThemeTokens } from '../store/themeStore';
import { useWorkspaceStore } from '../store/workspaceStore';
import { useBrandKitStore } from '../store/brandKitStore';
import { get as idbGet, set as idbSet } from 'idb-keyval';

const IDB_METADATA_KEY = 'parallax_catalog_metadata_v2';
const IDB_DATA_KEY = 'parallax_catalog_data_v2';
const LOCAL_STORAGE_KEY_PAGES = 'parallax_canvas_pages_v1';
const LOCAL_STORAGE_KEY_ACTIVE_PAGE = 'parallax_canvas_active_page_v1';
const LOCAL_STORAGE_KEY_WIDGETS = 'parallax_canvas_widgets_v3';
const LOCAL_STORAGE_KEY_VIEWPORT = 'parallax_canvas_viewport_v3';

export interface ParallaxProjectMetadata {
  id: string;
  name: string;
  createdAt: string;
  updatedAt: string;
  description?: string;
  appVersion: string;
}

export interface ParallaxProjectBundle {
  format: 'PARALLAX_PROJECT';
  version: 1;
  metadata: ParallaxProjectMetadata;
  theme: {
    activeThemeId: string;
    customTokens?: ThemeTokens | Record<string, string>;
  };
  catalog: {
    tables: TableSummary[];
    tableData: Record<string, any[]>;
  };
  relationships: {
    nodes: Record<string, TableNodePosition>;
    relationships: SchemaRelationship[];
  };
  measures: Record<string, MetricDefinition>;
  canvas: {
    pages: CanvasPage[];
    activePageId: string;
  };
  brandKit?: BrandKitConfig;
}

/**
 * Builds the complete, self-contained project bundle from the live stores and DuckDB.
 */
export async function buildCurrentProjectBundle(
  projectName = 'Parallax_Executive_Dashboard',
  description?: string
): Promise<ParallaxProjectBundle> {
  const engine = ParallaxEngine.getInstance();
  await engine.init();

  const catalogState = useCatalogStore.getState();
  const relState = useRelationshipStore.getState();
  const measureState = useMeasureStore.getState();
  const canvasState = useCanvasStore.getState();
  const themeState = useThemeStore.getState();

  // Extract complete table data directly from DuckDB virtual tables
  const tableData: Record<string, any[]> = {};
  const savedIdbData = (await idbGet<Record<string, any[]>>(IDB_DATA_KEY)) || {};

  for (const table of catalogState.tables) {
    try {
      const res = await engine.rawQuery(`SELECT * FROM ${quoteIdent(table.name)};`);
      if (res && Array.isArray(res.rows) && res.rows.length > 0) {
        tableData[table.name] = res.rows;
      } else if (savedIdbData[table.name]) {
        tableData[table.name] = savedIdbData[table.name];
      } else {
        tableData[table.name] = table.previewRows || [];
      }
    } catch {
      tableData[table.name] = savedIdbData[table.name] || table.previewRows || [];
    }
  }

  const now = new Date().toISOString();

  return {
    format: 'PARALLAX_PROJECT',
    version: 1,
    metadata: {
      id: `proj_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`,
      name: projectName,
      createdAt: now,
      updatedAt: now,
      description: description || 'Local-first Parallax analytical project',
      appVersion: '0.2.1',
    },
    theme: {
      activeThemeId: themeState.activeThemeId,
      customTokens: themeState.activeTokens,
    },
    catalog: {
      tables: catalogState.tables,
      tableData,
    },
    relationships: {
      nodes: relState.nodes,
      relationships: relState.relationships,
    },
    measures: measureState.measures,
    canvas: {
      pages: canvasState.pages,
      activePageId: canvasState.activePageId,
    },
    brandKit: useBrandKitStore.getState().brandKit,
  };
}

/**
 * Serializes the current project bundle and initiates a browser download of the `.plx` file.
 */
export async function exportProjectToFile(
  projectName = 'Parallax_Dashboard'
): Promise<{ success: boolean; fileName: string; error?: string }> {
  try {
    const cleanName = projectName.trim().replace(/[^a-zA-Z0-9_-]/g, '_') || 'Parallax_Dashboard';
    const fileName = `${cleanName}.plx`;
    const bundle = await buildCurrentProjectBundle(cleanName);
    const jsonStr = JSON.stringify(bundle, null, 2);

    const blob = new Blob([jsonStr], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);

    return { success: true, fileName };
  } catch (err: any) {
    console.error('Failed to export .plx project:', err);
    return { success: false, fileName: '', error: err.message || 'Export failed' };
  }
}

/**
 * Reads, validates, and restores an entire `.plx` project bundle into Parallax.
 */
export async function loadProjectFromFile(
  fileOrJson: File | string
): Promise<{ success: boolean; projectName?: string; error?: string }> {
  try {
    let jsonText: string;
    if (typeof fileOrJson === 'string') {
      jsonText = fileOrJson;
    } else {
      jsonText = await fileOrJson.text();
    }

    const bundle: ParallaxProjectBundle = JSON.parse(jsonText);

    // Validate project schema
    if (bundle.format !== 'PARALLAX_PROJECT') {
      throw new Error("Invalid project format. Expected 'PARALLAX_PROJECT'.");
    }
    if (bundle.version !== 1) {
      throw new Error(`Unsupported project schema version: ${bundle.version}.`);
    }

    const engine = ParallaxEngine.getInstance();
    await engine.init();

    // 1. Restore Tables into DuckDB & Catalog Store
    if (bundle.catalog?.tables && Array.isArray(bundle.catalog.tables)) {
      const dataMap = bundle.catalog.tableData || {};
      for (const t of bundle.catalog.tables) {
        const rows = dataMap[t.name] || t.previewRows || [];
        if (rows.length > 0) {
          try {
            await engine.registerTable(t.name, rows);
          } catch (tblErr) {
            console.warn(`Failed to register table '${t.name}' during project restore:`, tblErr);
          }
        }
      }

      syncMemoryCacheFromCatalog(bundle.catalog.tables, dataMap);

      useCatalogStore.setState({
        tables: bundle.catalog.tables,
        selectedTableName: bundle.catalog.tables[0]?.name || null,
        filterQuery: '',
      });

      // Persist to IndexedDB
      await idbSet(IDB_METADATA_KEY, bundle.catalog.tables);
      if (dataMap && Object.keys(dataMap).length > 0) {
        await idbSet(IDB_DATA_KEY, dataMap);
      }
    }

    // 2. Restore Constellation Relationships & Node Coordinates
    if (bundle.relationships) {
      useRelationshipStore.setState({
        nodes: bundle.relationships.nodes || {},
        relationships: bundle.relationships.relationships || [],
        selectedEdgeId: null,
      });
    }

    // 3. Restore Metric Vault Measures
    if (bundle.measures && typeof bundle.measures === 'object') {
      useMeasureStore.setState({
        measures: bundle.measures,
        isDrawerOpen: false,
        isEditorOpen: false,
        editingMeasureId: null,
      });
    }

    // 4. Restore Multi-Page Canvas
    if (bundle.canvas?.pages && Array.isArray(bundle.canvas.pages) && bundle.canvas.pages.length > 0) {
      const activeId = bundle.canvas.activePageId || bundle.canvas.pages[0].id;
      const activePage = bundle.canvas.pages.find((p) => p.id === activeId) || bundle.canvas.pages[0];

      useCanvasStore.setState({
        pages: bundle.canvas.pages,
        activePageId: activePage.id,
        widgets: activePage.widgets,
        pan: activePage.pan,
        zoom: activePage.zoom,
        selectedId: null,
        configModalWidgetId: null,
      });

      // Synchronize with localStorage
      try {
        localStorage.setItem(LOCAL_STORAGE_KEY_PAGES, JSON.stringify(bundle.canvas.pages));
        localStorage.setItem(LOCAL_STORAGE_KEY_ACTIVE_PAGE, activePage.id);
        localStorage.setItem(LOCAL_STORAGE_KEY_WIDGETS, JSON.stringify(activePage.widgets));
        localStorage.setItem(
          LOCAL_STORAGE_KEY_VIEWPORT,
          JSON.stringify({ pan: activePage.pan, zoom: activePage.zoom })
        );
      } catch (storageErr) {
        console.warn('Failed to save restored pages to localStorage:', storageErr);
      }
    }

    // 5. Restore Theme
    if (bundle.theme?.activeThemeId) {
      useThemeStore.getState().setTheme(bundle.theme.activeThemeId);
    }

    // 6. Restore Corporate Brand Kit
    if (bundle.brandKit) {
      useBrandKitStore.getState().setBrandKit(bundle.brandKit);
    }

    // Switch to Lens view
    useWorkspaceStore.getState().setActiveWorkspace('lens');

    const projName = bundle.metadata?.name || 'Untitled Project';
    useThemeStore.getState().setToast(`Opened project "${projName}" successfully.`);

    return { success: true, projectName: projName };
  } catch (err: any) {
    console.error('Failed to load .plx project:', err);
    return { success: false, error: err.message || 'Failed to load project bundle.' };
  }
}

/**
 * Triggers native system file picker to select and load a `.plx` project file.
 */
export async function openProjectFileDialog(): Promise<{
  success: boolean;
  projectName?: string;
  error?: string;
}> {
  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.plx,application/json';
    input.onchange = async () => {
      if (input.files && input.files.length > 0) {
        const file = input.files[0];
        const res = await loadProjectFromFile(file);
        resolve(res);
      } else {
        resolve({ success: false, error: 'No file selected' });
      }
    };
    input.click();
  });
}
