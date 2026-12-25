import { useEffect, useState } from 'react';
import {
  ArrowUpRight,
  Globe,
  Loader2,
  Sparkles,
  X,
} from 'lucide-react';
import type { SearchMode } from '../types/search';

export interface ActiveLinkPreview {
  url: string;
  title?: string;
}

interface PagePreviewResponse {
  title: string;
  uri: string;
  domain: string;
  description: string;
  content: string;
}

interface LinkReaderModalProps {
  link: ActiveLinkPreview | null;
  onClose: () => void;
  onAskVoloX: (query: string, mode: SearchMode) => void;
}

export function isGoogleUrl(rawUrl: string): boolean {
  try {
    const host = new URL(rawUrl).hostname.toLowerCase();
    return (
      host === 'google.com' ||
      host.endsWith('.google.com') ||
      /^google\.[a-z.]{2,}$/.test(host) ||
      /^[a-z0-9-]+\.google\.[a-z.]{2,}$/.test(host) ||
      host === 'goo.gl'
    );
  } catch {
    return false;
  }
}

function getSafeDomain(rawUrl: string): string {
  try {
    return new URL(rawUrl).hostname.replace(/^www\./, '');
  } catch {
    return 'web';
  }
}

function formatReadableLines(content: string): string[] {
  const cleaned = content
    .replace(/^URL:\s.*$/gm, '')
    .replace(/^Page Title:\s.*$/gm, '')
    .replace(/^Visible Page Text:\s*/gm, '')
    .trim();
  if (!cleaned) return [];
  return cleaned
    .split(/\n+/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0)
    .slice(0, 18);
}

export function LinkReaderModal({
  link,
  onClose,
  onAskVoloX,
}: LinkReaderModalProps) {
  const [loading, setLoading] = useState(false);
  const [preview, setPreview] = useState<PagePreviewResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!link) return;
    let cancelled = false;

    if (isGoogleUrl(link.url)) {
      setLoading(false);
      setPreview(null);
      setError('Google links are blocked here. Ask VoloX directly instead.');
      return;
    }

    setLoading(true);
    setError(null);
    setPreview(null);

    fetch('/api/page-preview', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url: link.url }),
    })
      .then(async (res) => {
        const data = (await res.json()) as PagePreviewResponse & {
          error?: string;
        };
        if (!res.ok) {
          throw new Error(data?.error || 'Unable to load this page.');
        }
        if (!cancelled) {
          setPreview(data);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(
            err instanceof Error
              ? err.message
              : 'Could not preview this page in VoloX.'
          );
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [link]);

  if (!link) return null;

  const displayTitle = preview?.title || link.title || getSafeDomain(link.url);
  const displayDomain = preview?.domain || getSafeDomain(link.url);
  const targetUrl = preview?.uri || link.url;
  const canOpenOriginal =
    !isGoogleUrl(targetUrl) &&
    (targetUrl.startsWith('http://') || targetUrl.startsWith('https://'));
  const contentLines = preview?.content
    ? formatReadableLines(preview.content)
    : [];

  return (
    <div
      className="fixed inset-0 z-50 bg-black/45 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="volox-reader-title"
    >
      <div
        className="w-full max-w-2xl max-h-[85vh] rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131720] shadow-xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <span className="w-7 h-7 rounded-lg bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
              <Globe className="w-4 h-4" />
            </span>
            <div className="min-w-0">
              <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                VoloX Reader
              </div>
              <div className="text-xs font-mono text-slate-700 dark:text-slate-300 truncate">
                {displayDomain}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close VoloX Reader"
            className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-full text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Reader Body */}
        <div className="p-5 overflow-y-auto flex-1 space-y-4">
          <h2
            id="volox-reader-title"
            className="text-lg sm:text-xl font-display font-semibold text-slate-900 dark:text-white leading-snug"
          >
            {displayTitle}
          </h2>

          {loading ? (
            <div className="py-10 flex flex-col items-center justify-center gap-2.5 text-sm text-slate-500 dark:text-slate-400">
              <Loader2 className="w-5 h-5 animate-spin text-blue-600 dark:text-blue-400" />
              <span>Loading page content inside VoloX...</span>
            </div>
          ) : error ? (
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0B0E14] p-4 text-sm text-slate-600 dark:text-slate-300">
              {error}
            </div>
          ) : (
            <>
              {preview?.description && (
                <p className="text-sm leading-relaxed text-slate-700 dark:text-slate-200 font-medium">
                  {preview.description}
                </p>
              )}

              {contentLines.length > 0 && (
                <div className="space-y-2.5 pt-2 border-t border-slate-100 dark:border-slate-800/80 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                  {contentLines.map((line, idx) => (
                    <p key={idx} className="break-words">
                      {line}
                    </p>
                  ))}
                </div>
              )}
            </>
          )}
        </div>

        {/* Footer Actions */}
        <div className="px-5 py-3.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#0B0E14] flex flex-wrap items-center justify-between gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => {
              const targetQuery = canOpenOriginal
                ? `${targetUrl} summarize key details`
                : displayTitle;
              onClose();
              onAskVoloX(targetQuery, 'all');
            }}
            className="min-h-[42px] px-4 rounded-xl bg-[#0B57D0] hover:bg-[#0842A0] text-white text-sm font-medium transition-colors cursor-pointer inline-flex items-center gap-2"
          >
            <Sparkles className="w-4 h-4" />
            <span>Summarize in VoloX</span>
          </button>

          {canOpenOriginal && (
            <a
              href={targetUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="min-h-[42px] px-4 rounded-xl border border-slate-300 dark:border-slate-700 hover:bg-white dark:hover:bg-slate-800 text-sm font-medium text-slate-700 dark:text-slate-200 transition-colors inline-flex items-center gap-1.5"
            >
              <span>Visit {displayDomain}</span>
              <ArrowUpRight className="w-4 h-4" />
            </a>
          )}
        </div>
      </div>
    </div>
  );
}
