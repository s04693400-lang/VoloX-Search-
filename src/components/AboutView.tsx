import { ArrowRight } from 'lucide-react';
import { VoloXMark } from './VoloXMark';

interface AboutViewProps {
  onTestIdentity: () => void;
}

export function AboutView({ onTestIdentity }: AboutViewProps) {
  return (
    <section className="max-w-[820px] mx-auto px-4 sm:px-6 py-12">
      <div className="pb-8 border-b border-slate-200 dark:border-slate-800">
        <div className="flex items-center gap-3">
          <VoloXMark className="w-8 h-8 text-slate-900 dark:text-white" />
          <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-slate-900 dark:text-white">
            About VoloX
          </h1>
        </div>
        <p className="mt-4 text-base leading-relaxed text-slate-600 dark:text-slate-300">
          VoloX is an AI-powered search engine built to combine live web retrieval with clear, structured answers. Instead of forcing you to open ten tabs to piece together a topic, VoloX searches the web in real time, synthesizes key facts, and places verified sources directly beside the answer.
        </p>
      </div>

      <div className="py-8 grid grid-cols-1 sm:grid-cols-3 gap-6 border-b border-slate-200 dark:border-slate-800">
        <div>
          <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
            Live Web Grounding
          </h2>
          <p className="mt-1.5 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
            Every factual search queries current web pages and displays direct external links with matching excerpts.
          </p>
        </div>

        <div>
          <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
            Focused Search Modes
          </h2>
          <p className="mt-1.5 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
            Switch between fast All summaries, source-focused Web Results, thorough Deep Answer synthesis, and recent News.
          </p>
        </div>

        <div>
          <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
            Conversational Follow-Ups
          </h2>
          <p className="mt-1.5 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
            Continue any search with follow-up questions while preserving context across your current research thread.
          </p>
        </div>
      </div>

      <div className="pt-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">
            Ask VoloX directly
          </h2>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Try asking &ldquo;Who are you?&rdquo; to see VoloX introduce itself in search.
          </p>
        </div>

        <button
          type="button"
          onClick={onTestIdentity}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <span>Ask &ldquo;Who are you?&rdquo;</span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>
    </section>
  );
}
