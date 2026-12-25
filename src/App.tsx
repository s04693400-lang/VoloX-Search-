import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  Bell,
  Camera,
  Check,
  ChevronDown,
  Clock,
  Copy,
  Globe,
  Home,
  Image as ImageIcon,
  LogIn,
  LogOut,
  Mic,
  MicOff,
  Moon,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  Sparkles,
  Sun,
  UserPlus,
  X,
} from 'lucide-react';
import { onAuthStateChanged } from 'firebase/auth';
import {
  auth,
  clearCloudSearchHistory,
  deleteCloudSearchRecord,
  ensureUserProfile,
  loadCloudSearchHistory,
  saveCloudSearchRecord,
  signOutFirebaseUser,
} from './lib/firebase';
import { AboutView } from './components/AboutView';
import { AuthModal } from './components/AuthModal';
import { DiscoverView } from './components/DiscoverView';
import { FeedStories } from './components/FeedStories';
import { HistoryView } from './components/HistoryView';
import { InstantAnswerCard } from './components/InstantAnswerCard';
import {
  LinkReaderModal,
  isGoogleUrl,
  type ActiveLinkPreview,
} from './components/LinkReaderModal';
import { LoadingSplash } from './components/LoadingSplash';
import { MarkdownRenderer } from './components/MarkdownRenderer';
import { MediaResultsGrid } from './components/MediaResultsGrid';
import { NotificationsView } from './components/NotificationsView';
import { OfflineIndicator } from './components/OfflineIndicator';
import { PWAInstallButton } from './components/PWAInstallButton';
import { SearchBar } from './components/SearchBar';
import {
  SearchSuggestionsDropdown,
  useSearchSuggestions,
} from './components/SearchSuggestionsDropdown';
import { SourceCard } from './components/SourceCard';
import { SportsCardsStrip } from './components/SportsCardsStrip';
import { VoloXMark } from './components/VoloXMark';
import { VoloXWordmark } from './components/VoloXWordmark';
import { WebResultsList } from './components/WebResultsList';
import { WelcomeLoginPage } from './components/WelcomeLoginPage';
import type {
  AuthResponse,
  ConversationTurn,
  GroundedSource,
  ImageSearchResult,
  InstantWidgetData,
  LiveFeedResponse,
  LiveNewsStory,
  LiveSportsCard,
  SearchHistoryEntry,
  SearchMode,
  UserSession,
  VideoSearchResult,
} from './types/search';

type BottomTab = 'home' | 'search' | 'notifications' | 'activity';
type ExtraView = 'discover' | 'about' | null;
type ThemeMode = 'light' | 'dark';

interface PendingImage {
  data: string;
  mimeType: string;
  previewUrl: string;
  name: string;
}

interface SpeechRecognitionInstance {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

interface SpeechRecognitionEventLike {
  results: ArrayLike<ArrayLike<{ transcript: string }>>;
}

const HISTORY_STORAGE_KEY = 'volox_search_history_v1';
const THEME_STORAGE_KEY = 'volox_theme_v1';
const ONBOARDING_DONE_KEY = 'volox_onboarding_done_v1';

function hasCompletedOnboarding(): boolean {
  try {
    return localStorage.getItem(ONBOARDING_DONE_KEY) === '1';
  } catch {
    return false;
  }
}

function markOnboardingDone(): void {
  try {
    localStorage.setItem(ONBOARDING_DONE_KEY, '1');
  } catch {
    // Ignore storage errors
  }
}

const MODE_LABELS: Record<SearchMode, string> = {
  all: 'All',
  web: 'Web Results',
  images: 'Images',
  videos: 'Videos',
  deep: 'AI Mode',
  news: 'News',
};

function getHistoryStorageKey(session: UserSession | null): string {
  if (!session) return HISTORY_STORAGE_KEY;
  if (session.mode === 'user') return `${HISTORY_STORAGE_KEY}_user_${session.id}`;
  return `${HISTORY_STORAGE_KEY}_guest_${session.guestId || session.id}`;
}

function loadSavedHistory(storageKey = HISTORY_STORAGE_KEY): SearchHistoryEntry[] {
  try {
    const raw = localStorage.getItem(storageKey);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function loadSavedTheme(): ThemeMode {
  try {
    const saved = localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === 'dark' || saved === 'light') return saved;
    return 'light';
  } catch {
    return 'light';
  }
}

function getAvatarInitial(session: UserSession | null): string {
  if (!session) return 'G';
  if (session.mode === 'guest') return 'G';
  const trimmed = session.displayName.trim();
  return trimmed ? trimmed.charAt(0).toUpperCase() : 'V';
}

function UserAvatar({
  session,
  sizeClass = 'w-9 h-9 text-sm',
}: {
  session: UserSession | null;
  sizeClass?: string;
}) {
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [session?.photoURL]);

  if (session?.photoURL && !imgFailed) {
    return (
      <span
        className={`${sizeClass} rounded-full overflow-hidden bg-slate-200 dark:bg-slate-800 flex items-center justify-center shadow-xs shrink-0`}
      >
        <img
          src={session.photoURL}
          alt={session.displayName || 'VoloX user avatar'}
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className="w-full h-full object-cover"
        />
      </span>
    );
  }

  return (
    <span
      className={`${sizeClass} rounded-full bg-gradient-to-tr from-[#4285F4] via-[#3B82F6] to-[#34A853] text-white font-display font-semibold flex items-center justify-center shadow-xs shrink-0`}
    >
      {getAvatarInitial(session)}
    </span>
  );
}

function createId(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

function MenuSparkleIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      className="w-6 h-6"
      aria-hidden="true"
    >
      <path
        d="M4 6h14M4 11h10M4 16h7"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <path
        d="M17.5 11.5l1 2.5 2.5 1-2.5 1-1 2.5-1-2.5-2.5-1 2.5-1 1-2.5z"
        fill="currentColor"
      />
    </svg>
  );
}

function SearchSparkleIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      className="w-5 h-5"
      aria-hidden="true"
    >
      <circle
        cx="10.5"
        cy="10.5"
        r="6"
        stroke="currentColor"
        strokeWidth="2"
      />
      <path
        d="M15 15l4.5 4.5"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <path
        d="M18 3l.7 1.8L20.5 5.5l-1.8.7L18 8l-.7-1.8-1.8-.7 1.8-.7L18 3z"
        fill="currentColor"
      />
    </svg>
  );
}

function WaveformIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      className="w-5 h-5"
      aria-hidden="true"
    >
      <path
        d="M4 10v4M8 7v10M12 4v16M16 7v10M20 10v4"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  );
}

