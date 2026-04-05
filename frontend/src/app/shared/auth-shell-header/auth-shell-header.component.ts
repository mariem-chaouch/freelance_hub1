import { Component, OnInit } from '@angular/core';
import { Router } from '@angular/router';
import { AuthService } from '../../services/auth.service';
import { NotificationDto, NotificationsService } from '../../services/notifications.service';

@Component({
  selector: 'app-auth-shell-header',
  templateUrl: './auth-shell-header.component.html',
  styleUrls: ['./auth-shell-header.component.scss'],
  standalone: false,
})
export class AuthShellHeaderComponent implements OnInit {
  notifications: NotificationDto[] = [];
  unreadNotificationsCount = 0;
  isNotificationsOpen = false;
  readonly maxVisibleNotifications = 7;

  constructor(
    private router: Router,
    private auth: AuthService,
    private notificationsService: NotificationsService,
  ) {}

  async ngOnInit(): Promise<void> {
    await this.auth.init();
    this.loadNotifications();
  }

  navigateHome(): void {
    void this.router.navigateByUrl('/home');
  }

  openNotifications(): void {
    this.isNotificationsOpen = !this.isNotificationsOpen;
    if (!this.isNotificationsOpen) {
      return;
    }

    this.loadNotifications();
    if (this.unreadNotificationsCount > 0) {
      this.notificationsService.markAllAsRead().subscribe({
        next: () => {
          this.unreadNotificationsCount = 0;
          this.notifications = this.notifications.map((item) => ({ ...item, isRead: true }));
        },
      });
    }
  }

  closeNotifications(): void {
    this.isNotificationsOpen = false;
  }

  get visibleNotifications(): NotificationDto[] {
    return [...this.notifications]
      .sort((left, right) => this.getNotificationTimestamp(right) - this.getNotificationTimestamp(left))
      .slice(0, this.maxVisibleNotifications);
  }

  openNotification(item: NotificationDto): void {
    this.closeNotifications();
    const offerId = this.extractOfferId(item.link);
    if (offerId) {
      void this.router.navigate(['/home'], {
        queryParams: { offer: offerId },
      });
      return;
    }

    if (item.link) {
      void this.router.navigateByUrl(item.link);
    }
  }

  async logout(): Promise<void> {
    await this.auth.logout();
    await this.router.navigateByUrl('/login', { replaceUrl: true });
  }

  private loadNotifications(): void {
    this.notificationsService.getNotifications().subscribe({
      next: ({ notifications, unreadCount }) => {
        this.notifications = notifications;
        this.unreadNotificationsCount = unreadCount;
      },
      error: () => {
        this.notifications = [];
        this.unreadNotificationsCount = 0;
      },
    });
  }

  private extractOfferId(link: string): string {
    const match = link.match(/^\/client-offers\/([^/?#]+)/);
    return match?.[1] || '';
  }

  private getNotificationTimestamp(item: NotificationDto): number {
    if (!item.createdAt) {
      return 0;
    }

    const parsed = new Date(item.createdAt).getTime();
    return Number.isNaN(parsed) ? 0 : parsed;
  }
}
