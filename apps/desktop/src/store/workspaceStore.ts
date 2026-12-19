import { create } from 'zustand';

export type WorkspaceId = 'forge' | 'constellation' | 'lens' | 'studio';

const WELCOME_DISMISSED_KEY = 'parallax_welcome_dismissed_v1';

const getInitialWelcomeDismissed = (): boolean => {
  try {
    if (typeof localStorage !== 'undefined') {
      return localStorage.getItem(WELCOME_DISMISSED_KEY) === 'true';
    }
  } catch {
    // Ignore storage access errors in restricted contexts
  }
  return false;
};

interface WorkspaceState {
  activeWorkspace: WorkspaceId;
  welcomeDismissed: boolean;
  setActiveWorkspace: (workspace: WorkspaceId) => void;
  dismissWelcome: () => void;
  resetWelcome: () => void;
}

const getInitialWorkspace = (): WorkspaceId => {
  if (typeof window !== 'undefined') {
    const hash = window.location.hash.toLowerCase().replace('#', '');
    if (hash === 'forge' || hash === 'constellation' || hash === 'lens' || hash === 'studio') {
      return hash as WorkspaceId;
    }
  }
  return 'lens';
};

export const useWorkspaceStore = create<WorkspaceState>((set) => ({
  activeWorkspace: getInitialWorkspace(),
  welcomeDismissed: getInitialWelcomeDismissed(),
  setActiveWorkspace: (workspace) => {
    if (typeof window !== 'undefined') {
      window.location.hash = workspace;
    }
    set({ activeWorkspace: workspace });
  },
  dismissWelcome: () => {
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(WELCOME_DISMISSED_KEY, 'true');
      }
    } catch {
      // Ignore storage access errors
    }
    set({ welcomeDismissed: true });
  },
  resetWelcome: () => {
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.removeItem(WELCOME_DISMISSED_KEY);
      }
    } catch {
      // Ignore storage access errors
    }
    set({ welcomeDismissed: false });
  },
}));

if (typeof window !== 'undefined') {
  window.addEventListener('hashchange', () => {
    const hash = window.location.hash.toLowerCase().replace('#', '');
    if (hash === 'forge' || hash === 'constellation' || hash === 'lens' || hash === 'studio') {
      useWorkspaceStore.setState({ activeWorkspace: hash as WorkspaceId });
    }
  });
}
