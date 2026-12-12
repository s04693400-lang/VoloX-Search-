import type { LiveSportsCard, SearchMode } from '../types/search';

interface SportsCardsStripProps {
  cards: LiveSportsCard[];
  isLoading: boolean;
  onRunQuery: (query: string, mode: SearchMode) => void;
}

export function SportsCardsStrip({
  cards,
  isLoading,
  onRunQuery,
}: SportsCardsStripProps) {
  if (isLoading && cards.length === 0) {
    return (
      <div className="flex items-stretch gap-3 overflow-x-auto pb-1 -mx-1 px-1">
        {[1, 2, 3].map((idx) => (
          <div
            key={idx}
            className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131720] p-3.5 min-w-[200px] h-[98px] shrink-0 animate-pulse"
          >
            <div className="h-3 w-24 bg-slate-200 dark:bg-slate-800 rounded" />
            <div className="mt-3 h-4 w-32 bg-slate-200 dark:bg-slate-800 rounded" />
            <div className="mt-2 h-4 w-28 bg-slate-200 dark:bg-slate-800 rounded" />
          </div>
        ))}
      </div>
    );
  }

  return (
    <div
      className="flex items-stretch gap-3 overflow-x-auto pb-1 -mx-1 px-1"
      aria-label="Live sports and quick cards"
    >
      {cards.map((card) => {
        const [teamA, teamB] = card.teams;
        return (
          <button
            key={card.id}
            type="button"
            onClick={() => onRunQuery(card.query, 'news')}
            className="text-left rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131720] hover:border-slate-300 dark:hover:border-slate-700 p-3.5 min-w-[200px] sm:min-w-[218px] shrink-0 transition-colors cursor-pointer flex flex-col justify-between"
          >
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="font-medium text-slate-800 dark:text-slate-200 truncate">
                {card.league}
              </span>
              <span
                className={`whitespace-nowrap ${
                  card.isLive
                    ? 'font-semibold text-emerald-700 dark:text-emerald-400'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                {card.status}
              </span>
            </div>

            <div className="mt-2.5 space-y-1.5 text-sm tabular-nums">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className="w-5 h-5 rounded-full text-[9px] font-display font-bold text-white flex items-center justify-center shrink-0"
                    style={{ backgroundColor: teamA.color }}
                    aria-hidden="true"
                  >
                    {teamA.abbr.slice(0, 3)}
                  </span>
                  <span
                    className={`truncate ${
                      teamA.winner
                        ? 'font-semibold text-slate-900 dark:text-white'
                        : 'text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    {teamA.abbr}
                  </span>
                </div>
                <span
                  className={
                    teamA.winner
                      ? 'font-semibold text-slate-900 dark:text-white'
                      : 'text-slate-700 dark:text-slate-300'
                  }
                >
                  {teamA.score}
                </span>
              </div>

              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className="w-5 h-5 rounded-full text-[9px] font-display font-bold text-white flex items-center justify-center shrink-0"
                    style={{ backgroundColor: teamB.color }}
                    aria-hidden="true"
                  >
                    {teamB.abbr.slice(0, 3)}
                  </span>
                  <span
                    className={`truncate ${
                      teamB.winner
                        ? 'font-semibold text-slate-900 dark:text-white'
                        : 'text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    {teamB.abbr}
                  </span>
                </div>
                <span
                  className={
                    teamB.winner
                      ? 'font-semibold text-slate-900 dark:text-white'
                      : 'text-slate-700 dark:text-slate-300'
                  }
                >
                  {teamB.score}
                </span>
              </div>
            </div>
          </button>
        );
      })}

      {/* VoloX Identity quick-ask card */}
      <button
        type="button"
        onClick={() => onRunQuery('Who are you?', 'all')}
        className="text-left rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131720] hover:border-blue-500/50 p-3.5 min-w-[186px] sm:min-w-[200px] shrink-0 transition-colors cursor-pointer flex flex-col justify-between"
      >
        <div className="flex items-center justify-between gap-2 text-xs">
          <span className="font-medium text-slate-800 dark:text-slate-200">
            VoloX AI
          </span>
          <span className="text-blue-600 dark:text-blue-400 font-medium">
            Ask
          </span>
        </div>
        <div className="mt-3 text-sm font-medium text-slate-900 dark:text-slate-100">
          &ldquo;Who are you?&rdquo;
        </div>
      </button>
    </div>
  );
}
