import { Component, OnDestroy, ViewChild } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { IonContent } from '@ionic/angular';
import { Subscription, finalize, interval } from 'rxjs';
import { AuthService } from '../services/auth.service';
import { ConversationSummary, MessageItem } from './messages.data';
import { MessagesService } from './messages.service';

@Component({
  selector: 'app-conversation',
  templateUrl: './conversation.page.html',
  styleUrls: ['./conversation.page.scss'],
  standalone: false,
})
export class ConversationPage implements OnDestroy {
  @ViewChild(IonContent) content?: IonContent;
  conversation: ConversationSummary | null = null;
  messages: MessageItem[] = [];
  draft = '';
  isLoading = false;
  isSending = false;
  errorMessage = '';
  hasLoadedOnce = false;
  hasMoreMessages = false;
  currentPage = 1;
  readonly pageSize = 20;
  isLoadingMore = false;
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
    private route: ActivatedRoute,
    private router: Router,
    private messagesService: MessagesService,
    private authService: AuthService,
  ) {}

  ionViewWillEnter(): void {
    this.updateProfileRoute();
    this.loadConversation();
    this.startAutoRefresh();
  }

  ionViewDidLeave(): void {
    this.stopAutoRefresh();
  }

  ngOnDestroy(): void {
    this.stopAutoRefresh();
  }

  goBack(): void {
    void this.router.navigate(['/messages']);
  }

  isBottomNavItemActive(item: { activePrefixes: string[] }): boolean {
    return item.activePrefixes.some((prefix) => this.router.url.startsWith(prefix));
  }

  getConversationName(): string {
    return this.conversation?.counterpart?.full_name || 'Conversation';
  }

  getConversationAvatar(): string {
    const seed = this.conversation?.counterpart?.id || this.conversation?.id || 'conversation';
    return `https://i.pravatar.cc/120?u=${seed}`;
  }

  getConversationStatus(): string {
    return 'Disponible';
  }

  getMessageTime(message: MessageItem): string {
    return this.formatTime(message.sentAt || message.createdAt);
  }

  getMessageStatusLabel(message: MessageItem): string {
    if (!message.isMine) {
      return '';
    }

    return message.status === 'read' ? 'Lu' : 'Envoye';
  }

  get hasMessages(): boolean {
    return this.messages.length > 0;
  }

  sendMessage(): void {
    const conversationId = this.route.snapshot.paramMap.get('id') ?? '';
    const content = this.draft.trim();
    if (!conversationId || !content || this.isSending) {
      return;
    }

    this.isSending = true;
    this.errorMessage = '';

    this.messagesService
      .sendMessage(conversationId, content)
      .pipe(finalize(() => (this.isSending = false)))
      .subscribe({
        next: ({ message }) => {
          this.messages = [...this.messages, message];
          this.hasLoadedOnce = true;
          this.draft = '';
          if (this.conversation) {
            this.conversation = {
              ...this.conversation,
              lastMessage: {
                senderId: message.senderId,
                content: message.content,
                sentAt: message.sentAt,
              },
              unreadCount: 0,
              updatedAt: message.updatedAt,
            };
          }
          this.scrollToBottom();
        },
        error: (error) => {
          this.errorMessage = error?.error?.message || "Impossible d'envoyer le message.";
        },
      });
  }

  private loadConversation(showLoader = true): void {
    const conversationId = this.route.snapshot.paramMap.get('id') ?? '';
    if (!conversationId) {
      this.errorMessage = 'Conversation introuvable.';
      return;
    }

    if (showLoader) {
      this.isLoading = true;
    }
    this.errorMessage = '';

    this.messagesService
      .getConversation(conversationId)
      .subscribe({
        next: ({ conversation }) => {
          this.conversation = { ...conversation, unreadCount: 0 };
        },
        error: (error) => {
          this.errorMessage = error?.error?.message || 'Impossible de charger la conversation.';
          this.conversation = null;
        },
      });

    this.messagesService
      .getMessages(conversationId, 1, this.pageSize)
      .pipe(finalize(() => (this.isLoading = false)))
      .subscribe({
        next: ({ messages, pagination }) => {
          this.messages = messages;
          this.currentPage = pagination.page;
          this.hasMoreMessages = pagination.hasMore;
          this.hasLoadedOnce = true;
          this.scrollToBottom();
        },
        error: (error) => {
          this.errorMessage = error?.error?.message || 'Impossible de charger les messages.';
          this.messages = [];
        },
      });
  }

  loadOlderMessages(): void {
    const conversationId = this.route.snapshot.paramMap.get('id') ?? '';
    if (!conversationId || this.isLoadingMore || !this.hasMoreMessages) {
      return;
    }

    this.isLoadingMore = true;

    this.messagesService
      .getMessages(conversationId, this.currentPage + 1, this.pageSize)
      .pipe(finalize(() => (this.isLoadingMore = false)))
      .subscribe({
        next: ({ messages, pagination }) => {
          this.messages = [...messages, ...this.messages];
          this.currentPage = pagination.page;
          this.hasMoreMessages = pagination.hasMore;
        },
        error: (error) => {
          this.errorMessage = error?.error?.message || 'Impossible de charger les anciens messages.';
        },
      });
  }

  private startAutoRefresh(): void {
    this.stopAutoRefresh();
    this.refreshSubscription = interval(5000).subscribe(() => {
      this.loadConversation(false);
    });
  }

  private stopAutoRefresh(): void {
    this.refreshSubscription?.unsubscribe();
    this.refreshSubscription = undefined;
  }

  private scrollToBottom(): void {
    setTimeout(() => {
      void this.content?.scrollToBottom(250);
    }, 50);
  }

  private formatTime(value: string | null): string {
    if (!value) {
      return '';
    }

    const date = new Date(value);
    if (Number.isNaN(date.getTime())) {
      return '';
    }

    return new Intl.DateTimeFormat('fr-FR', {
      hour: '2-digit',
      minute: '2-digit',
    }).format(date);
  }

  private updateProfileRoute(): void {
    const currentUser = this.authService.currentUserSnapshot();
    this.bottomNavItems[this.bottomNavItems.length - 1].route =
      currentUser?.role === 'freelancer' && currentUser.id
        ? `/freelancer-profile/${currentUser.id}`
        : '/client-profile';
  }
}
