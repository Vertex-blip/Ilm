import { request } from './client';
import { invalidateStudents } from './students';
import type { AiChatResponse, AiConversation, AiConversationSummary } from '../types/api';

export interface AiChatPayload {
  message: string;
  conversationId: string;
  confirmationId?: string;
  studentId?: number;
  groupCode?: string;
}

export const aiApi = {
  list: () => request<AiConversationSummary[]>('/api/ai/conversations'),
  create: () => request<AiConversationSummary>('/api/ai/conversations', { method: 'POST' }),
  get: (id: string) => request<AiConversation>(`/api/ai/conversations/${encodeURIComponent(id)}`),
  delete: (id: string) => request<void>(`/api/ai/conversations/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  cancel: (id: string) => request<void>(`/api/ai/conversations/${encodeURIComponent(id)}/cancel`, { method: 'POST' }),
  chat: async (payload: AiChatPayload): Promise<AiChatResponse> => {
    try {
      return await request<AiChatResponse>('/api/ai/chat', {
        method: 'POST', body: JSON.stringify(payload),
      });
    } finally {
      // Text confirmations can save learning data without a confirmation ID or action list.
      invalidateStudents();
    }
  },
};
