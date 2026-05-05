import { Component, ElementRef, OnDestroy, ViewChild } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { IonContent } from '@ionic/angular';
import { Subscription, finalize, interval } from 'rxjs';
import { AuthService } from '../services/auth.service';
import { ConversationSummary, MessageItem } from './messages.data';
import { MessagesService } from './messages.service';

@Component({
  selector: 'app-conversation',
  template: `
    <ion-header>
      <ion-toolbar class="top-toolbar">
        <div class="messages-header">
          <div class="messages-header-main">
            <button type="button" class="back-btn" (click)="goBack()" aria-label="Retour">
              <ion-icon name="arrow-back-outline"></ion-icon>
            </button>
            <div class="messages-header-avatar">
              <img [src]="getConversationAvatar()" [alt]="getConversationName()">
            </div>
            <div class="messages-header-copy">
              <span class="messages-header-title">{{ getConversationName() }}</span>
              <span class="messages-header-subtitle">{{ getConversationStatus() }}</span>
            </div>
          </div>
          <div class="messages-header-badge">{{ getConversationBadge() }}</div>
        </div>
      </ion-toolbar>
    </ion-header>

    <ion-content>
      <div class="chat-page">
        <div class="status-banner loading" *ngIf="isLoading">Chargement des messages...</div>
        <div class="status-banner error" *ngIf="!isLoading && errorMessage">{{ errorMessage }}</div>
        <div class="status-banner warning" *ngIf="conversation?.moderationStatus === 'under_review'">
          Conversation en revue. Les transactions et les contacts externes sont controles.
        </div>
        <div class="status-banner error" *ngIf="conversation?.moderationStatus === 'blocked'">
          Conversation restreinte. Un accord conforme doit etre valide par l admin.
        </div>
        <div class="deal-panel" *ngIf="conversation as currentConversation">
          <div class="deal-panel__head">
            <strong>Accord commercial</strong>
            <span>{{ getDealStatusLabel() }}</span>
          </div>
          <p *ngIf="currentConversation.adminReviewNote">{{ currentConversation.adminReviewNote }}</p>
          <div class="deal-metrics" *ngIf="currentConversation.commercialDeal.status !== 'none'">
            <span>Montant: {{ currentConversation.commercialDeal.amount | number:'1.0-2' }} TND</span>
            <span>Commission: {{ currentConversation.commercialDeal.platformFeeAmount | number:'1.0-2' }} TND</span>
            <span>Net freelance: {{ currentConversation.commercialDeal.sellerNetAmount | number:'1.0-2' }} TND</span>
          </div>
          <div class="deal-create" *ngIf="canCreateDeal()">
            <input type="text" placeholder="Intitule de l'accord" [(ngModel)]="dealTitle">
            <input type="number" min="0" step="0.01" placeholder="Montant convenu (TND)" [(ngModel)]="dealAmount">
            <button type="button" class="load-more-btn" (click)="createDeal()" [disabled]="isSavingDeal">
              {{ isSavingDeal ? 'Enregistrement...' : 'Soumettre a validation admin' }}
            </button>
          </div>
        </div>
        <div class="status-banner empty" *ngIf="!isLoading && !errorMessage && hasLoadedOnce && !hasMessages">
          Aucun message pour le moment. Lance la conversation.
        </div>
        <div class="load-more-wrap" *ngIf="!isLoading && hasMoreMessages">
          <button type="button" class="load-more-btn" (click)="loadOlderMessages()" [disabled]="isLoadingMore">
            {{ isLoadingMore ? 'Chargement...' : 'Charger les anciens messages' }}
          </button>
        </div>
        <div class="messages-list">
          <div class="bubble-row" *ngFor="let message of messages" [class.me]="message.isMine">
            <div class="bubble" [class.me]="message.isMine">
              <img
                *ngIf="isImageMessage(message)"
                class="attachment-image"
                [src]="message.attachmentUrl"
                [alt]="getAttachmentLabel(message)"
              >
              <a
                *ngIf="hasAttachment(message) && !isImageMessage(message)"
                class="attachment-link"
                [href]="message.attachmentUrl || '#'"
                target="_blank"
                rel="noopener noreferrer"
              >
                <ion-icon name="document-attach-outline"></ion-icon>
                <span>{{ getAttachmentLabel(message) }}</span>
              </a>
              <p *ngIf="shouldShowMessageText(message)">{{ message.content }}</p>
              <span>{{ getMessageTime(message) }}<ng-container *ngIf="getMessageStatusLabel(message)"> - {{ getMessageStatusLabel(message) }}</ng-container></span>
            </div>
          </div>
        </div>
      </div>
    </ion-content>

    <ion-footer class="chat-footer">
      <ion-toolbar class="composer-toolbar">
        <div class="composer">
          <input #fileInput type="file" hidden (change)="onFileSelected($event)">
          <button type="button" class="icon-btn" aria-label="Piece jointe" (click)="openFilePicker()">
            <ion-icon name="attach-outline"></ion-icon>
          </button>
          <div class="composer-main">
            <div class="selected-file" *ngIf="selectedFile">
              <span>{{ getSelectedFileLabel() }}</span>
              <button type="button" class="clear-file-btn" aria-label="Retirer le fichier" (click)="clearSelectedFile()">
                <ion-icon name="close-outline"></ion-icon>
              </button>
            </div>
            <input type="text" placeholder="Aa" [(ngModel)]="draft" (keydown.enter)="sendMessage()">
          </div>
          <button
            type="button"
            class="send-btn"
            aria-label="Envoyer"
            (click)="sendMessage()"
            [disabled]="isSending || (!draft.trim() && !selectedFile)"
          >
            <ion-icon [name]="isSending ? 'hourglass-outline' : 'paper-plane'"></ion-icon>
          </button>
        </div>
      </ion-toolbar>
    </ion-footer>
  `,
  styleUrls: ['./conversation.page.scss'],
  standalone: false,
})
export class ConversationPage implements OnDestroy {
  @ViewChild(IonContent) content?: IonContent;
  @ViewChild('fileInput') fileInput?: ElementRef<HTMLInputElement>;
  conversation: ConversationSummary | null = null;
  messages: MessageItem[] = [];
  draft = '';
  dealTitle = '';
  dealAmount: number | null = null;
  selectedFile: File | null = null;
  isLoading = false;
  isSending = false;
  isSavingDeal = false;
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
    { label: 'Services', icon: 'briefcase-outline', route: '/gigs', activePrefixes: ['/gigs'] },
    { label: 'Store', icon: 'bag-handle-outline', route: '/store', activePrefixes: ['/store'] },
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

