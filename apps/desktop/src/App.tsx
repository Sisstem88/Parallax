import React, { useEffect } from 'react';
import { AppErrorBoundary } from './components/AppErrorBoundary';
import { WindowHeader } from './components/WindowHeader';
import { LensWorkspace } from './components/workspaces/LensWorkspace';
import { ForgeWorkspace } from './components/workspaces/ForgeWorkspace';
import { ConstellationWorkspace } from './components/workspaces/ConstellationWorkspace';
import { StudioWorkspace } from './components/workspaces/StudioWorkspace';
import { ThemeStudioModal } from './components/ThemeStudioModal';
import { McpConnectionModal } from './components/mcp/McpConnectionModal';
import { MeasureCatalogDrawer } from './components/vault/MeasureCatalogDrawer';
import { MeasureEditorModal } from './components/vault/MeasureEditorModal';
import { useWorkspaceStore } from './store/workspaceStore';
import { useThemeStore } from './store/themeStore';
import { useCatalogStore, initCatalogPersistence } from './store/catalogStore';
import { useRelationshipStore } from './store/relationshipStore';
import { parallaxMcpBridge } from './services/mcpBridge';
import { Sparkles } from 'lucide-react';

export const App: React.FC = () => {
  const { activeWorkspace } = useWorkspaceStore();
  const { toastMessage } = useThemeStore();

  useEffect(() => {
    // Initialize Parallax MCP Agent Bridge (Port 7979)
    parallaxMcpBridge.init();

    initCatalogPersistence()
      .then(() => {
        const tables = useCatalogStore.getState().tables;
        if (tables.length > 1) {
          const relStore = useRelationshipStore.getState();
          relStore.ensureNodesExist(tables.map((t) => ({ name: t.name, type: t.type })));
          relStore.pruneOrphanedRelationships(tables);
          if (relStore.relationships.length === 0) {
            relStore.autoDetectRelationships(tables);
          }
        }
      })
      .catch((err) => {
        console.warn('Catalog initialization failed:', err);
      });

    return () => {
      parallaxMcpBridge.destroy();
    };
  }, []);

  return (
    <AppErrorBoundary>
      <div className="w-screen h-screen flex flex-col overflow-hidden bg-[var(--plx-bg)] text-[var(--plx-text)] font-display transition-colors duration-200">
        {/* Top Window Navigation & Chrome */}
        <WindowHeader />

        {/* Main Workspace Viewport */}
        <main className="flex-1 overflow-hidden relative z-0">
          <div className={`w-full h-full ${activeWorkspace === 'lens' ? 'block' : 'hidden'}`}>
            <LensWorkspace />
          </div>
          <div className={`w-full h-full ${activeWorkspace === 'forge' ? 'block' : 'hidden'}`}>
            <ForgeWorkspace />
          </div>
          <div className={`w-full h-full ${activeWorkspace === 'constellation' ? 'block' : 'hidden'}`}>
            <ConstellationWorkspace />
          </div>
          <div className={`w-full h-full ${activeWorkspace === 'studio' ? 'block' : 'hidden'}`}>
            <StudioWorkspace />
          </div>
        </main>

        {/* Theme Studio Modal */}
        <ThemeStudioModal />

        {/* Model Context Protocol (AI Connection) Modal */}
        <McpConnectionModal />

        {/* Vault: Reusable Measure Catalog Drawer & Editor Modal */}
        <MeasureCatalogDrawer />
        <MeasureEditorModal />

        {/* Global Interactive Feedback Toast */}
        {toastMessage && (
          <div className="fixed bottom-6 right-6 z-50 flex items-center gap-2.5 px-4 py-2.5 rounded-xl bg-[var(--plx-surface)] border border-[var(--plx-border-hover)] text-[var(--plx-text)] shadow-2xl text-xs font-mono animate-in fade-in slide-in-from-bottom-2 duration-150">
            <Sparkles className="w-4 h-4 text-[var(--prism-primary)] shrink-0" />
            <span>{toastMessage}</span>
          </div>
        )}
      </div>
    </AppErrorBoundary>
  );
};

export default App;
