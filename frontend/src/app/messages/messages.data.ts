export interface ConversationParticipant {
  id: string;
  email: string;
  full_name: string;
  nom: string;
  prenom: string;
  role: string;
}

export interface ConversationSummary {
  id: string;
  participants: ConversationParticipant[];
  counterpart: ConversationParticipant;
  lastMessage: {
    senderId: string | null;
    content: string | null;
    sentAt: string | null;
  } | null;
  offerId: string | null;
  proposalId: string | null;
  gigId: string | null;
  productId: string | null;
  moderationStatus: 'clear' | 'under_review' | 'blocked';
  complianceFlags: string[];
  adminReviewNote: string;
  commercialDeal: {
    status: 'none' | 'draft' | 'pending_admin_review' | 'approved' | 'rejected';
    title: string;
    amount: number;
    platformFeePercent: number;
    platformFeeAmount: number;
    sellerNetAmount: number;
    productId: string | null;
  };
  unreadCount: number;
  createdAt: string | null;
  updatedAt: string | null;
}

export interface MessageItem {
  id: string;
  conversationId: string;
  senderId: string;
  sender: ConversationParticipant;
  content: string;
  type: 'text' | 'file' | 'image';
  attachmentName?: string | null;
  attachmentUrl?: string | null;
  mimeType?: string | null;
  fileSize?: number | null;
  isRead: boolean;
  isMine: boolean | null;
  status: 'sent' | 'read' | 'received';
  moderationStatus: 'clear' | 'flagged' | 'blocked';
  riskLevel: 'low' | 'medium' | 'high';
  complianceFlags: string[];
  moderationReason: string;
  sentAt: string | null;
  createdAt: string | null;
  updatedAt: string | null;
}

export interface ConversationDealPayload {
  productId: string;
  title: string;
  amount: number;
}

export interface ConversationListResponse {
  conversations: ConversationSummary[];
}

export interface ConversationResponse {
  conversation: ConversationSummary;
}

export interface MessageListResponse {
  messages: MessageItem[];
  pagination: {
    page: number;
    pageSize: number;
    total: number;
    hasMore: boolean;
  };
}

export interface MessageResponse {
  message: MessageItem;
}
