import { Component, OnDestroy } from '@angular/core';
import { Router } from '@angular/router';
import { Subscription, finalize, interval } from 'rxjs';
import { AuthService } from '../services/auth.service';
import { ConversationSummary } from './messages.data';
import { MessagesService } from './messages.service';

@Component({
  selector: 'app-messages',
  templateUrl: './messages.page.html',
  styles: [`
    :host {
      --primary-blue: #0a7cff;
      --text-primary: #111827;
      --text-secondary: #6b7280;
      --text-light: #9ca3af;
      --border-light: #e5e7eb;
      --bg-soft: #f3f4f6;
    }

    ion-content {
      --background: #ffffff;
      --padding-bottom: 92px;
    }

    ion-header ion-toolbar.top-toolbar {
      --background: #ffffff;
      --border-width: 0;
      --min-height: 64px;
      padding: 0 14px;
      border-bottom: 1px solid var(--border-light);
    }

    .messages-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      width: 100%;
      height: 100%;
      padding: 10px 0;
    }

    .messages-header-main {
      display: flex;
      align-items: center;
      gap: 12px;
      cursor: pointer;
      min-width: 0;
    }

    .messages-header-avatar {
      width: 36px;
      height: 36px;
    }

    .messages-header-copy {
      display: flex;
      flex-direction: column;
      min-width: 0;
    }

    .messages-header-title {
      font-weight: 600;
      font-size: 18px;
      color: var(--text-primary);
      line-height: 1.1;
    }

    .messages-header-subtitle {
      font-size: 12px;
      color: var(--text-light);
      line-height: 1.2;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }

    .messages-header-badge {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      padding: 7px 11px;
      border-radius: 999px;
      background: #eff6ff;
      color: var(--primary-blue);
      font-size: 12px;
      font-weight: 600;
    }

    .messages-page {
      padding: 0;
    }

    .messages-panel {
      min-height: 100%;
      padding: 12px 16px 8px;
      background: #ffffff;
    }

    .search-bar {
      display: flex;
      align-items: center;
      gap: 10px;
      background: var(--bg-soft);
      border: 1px solid var(--border-light);
      border-radius: 12px;
      padding: 10px 12px;
      margin-bottom: 16px;
    }

    .search-bar ion-icon {
      font-size: 18px;
      color: var(--text-light);
    }

    .search-bar input {
      border: 0;
      outline: 0;
      width: 100%;
      background: transparent;
      font-size: 14px;
      color: var(--text-primary);
    }

    .info-state {
      border-radius: 12px;
      padding: 12px 14px;
      margin-bottom: 14px;
      font-size: 14px;
      border: 1px solid var(--border-light);
    }

    .info-state.loading,
    .info-state.empty {
      background: var(--bg-soft);
      color: var(--text-secondary);
    }

    .info-state.error {
      background: #fff4f2;
      color: #b42318;
      border-color: rgba(180, 35, 24, 0.12);
    }

    .conversation-list {
      display: flex;
      flex-direction: column;
    }

    .conversation-item {
      width: 100%;
      border: 0;
      border-bottom: 1px solid var(--border-light);
      background: #ffffff;
      display: flex;
      align-items: center;
      gap: 12px;
      padding: 14px 0;
      text-align: left;
      transition: background-color 0.2s ease;
    }

    .conversation-item:hover {
      background: #fafafa;
    }

    .avatar-wrap {
      width: 48px;
      height: 48px;
      flex: 0 0 48px;
    }

    .avatar-wrap img {
      width: 100%;
      height: 100%;
      border-radius: 50%;
      object-fit: cover;
    }

    .conversation-body {
      width: 100%;
      min-width: 0;
    }

    .conversation-main-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      margin-bottom: 4px;
    }

    .conversation-main-row h3 {
      margin: 0;
      font-size: 15px;
      line-height: 1.2;
      color: var(--text-primary);
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }

    .conversation-main-row .time {
      font-size: 12px;
      color: var(--text-light);
      white-space: nowrap;
    }

    .conversation-sub-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
    }

    .conversation-sub-row p {
      margin: 0;
      font-size: 13px;
      color: var(--text-secondary);
      line-height: 1.35;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }

    .unread-badge {
      min-width: 20px;
      height: 20px;
      padding: 0 6px;
      border-radius: 999px;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      background: var(--primary-blue);
      color: #ffffff;
      font-size: 11px;
      font-weight: 700;
    }

    .mobile-bottom-nav {
      border-top: 1px solid var(--border-light);
      background: #ffffff;
    }

    .mobile-bottom-nav ion-toolbar {
      --background: #ffffff;
      --border-width: 0;
      --min-height: 70px;
      padding: 6px 10px calc(8px + var(--app-safe-area-bottom));
    }

    .mobile-bottom-nav-inner {
      display: grid;
      grid-template-columns: repeat(5, minmax(0, 1fr));
      gap: 4px;
    }

    .nav-item {
      border: 0;
      background: transparent;
      padding: 6px 2px;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 4px;
      color: #6b7280;
    }

    .nav-item ion-icon {
      font-size: 22px;
    }

    .nav-item span {
      font-size: 12px;
      line-height: 1;
      font-weight: 500;
    }

    .nav-item.active {
      color: var(--primary-blue);
      font-weight: 600;
    }

    @media (max-width: 767px) {
      .messages-panel {
        padding: 10px 14px 8px;
      }

      .conversation-item {
        padding: 12px 0;
      }

      .conversation-main-row {
        align-items: flex-start;
        flex-direction: column;
      }
    }

    @media (min-width: 992px) {
      ion-content {
        --padding-bottom: 0;
      }

      .messages-page {
        max-width: 760px;
        margin: 0 auto;
      }

      .mobile-bottom-nav {
        display: none;
      }
    }
  `],
  standalone: false,
})
export class MessagesPage implements OnDestroy {
  query = '';
  conversations: ConversationSummary[] = [];
  isLoading = false;
  errorMessage = '';
  private refreshSubscription?: Subscription;

