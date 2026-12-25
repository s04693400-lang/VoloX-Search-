import { useEffect, useState } from 'react';
import {
  ArrowLeftRight,
  BookOpen,
  Calculator,
  CloudSun,
  Delete,
  Droplets,
  Volume2,
  Wind,
} from 'lucide-react';
import type { InstantWidgetData, SearchMode } from '../types/search';

interface InstantAnswerCardProps {
  widget: InstantWidgetData;
  onRunQuery: (query: string, mode: SearchMode) => void;
}

function evalSimpleDisplay(expr: string): string {
  const clean = expr.replace(/×/g, '*').replace(/÷/g, '/').replace(/\s+/g, '');
  if (!clean || !/^[0-9+\-*/().]+$/.test(clean)) return 'Error';

  let pos = 0;
  const parseExpr = (): number => {
    let val = parseTerm();
    while (pos < clean.length && (clean[pos] === '+' || clean[pos] === '-')) {
      const op = clean[pos++];
      const r = parseTerm();
      val = op === '+' ? val + r : val - r;
    }
    return val;
  };
  const parseTerm = (): number => {
    let val = parseUnary();
    while (pos < clean.length && (clean[pos] === '*' || clean[pos] === '/')) {
      const op = clean[pos++];
      const r = parseUnary();
      if (op === '/') {
        if (r === 0) throw new Error('Div0');
        val /= r;
      } else {
        val *= r;
      }
    }
    return val;
  };
  const parseUnary = (): number => {
    if (clean[pos] === '-') {
      pos++;
      return -parseUnary();
    }
    if (clean[pos] === '+') {
      pos++;
      return parseUnary();
    }
    if (clean[pos] === '(') {
      pos++;
      const inner = parseExpr();
      if (clean[pos] !== ')') throw new Error('Paren');
      pos++;
      return inner;
    }
    const m = clean.slice(pos).match(/^\d+(?:\.\d+)?/);
    if (!m) throw new Error('Num');
    pos += m[0].length;
    return Number(m[0]);
  };

  try {
    const out = parseExpr();
    if (pos !== clean.length || !Number.isFinite(out)) return 'Error';
    return Number.isInteger(out)
      ? out.toLocaleString('en-US')
      : Number(out.toFixed(8)).toString();
  } catch {
    return 'Error';
  }
}

