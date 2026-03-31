import { Component, OnDestroy } from '@angular/core';
import { Router } from '@angular/router';
import { Subscription, finalize, interval } from 'rxjs';
import { AuthService } from '../services/auth.service';
import { ConversationSummary } from './messages.data';
import { MessagesService } from './messages.service';

@Component({
  selector: 'app-messages',
  templateUrl: './messages.page.html',
  styleUrls: ['./messages.page.scss'],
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
    { label: 'Services', icon: 'briefcase-outline', route: '/home', activePrefixes: ['/services'] },
    { label: 'Store', icon: 'bag-handle-outline', route: '/home', activePrefixes: ['/store'] },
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
    return this.formatDateLabel(conversation.lastMessage?.sentAt || conversation.updatedAt);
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
      .getConversations()
      .pipe(finalize(() => (this.isLoading = false)))
      .subscribe({
        next: ({ conversations }) => {
          this.conversations = conversations;
        },
        error: (error) => {
          this.errorMessage = error?.error?.message || 'Impossible de charger les conversations.';
          this.conversations = [];
        },
      });
  }

  private startAutoRefresh(): void {
    this.stopAutoRefresh();
    this.refreshSubscription = interval(10000).subscribe(() => {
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
}
