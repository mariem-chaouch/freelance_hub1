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
    name: 'koussay baheroni',
    avatar: 'https://i.pravatar.cc/120?img=11',
    online: true,
    lastMessage: 'Merci ! Je commence le design demain',
    lastTime: 'Il y a 5 min',
    unread: 2,
  },

  
];



