import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';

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
  private readonly api = environment.apiUrl.replace(/\/+$/, '');

  constructor(private http: HttpClient) {}

  getNotifications(): Observable<NotificationsResponse> {
    return this.http.get<NotificationsResponse>(`${this.api}/notifications`);
  }

  markAllAsRead(): Observable<{ success: boolean }> {
    return this.http.post<{ success: boolean }>(`${this.api}/notifications/read-all`, {});
  }
}
