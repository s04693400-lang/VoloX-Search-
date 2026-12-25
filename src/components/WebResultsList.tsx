import { ArrowUpRight } from 'lucide-react';
import type { GroundedSource } from '../types/search';

interface WebResultsListProps {
  sources: GroundedSource[];
  isLoading: boolean;
  highlightedIndex?: number | null;
  onOpenLink?: (url: string, title?: string) => void;
}

function formatDisplayPath(uri: string, domain: string): string {
  try {
    const parsed = new URL(uri);
    const path = parsed.pathname === '/' ? '' : parsed.pathname;
    const combined = `${domain}${path}`;
    return combined.length > 68 ? `${combined.slice(0, 65)}...` : combined;
  } catch {
    return domain;
  }
}

export function WebResultsList({
  sources,
  isLoading,
  highlightedIndex = null,
  onOpenLink,
}: WebResultsListProps) {
  if (isLoading && sources.length === 0) {
    return (
      <div className="space-y-5 mt-5">
        {[1, 2, 3, 4].map((idx) => (
          <div key={idx} className="space-y-2 animate-pulse">
            <div className="h-3 w-44 bg-slate-200 dark:bg-slate-800 rounded" />
            <div className="h-5 w-3/4 bg-slate-200 dark:bg-slate-800 rounded" />
            <div className="h-4 w-full bg-slate-100 dark:bg-slate-800/70 rounded" />
          </div>
        ))}
      </div>
    );
  }

  if (sources.length === 0) {
    return null;
  }

  return (
    <div className="mt-6 space-y-6">
      {sources.map((source) => {
        const monogram = source.domain.slice(0, 1).toUpperCase() || 'W';
        const isHighlighted = highlightedIndex === source.index;
        return (
          <div
            key={source.uri}
            id={`web-result-${source.index}`}
            className={`rounded-xl transition-colors ${
              isHighlighted
                ? 'p-3 -mx-3 bg-blue-50/70 dark:bg-blue-950/30'
                : ''
            }`}
          >
            <div className="flex items-center gap-2.5 text-xs text-slate-600 dark:text-slate-400 min-w-0">
              <span className="w-6 h-6 rounded-full bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[11px] font-display font-semibold text-slate-800 dark:text-slate-200 flex items-center justify-center shrink-0">
                {monogram}
              </span>
              <div className="min-w-0 flex-1">
                <div className="font-medium text-slate-800 dark:text-slate-200 truncate">
                  {source.domain}
                </div>
                <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400 truncate">
                  {formatDisplayPath(source.uri, source.domain)}
                </div>
              </div>
              <span className="text-[11px] font-mono text-slate-400 tabular-nums shrink-0">
                [{source.index}]
              </span>
            </div>

            <button
              type="button"
              onClick={() => onOpenLink?.(source.uri, source.title)}
              className="mt-1.5 text-left inline-flex items-baseline gap-1.5 text-lg font-medium text-[#1A0DAB] dark:text-[#8AB4F8] hover:underline leading-snug group cursor-pointer"
            >
              <span>{source.title}</span>
              <ArrowUpRight className="w-3.5 h-3.5 shrink-0 opacity-60 group-hover:opacity-100" />
            </button>

            {source.snippets.length > 0 && (
              <p className="mt-1 text-sm leading-relaxed text-slate-600 dark:text-slate-300 line-clamp-3">
                {source.snippets.join(' ')}
              </p>
            )}
          </div>
        );
      })}
    </div>
  );
}
