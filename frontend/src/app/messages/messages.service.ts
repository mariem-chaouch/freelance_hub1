import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, catchError, shareReplay, tap, throwError } from 'rxjs';
import {
  ConversationDealPayload,
  ConversationListResponse,
  ConversationResponse,
  MessageListResponse,
  MessageResponse,
} from './messages.data';
import { buildApiUrl, getApiBaseCandidates, getPrimaryApiBase } from '../services/api-config';

@Injectable({ providedIn: 'root' })
export class MessagesService {
  private readonly api = `${getPrimaryApiBase()}/messages`;
  private readonly conversationsCacheTtlMs = 10_000;
  private conversationsCache$?: Observable<ConversationListResponse>;
  private conversationsCacheExpiresAt = 0;

  constructor(private http: HttpClient) {}

  getConversations(forceRefresh = false): Observable<ConversationListResponse> {
    const now = Date.now();
    if (!forceRefresh && this.conversationsCache$ && now < this.conversationsCacheExpiresAt) {
      return this.conversationsCache$;
    }

    this.conversationsCache$ = this.getWithApiFallback<ConversationListResponse>('/messages/conversations').pipe(
      shareReplay(1)
    );
    this.conversationsCacheExpiresAt = now + this.conversationsCacheTtlMs;
    return this.conversationsCache$;
  }

  getConversation(conversationId: string): Observable<ConversationResponse> {
    return this.getWithApiFallback<ConversationResponse>(`/messages/conversations/${conversationId}`);
  }

  createConversation(participantId: string, productId?: string | null): Observable<ConversationResponse> {
    return this.postWithApiFallback<ConversationResponse>('/messages/conversations', { participantId, productId }).pipe(
      tap(() => this.clearConversationsCache())
    );
  }

  createDeal(conversationId: string, payload: ConversationDealPayload): Observable<ConversationResponse> {
    return this.postWithApiFallback<ConversationResponse>(`/messages/conversations/${conversationId}/deal`, payload).pipe(
      tap(() => this.clearConversationsCache())
    );
  }

  getMessages(conversationId: string, page = 1, pageSize = 20): Observable<MessageListResponse> {
    return this.getWithApiFallback<MessageListResponse>(
      `/messages/conversations/${conversationId}/items?page=${page}&page_size=${pageSize}`,
    );
  }

  sendMessage(conversationId: string, content: string, file?: File | null): Observable<MessageResponse> {
    if (file) {
      const payload = new FormData();
      payload.append('content', content);
      payload.append('type', file.type.startsWith('image/') ? 'image' : 'file');
      payload.append('file', file);
      return this.postWithApiFallback<MessageResponse>(`/messages/conversations/${conversationId}/items`, payload).pipe(
        tap(() => this.clearConversationsCache())
      );
    }

    return this.postWithApiFallback<MessageResponse>(`/messages/conversations/${conversationId}/items`, {
      content,
      type: 'text',
    }).pipe(tap(() => this.clearConversationsCache()));
  }

  clearConversationsCache(): void {
    this.conversationsCache$ = undefined;
    this.conversationsCacheExpiresAt = 0;
  }

  private getWithApiFallback<T>(path: string): Observable<T> {
    return this.requestWithApiFallback<T>('get', path);
  }

  private postWithApiFallback<T>(path: string, body: unknown): Observable<T> {
    return this.requestWithApiFallback<T>('post', path, body);
  }

  private requestWithApiFallback<T>(method: 'get' | 'post', path: string, body?: unknown): Observable<T> {
    const endpoints = getApiBaseCandidates().map((base) => buildApiUrl(base, path));

    const attempt = (index: number): Observable<T> => {
      const request$ = method === 'get'
        ? this.http.get<T>(endpoints[index])
        : this.http.post<T>(endpoints[index], body);

      return request$.pipe(
        catchError((error) => {
          const isNetworkError = error?.status === 0;
          const hasNext = index < endpoints.length - 1;
          if (isNetworkError && hasNext) {
            return attempt(index + 1);
          }
          return throwError(() => error);
        })
      );
    };

    return attempt(0);
  }
}
