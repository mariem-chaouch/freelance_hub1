import { Component } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { CHAT_MESSAGES_BY_CONVERSATION, CONVERSATIONS, ChatMessage, ConversationItem } from './messages.data';

@Component({
  selector: 'app-conversation',
  templateUrl: './conversation.page.html',
  styleUrls: ['./conversation.page.scss'],
  standalone: false,
})
export class ConversationPage {
  conversation: ConversationItem | undefined;
  messages: ChatMessage[] = [];
  draft = '';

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

  constructor(private route: ActivatedRoute, private router: Router) {
    const id = this.route.snapshot.paramMap.get('id') ?? '';
    this.conversation = CONVERSATIONS.find((item) => item.id === id);
    this.messages = CHAT_MESSAGES_BY_CONVERSATION[id] ?? [];
  }

  goBack(): void {
    void this.router.navigate(['/messages']);
  }

  isBottomNavItemActive(item: { activePrefixes: string[] }): boolean {
    return item.activePrefixes.some((prefix) => this.router.url.startsWith(prefix));
  }
}
