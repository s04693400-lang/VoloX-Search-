import { useState } from 'react';
import { ArrowUpRight, Play, Sparkles, X } from 'lucide-react';
import type {
  ImageSearchResult,
  SearchMode,
  VideoSearchResult,
} from '../types/search';

interface MediaResultsGridProps {
  mode: 'images' | 'videos';
  images?: ImageSearchResult[];
  videos?: VideoSearchResult[];
  isLoading: boolean;
  onOpenLink: (url: string, title?: string) => void;
  onAskVoloX: (query: string, mode: SearchMode) => void;
}

function formatDuration(sec?: number): string {
  if (!sec || sec <= 0) return '';
  const mins = Math.floor(sec / 60);
  const rem = Math.floor(sec % 60);
  return `${mins}:${rem.toString().padStart(2, '0')}`;
}

export function MediaResultsGrid({
  mode,
  images = [],
  videos = [],
  isLoading,
  onOpenLink,
  onAskVoloX,
}: MediaResultsGridProps) {
  const [activeImage, setActiveImage] = useState<ImageSearchResult | null>(null);
  const [activeVideo, setActiveVideo] = useState<VideoSearchResult | null>(null);

  if (isLoading && images.length === 0 && videos.length === 0) {
    return (
      <div className="mt-5 grid grid-cols-2 sm:grid-cols-3 gap-3 animate-pulse">
        {[1, 2, 3, 4, 5, 6].map((i) => (
          <div
            key={i}
            className="aspect-[4/3] rounded-xl bg-slate-200 dark:bg-slate-800"
          />
        ))}
      </div>
    );
  }

  if (mode === 'images') {
    if (images.length === 0) return null;
    return (
      <>
        <div className="mt-5 grid grid-cols-2 sm:grid-cols-3 gap-3.5">
          {images.map((img) => (
            <button
              key={img.id}
              type="button"
              onClick={() => setActiveImage(img)}
              className="group text-left rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131720] overflow-hidden hover:border-blue-500/60 transition-colors cursor-pointer"
            >
              <div className="aspect-[4/3] bg-slate-100 dark:bg-slate-900 overflow-hidden">
                <img
                  src={img.thumbUrl}
                  alt={img.title}
                  loading="lazy"
                  className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-200"
                />
              </div>
              <div className="p-2.5">
                <div className="text-xs font-medium text-slate-900 dark:text-slate-100 line-clamp-1">
                  {img.title}
                </div>
                <div className="mt-0.5 text-[11px] font-mono text-slate-500 dark:text-slate-400 truncate">
                  {img.domain}
                </div>
              </div>
            </button>
          ))}
        </div>

        {/* In-App Image Lightbox */}
        {activeImage && (
          <div
            className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4"
            onClick={() => setActiveImage(null)}
            role="dialog"
            aria-modal="true"
          >
            <div
              className="w-full max-w-2xl rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131720] overflow-hidden shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                    {activeImage.title}
                  </div>
                  <div className="text-xs font-mono text-slate-500 dark:text-slate-400">
                    {activeImage.domain}
                    {activeImage.width && activeImage.height
                      ? ` · ${activeImage.width} × ${activeImage.height}`
                      : ''}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveImage(null)}
                  aria-label="Close image preview"
                  className="min-w-[40px] min-h-[40px] rounded-full flex items-center justify-center text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="bg-slate-950 flex items-center justify-center max-h-[60vh] overflow-hidden">
                <img
                  src={activeImage.thumbUrl}
                  alt={activeImage.title}
                  className="max-h-[60vh] w-auto object-contain"
                />
              </div>

              <div className="px-4 py-3 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const q = activeImage.title;
                    setActiveImage(null);
                    onAskVoloX(q, 'all');
                  }}
                  className="min-h-[40px] px-4 rounded-xl bg-[#0B57D0] hover:bg-[#0842A0] text-white text-xs sm:text-sm font-medium inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Sparkles className="w-4 h-4" />
                  <span>Ask VoloX</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    const url = activeImage.sourceUrl;
                    const title = activeImage.title;
                    setActiveImage(null);
                    onOpenLink(url, title);
                  }}
                  className="min-h-[40px] px-4 rounded-xl border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs sm:text-sm font-medium text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <span>Source Details</span>
                  <ArrowUpRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        )}
      </>
    );
  }

  if (mode === 'videos') {
    if (videos.length === 0) return null;
    return (
      <>
        <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-4">
          {videos.map((vid) => {
            const dur = formatDuration(vid.durationSec);
            return (
              <button
                key={vid.id}
                type="button"
                onClick={() => setActiveVideo(vid)}
                className="group text-left rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131720] overflow-hidden hover:border-blue-500/60 transition-colors cursor-pointer"
              >
                <div className="relative aspect-video bg-slate-900 overflow-hidden">
                  <img
                    src={vid.thumbnailUrl}
                    alt={vid.title}
                    loading="lazy"
                    className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-200"
                  />
                  <span className="absolute inset-0 flex items-center justify-center bg-black/20 group-hover:bg-black/35 transition-colors">
                    <span className="w-11 h-11 rounded-full bg-white/95 text-slate-900 flex items-center justify-center shadow-md">
                      <Play className="w-5 h-5 fill-current ml-0.5" />
                    </span>
                  </span>
                  {dur && (
                    <span className="absolute bottom-2 right-2 px-1.5 py-0.5 rounded bg-black/80 text-white text-[11px] font-mono tabular-nums">
                      {dur}
                    </span>
                  )}
                </div>

                <div className="p-3.5">
                  <h4 className="text-sm font-medium text-slate-900 dark:text-slate-100 group-hover:text-blue-600 dark:group-hover:text-blue-400 line-clamp-2 leading-snug">
                    {vid.title}
                  </h4>
                  <div className="mt-1.5 text-xs text-slate-500 dark:text-slate-400 truncate">
                    {vid.channel}
                  </div>
                </div>
              </button>
            );
          })}
        </div>

        {/* In-App Video Player Modal */}
        {activeVideo && (
          <div
            className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4"
            onClick={() => setActiveVideo(null)}
            role="dialog"
            aria-modal="true"
          >
            <div
              className="w-full max-w-3xl rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131720] overflow-hidden shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                    {activeVideo.title}
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    {activeVideo.channel} · VoloX Video Player
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveVideo(null)}
                  aria-label="Close video player"
                  className="min-w-[40px] min-h-[40px] rounded-full flex items-center justify-center text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="aspect-video bg-black">
                <iframe
                  src={activeVideo.embedUrl}
                  title={activeVideo.title}
                  allow="autoplay; fullscreen; picture-in-picture"
                  allowFullScreen
                  className="w-full h-full border-0"
                />
              </div>

              <div className="px-4 py-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const q = activeVideo.title;
                    setActiveVideo(null);
                    onAskVoloX(q, 'all');
                  }}
                  className="min-h-[40px] px-4 rounded-xl bg-[#0B57D0] hover:bg-[#0842A0] text-white text-xs sm:text-sm font-medium inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Sparkles className="w-4 h-4" />
                  <span>Summarize Topic in VoloX</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    const url = activeVideo.sourceUrl;
                    const title = activeVideo.title;
                    setActiveVideo(null);
                    onOpenLink(url, title);
                  }}
                  className="min-h-[40px] px-4 rounded-xl border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs sm:text-sm font-medium text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <span>Page Info</span>
                  <ArrowUpRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
}
