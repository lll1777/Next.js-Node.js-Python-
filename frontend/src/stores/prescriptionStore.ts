import { create } from 'zustand';
import type { Prescription, PrescriptionItem, Medicine } from '@/types';

interface PrescriptionState {
  currentPrescription: Prescription | null;
  draftItems: PrescriptionItem[];
  isLoading: boolean;
  
  setCurrentPrescription: (prescription: Prescription | null) => void;
  setDraftItems: (items: PrescriptionItem[]) => void;
  addDraftItem: (item: PrescriptionItem) => void;
  updateDraftItem: (itemId: string, updates: Partial<PrescriptionItem>) => void;
  removeDraftItem: (itemId: string) => void;
  clearDraftItems: () => void;
  setIsLoading: (loading: boolean) => void;
  clearPrescription: () => void;
}

export const usePrescriptionStore = create<PrescriptionState>((set, get) => ({
  currentPrescription: null,
  draftItems: [],
  isLoading: false,
  
  setCurrentPrescription: (prescription) => set({ currentPrescription: prescription }),
  
  setDraftItems: (items) => set({ draftItems: items }),
  
  addDraftItem: (item) => {
    const currentItems = get().draftItems;
    const exists = currentItems.some(i => i.id === item.id);
    if (!exists) {
      set({ draftItems: [...currentItems, item] });
    }
  },
  
  updateDraftItem: (itemId, updates) => set((state) => ({
    draftItems: state.draftItems.map((item) =>
      item.id === itemId ? { ...item, ...updates } : item
    ),
  })),
  
  removeDraftItem: (itemId) => set((state) => ({
    draftItems: state.draftItems.filter((item) => item.id !== itemId),
  })),
  
  clearDraftItems: () => set({ draftItems: [] }),
  
  setIsLoading: (isLoading) => set({ isLoading }),
  
  clearPrescription: () => set({
    currentPrescription: null,
    draftItems: [],
  }),
}));
