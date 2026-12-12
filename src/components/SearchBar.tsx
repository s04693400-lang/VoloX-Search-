import React, { useRef } from 'react';
import { ArrowRight, Search, X } from 'lucide-react';
import type { SearchMode } from '../types/search';

interface SearchBarProps {
  value: string;
  onChange: (value: string) => void;
  onSubmit: (query: string) => void;
  mode: SearchMode;
  onModeChange: (mode: SearchMode) => void;
  isLoading?: boolean;
  compact?: boolean;
  placeholder?: string;
  autoFocus?: boolean;
}

const MODES: Array<{ id: SearchMode; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'web', label: 'Web Results' },
  { id: 'deep', label: 'AI Mode' },
  { id: 'news', label: 'News' },
];

export function SearchBar({
  value,
  onChange,
  onSubmit,
  mode,
  onModeChange,
  isLoading = false,
  compact = false,
  placeholder = 'Ask anything or search the web with VoloX...',
  autoFocus = false,
}: SearchBarProps) {
  const inputRef = useRef<HTMLInputElement>(null);

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = value.trim();
    if (!trimmed || isLoading) return;
    onSubmit(trimmed);
  };

  return (
    <div className="w-full">
      <form
        onSubmit={handleFormSubmit}
        className={`flex items-center gap-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131720] focus-within:border-blue-600 dark:focus-within:border-blue-500 focus-within:ring-2 focus-within:ring-blue-600/15 dark:focus-within:ring-blue-500/20 transition-all duration-150 ${
          compact ? 'px-3 py-1.5' : 'px-4 py-2.5 shadow-sm'
        }`}
      >
        <Search
          className={`text-slate-400 dark:text-slate-500 shrink-0 ${
            compact ? 'w-4 h-4' : 'w-5 h-5'
          }`}
          aria-hidden="true"
        />
        <input
          ref={inputRef}
          type="text"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          autoFocus={autoFocus}
          aria-label="Search query"
          className={`w-full bg-transparent text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none ${
            compact ? 'text-sm py-1' : 'text-base py-1.5'
          }`}
        />

        {value.length > 0 && (
          <button
            type="button"
            onClick={() => {
              onChange('');
              inputRef.current?.focus();
            }}
            aria-label="Clear search"
            className="p-1.5 rounded-md text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 transition-colors cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        )}

        <button
          type="submit"
          disabled={!value.trim() || isLoading}
          className={`inline-flex items-center justify-center gap-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:bg-slate-200 dark:disabled:bg-slate-800 text-white disabled:text-slate-400 dark:disabled:text-slate-500 font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:cursor-not-allowed ${
            compact ? 'px-3 py-1.5 text-xs' : 'px-4 py-2 text-sm'
          }`}
        >
          <span>{isLoading ? 'Searching' : 'Search'}</span>
          {!compact && <ArrowRight className="w-3.5 h-3.5" />}
        </button>
      </form>

      <div className={`flex items-center gap-1 ${compact ? 'mt-2.5' : 'mt-3'} overflow-x-auto`}>
        <div
          role="tablist"
          aria-label="Search mode"
          className="inline-flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-[#131720] border border-slate-200/70 dark:border-slate-800"
        >
          {MODES.map((m) => {
            const active = mode === m.id;
            return (
              <button
                key={m.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => onModeChange(m.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                {m.label}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
