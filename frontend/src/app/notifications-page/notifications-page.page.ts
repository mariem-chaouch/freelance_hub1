import { Component } from '@angular/core';
import { Router } from '@angular/router';
import { finalize } from 'rxjs';
import { NotificationDto, NotificationsService } from '../services/notifications.service';

@Component({
  selector: 'app-notifications-page',
  templateUrl: './notifications-page.page.html',
  styleUrls: ['./notifications-page.page.scss'],
  standalone: false,
})
export class NotificationsPage {
  notifications: NotificationDto[] = [];
  unreadCount = 0;
  isLoading = false;
  errorMessage = '';

  constructor(
    private notificationsService: NotificationsService,
    private router: Router,
  ) {}

  ionViewWillEnter(): void {
    this.loadNotifications();
  }

  loadNotifications(): void {
    this.isLoading = true;
    this.errorMessage = '';

    this.notificationsService
      .getNotifications()
      .pipe(finalize(() => (this.isLoading = false)))
      .subscribe({
        next: ({ notifications, unreadCount }) => {
          this.notifications = notifications;
          this.unreadCount = unreadCount;
          if (unreadCount > 0) {
            this.notificationsService.markAllAsRead().subscribe({
              next: () => {
                this.notificationsService.clearCache();
                this.unreadCount = 0;
                this.notifications = this.notifications.map((item) => ({ ...item, isRead: true }));
              },
            });
          }
        },
        error: (error) => {
          this.errorMessage = error?.error?.message || 'Impossible de charger les notifications.';
          this.notifications = [];
          this.unreadCount = 0;
        },
      });
  }

  openNotification(item: NotificationDto): void {
    if (item.link) {
      void this.router.navigateByUrl(item.link);
    }
  }
}
