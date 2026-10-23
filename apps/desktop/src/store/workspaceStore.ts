import { create } from 'zustand';

export type WorkspaceId = 'forge' | 'constellation' | 'lens';

interface WorkspaceState {
  activeWorkspace: WorkspaceId;
  setActiveWorkspace: (workspace: WorkspaceId) => void;
}

export const useWorkspaceStore = create<WorkspaceState>((set) => ({
  activeWorkspace: 'lens', // default per specification
  setActiveWorkspace: (workspace) => set({ activeWorkspace: workspace }),
}));
