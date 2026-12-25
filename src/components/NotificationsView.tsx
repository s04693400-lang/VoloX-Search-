import { ArrowRight, ArrowUpRight, Bell, RotateCcw } from 'lucide-react';
import type { LiveNewsStory, LiveSportsCard, SearchMode } from '../types/search';

interface NotificationsViewProps {
  stories: LiveNewsStory[];
  sportsCards: LiveSportsCard[];
  isLoading: boolean;
  onRefresh: () => void;
  onRunQuery: (query: string, mode: SearchMode) => void;
  onOpenLink?: (url: string, title?: string) => void;
}

export function NotificationsView({
  stories,
  sportsCards,
  isLoading,
  onRefresh,
  onRunQuery,
  onOpenLink,
}: NotificationsViewProps) {
  return (
    <section className="max-w-[780px] mx-auto px-4 sm:px-6 py-8 pb-24">
      <div className="flex items-center justify-between pb-5 border-b border-slate-200 dark:border-slate-800">
        <div>
          <h1 className="text-2xl font-display font-semibold tracking-tight text-slate-900 dark:text-white">
            Breaking Updates
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Real-time news and live score alerts powered by VoloX.
          </p>
        </div>

        <button
          type="button"
          onClick={onRefresh}
          disabled={isLoading}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer disabled:opacity-50"
        >
          <RotateCcw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
          <span>Refresh</span>
        </button>
      </div>

      {/* Live sports summary alerts */}
      {sportsCards.length > 0 && (
        <div className="py-4 border-b border-slate-200 dark:border-slate-800">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400 mb-2.5 flex items-center gap-1.5">
            <Bell className="w-3.5 h-3.5" />
            <span>Scoreboard Alerts</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {sportsCards.slice(0, 4).map((card) => (
              <button
                key={card.id}
                type="button"
                onClick={() => onRunQuery(card.query, 'news')}
                className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131720] hover:border-blue-500/50 text-left flex items-center justify-between gap-3 transition-colors cursor-pointer"
              >
                <div className="min-w-0">
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    {card.league} · {card.status}
                  </div>
                  <div className="mt-0.5 text-sm font-medium text-slate-900 dark:text-slate-100 truncate tabular-nums">
                    {card.teams[0].abbr} {card.teams[0].score} – {card.teams[1].score}{' '}
                    {card.teams[1].abbr}
                  </div>
                </div>
                <ArrowRight className="w-4 h-4 text-slate-400 shrink-0" />
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Live news alerts */}
      {isLoading && stories.length === 0 ? (
        <div className="py-8 space-y-4 animate-pulse">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-16 bg-slate-100 dark:bg-slate-800/60 rounded-xl" />
          ))}
        </div>
      ) : (
        <div className="divide-y divide-slate-200 dark:divide-slate-800">
          {stories.map((story) => (
            <div
              key={story.id}
              className="py-4 flex items-start justify-between gap-4"
            >
              <button
                type="button"
                onClick={() => onRunQuery(story.query, 'news')}
                className="text-left min-w-0 flex-1 group cursor-pointer"
              >
                <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                  <span className="font-medium text-slate-700 dark:text-slate-300">
                    {story.source}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{story.timeAgo}</span>
                </div>
                <h2 className="mt-1 text-base font-medium text-slate-900 dark:text-slate-100 group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors">
                  {story.title}
                </h2>
                {story.relatedHeadlines[0] && (
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 line-clamp-1">
                    {story.relatedHeadlines[0]}
                  </p>
                )}
              </button>

              <button
                type="button"
                onClick={() => onOpenLink?.(story.url, story.title)}
                aria-label={`Read article from ${story.source} in VoloX`}
                className="p-2 rounded-lg text-slate-400 hover:text-blue-600 dark:hover:text-blue-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors shrink-0 cursor-pointer"
              >
                <ArrowUpRight className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
