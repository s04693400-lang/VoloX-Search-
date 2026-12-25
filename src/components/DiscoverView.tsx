import { useEffect, useState } from 'react';
import { ArrowRight, ArrowUpRight, RotateCcw } from 'lucide-react';
import type { LiveNewsStory, NewsTopic, SearchMode } from '../types/search';

interface DiscoverViewProps {
  onRunQuery: (query: string, mode: SearchMode) => void;
  onOpenLink?: (url: string, title?: string) => void;
}

const TOPICS: Array<{ id: NewsTopic; label: string }> = [
  { id: 'top', label: 'Top Stories' },
  { id: 'world', label: 'World' },
  { id: 'tech', label: 'Technology' },
  { id: 'science', label: 'Science' },
  { id: 'sports', label: 'Sports' },
  { id: 'business', label: 'Business' },
];

export function DiscoverView({ onRunQuery, onOpenLink }: DiscoverViewProps) {
  const [topic, setTopic] = useState<NewsTopic>('top');
  const [stories, setStories] = useState<LiveNewsStory[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadTopic = async (selectedTopic: NewsTopic) => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/news?topic=${selectedTopic}`);
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || 'Unable to load live news.');
      }
      setStories(Array.isArray(data.stories) ? data.stories : []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load news.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadTopic(topic);
  }, [topic]);

  return (
    <section className="max-w-[1000px] mx-auto px-4 sm:px-6 py-8 pb-24">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-slate-200 dark:border-slate-800">
        <div>
          <h1 className="text-2xl sm:text-3xl font-display font-semibold tracking-tight text-slate-900 dark:text-white">
            Live News &amp; Discover
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Real-time headlines across the web. Tap any headline for a VoloX answer or open the source directly.
          </p>
        </div>

        <button
          type="button"
          onClick={() => loadTopic(topic)}
          disabled={loading}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer self-start sm:self-auto"
        >
          <RotateCcw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>Refresh</span>
        </button>
      </div>

      {/* Category tabs */}
      <div className="mt-5 flex items-center gap-1.5 overflow-x-auto pb-1">
        <div
          role="tablist"
          aria-label="News categories"
          className="inline-flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-[#131720] border border-slate-200/70 dark:border-slate-800"
        >
          {TOPICS.map((t) => {
            const active = topic === t.id;
            return (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setTopic(t.id)}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  active
                    ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {t.label}
              </button>
            );
          })}
        </div>
      </div>

      {loading && stories.length === 0 ? (
        <div className="mt-6 grid grid-cols-1 md:grid-cols-2 gap-4">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <div
              key={i}
              className="h-36 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131720] p-5 animate-pulse"
            >
              <div className="h-3 w-24 bg-slate-200 dark:bg-slate-800 rounded" />
              <div className="mt-3 h-5 w-full bg-slate-200 dark:bg-slate-800 rounded" />
              <div className="mt-2 h-5 w-2/3 bg-slate-200 dark:bg-slate-800 rounded" />
            </div>
          ))}
        </div>
      ) : error ? (
        <div className="mt-6 p-5 rounded-2xl border border-red-200 dark:border-red-900/60 bg-red-50/70 dark:bg-red-950/30 flex items-center justify-between gap-4">
          <p className="text-sm text-red-800 dark:text-red-300">{error}</p>
          <button
            type="button"
            onClick={() => loadTopic(topic)}
            className="px-3 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-red-200 dark:border-red-800 text-xs font-medium text-red-700 dark:text-red-300 cursor-pointer shrink-0"
          >
            Retry
          </button>
        </div>
      ) : (
        <div className="mt-6 grid grid-cols-1 md:grid-cols-2 gap-4">
          {stories.map((story) => (
            <div
              key={story.id}
              className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131720] hover:border-slate-300 dark:hover:border-slate-700 p-5 flex flex-col justify-between transition-colors"
            >
              <button
                type="button"
                onClick={() => onRunQuery(story.query, 'news')}
                className="text-left group cursor-pointer"
              >
                <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                  <span className="font-medium text-slate-700 dark:text-slate-300">
                    {story.source}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{story.timeAgo}</span>
                </div>
                <h2 className="mt-2 text-base font-display font-semibold leading-snug text-slate-900 dark:text-white group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors">
                  {story.title}
                </h2>
                {story.relatedHeadlines[0] && (
                  <p className="mt-2 text-xs text-slate-500 dark:text-slate-400 line-clamp-2">
                    {story.relatedHeadlines[0]}
                  </p>
                )}
              </button>

              <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800/80 flex items-center justify-between gap-3 text-xs">
                <button
                  type="button"
                  onClick={() => onRunQuery(story.query, 'news')}
                  className="inline-flex items-center gap-1 font-medium text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
                >
                  <span>VoloX News Summary</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => onOpenLink?.(story.url, story.title)}
                  className="inline-flex items-center gap-1 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer"
                >
                  <span>Read article</span>
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
