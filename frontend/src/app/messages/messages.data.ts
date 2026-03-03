export interface ConversationItem {
  id: string;
  name: string;
  avatar: string;
  online: boolean;
  lastMessage: string;
  lastTime: string;
  unread: number;
}

export interface ChatMessage {
  id: string;
  from: 'me' | 'other';
  text: string;
  time: string;
}

export const CONVERSATIONS: ConversationItem[] = [
  {
    id: '1',
    name: 'Sophie Martin',
    avatar: 'https://i.pravatar.cc/120?img=11',
    online: true,
    lastMessage: 'Merci ! Je commence le design demain',
    lastTime: 'Il y a 5 min',
    unread: 2,
  },
  {
    id: '2',
    name: 'Alexandre Dubois',
    avatar: 'https://i.pravatar.cc/120?img=14',
    online: true,
    lastMessage: 'Le projet est pret pour la review',
    lastTime: 'Il y a 1h',
    unread: 0,
  },
  {
    id: '3',
    name: 'Maya Chen',
    avatar: 'https://i.pravatar.cc/120?img=32',
    online: false,
    lastMessage: 'Les resultats SEO sont excellents',
    lastTime: 'Il y a 3h',
    unread: 1,
  },
  {
    id: '4',
    name: 'Lucas Rodriguez',
    avatar: 'https://i.pravatar.cc/120?img=18',
    online: false,
    lastMessage: "L'app est disponible sur TestFlight",
    lastTime: 'Hier',
    unread: 0,
  },
  {
    id: '5',
    name: 'Emma Laurent',
    avatar: 'https://i.pravatar.cc/120?img=47',
    online: false,
    lastMessage: 'Parfait, je vous envoie les fichiers',
    lastTime: 'Hier',
    unread: 0,
  },
];

export const CHAT_MESSAGES_BY_CONVERSATION: Record<string, ChatMessage[]> = {
  '1': [
    { id: 'm1', from: 'other', text: 'Bonjour ! Je suis interessee par votre projet', time: '10:30' },
    { id: 'm2', from: 'me', text: 'Super ! Pouvez-vous me donner plus de details ?', time: '10:32' },
    { id: 'm3', from: 'other', text: 'Bien sur ! Je cherche a creer une application mobile pour mon entreprise', time: '10:35' },
    { id: 'm4', from: 'me', text: 'Parfait, je peux vous aider avec ca. Quel est votre budget ?', time: '10:37' },
    { id: 'm5', from: 'other', text: 'Entre 2000EUR et 3000EUR', time: '10:40' },
    { id: 'm6', from: 'other', text: 'Merci ! Je commence le design demain', time: '10:45' },
  ],
};
