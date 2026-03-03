import { Component } from '@angular/core';
import { Router } from '@angular/router';
import { CONVERSATIONS, ConversationItem } from './messages.data';

@Component({
  selector: 'app-messages',
  templateUrl: './messages.page.html',
  styleUrls: ['./messages.page.scss'],
  standalone: false,
})
export class MessagesPage {
  query = '';
  readonly conversations: ConversationItem[] = CONVERSATIONS;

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
    { label: 'Profil', icon: 'person-outline', route: '/freelancer-profile/1', activePrefixes: ['/freelancer-profile'] },
  ];

  constructor(private router: Router) {}

  get filteredConversations(): ConversationItem[] {
    const normalizedQuery = this.query.trim().toLowerCase();
    if (!normalizedQuery) {
      return this.conversations;
    }

    return this.conversations.filter(
      (conversation) =>
        conversation.name.toLowerCase().includes(normalizedQuery) ||
        conversation.lastMessage.toLowerCase().includes(normalizedQuery),
    );
  }

  openConversation(conversationId: string): void {
    void this.router.navigate(['/messages', conversationId]);
  }

  isBottomNavItemActive(item: { activePrefixes: string[] }): boolean {
    return item.activePrefixes.some((prefix) => this.router.url.startsWith(prefix));
  }
}