  readonly bottomNavItems: Array<{
    label: string;
    icon: string;
    route: string;
    activePrefixes: string[];
  }> = [
    { label: 'Services', icon: 'briefcase-outline', route: '/gigs', activePrefixes: ['/gigs'] },
    { label: 'Store', icon: 'bag-handle-outline', route: '/store', activePrefixes: ['/store'] },
    { label: 'Accueil', icon: 'home-outline', route: '/home', activePrefixes: ['/home'] },
    { label: 'Messages', icon: 'chatbubble-ellipses-outline', route: '/messages', activePrefixes: ['/messages'] },
    { label: 'Profil', icon: 'person-outline', route: '/client-profile', activePrefixes: ['/freelancer-profile', '/client-profile'] },
  ];

  constructor(
    private router: Router,
    private messagesService: MessagesService,
    private authService: AuthService,
  ) {}

  ionViewWillEnter(): void {
    this.updateProfileRoute();
    this.loadConversations();
    this.startAutoRefresh();
  }

  ionViewDidLeave(): void {
    this.stopAutoRefresh();
  }

  ngOnDestroy(): void {
    this.stopAutoRefresh();
  }

  get filteredConversations(): ConversationSummary[] {
    const normalizedQuery = this.query.trim().toLowerCase();
    if (!normalizedQuery) {
      return this.conversations;
    }

    return this.conversations.filter(
      (conversation) =>
        this.getConversationName(conversation).toLowerCase().includes(normalizedQuery) ||
        (conversation.lastMessage?.content || '').toLowerCase().includes(normalizedQuery),
    );
  }

  openConversation(conversationId: string): void {
    void this.router.navigate(['/messages', conversationId]);
  }

  navigateTo(route: string): void {
    void this.router.navigateByUrl(route);
  }

  isBottomNavItemActive(item: { activePrefixes: string[] }): boolean {
    return item.activePrefixes.some((prefix) => this.router.url.startsWith(prefix));
  }

  getConversationName(conversation: ConversationSummary): string {
    return conversation.counterpart?.full_name || 'Conversation';
  }

  getConversationAvatar(conversation: ConversationSummary): string {
    const seed = conversation.counterpart?.id || conversation.id;
    return `https://i.pravatar.cc/120?u=${seed}`;
  }

  getLastMessagePreview(conversation: ConversationSummary): string {
    return conversation.lastMessage?.content || 'Aucun message pour le moment';
  }

  getConversationTime(conversation: ConversationSummary): string {
    return this.formatDateLabel(this.getConversationActivityDate(conversation));
  }

  getUnreadCount(conversation: ConversationSummary): number {
    return conversation.unreadCount || 0;
  }

  private loadConversations(showLoader = true): void {
    if (showLoader) {
      this.isLoading = true;
    }
    this.errorMessage = '';

    this.messagesService
      .getConversations(!showLoader)
      .pipe(finalize(() => (this.isLoading = false)))
      .subscribe({
        next: ({ conversations }) => {
          this.conversations = [...conversations].sort(
            (left, right) =>
              this.getConversationActivityTimestamp(right) - this.getConversationActivityTimestamp(left),
          );
        },
        error: (error) => {
          this.errorMessage = error?.error?.message || 'Impossible de charger les conversations.';
          this.conversations = [];
        },
      });
  }

  private startAutoRefresh(): void {
    this.stopAutoRefresh();
    this.refreshSubscription = interval(30000).subscribe(() => {
      this.loadConversations(false);
    });
  }

  private stopAutoRefresh(): void {
    this.refreshSubscription?.unsubscribe();
    this.refreshSubscription = undefined;
  }

  private updateProfileRoute(): void {
    const currentUser = this.authService.currentUserSnapshot();
    this.bottomNavItems[this.bottomNavItems.length - 1].route =
      currentUser?.role === 'freelancer' && currentUser.id
        ? `/freelancer-profile/${currentUser.id}`
        : '/client-profile';
  }

  private formatDateLabel(value: string | null): string {
    if (!value) {
      return '';
    }

    const date = new Date(value);
    if (Number.isNaN(date.getTime())) {
      return '';
    }

    return new Intl.DateTimeFormat('fr-FR', {
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    }).format(date);
  }

  private getConversationActivityDate(conversation: ConversationSummary): string | null {
    return conversation.lastMessage?.sentAt || conversation.updatedAt || conversation.createdAt;
  }

  private getConversationActivityTimestamp(conversation: ConversationSummary): number {
    const value = this.getConversationActivityDate(conversation);
    if (!value) {
      return 0;
    }

    const timestamp = new Date(value).getTime();
    return Number.isNaN(timestamp) ? 0 : timestamp;
  }
}
