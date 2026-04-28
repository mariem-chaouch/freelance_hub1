import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import {
  ConversationListResponse,
  ConversationResponse,
  MessageListResponse,
  MessageResponse,
} from './messages.data';

@Injectable({ providedIn: 'root' })
export class MessagesService {
  private readonly api = 'http://localhost:8000/messages';

  constructor(private http: HttpClient) {}

  getConversations(): Observable<ConversationListResponse> {
    return this.http.get<ConversationListResponse>(`${this.api}/conversations`);
  }

  getConversation(conversationId: string): Observable<ConversationResponse> {
    return this.http.get<ConversationResponse>(`${this.api}/conversations/${conversationId}`);
  }

  createConversation(participantId: string): Observable<ConversationResponse> {
    return this.http.post<ConversationResponse>(`${this.api}/conversations`, { participantId });
  }

  getMessages(conversationId: string, page = 1, pageSize = 20): Observable<MessageListResponse> {
    return this.http.get<MessageListResponse>(
      `${this.api}/conversations/${conversationId}/items?page=${page}&page_size=${pageSize}`,
    );
  }

  sendMessage(conversationId: string, content: string, file?: File | null): Observable<MessageResponse> {
    if (file) {
      const payload = new FormData();
      payload.append('content', content);
      payload.append('type', file.type.startsWith('image/') ? 'image' : 'file');
      payload.append('file', file);
      return this.http.post<MessageResponse>(`${this.api}/conversations/${conversationId}/items`, payload);
    }

    return this.http.post<MessageResponse>(`${this.api}/conversations/${conversationId}/items`, {
      content,
      type: 'text',
    });
  }
}
