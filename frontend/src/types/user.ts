export type NotifyLevel = "none" | "personalized" | "all";

export interface ChannelSubscription {
  channel: string;
  subscribed: boolean;
  notify: NotifyLevel;
}

export interface HistoryItem {
  videoId: string;
  watchedAt: string;
}

export interface InboxMessage {
  id: string;
  title: string;
  content: string;
  type: "system" | "activity" | "social";
  createdAt: string;
  read: boolean;
}

export interface UserProfile {
  id: string;
  name: string;
  handle: string;
  createdAt: string;
  likedVideoIds: string[];
  dislikedVideoIds: string[];
  watchLaterVideoIds: string[];
  history: HistoryItem[];
  subscriptions: Record<string, ChannelSubscription>;
  channelMessages: Record<string, string[]>;
  inbox: InboxMessage[];
}
