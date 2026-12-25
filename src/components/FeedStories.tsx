import { ArrowUpRight, RotateCcw } from 'lucide-react';
import type { LiveNewsStory, SearchMode } from '../types/search';

interface FeedStoriesProps {
  stories: LiveNewsStory[];
  isLoading: boolean;
  error?: string | null;
  onRetry: () => void;
  onRunQuery: (query: string, mode: SearchMode) => void;
  onOpenLink?: (url: string, title?: string) => void;
}

const TOPIC_STYLES: Record<string, { bg: string; label: string }> = {
  top: {
    bg: 'from-slate-900 via-blue-950 to-indigo-950',
    label: 'Top Story',
  },
  world: {
    bg: 'from-slate-900 via-sky-950 to-slate-950',
    label: 'World',
  },
  tech: {
    bg: 'from-emerald-950 via-teal-950 to-slate-950',
    label: 'Technology',
  },
  science: {
    bg: 'from-indigo-950 via-slate-900 to-blue-950',
    label: 'Science',
  },
  sports: {
    bg: 'from-amber-950 via-stone-900 to-slate-950',
    label: 'Sports',
  },
  business: {
    bg: 'from-slate-900 via-zinc-900 to-neutral-950',
    label: 'Business',
  },
};

function LeadEditorialBanner({ story }: { story: LiveNewsStory }) {
  const style = TOPIC_STYLES[story.topic] || TOPIC_STYLES.top;
  const monogram = story.source.slice(0, 1).toUpperCase() || 'N';

  return (
    <div
      className={`bg-gradient-to-br ${style.bg} p-5 sm:p-6 flex flex-col justify-between min-h-[190px] sm:min-h-[210px] relative overflow-hidden`}
    >
      <div className="flex items-center justify-between gap-3">
        <div className="inline-flex items-center gap-2 text-xs text-slate-200">
          <span className="w-6 h-6 rounded-md bg-white/15 border border-white/20 flex items-center justify-center font-display font-semibold text-white">
            {monogram}
          </span>
          <span className="font-medium">{story.source}</span>
          <span aria-hidden="true">·</span>
          <span className="text-slate-300">{story.timeAgo}</span>
        </div>
        <span className="text-[11px] font-mono text-blue-200/90">
          {style.label}
        </span>
      </div>

      <div className="mt-5">
        <h3 className="text-xl sm:text-2xl font-display font-semibold leading-snug text-white text-balance">
          {story.title}
        </h3>

        {story.relatedHeadlines.length > 0 && (
          <p className="mt-2.5 text-xs sm:text-sm text-slate-300 line-clamp-1">
            Also reported: {story.relatedHeadlines[0]}
          </p>
        )}
      </div>
    </div>
  );
}

export function FeedStories({
  stories,
  isLoading,
  error,
  onRetry,
  onRunQuery,
  onOpenLink,
}: FeedStoriesProps) {
  if (isLoading && stories.length === 0) {
    return (
      <div className="space-y-4">
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131720] overflow-hidden animate-pulse">
          <div className="h-48 bg-slate-200 dark:bg-slate-800" />
          <div className="p-4 space-y-2">
            <div className="h-4 w-3/4 bg-slate-200 dark:bg-slate-800 rounded" />
            <div className="h-3 w-1/3 bg-slate-200 dark:bg-slate-800 rounded" />
          </div>
        </div>
      </div>
    );
  }

  if (error && stories.length === 0) {
    return (
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131720] p-5 flex items-center justify-between gap-4">
        <div>
          <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
            Could not load live news feed
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {error}
          </p>
        </div>
        <button
          type="button"
          onClick={onRetry}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer shrink-0"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>Retry</span>
        </button>
      </div>
    );
  }

  if (stories.length === 0) {
    return null;
  }

  const lead = stories[0];
  const secondary = stories.slice(1);

  return (
    <div className="space-y-4">
      {/* Lead live news story */}
      <div className="rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131720] hover:border-slate-300 dark:hover:border-slate-700 transition-colors">
        <button
          type="button"
          onClick={() => onRunQuery(lead.query, 'news')}
          className="w-full text-left cursor-pointer block group"
        >
          <LeadEditorialBanner story={lead} />
        </button>
        <div className="px-4 py-3 flex items-center justify-between gap-3 border-t border-slate-100 dark:border-slate-800/80 text-xs">
          <button
            type="button"
            onClick={() => onRunQuery(lead.query, 'news')}
            className="font-medium text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
          >
            Summarize with VoloX
          </button>
          <button
            type="button"
            onClick={() => onOpenLink?.(lead.url, lead.title)}
            className="inline-flex items-center gap-1 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer"
          >
            <span>Read at {lead.source}</span>
            <ArrowUpRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Live headlines grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {secondary.map((story) => (
          <div
            key={story.id}
            className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131720] hover:border-slate-300 dark:hover:border-slate-700 p-4 flex flex-col justify-between transition-colors"
          >
            <button
              type="button"
              onClick={() => onRunQuery(story.query, 'news')}
              className="text-left group cursor-pointer"
            >
              <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                <span className="font-medium text-slate-700 dark:text-slate-300 truncate">
                  {story.source}
                </span>
                <span aria-hidden="true">·</span>
                <span className="whitespace-nowrap">{story.timeAgo}</span>
              </div>
              <h3 className="mt-2 text-base font-display font-medium leading-snug text-slate-900 dark:text-slate-100 group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors line-clamp-3">
                {story.title}
              </h3>
            </button>

            <div className="mt-3 pt-2.5 border-t border-slate-100 dark:border-slate-800/80 flex items-center justify-between gap-2 text-xs">
              <button
                type="button"
                onClick={() => onRunQuery(story.query, 'news')}
                className="font-medium text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
              >
                Ask VoloX
              </button>
              <button
                type="button"
                onClick={() => onOpenLink?.(story.url, story.title)}
                className="inline-flex items-center gap-1 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer"
              >
                <span>Source</span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
