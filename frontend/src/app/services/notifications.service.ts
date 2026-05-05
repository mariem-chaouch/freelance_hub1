import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, catchError, shareReplay, tap, throwError } from 'rxjs';
import { buildApiUrl, getApiBaseCandidates, getPrimaryApiBase } from './api-config';

export interface NotificationDto {
  id: string;
  type: string;
  title: string;
  message: string;
  link: string;
  isRead: boolean;
  createdAt: string | null;
  updatedAt: string | null;
}

interface NotificationsResponse {
  notifications: NotificationDto[];
  unreadCount: number;
}

@Injectable({ providedIn: 'root' })
export class NotificationsService {
  private readonly api = getPrimaryApiBase();
  private readonly cacheTtlMs = 15_000;
  private cache$?: Observable<NotificationsResponse>;
  private cacheExpiresAt = 0;

  constructor(private http: HttpClient) {}

  getNotifications(forceRefresh = false): Observable<NotificationsResponse> {
    const now = Date.now();
    if (!forceRefresh && this.cache$ && now < this.cacheExpiresAt) {
      return this.cache$;
    }

    this.cache$ = this.getWithApiFallback<NotificationsResponse>('/notifications').pipe(shareReplay(1));
    this.cacheExpiresAt = now + this.cacheTtlMs;
    return this.cache$;
  }

  markAllAsRead(): Observable<{ success: boolean }> {
    return this.postWithApiFallback<{ success: boolean }>('/notifications/read-all', {}).pipe(
      tap(() => this.clearCache())
    );
  }

  clearCache(): void {
    this.cache$ = undefined;
    this.cacheExpiresAt = 0;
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
