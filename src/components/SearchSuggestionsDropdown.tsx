import { useEffect, useState } from 'react';
import { Clock, Search, TrendingUp } from 'lucide-react';

export interface SuggestionItem {
  text: string;
  kind: 'history' | 'suggestion' | 'trending';
}

export function useSearchSuggestions(
  query: string,
  recentQueries: string[],
  trendingQueries: string[],
  enabled: boolean
): SuggestionItem[] {
  const [liveSuggestions, setLiveSuggestions] = useState<string[]>([]);

  useEffect(() => {
    const trimmed = query.trim();
    if (!enabled || trimmed.length < 1) {
      setLiveSuggestions([]);
      return;
    }

    let cancelled = false;
    const timer = setTimeout(() => {
      fetch(`/api/suggest?q=${encodeURIComponent(trimmed)}`)
        .then((res) => (res.ok ? res.json() : { suggestions: [] }))
        .then((data: { suggestions?: string[] }) => {
          if (!cancelled && Array.isArray(data?.suggestions)) {
            setLiveSuggestions(data.suggestions);
          }
        })
        .catch(() => {
          if (!cancelled) setLiveSuggestions([]);
        });
    }, 140);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [query, enabled]);

  const trimmed = query.trim().toLowerCase();
  const seen = new Set<string>();
  const items: SuggestionItem[] = [];

  if (!trimmed) {
    for (const h of recentQueries.slice(0, 4)) {
      const k = h.toLowerCase();
      if (!seen.has(k)) {
        seen.add(k);
        items.push({ text: h, kind: 'history' });
      }
    }
    for (const t of trendingQueries.slice(0, 4)) {
      const k = t.toLowerCase();
      if (!seen.has(k)) {
        seen.add(k);
        items.push({ text: t, kind: 'trending' });
      }
    }
    return items.slice(0, 7);
  }

  for (const h of recentQueries) {
    const k = h.toLowerCase();
    if (k.includes(trimmed) && !seen.has(k)) {
      seen.add(k);
      items.push({ text: h, kind: 'history' });
    }
    if (items.length >= 3) break;
  }

  for (const s of liveSuggestions) {
    const k = s.toLowerCase();
    if (!seen.has(k)) {
      seen.add(k);
      items.push({ text: s, kind: 'suggestion' });
    }
    if (items.length >= 8) break;
  }

  return items;
}

interface SearchSuggestionsDropdownProps {
  items: SuggestionItem[];
  isOpen: boolean;
  selectedIndex: number;
  onSelect: (text: string) => void;
  className?: string;
}

export function SearchSuggestionsDropdown({
  items,
  isOpen,
  selectedIndex,
  onSelect,
  className = '',
}: SearchSuggestionsDropdownProps) {
  if (!isOpen || items.length === 0) return null;

  return (
    <div
      role="listbox"
      aria-label="Search suggestions"
      className={`absolute left-0 right-0 top-full mt-1.5 z-40 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131720] shadow-lg py-1.5 overflow-hidden ${className}`}
    >
      {items.map((item, idx) => {
        const active = idx === selectedIndex;
        return (
          <button
            key={`${item.kind}-${item.text}`}
            type="button"
            role="option"
            aria-selected={active}
            onMouseDown={(e) => {
              e.preventDefault();
              onSelect(item.text);
            }}
            className={`w-full px-4 py-2.5 text-left text-sm flex items-center gap-3 transition-colors cursor-pointer ${
              active
                ? 'bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-white'
                : 'text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800/60'
            }`}
          >
            {item.kind === 'history' ? (
              <Clock className="w-4 h-4 text-slate-400 shrink-0" />
            ) : item.kind === 'trending' ? (
              <TrendingUp className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0" />
            ) : (
              <Search className="w-4 h-4 text-slate-400 shrink-0" />
            )}
            <span className="truncate flex-1">{item.text}</span>
            {item.kind === 'trending' && (
              <span className="text-[11px] text-slate-400 dark:text-slate-500 shrink-0">
                Trending
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
