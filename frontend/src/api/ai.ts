import { request } from './client';
import type { AiChatResponse } from '../types/api';

export const aiApi = {
  chat: (message: string, previewOnly = false): Promise<AiChatResponse> =>
    request<AiChatResponse>('/api/ai/chat', {
      method: 'POST',
      body: JSON.stringify({ message, previewOnly }),
    }),
};
