export type SearchMode = 'all' | 'web' | 'images' | 'videos' | 'news' | 'deep';

export type NewsTopic = 'top' | 'world' | 'tech' | 'science' | 'sports' | 'business';

export interface GroundedSource {
  index: number;
  title: string;
  uri: string;
  domain: string;
  snippets: string[];
}

export interface ImageSearchResult {
  id: string;
  title: string;
  imageUrl: string;
  thumbUrl: string;
  sourceUrl: string;
  domain: string;
  width?: number;
  height?: number;
}

export interface VideoSearchResult {
  id: string;
  title: string;
  thumbnailUrl: string;
  embedUrl: string;
  sourceUrl: string;
  channel: string;
  durationSec?: number;
}

export type InstantWidgetData =
  | {
      type: 'calculator';
      expression: string;
      result: string;
    }
  | {
      type: 'converter';
      category: 'unit' | 'currency';
      fromValue: number;
      fromUnit: string;
      toValue: number;
      toUnit: string;
      rateNote?: string;
    }
  | {
      type: 'dictionary';
      word: string;
      phonetic?: string;
      audioUrl?: string;
      meanings: Array<{
        partOfSpeech: string;
        definitions: string[];
        synonyms: string[];
      }>;
    }
  | {
      type: 'weather';
      location: string;
      tempC: number;
      feelsLikeC: number;
      humidity: number;
      windKmh: number;
      highC?: number;
      lowC?: number;
    };

export interface ConversationTurn {
  id: string;
  query: string;
  mode: SearchMode;
  answer: string;
  sources: GroundedSource[];
  images?: ImageSearchResult[];
  videos?: VideoSearchResult[];
  instantWidget?: InstantWidgetData | null;
  peopleAlsoAsk?: string[];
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
  provider?: 'google' | 'local' | 'guest';
  displayName: string;
  email?: string;
  photoURL?: string;
  guestId?: string;
  createdAt: number;
}

export interface AuthResponse {
  session: UserSession;
  token?: string;
}