export default function App() {
  const [theme, setTheme] = useState<ThemeMode>(loadSavedTheme);
  const [activeTab, setActiveTab] = useState<BottomTab>('home');
  const [extraView, setExtraView] = useState<ExtraView>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [unreadNotifications, setUnreadNotifications] = useState(true);

  const [session, setSession] = useState<UserSession | null>(null);
  const [authToken, setAuthToken] = useState<string | null>(null);
  const [showSplash, setShowSplash] = useState(
    () => !hasCompletedOnboarding()
  );
  const [showWelcomeLogin, setShowWelcomeLogin] = useState(false);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authModalTab, setAuthModalTab] = useState<'login' | 'register'>('login');
  const [authBusy, setAuthBusy] = useState(false);
  const [copiedGuestId, setCopiedGuestId] = useState(false);
  const [activeLinkPreview, setActiveLinkPreview] =
    useState<ActiveLinkPreview | null>(null);

  const [searchInput, setSearchInput] = useState('');
  const [followUpInput, setFollowUpInput] = useState('');
  const [mode, setMode] = useState<SearchMode>('all');
  const [aiModeEnabled, setAiModeEnabled] = useState(false);

  const [turns, setTurns] = useState<ConversationTurn[]>([]);
  const [activeTurnId, setActiveTurnId] = useState<string | null>(null);
  const [history, setHistory] = useState<SearchHistoryEntry[]>(() =>
    loadSavedHistory()
  );
  const [highlightedSource, setHighlightedSource] = useState<number | null>(null);
  const [copiedTurnId, setCopiedTurnId] = useState<string | null>(null);

  const [pendingImage, setPendingImage] = useState<PendingImage | null>(null);
  const [isListening, setIsListening] = useState(false);
  const [voiceMessage, setVoiceMessage] = useState<string | null>(null);

  const [liveSportsCards, setLiveSportsCards] = useState<LiveSportsCard[]>([]);
  const [liveStories, setLiveStories] = useState<LiveNewsStory[]>([]);
  const [feedLoading, setFeedLoading] = useState(true);
  const [feedError, setFeedError] = useState<string | null>(null);
  const [trendingQueries, setTrendingQueries] = useState<string[]>([]);
  const [homeFocused, setHomeFocused] = useState(false);
  const [homeSuggestionIdx, setHomeSuggestionIdx] = useState(-1);
  const [paaState, setPaaState] = useState<
    Record<string, { open: boolean; loading: boolean; text: string }>
  >({});

  const abortRef = useRef<AbortController | null>(null);
  const resultsEndRef = useRef<HTMLDivElement | null>(null);
  const homeInputRef = useRef<HTMLInputElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const activeHistoryKeyRef = useRef<string>(HISTORY_STORAGE_KEY);
  const sessionRef = useRef<UserSession | null>(null);
  const forceWelcomeAfterSplashRef = useRef(false);

  const handleSplashComplete = () => {
    setShowSplash(false);
    if (forceWelcomeAfterSplashRef.current) {
      forceWelcomeAfterSplashRef.current = false;
      setShowWelcomeLogin(true);
      return;
    }
    const current = sessionRef.current;
    if (current?.mode !== 'user' && !hasCompletedOnboarding()) {
      setShowWelcomeLogin(true);
    }
  };

  const applySession = (nextData: AuthResponse, resetConversation = false) => {
    const nextSession = nextData.session;
    const nextKey = getHistoryStorageKey(nextSession);
    activeHistoryKeyRef.current = nextKey;
    sessionRef.current = nextSession;
    setSession(nextSession);
    if (nextSession?.mode === 'user') {
      markOnboardingDone();
      if (!forceWelcomeAfterSplashRef.current) {
        setShowSplash(false);
        setShowWelcomeLogin(false);
      }
    }
    if (nextData.token) {
      setAuthToken(nextData.token);
    }
    setHistory(loadSavedHistory(nextKey));
    if (resetConversation) {
      abortRef.current?.abort();
      setTurns([]);
      setActiveTurnId(null);
      setSearchInput('');
      setFollowUpInput('');
    }
  };

  const loadSession = async () => {
    try {
      const headers: Record<string, string> = {};
      if (authToken) {
        headers.Authorization = `Bearer ${authToken}`;
      }
      const res = await fetch('/api/auth/session', {
        credentials: 'same-origin',
        headers,
      });
      if (!res.ok) return;
      const data = (await res.json()) as AuthResponse;
      if (data?.session) {
        applySession(data, false);
      }
    } catch {
      // Non-fatal: app stays usable if session endpoint fails transiently
    }
  };

  const openAuthModal = (tab: 'login' | 'register' = 'login') => {
    setProfileOpen(false);
    setMenuOpen(false);
    setAuthModalTab(tab);
    setAuthModalOpen(true);
  };

  const handleSignOut = async () => {
    setAuthBusy(true);
    try {
      if (sessionRef.current?.provider === 'google') {
        await signOutFirebaseUser().catch((err) =>
          console.error('Firebase sign out error:', err)
        );
      }
      const headers: Record<string, string> = {
        'X-Requested-With': 'VoloX',
      };
      if (authToken) {
        headers.Authorization = `Bearer ${authToken}`;
      }
      const res = await fetch('/api/auth/logout', {
        method: 'POST',
        credentials: 'same-origin',
        headers,
      });
      const data = (await res.json()) as AuthResponse;
      if (res.ok && data?.session) {
        applySession(data, true);
        setProfileOpen(false);
        setMenuOpen(false);
      }
    } catch {
      // Ignore error
    } finally {
      setAuthBusy(false);
    }
  };

  const handleNewGuestId = async () => {
    setAuthBusy(true);
    try {
      const headers: Record<string, string> = {
        'X-Requested-With': 'VoloX',
      };
      if (authToken) {
        headers.Authorization = `Bearer ${authToken}`;
      }
      const res = await fetch('/api/auth/guest', {
        method: 'POST',
        credentials: 'same-origin',
        headers,
      });
      const data = (await res.json()) as AuthResponse;
      if (res.ok && data?.session) {
        applySession(data, true);
      }
    } catch {
      // Ignore error
    } finally {
      setAuthBusy(false);
    }
  };

  const handleCopyGuestId = async () => {
    if (!session?.guestId) return;
    try {
      await navigator.clipboard.writeText(session.guestId);
      setCopiedGuestId(true);
      setTimeout(() => setCopiedGuestId(false), 1800);
    } catch {
      // Ignore clipboard errors
    }
  };

  const loadFeed = async () => {
    setFeedLoading(true);
    setFeedError(null);
    try {
      const res = await fetch('/api/feed');
      const data = (await res.json()) as LiveFeedResponse & { error?: string };
      if (!res.ok) {
        throw new Error(data?.error || 'Unable to load live feed.');
      }
      setLiveSportsCards(Array.isArray(data.sportsCards) ? data.sportsCards : []);
      setLiveStories(Array.isArray(data.stories) ? data.stories : []);
    } catch (err) {
      setFeedError(err instanceof Error ? err.message : 'Failed to load feed.');
    } finally {
      setFeedLoading(false);
    }
  };

  const loadTrending = async () => {
    try {
      const res = await fetch('/api/trending');
      if (!res.ok) return;
      const data = (await res.json()) as { trending?: string[] };
      if (Array.isArray(data?.trending)) {
        setTrendingQueries(data.trending);
      }
    } catch {
      // Non-fatal
    }
  };

  useEffect(() => {
    loadFeed();
    loadTrending();

    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      if (firebaseUser) {
        const googleSession: UserSession = {
          id: firebaseUser.uid,
          mode: 'user',
          provider: 'google',
          displayName:
            firebaseUser.displayName ||
            firebaseUser.email?.split('@')[0] ||
            'VoloX Member',
          email: firebaseUser.email || undefined,
          photoURL: firebaseUser.photoURL || undefined,
          createdAt: Date.now(),
        };
        applySession({ session: googleSession }, false);
        try {
          await ensureUserProfile(firebaseUser);
          const cloudEntries = await loadCloudSearchHistory(firebaseUser.uid);
          if (cloudEntries.length > 0) {
            setHistory((prevLocal) => {
              const seen = new Set(cloudEntries.map((item) => item.query.toLowerCase()));
              const extraLocal = prevLocal.filter(
                (item) => !seen.has(item.query.toLowerCase())
              );
              return [...cloudEntries, ...extraLocal]
                .sort((a, b) => b.timestamp - a.timestamp)
                .slice(0, 500);
            });
          }
        } catch (err) {
          console.error('Firebase cloud sync error:', err);
        }
      } else {
        await loadSession();
      }
    });

    return () => unsubscribe();
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    try {
      localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // Ignore storage errors
    }
  }, [theme]);

  useEffect(() => {
    try {
      localStorage.setItem(
        activeHistoryKeyRef.current,
        JSON.stringify(history.slice(0, 500))
      );
    } catch {
      // Ignore storage errors
    }
  }, [history]);

  const isStreaming = turns.some((t) => t.isStreaming);
  const activeTurn =
    turns.find((t) => t.id === activeTurnId) || turns[turns.length - 1] || null;
  const recentQueries = history.map((h) => h.query);
  const homeSuggestions = useSearchSuggestions(
    searchInput,
    recentQueries,
    trendingQueries,
    homeFocused &&
      extraView === null &&
      (activeTab === 'home' || (activeTab === 'search' && turns.length === 0))
  );

  const saveHistoryEntry = (
    query: string,
    queryMode: SearchMode,
    answer: string,
    sourcesCount: number
  ) => {
    const preview = answer
      .replace(/[#*`>\[\]]/g, '')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 140);

    const newEntry: SearchHistoryEntry = {
      id: createId(),
      query,
      mode: queryMode,
      timestamp: Date.now(),
      sourceCount: sourcesCount,
      preview,
    };

    setHistory((prev) => {
      const filtered = prev.filter(
        (item) => item.query.toLowerCase() !== query.toLowerCase()
      );
      return [newEntry, ...filtered].slice(0, 500);
    });

    const activeUser = sessionRef.current;
    if (activeUser?.provider === 'google' && activeUser.id) {
      saveCloudSearchRecord(activeUser.id, newEntry).catch((err) => {
        console.error('Failed to sync search record to Firestore:', err);
      });
    }
  };

  const executeSearch = async (
    rawQuery: string,
    selectedMode: SearchMode,
    options?: { isFollowUp?: boolean; image?: PendingImage | null }
  ) => {
    const attachedImage = options?.image ?? pendingImage;
    const query =
      rawQuery.trim() ||
      (attachedImage
        ? 'Identify what is in this image and explain the key details.'
        : '');
    if (!query) return;

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    const isFollowUp = Boolean(options?.isFollowUp);
    const baseTurns = isFollowUp ? turns : [];
    const turnId = createId();

    const newTurn: ConversationTurn = {
      id: turnId,
      query,
      mode: selectedMode,
      answer: '',
      sources: [],
      searchQueries: [],
      imagePreviewUrl: attachedImage?.previewUrl,
      isStreaming: true,
      timestamp: Date.now(),
    };

    const conversationHistory = baseTurns
      .filter((t) => !t.error && t.answer.trim().length > 0)
      .flatMap((t) => [
        { role: 'user' as const, text: t.query },
        { role: 'model' as const, text: t.answer },
      ]);

    setExtraView(null);
    setActiveTab('search');
    setMode(selectedMode);
    if (!isFollowUp) {
      setSearchInput(query);
    } else {
      setFollowUpInput('');
    }
    setPendingImage(null);
    setVoiceMessage(null);
    setTurns([...baseTurns, newTurn]);
    setActiveTurnId(turnId);
    setHighlightedSource(null);

    let accumulatedAnswer = '';
    let collectedSources: GroundedSource[] = [];

    try {
      const response = await fetch('/api/search', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          query,
          mode: selectedMode,
          history: conversationHistory,
          ...(attachedImage
            ? {
                image: {
                  data: attachedImage.data,
                  mimeType: attachedImage.mimeType,
                },
              }
            : {}),
        }),
        signal: controller.signal,
      });

      if (!response.ok) {
        let errMessage = 'Unable to complete search right now.';
        try {
          const errJson = await response.json();
          if (errJson?.error) errMessage = errJson.error;
        } catch {
          // Ignore parse error
        }
        throw new Error(errMessage);
      }

      if (!response.body) {
        throw new Error('No response stream received from server.');
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const events = buffer.split('\n\n');
        buffer = events.pop() || '';

        for (const rawEvent of events) {
          const lines = rawEvent.split('\n');
          for (const line of lines) {
            if (!line.startsWith('data:')) continue;
            const jsonText = line.slice(5).trim();
            if (!jsonText) continue;

            const payload = JSON.parse(jsonText) as {
              type: 'chunk' | 'grounding' | 'widget' | 'media' | 'done' | 'error';
              text?: string;
              sources?: GroundedSource[];
              searchQueries?: string[];
              groundingNote?: string;
              peopleAlsoAsk?: string[];
              widget?: InstantWidgetData | null;
              images?: ImageSearchResult[];
              videos?: VideoSearchResult[];
              message?: string;
            };

            if (payload.type === 'chunk' && payload.text) {
              accumulatedAnswer += payload.text;
              const snapshot = accumulatedAnswer;
              setTurns((prev) =>
                prev.map((t) =>
                  t.id === turnId ? { ...t, answer: snapshot } : t
                )
              );
            } else if (payload.type === 'widget' && payload.widget) {
              const widgetData = payload.widget;
              setTurns((prev) =>
                prev.map((t) =>
                  t.id === turnId ? { ...t, instantWidget: widgetData } : t
                )
              );
            } else if (payload.type === 'media') {
              const nextImages = Array.isArray(payload.images)
                ? payload.images
                : undefined;
              const nextVideos = Array.isArray(payload.videos)
                ? payload.videos
                : undefined;
              setTurns((prev) =>
                prev.map((t) =>
                  t.id === turnId
                    ? {
                        ...t,
                        ...(nextImages ? { images: nextImages } : {}),
                        ...(nextVideos ? { videos: nextVideos } : {}),
                      }
                    : t
                )
              );
            } else if (payload.type === 'grounding') {
              collectedSources = payload.sources || [];
              const queries = payload.searchQueries || [];
              const groundingNote = payload.groundingNote;
              const peopleAlsoAsk = Array.isArray(payload.peopleAlsoAsk)
                ? payload.peopleAlsoAsk
                : undefined;
              setTurns((prev) =>
                prev.map((t) =>
                  t.id === turnId
                    ? {
                        ...t,
                        sources: collectedSources,
                        searchQueries: queries,
                        groundingNote,
                        ...(peopleAlsoAsk ? { peopleAlsoAsk } : {}),
                      }
                    : t
                )
              );
            } else if (payload.type === 'error') {
              throw new Error(payload.message || 'Search failed.');
            }
          }
        }
      }

      setTurns((prev) =>
        prev.map((t) => (t.id === turnId ? { ...t, isStreaming: false } : t))
      );

      if (accumulatedAnswer.trim()) {
        saveHistoryEntry(
          query,
          selectedMode,
          accumulatedAnswer,
          collectedSources.length
        );
      }
    } catch (err) {
      if ((err as Error)?.name === 'AbortError') return;
      const message =
        err instanceof Error ? err.message : 'Something went wrong while searching.';
      setTurns((prev) =>
        prev.map((t) =>
          t.id === turnId ? { ...t, isStreaming: false, error: message } : t
        )
      );
    }
  };

  const handleGoHome = () => {
    abortRef.current?.abort();
    setTurns([]);
    setActiveTurnId(null);
    setExtraView(null);
    setActiveTab('home');
    setSearchInput('');
    setFollowUpInput('');
    setPendingImage(null);
    setVoiceMessage(null);
  };

  const handleHomeFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const targetMode = aiModeEnabled ? 'deep' : mode;
    if (
      homeFocused &&
      homeSuggestionIdx >= 0 &&
      homeSuggestions[homeSuggestionIdx]
    ) {
      const picked = homeSuggestions[homeSuggestionIdx].text;
      setHomeFocused(false);
      setHomeSuggestionIdx(-1);
      executeSearch(picked, targetMode);
      return;
    }
    setHomeFocused(false);
    setHomeSuggestionIdx(-1);
    executeSearch(searchInput, targetMode);
  };

  const handleHomeKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!homeFocused || homeSuggestions.length === 0) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setHomeSuggestionIdx((prev) => (prev + 1) % homeSuggestions.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setHomeSuggestionIdx((prev) =>
        prev <= 0 ? homeSuggestions.length - 1 : prev - 1
      );
    } else if (e.key === 'Escape') {
      setHomeFocused(false);
      setHomeSuggestionIdx(-1);
    }
  };

  const handleTogglePeopleAlsoAsk = async (turnId: string, question: string) => {
    const key = `${turnId}::${question}`;
    const existing = paaState[key];
    if (existing) {
      setPaaState((prev) => ({
        ...prev,
        [key]: { ...existing, open: !existing.open },
      }));
      return;
    }

    setPaaState((prev) => ({
      ...prev,
      [key]: { open: true, loading: true, text: '' },
    }));

    try {
      const response = await fetch('/api/search', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query: question, mode: 'all', history: [] }),
      });
      if (!response.ok || !response.body) {
        throw new Error('Could not load answer.');
      }
      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      let answerText = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const events = buffer.split('\n\n');
        buffer = events.pop() || '';
        for (const rawEvent of events) {
          for (const line of rawEvent.split('\n')) {
            if (!line.startsWith('data:')) continue;
            const jsonText = line.slice(5).trim();
            if (!jsonText) continue;
            try {
              const ev = JSON.parse(jsonText) as { type?: string; text?: string };
              if (ev.type === 'chunk' && ev.text) {
                answerText += ev.text;
              }
            } catch {
              // Ignore partial line
            }
          }
        }
      }

      setPaaState((prev) => ({
        ...prev,
        [key]: {
          open: true,
          loading: false,
          text: answerText.trim() || 'Tap "Search full results" below to explore this question in VoloX.',
        },
      }));
    } catch {
      setPaaState((prev) => ({
        ...prev,
        [key]: {
          open: true,
          loading: false,
          text: 'Unable to expand right now. Tap "Search full results" below.',
        },
      }));
    }
  };

  const handleAiModeAction = () => {
    const nextAiMode = !aiModeEnabled;
    setAiModeEnabled(nextAiMode);
    if (nextAiMode) {
      setMode('deep');
    } else {
      setMode('all');
    }
    if (searchInput.trim() || pendingImage) {
      executeSearch(searchInput, nextAiMode ? 'deep' : 'all');
    } else {
      homeInputRef.current?.focus();
    }
  };

  const handleVoiceSearch = () => {
    if (isListening) {
      recognitionRef.current?.stop();
      setIsListening(false);
      return;
    }

    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionInstance;
      webkitSpeechRecognition?: new () => SpeechRecognitionInstance;
    };
    const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition;

    if (!SpeechRec) {
      setVoiceMessage(
        'Voice search is not supported in this browser. Type your question in the search box.'
      );
      homeInputRef.current?.focus();
      return;
    }

    try {
      const recognition = new SpeechRec();
      recognition.lang = 'en-US';
      recognition.interimResults = false;
      recognition.maxAlternatives = 1;

      recognition.onresult = (event) => {
        const transcript = event.results?.[0]?.[0]?.transcript?.trim();
        setIsListening(false);
        if (transcript) {
          setSearchInput(transcript);
          setVoiceMessage(null);
          executeSearch(transcript, aiModeEnabled ? 'deep' : mode);
        }
      };

      recognition.onerror = () => {
        setIsListening(false);
        setVoiceMessage('Could not capture voice audio. Please try typing your search.');
      };

      recognition.onend = () => {
        setIsListening(false);
      };

      recognitionRef.current = recognition;
      setVoiceMessage('Listening... speak your search query.');
      setIsListening(true);
      recognition.start();
    } catch {
      setIsListening(false);
      setVoiceMessage('Unable to start microphone input.');
    }
  };

  const handleTriggerImagePicker = () => {
    fileInputRef.current?.click();
  };

  const handleImageFileSelected = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const commaIdx = result.indexOf(',');
      if (commaIdx === -1) return;
      const base64Data = result.slice(commaIdx + 1);
      const nextImage: PendingImage = {
        data: base64Data,
        mimeType: file.type || 'image/jpeg',
        previewUrl: result,
        name: file.name,
      };
      setPendingImage(nextImage);
      setVoiceMessage(null);

      // If on home screen with no typed query, immediately run VoloX visual search!
      if (!searchInput.trim()) {
        executeSearch(
          'Identify what is in this image and explain the key details.',
          aiModeEnabled ? 'deep' : 'all',
          { image: nextImage }
        );
      } else {
        homeInputRef.current?.focus();
      }
    };
    reader.readAsDataURL(file);
  };

  const handleFollowUpSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = followUpInput.trim();
    if (!q || isStreaming) return;
    executeSearch(q, mode, { isFollowUp: true });
    setTimeout(() => {
      resultsEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, 80);
  };

  const handleCiteClick = (index: number) => {
    setHighlightedSource(index);
    const webEl = document.getElementById(`web-result-${index}`);
    const cardEl = document.getElementById(`source-card-${index}`);
    (webEl || cardEl)?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    setTimeout(() => {
      setHighlightedSource((curr) => (curr === index ? null : curr));
    }, 2400);
  };

  const handleCopyAnswer = async (turn: ConversationTurn) => {
    try {
      await navigator.clipboard.writeText(turn.answer);
      setCopiedTurnId(turn.id);
      setTimeout(() => setCopiedTurnId(null), 1800);
    } catch {
      // Ignore clipboard error
    }
  };

  const showResultsWorkspace =
    extraView === null && activeTab === 'search' && turns.length > 0;
  const showHomeOpeningPage =
    extraView === null &&
    (activeTab === 'home' || (activeTab === 'search' && turns.length === 0));

  if (showSplash) {
    return (
      <>
        <LoadingSplash onComplete={handleSplashComplete} />
        <OfflineIndicator />
      </>
    );
  }

  if (showWelcomeLogin) {
    return (
      <>
        <WelcomeLoginPage
          currentSession={session}
          authToken={authToken}
          theme={theme}
          onToggleTheme={() =>
            setTheme((prev) => (prev === 'light' ? 'dark' : 'light'))
          }
          onAuthSuccess={(data) => {
            markOnboardingDone();
            applySession(data, false);
            setShowWelcomeLogin(false);
          }}
          onContinueAsGuest={() => {
            markOnboardingDone();
            setShowWelcomeLogin(false);
          }}
        />
        <OfflineIndicator />
      </>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-white dark:bg-[#0B0E14] text-slate-900 dark:text-slate-100 pb-16">
      <OfflineIndicator />
      {/* Hidden file input for Camera & Visual Search */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        onChange={handleImageFileSelected}
        className="hidden"
        aria-label="Upload image for visual search"
      />

      {/* Top Header when inside Search Results or secondary tabs */}
      {!showHomeOpeningPage && (
        <header className="sticky top-0 z-30 h-14 border-b border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-[#0B0E14]/95 backdrop-blur-md">
          <div className="max-w-[1280px] h-full mx-auto px-4 sm:px-6 flex items-center justify-between gap-4">
            <button
              type="button"
              onClick={handleGoHome}
              className="inline-flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <VoloXWordmark size="sm" />
            </button>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => setMenuOpen(true)}
                aria-label="Open VoloX menu"
                className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-full text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              >
                <MenuSparkleIcon />
              </button>
              <button
                type="button"
                onClick={() =>
                  setTheme((prev) => (prev === 'light' ? 'dark' : 'light'))
                }
                aria-label={`Switch to ${theme === 'light' ? 'dark' : 'light'} theme`}
                className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              >
                {theme === 'light' ? (
                  <Moon className="w-5 h-5 text-slate-700" />
                ) : (
                  <Sun className="w-5 h-5 text-slate-200" />
                )}
              </button>
              {session?.mode !== 'user' && (
                <button
                  type="button"
                  onClick={() => openAuthModal('login')}
                  className="min-h-[40px] px-3.5 rounded-full bg-[#0B57D0] hover:bg-[#0842A0] text-white text-xs sm:text-sm font-medium transition-colors cursor-pointer"
                >
                  Log in
                </button>
              )}
              <button
                type="button"
                onClick={() => setProfileOpen((p) => !p)}
                aria-label="VoloX account and Guest ID"
                className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-full cursor-pointer"
              >
                <UserAvatar session={session} sizeClass="w-8 h-8 text-xs" />
              </button>
            </div>
          </div>
        </header>
      )}

      <main className="flex-1">
        {/* Secondary views triggered from Quick Menu */}
        {extraView === 'discover' && (
          <DiscoverView
            onRunQuery={(query, selectedMode) =>
              executeSearch(query, selectedMode)
            }
            onOpenLink={(url, title) => {
              if (isGoogleUrl(url)) {
                executeSearch(title || 'latest news', 'news');
                return;
              }
              setActiveLinkPreview({ url, title });
            }}
          />
        )}

        {extraView === 'about' && (
          <AboutView
            onTestIdentity={() => executeSearch('Who are you?', 'all')}
          />
        )}

        {/* Notifications Tab */}
        {extraView === null && activeTab === 'notifications' && (
          <NotificationsView
            stories={liveStories}
            sportsCards={liveSportsCards}
            isLoading={feedLoading}
            onRefresh={loadFeed}
            onRunQuery={(query, selectedMode) =>
              executeSearch(query, selectedMode)
            }
            onOpenLink={(url, title) => {
              if (isGoogleUrl(url)) {
                executeSearch(title || 'latest news', 'news');
                return;
              }
              setActiveLinkPreview({ url, title });
            }}
          />
        )}

        {/* Activity / History Tab */}
        {extraView === null && activeTab === 'activity' && (
          <HistoryView
            entries={history}
            accountLabel={
              session?.mode === 'user'
                ? session.provider === 'google'
                  ? `${session.displayName} (Cloud Sync)`
                  : session.displayName
                : session?.guestId
                  ? `Guest ID ${session.guestId}`
                  : undefined
            }
            onSelectQuery={(query, selectedMode) =>
              executeSearch(query, selectedMode)
            }
            onDeleteEntry={(id) => {
              setHistory((prev) => prev.filter((item) => item.id !== id));
              if (session?.provider === 'google' && session.id) {
                deleteCloudSearchRecord(session.id, id).catch(console.error);
              }
            }}
            onClearAll={() => {
              setHistory([]);
              if (session?.provider === 'google' && session.id) {
                clearCloudSearchHistory(session.id).catch(console.error);
              }
            }}
            onGoSearch={() => {
              setActiveTab('home');
              setTimeout(() => homeInputRef.current?.focus(), 60);
            }}
          />
        )}

        {/* Opening Page matching the attached screenshot with VoloX */}
        {showHomeOpeningPage && (
          <div className="max-w-[960px] mx-auto px-4 sm:px-6 pt-3 sm:pt-5 pb-10">
            {/* Top Utility Row matching screenshot: Menu+Sparkle on left, Login / Profile Avatar on right */}
            <div className="flex items-center justify-between">
              <button
                type="button"
                onClick={() => setMenuOpen(true)}
                aria-label="Open VoloX quick menu"
                className="min-w-[44px] min-h-[44px] -ml-2 flex items-center justify-center rounded-full text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800/80 transition-colors cursor-pointer"
              >
                <MenuSparkleIcon />
              </button>

              <div className="flex items-center gap-2 -mr-1.5">
                {session?.mode !== 'user' ? (
                  <button
                    type="button"
                    onClick={() => openAuthModal('login')}
                    className="min-h-[40px] px-4 rounded-full bg-[#0B57D0] hover:bg-[#0842A0] text-white text-sm font-medium transition-colors cursor-pointer"
                  >
                    Log in
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={handleSignOut}
                    disabled={authBusy}
                    className="min-h-[40px] px-3.5 rounded-full border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs sm:text-sm font-medium transition-colors cursor-pointer flex items-center gap-1.5"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    <span>Sign out</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => setProfileOpen((p) => !p)}
                  aria-label="VoloX preferences and account"
                  className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-full cursor-pointer"
                >
                  <UserAvatar session={session} sizeClass="w-9 h-9 text-sm" />
                </button>
              </div>
            </div>

            {/* Centered Hero: Multicolored VoloX Wordmark + Rounded Search Bar + Action Strip */}
            <div className="max-w-[640px] mx-auto mt-5 sm:mt-10">
              <div className="text-center">
                <VoloXWordmark size="lg" />
              </div>

              {/* Rounded Search Capsule matching screenshot + live autocomplete */}
              <div className="relative mt-6 sm:mt-7">
                <form
                  onSubmit={handleHomeFormSubmit}
                  className="flex items-center gap-2 rounded-full bg-[#F1F3F4] dark:bg-[#171C26] border border-transparent focus-within:border-blue-500/40 focus-within:bg-white dark:focus-within:bg-[#131720] focus-within:shadow-sm px-5 sm:px-6 h-14 sm:h-15 transition-all"
                >
                  <input
                    ref={homeInputRef}
                    type="text"
                    value={searchInput}
                    onChange={(e) => {
                      setSearchInput(e.target.value);
                      setHomeSuggestionIdx(-1);
                    }}
                    onFocus={() => setHomeFocused(true)}
                    onBlur={() => setTimeout(() => setHomeFocused(false), 140)}
                    onKeyDown={handleHomeKeyDown}
                    placeholder={aiModeEnabled ? 'Ask VoloX AI...' : 'Search'}
                    autoFocus={activeTab === 'search'}
                    aria-label="Search with VoloX"
                    className="w-full bg-transparent text-lg sm:text-xl text-slate-900 dark:text-slate-100 placeholder:text-[#5F6368] dark:placeholder:text-slate-400 focus:outline-none"
                  />

                  {searchInput.length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        setSearchInput('');
                        setHomeSuggestionIdx(-1);
                        homeInputRef.current?.focus();
                      }}
                      aria-label="Clear search"
                      className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-full text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 cursor-pointer shrink-0"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={handleVoiceSearch}
                    aria-label={isListening ? 'Stop voice search' : 'Voice search'}
                    className={`min-w-[44px] min-h-[44px] flex items-center justify-center rounded-full transition-colors cursor-pointer shrink-0 ${
                      isListening
                        ? 'bg-red-100 text-red-600 dark:bg-red-950 dark:text-red-400'
                        : 'text-[#1F1F1F] dark:text-slate-200 hover:bg-slate-200/70 dark:hover:bg-slate-800'
                    }`}
                  >
                    {isListening ? (
                      <MicOff className="w-5 h-5" />
                    ) : (
                      <Mic className="w-5 h-5" />
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={handleTriggerImagePicker}
                    aria-label="Visual search with image"
                    className="min-w-[44px] min-h-[44px] -mr-2 flex items-center justify-center rounded-full text-[#1F1F1F] dark:text-slate-200 hover:bg-slate-200/70 dark:hover:bg-slate-800 transition-colors cursor-pointer shrink-0"
                  >
                    <Camera className="w-5 h-5" />
                  </button>
                </form>

                <SearchSuggestionsDropdown
                  items={homeSuggestions}
                  isOpen={homeFocused}
                  selectedIndex={homeSuggestionIdx}
                  onSelect={(text) => {
                    setHomeFocused(false);
                    setHomeSuggestionIdx(-1);
                    setSearchInput(text);
                    executeSearch(text, aiModeEnabled ? 'deep' : mode);
                  }}
                />
              </div>

              {/* Inline feedback for voice or attached image */}
              {(voiceMessage || pendingImage) && (
                <div className="mt-3 px-4 py-2.5 rounded-2xl bg-[#F1F3F4] dark:bg-[#171C26] flex items-center justify-between gap-3 text-xs text-slate-700 dark:text-slate-300">
                  {pendingImage ? (
                    <div className="flex items-center gap-2.5 min-w-0">
                      <img
                        src={pendingImage.previewUrl}
                        alt={pendingImage.name}
                        className="w-8 h-8 rounded-lg object-cover shrink-0"
                      />
                      <span className="truncate">
                        Image attached: {pendingImage.name} — press Enter to search
                      </span>
                    </div>
                  ) : (
                    <span>{voiceMessage}</span>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setPendingImage(null);
                      setVoiceMessage(null);
                    }}
                    aria-label="Dismiss"
                    className="p-1 text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer shrink-0"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}

              {/* 3 Action Buttons Strip directly below Search Bar matching screenshot */}
              <div className="mt-3.5 flex items-center justify-center gap-2.5 sm:gap-3">
                <button
                  type="button"
                  onClick={handleAiModeAction}
                  className={`flex-1 sm:flex-none sm:min-w-[180px] h-12 px-5 rounded-full inline-flex items-center justify-center gap-2.5 text-sm sm:text-base font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    aiModeEnabled
                      ? 'bg-[#D3E3FD] text-[#0B57D0] dark:bg-blue-950 dark:text-blue-300'
                      : 'bg-[#F1F3F4] hover:bg-[#E8EAED] dark:bg-[#171C26] dark:hover:bg-[#1F2533] text-[#1F1F1F] dark:text-slate-100'
                  }`}
                >
                  <SearchSparkleIcon />
                  <span>AI Mode</span>
                </button>

                <button
                  type="button"
                  onClick={handleVoiceSearch}
                  aria-label="Voice waveform search"
                  className={`w-16 sm:w-20 h-12 rounded-full inline-flex items-center justify-center transition-colors shrink-0 cursor-pointer ${
                    isListening
                      ? 'bg-red-100 text-red-600 dark:bg-red-950 dark:text-red-300'
                      : 'bg-[#F1F3F4] hover:bg-[#E8EAED] dark:bg-[#171C26] dark:hover:bg-[#1F2533] text-[#1F1F1F] dark:text-slate-100'
                  }`}
                >
                  <WaveformIcon />
                </button>

                <button
                  type="button"
                  onClick={handleTriggerImagePicker}
                  aria-label="Search with photo"
                  className="w-16 sm:w-20 h-12 rounded-full bg-[#F1F3F4] hover:bg-[#E8EAED] dark:bg-[#171C26] dark:hover:bg-[#1F2533] text-[#1F1F1F] dark:text-slate-100 inline-flex items-center justify-center transition-colors shrink-0 cursor-pointer"
                >
                  <ImageIcon className="w-5 h-5" />
                </button>
              </div>

              {/* Clean quick-launch shortcuts for Google-style verticals & instant tools */}
              {!aiModeEnabled && (
                <div className="mt-3 flex flex-wrap items-center justify-center gap-x-4 gap-y-1.5 text-xs text-slate-600 dark:text-slate-400">
                  <button
                    type="button"
                    onClick={() => {
                      const q = searchInput.trim();
                      if (q) {
                        executeSearch(q, 'images');
                      } else {
                        setMode('images');
                        homeInputRef.current?.focus();
                      }
                    }}
                    className={`py-1 hover:text-blue-600 dark:hover:text-blue-400 transition-colors cursor-pointer ${
                      mode === 'images'
                        ? 'font-semibold text-blue-600 dark:text-blue-400'
                        : ''
                    }`}
                  >
                    Images
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const q = searchInput.trim();
                      if (q) {
                        executeSearch(q, 'videos');
                      } else {
                        setMode('videos');
                        homeInputRef.current?.focus();
                      }
                    }}
                    className={`py-1 hover:text-blue-600 dark:hover:text-blue-400 transition-colors cursor-pointer ${
                      mode === 'videos'
                        ? 'font-semibold text-blue-600 dark:text-blue-400'
                        : ''
                    }`}
                  >
                    Videos
                  </button>
                  <button
                    type="button"
                    onClick={() => executeSearch('weather in Tokyo', 'all')}
                    className="py-1 hover:text-blue-600 dark:hover:text-blue-400 transition-colors cursor-pointer"
                  >
                    Weather
                  </button>
                  <button
                    type="button"
                    onClick={() => executeSearch('245 * 18', 'all')}
                    className="py-1 hover:text-blue-600 dark:hover:text-blue-400 transition-colors cursor-pointer"
                  >
                    Calculator
                  </button>
                  <button
                    type="button"
                    onClick={() => executeSearch('100 usd to inr', 'all')}
                    className="py-1 hover:text-blue-600 dark:hover:text-blue-400 transition-colors cursor-pointer"
                  >
                    Currency
                  </button>
                  <button
                    type="button"
                    onClick={() => executeSearch('define serendipity', 'all')}
                    className="py-1 hover:text-blue-600 dark:hover:text-blue-400 transition-colors cursor-pointer"
                  >
                    Dictionary
                  </button>
                </div>
              )}

              {aiModeEnabled && (
                <div className="mt-4 pt-3.5 border-t border-slate-100 dark:border-slate-800/80">
                  <div className="text-xs font-medium text-blue-700 dark:text-blue-400 mb-2 text-center">
                    AI Mode active — ask a complex question or choose an example
                  </div>
                  <div className="flex flex-wrap items-center justify-center gap-2">
                    {[
                      'Who are you?',
                      'Latest fusion energy breakthroughs 2026',
                      'Compare PostgreSQL vs SQLite for web apps',
                    ].map((prompt) => (
                      <button
                        key={prompt}
                        type="button"
                        onClick={() => executeSearch(prompt, 'deep')}
                        className="px-3.5 py-1.5 rounded-full border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131720] hover:border-blue-500/60 text-xs text-slate-700 dark:text-slate-200 hover:text-blue-600 dark:hover:text-blue-400 transition-colors cursor-pointer"
                      >
                        {prompt}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Live Sports & Quick Cards Strip */}
            <div className="mt-6 sm:mt-8">
              <SportsCardsStrip
                cards={liveSportsCards}
                isLoading={feedLoading}
                onRunQuery={(query, selectedMode) =>
                  executeSearch(query, selectedMode)
                }
              />
            </div>

            {/* Live News Feed Stories */}
            <div className="mt-5">
              <div className="flex items-center justify-between mb-3">
                <h2 className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  Top News
                </h2>
                <button
                  type="button"
                  onClick={() => setExtraView('discover')}
                  className="text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
                >
                  Browse all categories
                </button>
              </div>
              <FeedStories
                stories={liveStories}
                isLoading={feedLoading}
                error={feedError}
                onRetry={loadFeed}
                onRunQuery={(query, selectedMode) =>
                  executeSearch(query, selectedMode)
                }
                onOpenLink={(url, title) => {
                  if (isGoogleUrl(url)) {
                    executeSearch(title || 'latest news', 'news');
                    return;
                  }
                  setActiveLinkPreview({ url, title });
                }}
              />
            </div>
          </div>
        )}

        {/* Active Search Results Workspace */}
        {showResultsWorkspace && (
          <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-5">
            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-5 border-b border-slate-200 dark:border-slate-800">
              <div className="flex-1 max-w-[780px]">
                <SearchBar
                  value={searchInput}
                  onChange={setSearchInput}
                  onSubmit={(q) => executeSearch(q, mode)}
                  mode={mode}
                  onModeChange={(nextMode) => {
                    setMode(nextMode);
                    setAiModeEnabled(nextMode === 'deep');
                    if (activeTurn && !isStreaming) {
                      executeSearch(activeTurn.query, nextMode);
                    }
                  }}
                  recentQueries={recentQueries}
                  trendingQueries={trendingQueries}
                  isLoading={isStreaming}
                  compact
                />
              </div>

              <button
                type="button"
                onClick={handleGoHome}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131720] text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer self-start"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>New Search</span>
              </button>
            </div>

            <div className="mt-6 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
              <div className="lg:col-span-8 space-y-8">
                {turns.map((turn, idx) => {
                  const isActive = activeTurn?.id === turn.id;
                  return (
                    <article
                      key={turn.id}
                      onClick={() => setActiveTurnId(turn.id)}
                      className={`pb-8 ${
                        idx < turns.length - 1
                          ? 'border-b border-slate-200 dark:border-slate-800'
                          : ''
                      }`}
                    >
                      <div className="flex flex-wrap items-baseline justify-between gap-3">
                        <h1 className="text-xl sm:text-2xl font-display font-semibold tracking-tight text-slate-900 dark:text-white text-balance">
                          {turn.query}
                        </h1>
                        <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 tabular-nums shrink-0">
                          <span>{MODE_LABELS[turn.mode]}</span>
                          {turn.sources.length > 0 && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span>
                                {turn.sources.length}{' '}
                                {turn.sources.length === 1 ? 'source' : 'sources'}
                              </span>
                            </>
                          )}
                        </div>
                      </div>

                      {turn.imagePreviewUrl && (
                        <div className="mt-3">
                          <img
                            src={turn.imagePreviewUrl}
                            alt="Uploaded visual search query"
                            className="max-h-44 rounded-xl border border-slate-200 dark:border-slate-800 object-contain"
                          />
                        </div>
                      )}

                      {turn.mode !== 'web' && turn.sources.length > 0 && (
                        <div
                          className={`mt-4 ${
                            turn.mode === 'deep'
                              ? 'grid grid-cols-1 sm:grid-cols-3 gap-2.5'
                              : 'lg:hidden grid grid-cols-1 sm:grid-cols-2 gap-2.5'
                          }`}
                        >
                          {turn.sources
                            .slice(0, turn.mode === 'deep' ? 3 : 4)
                            .map((src) => (
                              <SourceCard
                                key={src.uri}
                                source={src}
                                highlighted={
                                  isActive && highlightedSource === src.index
                                }
                                onOpenLink={(url, title) => {
                                  if (isGoogleUrl(url)) {
                                    executeSearch(title || turn.query, 'all');
                                    return;
                                  }
                                  setActiveLinkPreview({ url, title });
                                }}
                              />
                            ))}
                        </div>
                      )}

                      <div className="mt-5">
                        {turn.instantWidget && !turn.error && (
                          <InstantAnswerCard
                            widget={turn.instantWidget}
                            onRunQuery={(q, m) => executeSearch(q, m)}
                          />
                        )}

                        {turn.error ? (
                          <div className="p-4 rounded-lg border border-red-200 dark:border-red-900/60 bg-red-50/70 dark:bg-red-950/30">
                            <p className="text-sm font-medium text-red-800 dark:text-red-300">
                              {turn.error}
                            </p>
                            <button
                              type="button"
                              onClick={() =>
                                executeSearch(turn.query, turn.mode)
                              }
                              className="mt-3 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-white dark:bg-slate-900 border border-red-200 dark:border-red-800 text-xs font-medium text-red-700 dark:text-red-300 hover:bg-red-50 dark:hover:bg-red-950/60 transition-colors cursor-pointer"
                            >
                              <RotateCcw className="w-3.5 h-3.5" />
                              <span>Retry Search</span>
                            </button>
                          </div>
                        ) : turn.mode === 'images' || turn.mode === 'videos' ? (
                          <>
                            {turn.answer && (
                              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#131720] px-4 py-3 text-sm">
                                <MarkdownRenderer
                                  content={turn.answer}
                                  sources={turn.sources}
                                  onCiteClick={(citeIdx) => {
                                    setActiveTurnId(turn.id);
                                    handleCiteClick(citeIdx);
                                  }}
                                  onOpenLink={(url, title) => {
                                    if (isGoogleUrl(url)) {
                                      executeSearch(title || turn.query, 'all');
                                      return;
                                    }
                                    setActiveLinkPreview({ url, title });
                                  }}
                                />
                              </div>
                            )}
                            <MediaResultsGrid
                              mode={turn.mode}
                              images={turn.images}
                              videos={turn.videos}
                              isLoading={turn.isStreaming}
                              onOpenLink={(url, title) => {
                                if (isGoogleUrl(url)) {
                                  executeSearch(title || turn.query, 'all');
                                  return;
                                }
                                setActiveLinkPreview({ url, title });
                              }}
                              onAskVoloX={(q, m) => executeSearch(q, m)}
                            />
                          </>
                        ) : turn.mode === 'web' ? (
                          <>
                            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#131720] p-4 sm:p-5">
                              <div className="text-xs font-medium text-slate-500 dark:text-slate-400 mb-2">
                                VoloX Web Overview
                              </div>
                              {turn.isStreaming && !turn.answer ? (
                                <div className="space-y-2.5 animate-pulse">
                                  <div className="h-3.5 bg-slate-200 dark:bg-slate-800 rounded w-3/4" />
                                  <div className="h-3.5 bg-slate-200 dark:bg-slate-800 rounded w-full" />
                                </div>
                              ) : (
                                <MarkdownRenderer
                                  content={turn.answer}
                                  sources={turn.sources}
                                  onCiteClick={(citeIdx) => {
                                    setActiveTurnId(turn.id);
                                    handleCiteClick(citeIdx);
                                  }}
                                  onOpenLink={(url, title) => {
                                    if (isGoogleUrl(url)) {
                                      executeSearch(title || turn.query, 'all');
                                      return;
                                    }
                                    setActiveLinkPreview({ url, title });
                                  }}
                                />
                              )}
                            </div>

                            <WebResultsList
                              sources={turn.sources}
                              isLoading={turn.isStreaming}
                              highlightedIndex={
                                isActive ? highlightedSource : null
                              }
                              onOpenLink={(url, title) => {
                                if (isGoogleUrl(url)) {
                                  executeSearch(title || turn.query, 'all');
                                  return;
                                }
                                setActiveLinkPreview({ url, title });
                              }}
                            />
                          </>
                        ) : turn.isStreaming && !turn.answer ? (
                          <div
                            className="space-y-3 py-2"
                            aria-label="Searching the web"
                          >
                            <div className="h-4 bg-slate-200 dark:bg-slate-800 rounded w-3/4 animate-pulse" />
                            <div className="h-4 bg-slate-200 dark:bg-slate-800 rounded w-full animate-pulse" />
                            <div className="h-4 bg-slate-200 dark:bg-slate-800 rounded w-5/6 animate-pulse" />
                            <div className="h-4 bg-slate-200 dark:bg-slate-800 rounded w-2/3 animate-pulse" />
                          </div>
                        ) : (
                          <MarkdownRenderer
                            content={turn.answer}
                            sources={turn.sources}
                            onCiteClick={(citeIdx) => {
                              setActiveTurnId(turn.id);
                              handleCiteClick(citeIdx);
                            }}
                            onOpenLink={(url, title) => {
                              if (isGoogleUrl(url)) {
                                executeSearch(title || turn.query, 'all');
                                return;
                              }
                              setActiveLinkPreview({ url, title });
                            }}
                          />
                        )}
                      </div>

                      {!turn.isStreaming && turn.answer && !turn.error && (
                        <div className="mt-5 flex items-center gap-4 text-xs text-slate-500 dark:text-slate-400">
                          <button
                            type="button"
                            onClick={() => handleCopyAnswer(turn)}
                            className="inline-flex items-center gap-1.5 hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer"
                          >
                            {copiedTurnId === turn.id ? (
                              <>
                                <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                                <span>Copied</span>
                              </>
                            ) : (
                              <>
                                <Copy className="w-3.5 h-3.5" />
                                <span>Copy answer</span>
                              </>
                            )}
                          </button>

                          <button
                            type="button"
                            onClick={() => executeSearch(turn.query, turn.mode)}
                            className="inline-flex items-center gap-1.5 hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                            <span>Refresh search</span>
                          </button>
                        </div>
                      )}

                      {!turn.isStreaming &&
                        !turn.error &&
                        turn.peopleAlsoAsk &&
                        turn.peopleAlsoAsk.length > 0 && (
                          <section
                            aria-label="People also ask"
                            className="mt-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131720] overflow-hidden"
                          >
                            <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                              People also ask
                            </div>
                            <div className="divide-y divide-slate-200 dark:divide-slate-800">
                              {turn.peopleAlsoAsk.map((question) => {
                                const paaKey = `${turn.id}::${question}`;
                                const entry = paaState[paaKey];
                                const isOpen = Boolean(entry?.open);
                                return (
                                  <div key={question}>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        handleTogglePeopleAlsoAsk(
                                          turn.id,
                                          question
                                        )
                                      }
                                      aria-expanded={isOpen}
                                      className="w-full px-4 py-3 text-left text-sm font-medium text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800/50 flex items-center justify-between gap-3 transition-colors cursor-pointer"
                                    >
                                      <span>{question}</span>
                                      <ChevronDown
                                        className={`w-4 h-4 text-slate-400 shrink-0 transition-transform duration-150 ${
                                          isOpen ? 'rotate-180' : ''
                                        }`}
                                      />
                                    </button>
                                    {isOpen && (
                                      <div className="px-4 pb-4 pt-1 text-sm text-slate-700 dark:text-slate-300 bg-slate-50/60 dark:bg-[#0B0E14]/60">
                                        {entry?.loading ? (
                                          <div className="space-y-2 py-1 animate-pulse">
                                            <div className="h-3 bg-slate-200 dark:bg-slate-800 rounded w-5/6" />
                                            <div className="h-3 bg-slate-200 dark:bg-slate-800 rounded w-2/3" />
                                          </div>
                                        ) : (
                                          <MarkdownRenderer
                                            content={entry?.text || ''}
                                            sources={[]}
                                            onCiteClick={() => {}}
                                            onOpenLink={(url, title) => {
                                              if (isGoogleUrl(url)) {
                                                executeSearch(
                                                  title || question,
                                                  'all'
                                                );
                                                return;
                                              }
                                              setActiveLinkPreview({
                                                url,
                                                title,
                                              });
                                            }}
                                          />
                                        )}
                                        <button
                                          type="button"
                                          onClick={() =>
                                            executeSearch(question, 'all')
                                          }
                                          className="mt-2.5 inline-flex items-center gap-1 text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
                                        >
                                          <span>Search full results in VoloX</span>
                                          <ArrowRight className="w-3.5 h-3.5" />
                                        </button>
                                      </div>
                                    )}
                                  </div>
                                );
                              })}
                            </div>
                          </section>
                        )}
                    </article>
                  );
                })}

                <form onSubmit={handleFollowUpSubmit} className="pt-2">
                  <div className="flex items-center gap-2 rounded-full border border-slate-200 dark:border-slate-800 bg-[#F1F3F4] dark:bg-[#131720] px-4 py-2 focus-within:border-blue-600 dark:focus-within:border-blue-500 focus-within:bg-white dark:focus-within:bg-[#131720] transition-all">
                    <Search className="w-4 h-4 text-slate-400 shrink-0" />
                    <input
                      type="text"
                      value={followUpInput}
                      onChange={(e) => setFollowUpInput(e.target.value)}
                      placeholder="Ask a follow-up question to VoloX..."
                      aria-label="Ask a follow-up question"
                      className="w-full bg-transparent text-sm py-1 text-slate-900 dark:text-slate-100 placeholder:text-slate-500 focus:outline-none"
                    />
                    <button
                      type="submit"
                      disabled={!followUpInput.trim() || isStreaming}
                      className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-blue-600 hover:bg-blue-700 disabled:bg-slate-200 dark:disabled:bg-slate-800 text-white disabled:text-slate-400 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:cursor-not-allowed"
                    >
                      <span>Ask</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </form>

                <div ref={resultsEndRef} />
              </div>

              <aside className="lg:col-span-4 lg:sticky lg:top-20 space-y-6">
                <div className="pb-6 border-b border-slate-200 dark:border-slate-800">
                  <div className="flex items-center justify-between mb-3">
                    <h2 className="text-sm font-semibold text-slate-900 dark:text-white inline-flex items-center gap-2">
                      <Globe className="w-4 h-4 text-slate-500 dark:text-slate-400" />
                      <span>Web Sources</span>
                    </h2>
                    {activeTurn && activeTurn.sources.length > 0 && (
                      <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                        {activeTurn.sources.length} verified
                      </span>
                    )}
                  </div>

                  {activeTurn?.isStreaming &&
                  activeTurn.sources.length === 0 ? (
                    <div className="space-y-2.5">
                      <div className="h-20 rounded-lg bg-slate-200/70 dark:bg-slate-800/60 animate-pulse" />
                      <div className="h-20 rounded-lg bg-slate-200/70 dark:bg-slate-800/60 animate-pulse" />
                    </div>
                  ) : activeTurn && activeTurn.sources.length > 0 ? (
                    <div className="space-y-2.5">
                      {activeTurn.sources.map((src) => (
                        <SourceCard
                          key={src.uri}
                          source={src}
                          highlighted={highlightedSource === src.index}
                          onOpenLink={(url, title) => {
                            if (isGoogleUrl(url)) {
                              executeSearch(title || activeTurn.query, 'all');
                              return;
                            }
                            setActiveLinkPreview({ url, title });
                          }}
                        />
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                      {activeTurn?.groundingNote ||
                        'Direct web citations appear here whenever VoloX retrieves external pages for your query.'}
                    </p>
                  )}
                </div>

                {activeTurn && activeTurn.searchQueries.length > 0 && (
                  <div>
                    <h3 className="text-xs font-medium text-slate-500 dark:text-slate-400 mb-2.5">
                      Related web queries
                    </h3>
                    <div className="space-y-1.5">
                      {activeTurn.searchQueries.map((q) => (
                        <button
                          key={q}
                          type="button"
                          onClick={() => executeSearch(q, mode)}
                          className="w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131720] hover:border-blue-600/50 dark:hover:border-blue-500/50 text-left text-xs text-slate-700 dark:text-slate-300 hover:text-blue-600 dark:hover:text-blue-400 transition-colors cursor-pointer"
                        >
                          <span className="truncate">{q}</span>
                          <Search className="w-3.5 h-3.5 shrink-0 opacity-60" />
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </aside>
            </div>
          </div>
        )}
      </main>

      {/* Bottom 4-Tab Navigation Bar matching screenshot: Home, Search, Notifications, Activity */}
      <nav
        aria-label="Bottom navigation"
        className="fixed bottom-0 left-0 right-0 z-40 h-16 bg-white/95 dark:bg-[#0B0E14]/95 backdrop-blur-md border-t border-slate-200/80 dark:border-slate-800"
      >
        <div className="max-w-[640px] mx-auto h-full grid grid-cols-4 items-center px-2">
          <button
            type="button"
            onClick={handleGoHome}
            className="flex flex-col items-center justify-center h-full cursor-pointer"
          >
            <span
              className={`px-4 py-1 rounded-full transition-colors ${
                extraView === null && activeTab === 'home'
                  ? 'bg-[#D3E3FD] text-[#0B57D0] dark:bg-blue-950 dark:text-blue-300'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              <Home className="w-5 h-5" />
            </span>
            <span
              className={`mt-0.5 text-[11px] font-medium ${
                extraView === null && activeTab === 'home'
                  ? 'text-[#0B57D0] dark:text-blue-300'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              Home
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              setExtraView(null);
              setActiveTab('search');
              if (turns.length === 0) {
                setTimeout(() => homeInputRef.current?.focus(), 60);
              }
            }}
            className="flex flex-col items-center justify-center h-full cursor-pointer"
          >
            <span
              className={`px-4 py-1 rounded-full transition-colors ${
                extraView === null && activeTab === 'search'
                  ? 'bg-[#D3E3FD] text-[#0B57D0] dark:bg-blue-950 dark:text-blue-300'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              <Search className="w-5 h-5" />
            </span>
            <span
              className={`mt-0.5 text-[11px] font-medium ${
                extraView === null && activeTab === 'search'
                  ? 'text-[#0B57D0] dark:text-blue-300'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              Search
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              setExtraView(null);
              setActiveTab('notifications');
              setUnreadNotifications(false);
            }}
            className="flex flex-col items-center justify-center h-full cursor-pointer"
          >
            <span
              className={`relative px-4 py-1 rounded-full transition-colors ${
                extraView === null && activeTab === 'notifications'
                  ? 'bg-[#D3E3FD] text-[#0B57D0] dark:bg-blue-950 dark:text-blue-300'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              <Bell className="w-5 h-5" />
              {unreadNotifications && liveStories.length > 0 && (
                <span className="absolute -top-0.5 right-2 px-1 min-w-[18px] h-4 rounded-full bg-[#B3261E] text-white text-[10px] font-semibold flex items-center justify-center tabular-nums">
                  {liveStories.length}
                </span>
              )}
            </span>
            <span
              className={`mt-0.5 text-[11px] font-medium ${
                extraView === null && activeTab === 'notifications'
                  ? 'text-[#0B57D0] dark:text-blue-300'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              Notifications
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              setExtraView(null);
              setActiveTab('activity');
            }}
            className="flex flex-col items-center justify-center h-full cursor-pointer"
          >
            <span
              className={`px-4 py-1 rounded-full transition-colors ${
                extraView === null && activeTab === 'activity'
                  ? 'bg-[#D3E3FD] text-[#0B57D0] dark:bg-blue-950 dark:text-blue-300'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              <Clock className="w-5 h-5" />
            </span>
            <span
              className={`mt-0.5 text-[11px] font-medium ${
                extraView === null && activeTab === 'activity'
                  ? 'text-[#0B57D0] dark:text-blue-300'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              Activity
            </span>
          </button>
        </div>
      </nav>

      {/* Slide-over Quick Menu Drawer (Top-Left Icon) */}
      {menuOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex"
          onClick={() => setMenuOpen(false)}
        >
          <aside
            className="w-72 max-w-[85vw] h-full bg-white dark:bg-[#131720] border-r border-slate-200 dark:border-slate-800 p-5 flex flex-col justify-between"
            onClick={(e) => e.stopPropagation()}
          >
            <div>
              <div className="flex items-center justify-between pb-4 border-b border-slate-200 dark:border-slate-800">
                <div className="inline-flex items-center gap-2">
                  <VoloXMark className="w-6 h-6" />
                  <VoloXWordmark size="sm" />
                </div>
                <button
                  type="button"
                  onClick={() => setMenuOpen(false)}
                  aria-label="Close menu"
                  className="p-2 rounded-full text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="mt-4 space-y-1">
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    handleGoHome();
                  }}
                  className="w-full px-3 py-2.5 rounded-lg text-left text-sm font-medium text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer flex items-center gap-3"
                >
                  <Home className="w-4 h-4 text-slate-500" />
                  <span>Home</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    setExtraView('discover');
                  }}
                  className="w-full px-3 py-2.5 rounded-lg text-left text-sm font-medium text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer flex items-center gap-3"
                >
                  <Sparkles className="w-4 h-4 text-slate-500" />
                  <span>Discover Topics</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    setExtraView(null);
                    setActiveTab('activity');
                  }}
                  className="w-full px-3 py-2.5 rounded-lg text-left text-sm font-medium text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer flex items-center gap-3"
                >
                  <Clock className="w-4 h-4 text-slate-500" />
                  <span>Activity &amp; History</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    setExtraView('about');
                  }}
                  className="w-full px-3 py-2.5 rounded-lg text-left text-sm font-medium text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer flex items-center gap-3"
                >
                  <Globe className="w-4 h-4 text-slate-500" />
                  <span>About VoloX</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    executeSearch('Who are you?', 'all');
                  }}
                  className="w-full px-3 py-2.5 rounded-lg text-left text-sm font-medium text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/40 transition-colors cursor-pointer flex items-center gap-3"
                >
                  <Search className="w-4 h-4" />
                  <span>Ask &ldquo;Who are you?&rdquo;</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    forceWelcomeAfterSplashRef.current = true;
                    setShowSplash(true);
                  }}
                  className="w-full px-3 py-2.5 rounded-lg text-left text-sm font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer flex items-center gap-3"
                >
                  <RefreshCw className="w-4 h-4 text-slate-500" />
                  <span>Loading &amp; Welcome Page</span>
                </button>
              </div>
            </div>

            <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-2.5">
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#0B0E14] p-3">
                {session?.mode === 'user' ? (
                  <>
                    <div className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                      {session.displayName}
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                      {session.email}
                    </div>
                    <button
                      type="button"
                      disabled={authBusy}
                      onClick={handleSignOut}
                      className="mt-2.5 w-full min-h-[40px] px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#131720] text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer flex items-center justify-center gap-1.5"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      <span>Sign out</span>
                    </button>
                  </>
                ) : (
                  <>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                        Guest ID
                      </span>
                      <span className="font-mono text-xs font-semibold text-slate-900 dark:text-white">
                        {session?.guestId || 'VX-GUEST'}
                      </span>
                    </div>
                    <div className="mt-2.5 grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => openAuthModal('login')}
                        className="min-h-[40px] px-2.5 rounded-lg bg-[#0B57D0] hover:bg-[#0842A0] text-white text-xs font-medium transition-colors cursor-pointer flex items-center justify-center gap-1"
                      >
                        <LogIn className="w-3.5 h-3.5" />
                        <span>Log in</span>
                      </button>
                      <button
                        type="button"
                        disabled={authBusy}
                        onClick={handleNewGuestId}
                        className="min-h-[40px] px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#131720] text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer flex items-center justify-center gap-1"
                      >
                        <RefreshCw className="w-3.5 h-3.5" />
                        <span>New ID</span>
                      </button>
                    </div>
                  </>
                )}
              </div>

              <PWAInstallButton variant="menu" />

              <button
                type="button"
                onClick={() =>
                  setTheme((prev) => (prev === 'light' ? 'dark' : 'light'))
                }
                className="w-full min-h-[44px] px-3 py-2.5 rounded-lg border border-slate-200 dark:border-slate-800 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer flex items-center justify-between"
              >
                <span>Appearance</span>
                <span className="inline-flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                  {theme === 'light' ? (
                    <>
                      <Sun className="w-3.5 h-3.5" />
                      <span>Light</span>
                    </>
                  ) : (
                    <>
                      <Moon className="w-3.5 h-3.5" />
                      <span>Dark</span>
                    </>
                  )}
                </span>
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Profile / Account / Guest ID Popover (Top-Right Avatar) */}
      {profileOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/30 flex items-start justify-end p-4 pt-16"
          onClick={() => setProfileOpen(false)}
        >
          <div
            className="w-80 max-w-[calc(100vw-2rem)] rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131720] p-4 shadow-lg"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-3 pb-3 border-b border-slate-200 dark:border-slate-800">
              <UserAvatar session={session} sizeClass="w-10 h-10 text-base" />
              <div className="min-w-0 flex-1">
                <div className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                  {session?.mode === 'user' ? session.displayName : 'Guest Session'}
                </div>
                {session?.mode === 'user' ? (
                  <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                    {session.email}
                  </div>
                ) : (
                  <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                    <span>Guest ID:</span>
                    <span className="font-mono font-semibold text-slate-800 dark:text-slate-200">
                      {session?.guestId || 'VX-GUEST'}
                    </span>
                    {session?.guestId && (
                      <button
                        type="button"
                        onClick={handleCopyGuestId}
                        aria-label="Copy Guest ID"
                        className="p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 dark:text-slate-400 cursor-pointer"
                      >
                        {copiedGuestId ? (
                          <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                      </button>
                    )}
                  </div>
                )}
              </div>
            </div>

            {/* Account Actions */}
            <div className="mt-3 pb-3 border-b border-slate-200 dark:border-slate-800 space-y-2">
              {session?.mode === 'user' ? (
                <button
                  type="button"
                  disabled={authBusy}
                  onClick={handleSignOut}
                  className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-sm font-medium text-slate-800 dark:text-slate-100 transition-colors cursor-pointer flex items-center justify-center gap-2"
                >
                  <LogOut className="w-4 h-4" />
                  <span>Sign out</span>
                </button>
              ) : (
                <>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => openAuthModal('login')}
                      className="min-h-[44px] px-3 rounded-xl bg-[#0B57D0] hover:bg-[#0842A0] text-white text-sm font-medium transition-colors cursor-pointer flex items-center justify-center gap-1.5"
                    >
                      <LogIn className="w-4 h-4" />
                      <span>Log in</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => openAuthModal('register')}
                      className="min-h-[44px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-sm font-medium text-slate-800 dark:text-slate-100 transition-colors cursor-pointer flex items-center justify-center gap-1.5"
                    >
                      <UserPlus className="w-4 h-4" />
                      <span>Sign up</span>
                    </button>
                  </div>
                  <button
                    type="button"
                    disabled={authBusy}
                    onClick={handleNewGuestId}
                    className="w-full min-h-[40px] px-3 rounded-lg text-left text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-between cursor-pointer"
                  >
                    <span>Generate new Guest ID</span>
                    <RefreshCw className="w-3.5 h-3.5 opacity-70" />
                  </button>
                </>
              )}
            </div>

            <div className="mt-2.5 space-y-1">
              <button
                type="button"
                onClick={() =>
                  setTheme((prev) => (prev === 'light' ? 'dark' : 'light'))
                }
                className="w-full min-h-[40px] px-3 py-2 rounded-lg text-left text-sm text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-between cursor-pointer"
              >
                <span>Theme</span>
                <span className="text-xs text-slate-500 dark:text-slate-400 capitalize">
                  {theme}
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setProfileOpen(false);
                  executeSearch('Who are you?', 'all');
                }}
                className="w-full min-h-[40px] px-3 py-2 rounded-lg text-left text-sm text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                Ask &ldquo;Who are you?&rdquo;
              </button>

              <button
                type="button"
                onClick={() => {
                  setProfileOpen(false);
                  setExtraView('about');
                }}
                className="w-full min-h-[40px] px-3 py-2 rounded-lg text-left text-sm text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                About VoloX
              </button>
            </div>
          </div>
        </div>
      )}

      <AuthModal
        isOpen={authModalOpen}
        initialTab={authModalTab}
        currentSession={session}
        authToken={authToken}
        onClose={() => setAuthModalOpen(false)}
        onAuthSuccess={(data) => applySession(data, false)}
      />

      <LinkReaderModal
        link={activeLinkPreview}
        onClose={() => setActiveLinkPreview(null)}
        onAskVoloX={(q, m) => executeSearch(q, m)}
      />
    </div>
  );
}
