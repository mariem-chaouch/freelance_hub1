import { Component, OnDestroy, OnInit } from '@angular/core';
import { Router } from '@angular/router';
import { Subscription, interval } from 'rxjs';
import { AuthService } from '../../services/auth.service';
import { MessagesService } from '../../messages/messages.service';

@Component({
  selector: 'app-auth-shell-nav',
  templateUrl: './auth-shell-nav.component.html',
  styleUrls: ['./auth-shell-nav.component.scss'],
  standalone: false,
})
export class AuthShellNavComponent implements OnInit, OnDestroy {
  readonly navItems: Array<{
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
  unreadConversationsCount = 0;
  private refreshSubscription?: Subscription;
  private userSubscription?: Subscription;

  constructor(
    private router: Router,
    private auth: AuthService,
    private messagesService: MessagesService,
  ) {}

  async ngOnInit(): Promise<void> {
    await this.auth.init();
    this.updateProfileRoute();
    this.userSubscription = this.auth.currentUserState().subscribe(() => {
      this.updateProfileRoute();
      this.loadUnreadConversationsCount();
    });
    this.loadUnreadConversationsCount();
    this.startAutoRefresh();
  }

  ngOnDestroy(): void {
    this.stopAutoRefresh();
    this.userSubscription?.unsubscribe();
    this.userSubscription = undefined;
  }

  async navigateTo(route: string): Promise<void> {
    await this.auth.init();
    const targetRoute = this.resolveRoute(route);
    await this.router.navigateByUrl(targetRoute);
  }

  isActive(item: { activePrefixes: string[] }): boolean {
    return item.activePrefixes.some((prefix) => this.router.url.startsWith(prefix));
  }

  isMessagesItem(item: { route: string }): boolean {
    return item.route === '/messages';
  }

  private updateProfileRoute(): void {
    this.navItems[this.navItems.length - 1].route = this.getProfileRoute();
  }

  private loadUnreadConversationsCount(): void {
    const currentUser = this.auth.currentUserSnapshot();
    if (!currentUser?.id) {
      this.unreadConversationsCount = 0;
      return;
    }

    this.messagesService.getConversations().subscribe({
      next: ({ conversations }) => {
        this.unreadConversationsCount = conversations.reduce(
          (total, conversation) => total + (conversation.unreadCount || 0),
          0,
        );
      },
      error: () => {
        this.unreadConversationsCount = 0;
      },
    });
  }

  private startAutoRefresh(): void {
    this.stopAutoRefresh();
    this.refreshSubscription = interval(30000).subscribe(() => {
      this.loadUnreadConversationsCount();
    });
  }

  private stopAutoRefresh(): void {
    this.refreshSubscription?.unsubscribe();
    this.refreshSubscription = undefined;
  }

  private resolveRoute(route: string): string {
    if (route !== '/client-profile' && !route.startsWith('/freelancer-profile')) {
      return route;
    }

    return this.getProfileRoute();
  }

  private getProfileRoute(): string {
    const currentUser = this.auth.currentUserSnapshot();
    return currentUser?.role === 'freelancer' && currentUser.id
      ? `/freelancer-profile/${currentUser.id}`
      : '/client-profile';
  }
}
