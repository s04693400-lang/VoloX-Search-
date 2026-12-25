import { useState } from 'react';
import { ArrowRight, Search, Trash2 } from 'lucide-react';
import type { SearchHistoryEntry, SearchMode } from '../types/search';

interface HistoryViewProps {
  entries: SearchHistoryEntry[];
  accountLabel?: string;
  onSelectQuery: (query: string, mode: SearchMode) => void;
  onDeleteEntry: (id: string) => void;
  onClearAll: () => void;
  onGoSearch: () => void;
}

const MODE_LABELS: Record<SearchMode, string> = {
  all: 'All',
  web: 'Web Results',
  images: 'Images',
  videos: 'Videos',
  deep: 'AI Mode',
  news: 'News',
};

function formatRelativeTime(timestamp: number): string {
  const diffSec = Math.max(0, Math.floor((Date.now() - timestamp) / 1000));
  if (diffSec < 60) return 'Just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDays = Math.floor(diffHr / 24);
  if (diffDays < 7) return `${diffDays}d ago`;
  return new Date(timestamp).toLocaleDateString();
}

export function HistoryView({
  entries,
  accountLabel,
  onSelectQuery,
  onDeleteEntry,
  onClearAll,
  onGoSearch,
}: HistoryViewProps) {
  const [filterText, setFilterText] = useState('');

  const filtered = entries.filter((entry) => {
    const q = filterText.trim().toLowerCase();
    if (!q) return true;
    return (
      entry.query.toLowerCase().includes(q) ||
      entry.preview.toLowerCase().includes(q)
    );
  });

  return (
    <section className="max-w-[900px] mx-auto px-4 sm:px-6 py-10">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-slate-200 dark:border-slate-800">
        <div>
          <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-slate-900 dark:text-white">
            Search History
          </h1>
          <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
            {accountLabel
              ? `Recent searches saved for ${accountLabel}.`
              : 'Recent searches stored locally in your browser.'}
          </p>
        </div>

        {entries.length > 0 && (
          <button
            type="button"
            onClick={onClearAll}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Clear History</span>
          </button>
        )}
      </div>

      {entries.length === 0 ? (
        <div className="py-16 text-center">
          <p className="text-base font-medium text-slate-900 dark:text-slate-100">
            No search history yet
          </p>
          <p className="mt-1.5 text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto">
            Questions and web searches you run in VoloX will appear here so you can revisit them anytime.
          </p>
          <button
            type="button"
            onClick={onGoSearch}
            className="mt-5 inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium transition-colors cursor-pointer"
          >
            <span>Start Searching</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      ) : (
        <>
          <div className="mt-5 mb-4 relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={filterText}
              onChange={(e) => setFilterText(e.target.value)}
              placeholder="Filter past searches..."
              aria-label="Filter past searches"
              className="w-full pl-10 pr-4 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131720] text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-blue-600 dark:focus:border-blue-500"
            />
          </div>

          {filtered.length === 0 ? (
            <p className="py-10 text-sm text-center text-slate-500 dark:text-slate-400">
              No searches match &ldquo;{filterText}&rdquo;.
            </p>
          ) : (
            <div className="divide-y divide-slate-200 dark:divide-slate-800 border-t border-b border-slate-200 dark:border-slate-800">
              {filtered.map((entry) => (
                <div
                  key={entry.id}
                  className="py-4 flex items-start justify-between gap-4 group"
                >
                  <button
                    type="button"
                    onClick={() => onSelectQuery(entry.query, entry.mode)}
                    className="text-left min-w-0 flex-1 cursor-pointer"
                  >
                    <h2 className="text-base font-medium text-slate-900 dark:text-slate-100 group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors truncate">
                      {entry.query}
                    </h2>
                    {entry.preview && (
                      <p className="mt-1 text-sm text-slate-600 dark:text-slate-400 line-clamp-2">
                        {entry.preview}
                      </p>
                    )}
                    <div className="mt-2 flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                      <span>{MODE_LABELS[entry.mode]}</span>
                      <span aria-hidden="true">·</span>
                      <span>
                        {entry.sourceCount}{' '}
                        {entry.sourceCount === 1 ? 'source' : 'sources'}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{formatRelativeTime(entry.timestamp)}</span>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => onDeleteEntry(entry.id)}
                    aria-label={`Remove "${entry.query}" from history`}
                    className="p-2 rounded-lg text-slate-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-slate-100 dark:hover:bg-slate-800/70 transition-colors shrink-0 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </>
      )}
    </section>
  );
}
