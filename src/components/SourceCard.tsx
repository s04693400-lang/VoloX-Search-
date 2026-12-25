import { ArrowUpRight } from 'lucide-react';
import type { GroundedSource } from '../types/search';

interface SourceCardProps {
  source: GroundedSource;
  highlighted?: boolean;
  onOpenLink?: (url: string, title?: string) => void;
}

export function SourceCard({
  source,
  highlighted = false,
  onOpenLink,
}: SourceCardProps) {
  const monogram = source.domain.slice(0, 1).toUpperCase() || 'W';

  return (
    <button
      id={`source-card-${source.index}`}
      type="button"
      onClick={() => onOpenLink?.(source.uri, source.title)}
      className={`group w-full text-left block rounded-lg border p-3.5 transition-colors duration-150 cursor-pointer ${
        highlighted
          ? 'border-blue-600 dark:border-blue-500 bg-blue-50/50 dark:bg-blue-950/30'
          : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131720] hover:border-slate-300 dark:hover:border-slate-700'
      }`}
    >
      <div className="flex items-start justify-between gap-2.5">
        <div className="flex items-center gap-2 min-w-0">
          <span className="inline-flex items-center justify-center w-5 h-5 rounded bg-slate-100 dark:bg-slate-800 text-[11px] font-mono font-medium text-slate-700 dark:text-slate-300 shrink-0 tabular-nums">
            {source.index}
          </span>
          <span className="inline-flex items-center justify-center w-5 h-5 rounded bg-slate-900 dark:bg-slate-700 text-[10px] font-display font-semibold text-white shrink-0">
            {monogram}
          </span>
          <span className="text-xs font-mono text-slate-500 dark:text-slate-400 truncate">
            {source.domain}
          </span>
        </div>
        <ArrowUpRight className="w-3.5 h-3.5 text-slate-400 group-hover:text-blue-600 dark:group-hover:text-blue-400 shrink-0 transition-colors" />
      </div>

      <h4 className="mt-2 text-sm font-medium text-slate-900 dark:text-slate-100 group-hover:text-blue-600 dark:group-hover:text-blue-400 line-clamp-2 leading-snug transition-colors">
        {source.title}
      </h4>

      {source.snippets.length > 0 && (
        <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-400 line-clamp-2">
          {source.snippets[0]}
        </p>
      )}
    </button>
  );
}
