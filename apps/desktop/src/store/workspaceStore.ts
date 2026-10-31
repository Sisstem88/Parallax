import { create } from 'zustand';

export type WorkspaceId = 'forge' | 'constellation' | 'lens';

interface WorkspaceState {
  activeWorkspace: WorkspaceId;
  setActiveWorkspace: (workspace: WorkspaceId) => void;
}

const getInitialWorkspace = (): WorkspaceId => {
  if (typeof window !== 'undefined') {
    const hash = window.location.hash.toLowerCase().replace('#', '');
    if (hash === 'forge' || hash === 'constellation' || hash === 'lens') {
      return hash as WorkspaceId;
    }
  }
  return 'lens';
};

export const useWorkspaceStore = create<WorkspaceState>((set) => ({
  activeWorkspace: getInitialWorkspace(),
  setActiveWorkspace: (workspace) => {
    if (typeof window !== 'undefined') {
      window.location.hash = workspace;
    }
    set({ activeWorkspace: workspace });
  },
}));

if (typeof window !== 'undefined') {
  window.addEventListener('hashchange', () => {
    const hash = window.location.hash.toLowerCase().replace('#', '');
    if (hash === 'forge' || hash === 'constellation' || hash === 'lens') {
      useWorkspaceStore.setState({ activeWorkspace: hash as WorkspaceId });
    }
  });
}
