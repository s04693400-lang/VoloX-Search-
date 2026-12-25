import { useEffect, useState } from 'react';

interface LoadingSplashProps {
  onComplete: () => void;
}

const SPLASH_LETTERS = [
  { char: 'V', color: '#4285F4', delayMs: 1080, label: 'V' },
  { char: 'o', color: '#FBBC05', delayMs: 600, label: 'o' },
  { char: 'l', color: '#EA4335', delayMs: 840, label: 'L' },
  { char: 'o', color: '#FBBC05', delayMs: 120, label: 'o' },
  { char: 'X', color: '#34A853', delayMs: 360, label: 'X' },
];

export function LoadingSplash({ onComplete }: LoadingSplashProps) {
  const [exiting, setExiting] = useState(false);

  useEffect(() => {
    const fadeTimer = setTimeout(() => {
      setExiting(true);
    }, 2350);

    const doneTimer = setTimeout(() => {
      onComplete();
    }, 2650);

    return () => {
      clearTimeout(fadeTimer);
      clearTimeout(doneTimer);
    };
  }, [onComplete]);

  const handleSkip = () => {
    setExiting(true);
    setTimeout(onComplete, 200);
  };

  return (
    <div
      role="status"
      aria-label="Loading VoloX"
      className={`fixed inset-0 z-50 flex flex-col items-center justify-between bg-white dark:bg-[#0B0E14] px-6 py-8 transition-opacity duration-300 ${
        exiting ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
    >
      <div className="w-full max-w-[960px] flex justify-end">
        <button
          type="button"
          onClick={handleSkip}
          className="min-h-[44px] min-w-[44px] px-3 rounded-full text-xs font-medium text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/70 transition-colors cursor-pointer"
        >
          Skip
        </button>
      </div>

      <div className="flex flex-col items-center justify-center">
        <div
          className="inline-flex items-baseline font-display font-semibold text-[56px] sm:text-[74px] tracking-[-0.03em] leading-none select-none"
          aria-label="VoloX"
        >
          {SPLASH_LETTERS.map((item, idx) => (
            <span
              key={`${item.char}-${idx}`}
              style={{
                color: item.color,
                animationDelay: `${item.delayMs}ms`,
              }}
              className="volox-splash-letter"
            >
              {item.char}
            </span>
          ))}
        </div>

        <div className="mt-10 flex flex-col items-center gap-3">
          <svg
            className="w-8 h-8 volox-android-spinner"
            viewBox="0 0 50 50"
            aria-hidden="true"
          >
            <circle
              className="volox-android-spinner-circle"
              cx="25"
              cy="25"
              r="20"
              fill="none"
              strokeWidth="4"
            />
          </svg>
          <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Starting VoloX
          </span>
        </div>
      </div>

      <div className="text-xs text-slate-400 dark:text-slate-500">
        VoloX Search
      </div>
    </div>
  );
}