  async ionViewWillEnter(): Promise<void> {
    await this.authService.init();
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

  async navigateTo(route: string): Promise<void> {
    await this.authService.init();
    const targetRoute = this.resolveRoute(route);
    await this.router.navigateByUrl(targetRoute);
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
    if (this.conversation?.moderationStatus === 'blocked') {
      return 'Controle renforce';
    }
    if (this.conversation?.moderationStatus === 'under_review') {
      return 'En revue';
    }
    return 'Disponible';
  }

  getConversationBadge(): string {
    return this.conversation?.commercialDeal?.status === 'approved' ? 'Deal approuve' : 'Chat';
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
    if (!conversationId || (!content && !this.selectedFile) || this.isSending) {
      return;
    }

    this.isSending = true;
    this.errorMessage = '';
    const fileToSend = this.selectedFile;

    this.messagesService
      .sendMessage(conversationId, content, fileToSend)
      .pipe(finalize(() => (this.isSending = false)))
      .subscribe({
        next: ({ message }) => {
          this.messages = [...this.messages, message];
          this.hasLoadedOnce = true;
          this.draft = '';
          this.selectedFile = null;
          if (this.fileInput?.nativeElement) {
            this.fileInput.nativeElement.value = '';
          }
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

  openFilePicker(): void {
    this.fileInput?.nativeElement.click();
  }

  onFileSelected(event: Event): void {
    const input = event.target as HTMLInputElement | null;
    this.selectedFile = input?.files?.[0] || null;
  }

  clearSelectedFile(): void {
    this.selectedFile = null;
    if (this.fileInput?.nativeElement) {
      this.fileInput.nativeElement.value = '';
    }
  }

  isImageMessage(message: MessageItem): boolean {
    return message.type === 'image' && !!message.attachmentUrl;
  }

  hasAttachment(message: MessageItem): boolean {
    return !!message.attachmentUrl;
  }

  getAttachmentLabel(message: MessageItem): string {
    return message.attachmentName || message.content || 'Piece jointe';
  }

  getSelectedFileLabel(): string {
    return this.selectedFile?.name || '';
  }

  canCreateDeal(): boolean {
    const currentUser = this.authService.currentUserSnapshot();
    return !!this.conversation?.productId
      && !!currentUser?.role
      && (currentUser.role === 'client' || currentUser.role === 'freelancer')
      && this.conversation.moderationStatus !== 'blocked';
  }

  getDealStatusLabel(): string {
    const status = this.conversation?.commercialDeal?.status || 'none';
    return {
      none: 'Aucun accord propose',
      draft: 'Brouillon',
      pending_admin_review: 'En attente admin',
      approved: 'Approuve',
      rejected: 'Rejete',
    }[status] || status;
  }

  shouldShowMessageText(message: MessageItem): boolean {
    return !message.attachmentUrl || message.content !== this.getAttachmentLabel(message);
  }

  createDeal(): void {
    const conversationId = this.route.snapshot.paramMap.get('id') ?? '';
    const productId = this.conversation?.productId || '';
    const title = this.dealTitle.trim();
    const amount = Number(this.dealAmount);

    if (!conversationId || !productId || !title || Number.isNaN(amount) || amount <= 0 || this.isSavingDeal) {
      return;
    }

    this.isSavingDeal = true;
    this.errorMessage = '';

    this.messagesService.createDeal(conversationId, { productId, title, amount }).pipe(
      finalize(() => (this.isSavingDeal = false)),
    ).subscribe({
      next: ({ conversation }) => {
        this.conversation = conversation;
      },
      error: (error) => {
        this.errorMessage = error?.error?.message || 'Impossible de soumettre cet accord.';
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
          this.dealTitle = conversation.commercialDeal?.title || '';
          this.dealAmount = conversation.commercialDeal?.amount || null;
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
    this.refreshSubscription = interval(15000).subscribe(() => {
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
    this.bottomNavItems[this.bottomNavItems.length - 1].route = this.getProfileRoute();
  }

  private resolveRoute(route: string): string {
    if (route !== '/client-profile' && !route.startsWith('/freelancer-profile')) {
      return route;
    }

    return this.getProfileRoute();
  }

  private getProfileRoute(): string {
    const currentUser = this.authService.currentUserSnapshot();
    return currentUser?.role === 'freelancer' && currentUser.id
      ? `/freelancer-profile/${currentUser.id}`
      : '/client-profile';
  }
}