function CalculatorCard({
  expression,
  result,
}: {
  expression: string;
  result: string;
}) {
  const [expr, setExpr] = useState(expression);
  const [display, setDisplay] = useState(result);

  useEffect(() => {
    setExpr(expression);
    setDisplay(result);
  }, [expression, result]);

  const append = (token: string) => {
    setExpr((prev) => {
      const next = prev === '0' ? token : `${prev}${token}`;
      return next;
    });
  };

  const handleEquals = () => {
    const nextRes = evalSimpleDisplay(expr);
    setDisplay(nextRes);
  };

  const handleClear = () => {
    setExpr('0');
    setDisplay('0');
  };

  const handleBackspace = () => {
    setExpr((prev) => (prev.length <= 1 ? '0' : prev.slice(0, -1)));
  };

  const keys = [
    '(', ')', 'C', 'BACK',
    '7', '8', '9', '÷',
    '4', '5', '6', '×',
    '1', '2', '3', '-',
    '0', '.', '=', '+',
  ];

  return (
    <div className="mb-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#131720] p-4 sm:p-5">
      <div className="flex items-center gap-2 text-xs font-medium text-slate-500 dark:text-slate-400">
        <Calculator className="w-4 h-4 text-blue-600 dark:text-blue-400" />
        <span>VoloX Calculator</span>
      </div>

      <div className="mt-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B0E14] px-4 py-3 text-right">
        <div className="text-xs font-mono text-slate-500 dark:text-slate-400 truncate">
          {expr}
        </div>
        <div className="mt-1 text-2xl sm:text-3xl font-display font-semibold text-slate-900 dark:text-white tabular-nums break-all">
          {display}
        </div>
      </div>

      <div className="mt-3 grid grid-cols-4 gap-1.5">
        {keys.map((key) => {
          if (key === 'BACK') {
            return (
              <button
                key={key}
                type="button"
                onClick={handleBackspace}
                aria-label="Backspace"
                className="min-h-[40px] rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B0E14] hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 flex items-center justify-center cursor-pointer"
              >
                <Delete className="w-4 h-4" />
              </button>
            );
          }
          if (key === '=') {
            return (
              <button
                key={key}
                type="button"
                onClick={handleEquals}
                className="min-h-[40px] rounded-lg bg-[#0B57D0] hover:bg-[#0842A0] text-white font-semibold text-sm cursor-pointer"
              >
                =
              </button>
            );
          }
          return (
            <button
              key={key}
              type="button"
              onClick={() => (key === 'C' ? handleClear() : append(key))}
              className={`min-h-[40px] rounded-lg border border-slate-200 dark:border-slate-800 text-sm font-medium transition-colors cursor-pointer ${
                ['÷', '×', '-', '+', '(', ')', 'C'].includes(key)
                  ? 'bg-slate-100 dark:bg-slate-800/80 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100'
                  : 'bg-white dark:bg-[#0B0E14] hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-900 dark:text-white'
              }`}
            >
              {key}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function ConverterCard({
  widget,
}: {
  widget: Extract<InstantWidgetData, { type: 'converter' }>;
}) {
  const [swapped, setSwapped] = useState(false);
  const [amountStr, setAmountStr] = useState(String(widget.fromValue));

  useEffect(() => {
    setSwapped(false);
    setAmountStr(String(widget.fromValue));
  }, [widget]);

  const leftUnit = swapped ? widget.toUnit : widget.fromUnit;
  const rightUnit = swapped ? widget.fromUnit : widget.toUnit;

  const computeConverted = (raw: string): string => {
    const num = Number(raw);
    if (!Number.isFinite(num)) return '—';

    if (
      (leftUnit === '°C' || leftUnit === '°F' || leftUnit === 'K') &&
      (rightUnit === '°C' || rightUnit === '°F' || rightUnit === 'K')
    ) {
      let c = num;
      if (leftUnit === '°F') c = (num - 32) * (5 / 9);
      if (leftUnit === 'K') c = num - 273.15;
      let out = c;
      if (rightUnit === '°F') out = c * (9 / 5) + 32;
      if (rightUnit === 'K') out = c + 273.15;
      return String(Number(out.toFixed(2)));
    }

    const baseRatio =
      widget.fromValue !== 0 ? widget.toValue / widget.fromValue : 1;
    const factor = swapped ? 1 / baseRatio : baseRatio;
    return String(Number((num * factor).toFixed(widget.category === 'currency' ? 2 : 4)));
  };

  return (
    <div className="mb-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#131720] p-4 sm:p-5">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
          {widget.category === 'currency'
            ? 'Live Currency Converter'
            : 'Unit Converter'}
        </span>
        {widget.rateNote && (
          <span className="text-[11px] text-slate-400 dark:text-slate-500">
            {widget.rateNote}
          </span>
        )}
      </div>

      <div className="mt-3 flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
        <div className="flex-1 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B0E14] px-3.5 py-2.5 flex items-center justify-between gap-2">
          <input
            type="number"
            value={amountStr}
            onChange={(e) => setAmountStr(e.target.value)}
            aria-label={`Value in ${leftUnit}`}
            className="w-full bg-transparent text-lg font-display font-semibold text-slate-900 dark:text-white focus:outline-none tabular-nums"
          />
          <span className="text-xs font-mono font-semibold text-slate-600 dark:text-slate-300 shrink-0">
            {leftUnit}
          </span>
        </div>

        <button
          type="button"
          onClick={() => setSwapped((s) => !s)}
          aria-label="Swap conversion units"
          className="min-w-[40px] min-h-[40px] self-center rounded-full border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B0E14] hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 flex items-center justify-center cursor-pointer shrink-0"
        >
          <ArrowLeftRight className="w-4 h-4" />
        </button>

        <div className="flex-1 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B0E14] px-3.5 py-2.5 flex items-center justify-between gap-2">
          <span className="text-lg font-display font-semibold text-blue-700 dark:text-blue-400 tabular-nums">
            {computeConverted(amountStr)}
          </span>
          <span className="text-xs font-mono font-semibold text-slate-600 dark:text-slate-300 shrink-0">
            {rightUnit}
          </span>
        </div>
      </div>
    </div>
  );
}

function DictionaryCard({
  widget,
  onRunQuery,
}: {
  widget: Extract<InstantWidgetData, { type: 'dictionary' }>;
  onRunQuery: (query: string, mode: SearchMode) => void;
}) {
  const playPronunciation = () => {
    if (!widget.audioUrl) return;
    try {
      const audio = new Audio(widget.audioUrl);
      audio.play().catch(() => {});
    } catch {
      // Ignore playback failures
    }
  };

  return (
    <div className="mb-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#131720] p-4 sm:p-5">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-xs font-medium text-slate-500 dark:text-slate-400">
          <BookOpen className="w-4 h-4 text-blue-600 dark:text-blue-400" />
          <span>VoloX Dictionary</span>
        </div>
      </div>

      <div className="mt-2.5 flex items-center gap-3">
        <h3 className="text-2xl font-display font-semibold text-slate-900 dark:text-white capitalize">
          {widget.word}
        </h3>
        {widget.phonetic && (
          <span className="text-sm font-mono text-slate-500 dark:text-slate-400">
            {widget.phonetic}
          </span>
        )}
        {widget.audioUrl && (
          <button
            type="button"
            onClick={playPronunciation}
            aria-label={`Listen to pronunciation of ${widget.word}`}
            className="min-w-[36px] min-h-[36px] rounded-full border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0B0E14] hover:bg-slate-100 dark:hover:bg-slate-800 text-blue-600 dark:text-blue-400 flex items-center justify-center cursor-pointer"
          >
            <Volume2 className="w-4 h-4" />
          </button>
        )}
      </div>

      <div className="mt-3 space-y-3">
        {widget.meanings.map((meaning, idx) => (
          <div key={`${meaning.partOfSpeech}-${idx}`}>
            <div className="text-xs font-semibold italic text-blue-700 dark:text-blue-400">
              {meaning.partOfSpeech}
            </div>
            <ol className="mt-1 space-y-1 pl-4 list-decimal text-sm text-slate-700 dark:text-slate-300">
              {meaning.definitions.map((def, dIdx) => (
                <li key={dIdx}>{def}</li>
              ))}
            </ol>
            {meaning.synonyms.length > 0 && (
              <div className="mt-2 flex flex-wrap items-center gap-1.5">
                <span className="text-xs text-slate-500 dark:text-slate-400">
                  Similar:
                </span>
                {meaning.synonyms.map((syn) => (
                  <button
                    key={syn}
                    type="button"
                    onClick={() => onRunQuery(`define ${syn}`, 'all')}
                    className="px-2.5 py-0.5 rounded-full border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0B0E14] hover:border-blue-500 text-xs text-slate-700 dark:text-slate-300 hover:text-blue-600 dark:hover:text-blue-400 transition-colors cursor-pointer"
                  >
                    {syn}
                  </button>
                ))}
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

function WeatherCard({
  widget,
}: {
  widget: Extract<InstantWidgetData, { type: 'weather' }>;
}) {
  const [unit, setUnit] = useState<'C' | 'F'>('C');
  const toDisplay = (c: number) =>
    unit === 'C' ? c : Math.round((c * 9) / 5 + 32);

  return (
    <div className="mb-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-gradient-to-br from-sky-50 via-white to-blue-50/70 dark:from-[#131B29] dark:via-[#131720] dark:to-[#0F172A] p-4 sm:p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-1.5 text-xs font-medium text-slate-500 dark:text-slate-400">
            <CloudSun className="w-4 h-4 text-amber-500" />
            <span>Live Weather</span>
          </div>
          <h3 className="mt-1 text-lg font-display font-semibold text-slate-900 dark:text-white">
            {widget.location}
          </h3>
        </div>

        <div className="inline-flex rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0B0E14] p-0.5 text-xs">
          <button
            type="button"
            onClick={() => setUnit('C')}
            className={`px-2 py-1 rounded-md font-medium cursor-pointer ${
              unit === 'C'
                ? 'bg-blue-600 text-white'
                : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            °C
          </button>
          <button
            type="button"
            onClick={() => setUnit('F')}
            className={`px-2 py-1 rounded-md font-medium cursor-pointer ${
              unit === 'F'
                ? 'bg-blue-600 text-white'
                : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            °F
          </button>
        </div>
      </div>

      <div className="mt-3 flex flex-wrap items-end justify-between gap-4">
        <div className="flex items-baseline gap-2">
          <span className="text-4xl font-display font-semibold text-slate-900 dark:text-white tabular-nums">
            {toDisplay(widget.tempC)}°{unit}
          </span>
          <span className="text-xs text-slate-500 dark:text-slate-400">
            Feels like {toDisplay(widget.feelsLikeC)}°{unit}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-4 text-xs text-slate-600 dark:text-slate-300 tabular-nums">
          {typeof widget.highC === 'number' && typeof widget.lowC === 'number' && (
            <span>
              H: {toDisplay(widget.highC)}° · L: {toDisplay(widget.lowC)}°
            </span>
          )}
          <span className="inline-flex items-center gap-1">
            <Droplets className="w-3.5 h-3.5 text-sky-500" />
            {widget.humidity}%
          </span>
          <span className="inline-flex items-center gap-1">
            <Wind className="w-3.5 h-3.5 text-slate-400" />
            {widget.windKmh} km/h
          </span>
        </div>
      </div>
    </div>
  );
}

export function InstantAnswerCard({
  widget,
  onRunQuery,
}: InstantAnswerCardProps) {
  if (widget.type === 'calculator') {
    return (
      <CalculatorCard expression={widget.expression} result={widget.result} />
    );
  }
  if (widget.type === 'converter') {
    return <ConverterCard widget={widget} />;
  }
  if (widget.type === 'dictionary') {
    return <DictionaryCard widget={widget} onRunQuery={onRunQuery} />;
  }
  if (widget.type === 'weather') {
    return <WeatherCard widget={widget} />;
  }
  return null;
}
