import { create } from 'zustand';

export type RightPanelTab = 'properties' | 'comments';

interface FiltersState {
  ownerIds: string[];
  topicIds: string[];
  dataTypeKeys: string[];
}

interface EditorState {
  selectedYear: number | null; // null = 전체
  selectedNodeId: string | null;
  selectedEdgeId: string | null;
  rightTab: RightPanelTab;
  snapToGrid: boolean;
  filters: FiltersState;
  activeModal: null | 'snapshot' | 'share' | 'export' | 'dataTypes' | 'topics' | 'ai';

  setSelectedYear: (year: number | null) => void;
  selectNode: (nodeId: string | null) => void;
  selectEdge: (edgeId: string | null) => void;
  setRightTab: (tab: RightPanelTab) => void;
  toggleSnap: () => void;
  toggleFilter: (key: keyof FiltersState, value: string) => void;
  clearFilters: () => void;
  setActiveModal: (modal: EditorState['activeModal']) => void;
  reset: () => void;
}

const emptyFilters: FiltersState = {
  ownerIds: [],
  topicIds: [],
  dataTypeKeys: [],
};

export const useEditorStore = create<EditorState>((set) => ({
  selectedYear: null,
  selectedNodeId: null,
  selectedEdgeId: null,
  rightTab: 'properties',
  snapToGrid: true,
  filters: emptyFilters,
  activeModal: null,

  setSelectedYear: (year) => set({ selectedYear: year }),
  selectNode: (nodeId) => set({ selectedNodeId: nodeId, selectedEdgeId: null }),
  selectEdge: (edgeId) => set({ selectedEdgeId: edgeId, selectedNodeId: null }),
  setRightTab: (tab) => set({ rightTab: tab }),
  toggleSnap: () => set((s) => ({ snapToGrid: !s.snapToGrid })),
  toggleFilter: (key, value) =>
    set((s) => {
      const current = s.filters[key];
      const next = current.includes(value)
        ? current.filter((v) => v !== value)
        : [...current, value];
      return { filters: { ...s.filters, [key]: next } };
    }),
  clearFilters: () => set({ filters: emptyFilters }),
  setActiveModal: (modal) => set({ activeModal: modal }),
  reset: () =>
    set({
      selectedYear: null,
      selectedNodeId: null,
      selectedEdgeId: null,
      rightTab: 'properties',
      filters: emptyFilters,
      activeModal: null,
    }),
}));
