export type SearchMode = 'all' | 'web' | 'deep' | 'news';

export type NewsTopic = 'top' | 'world' | 'tech' | 'science' | 'sports' | 'business';

export interface GroundedSource {
  index: number;
  title: string;
  uri: string;
  domain: string;
  snippets: string[];
}

export interface ConversationTurn {
  id: string;
  query: string;
  mode: SearchMode;
  answer: string;
  sources: GroundedSource[];
  searchQueries: string[];
  groundingNote?: string;
  imagePreviewUrl?: string;
  isStreaming: boolean;
  error?: string;
  timestamp: number;
}

export interface SearchHistoryEntry {
  id: string;
  query: string;
  mode: SearchMode;
  timestamp: number;
  sourceCount: number;
  preview: string;
}

export interface LiveSportsTeam {
  abbr: string;
  name: string;
  score: string;
  color: string;
  winner?: boolean;
}

export interface LiveSportsCard {
  id: string;
  league: string;
  status: string;
  isLive: boolean;
  teams: [LiveSportsTeam, LiveSportsTeam];
  query: string;
}

export interface LiveNewsStory {
  id: string;
  title: string;
  source: string;
  sourceDomain: string;
  url: string;
  publishedAt: string;
  timeAgo: string;
  topic: NewsTopic;
  relatedHeadlines: string[];
  query: string;
}

export interface LiveFeedResponse {
  sportsCards: LiveSportsCard[];
  stories: LiveNewsStory[];
  updatedAt: number;
}

export interface UserSession {
  id: string;
  mode: 'guest' | 'user';
  displayName: string;
  email?: string;
  guestId?: string;
  createdAt: number;
}

export interface AuthResponse {
  session: UserSession;
  token?: string;
}

