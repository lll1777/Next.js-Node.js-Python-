import { create } from 'zustand';
import type { Consultation, Message } from '@/types';

interface ConsultationState {
  currentConsultation: Consultation | null;
  messages: Message[];
  isLoading: boolean;
  isSending: boolean;
  hasMoreMessages: boolean;
  
  setCurrentConsultation: (consultation: Consultation | null) => void;
  setMessages: (messages: Message[]) => void;
  addMessage: (message: Message) => void;
  updateConsultationStatus: (status: Consultation['status']) => void;
  setIsLoading: (loading: boolean) => void;
  setIsSending: (sending: boolean) => void;
  setHasMoreMessages: (hasMore: boolean) => void;
  clearConsultation: () => void;
}

export const useConsultationStore = create<ConsultationState>((set, get) => ({
  currentConsultation: null,
  messages: [],
  isLoading: false,
  isSending: false,
  hasMoreMessages: true,
  
  setCurrentConsultation: (consultation) => set({ currentConsultation: consultation }),
  
  setMessages: (messages) => set({ messages }),
  
  addMessage: (message) => {
    const currentMessages = get().messages;
    const exists = currentMessages.some(m => m.id === message.id);
    if (!exists) {
      set({ messages: [...currentMessages, message] });
    }
  },
  
  updateConsultationStatus: (status) => set((state) => ({
    currentConsultation: state.currentConsultation
      ? { ...state.currentConsultation, status }
      : null,
  })),
  
  setIsLoading: (isLoading) => set({ isLoading }),
  setIsSending: (isSending) => set({ isSending }),
  setHasMoreMessages: (hasMoreMessages) => set({ hasMoreMessages }),
  
  clearConsultation: () => set({
    currentConsultation: null,
    messages: [],
    hasMoreMessages: true,
  }),
}));
