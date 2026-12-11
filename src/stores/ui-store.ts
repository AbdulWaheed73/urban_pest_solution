import { create } from "zustand";
import { createJSONStorage, persist, type StateStorage } from "zustand/middleware";

export type TableDensity = "comfortable" | "compact";

interface UiState {
  sidebarOpen: boolean;
  setSidebarOpen: (open: boolean) => void;
  tableDensity: TableDensity;
  setTableDensity: (density: TableDensity) => void;
}

const safeStorage: StateStorage = {
  getItem: (name) => {
    try {
      return localStorage.getItem(name);
    } catch {
      return null;
    }
  },
  setItem: (name, value) => {
    try {
      localStorage.setItem(name, value);
    } catch {
      /* storage unavailable (private mode / blocked): state stays in memory */
    }
  },
  removeItem: (name) => {
    try {
      localStorage.removeItem(name);
    } catch {
      /* ignore */
    }
  },
};

export const useUiStore = create<UiState>()(
  persist(
    (set) => ({
      sidebarOpen: true,
      setSidebarOpen: (sidebarOpen) => set({ sidebarOpen }),
      tableDensity: "comfortable",
      setTableDensity: (tableDensity) => set({ tableDensity }),
    }),
    { name: "portal-ui", storage: createJSONStorage(() => safeStorage) },
  ),
);
