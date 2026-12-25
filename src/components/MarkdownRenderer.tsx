import React, { useState } from 'react';
import { Check, Copy } from 'lucide-react';
import type { GroundedSource } from '../types/search';

interface MarkdownRendererProps {
  content: string;
  sources?: GroundedSource[];
  onCiteClick?: (index: number) => void;
  onOpenLink?: (url: string, title?: string) => void;
}

function isSafeUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

function CodeBlock({ language, code }: { language: string; code: string }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard failures
    }
  };

  return (
    <div className="my-4 overflow-hidden rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0F141D]">
      <div className="flex items-center justify-between px-3.5 py-2 border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
        <span className="font-mono">{language || 'code'}</span>
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex items-center gap-1.5 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          {copied ? <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
          <span>{copied ? 'Copied' : 'Copy'}</span>
        </button>
      </div>
      <pre className="p-3.5 overflow-x-auto text-[13px] leading-relaxed font-mono text-slate-800 dark:text-slate-200">
        <code>{code}</code>
      </pre>
    </div>
  );
}

export function MarkdownRenderer({
  content,
  sources = [],
  onCiteClick,
  onOpenLink,
}: MarkdownRendererProps) {
  const renderInline = (text: string, keyPrefix: string): React.ReactNode[] => {
    // Match markdown links, inline code, bold, italic, or citation markers like [1]
    const tokenRegex =
      /(\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)|`([^`]+)`|\*\*([^*]+)\*\*|\*([^*]+)\*|\[(\d+)\])/g;

    const nodes: React.ReactNode[] = [];
    let lastIndex = 0;
    let match: RegExpExecArray | null;
    let partIdx = 0;

    while ((match = tokenRegex.exec(text)) !== null) {
      if (match.index > lastIndex) {
        nodes.push(text.slice(lastIndex, match.index));
      }

      const key = `${keyPrefix}-${partIdx++}`;
      if (match[2] && match[3]) {
        const label = match[2];
        const href = match[3];
        if (isSafeUrl(href)) {
          nodes.push(
            <button
              key={key}
              type="button"
              onClick={() => onOpenLink?.(href, label)}
              className="text-blue-600 dark:text-blue-400 underline decoration-blue-600/30 dark:decoration-blue-400/30 underline-offset-2 hover:decoration-blue-600 dark:hover:decoration-blue-400 transition-colors cursor-pointer text-left inline"
            >
              {label}
            </button>
          );
        } else {
          nodes.push(label);
        }
      } else if (match[4]) {
        nodes.push(
          <code
            key={key}
            className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800/90 font-mono text-[0.875em] text-slate-800 dark:text-slate-200"
          >
            {match[4]}
          </code>
        );
      } else if (match[5]) {
        nodes.push(
          <strong key={key} className="font-semibold text-slate-900 dark:text-white">
            {renderInline(match[5], `${key}-b`)}
          </strong>
        );
      } else if (match[6]) {
        nodes.push(
          <em key={key} className="italic">
            {renderInline(match[6], `${key}-i`)}
          </em>
        );
      } else if (match[7]) {
        const citeNum = Number(match[7]);
        const matchedSource = sources.find((s) => s.index === citeNum);
        if (matchedSource) {
          nodes.push(
            <button
              key={key}
              type="button"
              onClick={() => onCiteClick?.(citeNum)}
              title={matchedSource.title}
              className="inline-flex items-center justify-center ml-0.5 px-1.5 py-0.2 text-[11px] font-mono font-medium rounded bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 hover:bg-blue-100 dark:hover:bg-blue-900/70 transition-colors align-super cursor-pointer tabular-nums"
            >
              {citeNum}
            </button>
          );
        } else {
          nodes.push(`[${match[7]}]`);
        }
      }

      lastIndex = tokenRegex.lastIndex;
    }

    if (lastIndex < text.length) {
      nodes.push(text.slice(lastIndex));
    }

    return nodes;
  };

  const lines = content.split(/\r?\n/);
  const blocks: React.ReactNode[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];

    // Code block
    if (line.trim().startsWith('```')) {
      const lang = line.trim().slice(3).trim();
      const codeLines: string[] = [];
      i++;
      while (i < lines.length && !lines[i].trim().startsWith('```')) {
        codeLines.push(lines[i]);
        i++;
      }
      i++;
      blocks.push(<CodeBlock key={`code-${i}`} language={lang} code={codeLines.join('\n')} />);
      continue;
    }

    // Blank line
    if (line.trim() === '') {
      i++;
      continue;
    }

    // Horizontal rule
    if (/^(-{3,}|\*{3,})$/.test(line.trim())) {
      blocks.push(
        <hr key={`hr-${i}`} className="my-5 border-slate-200 dark:border-slate-800" />
      );
      i++;
      continue;
    }

    // Headings
    const headingMatch = line.match(/^(#{1,4})\s+(.+)$/);
    if (headingMatch) {
      const level = headingMatch[1].length;
      const text = headingMatch[2];
      if (level === 1) {
        blocks.push(
          <h2
            key={`h-${i}`}
            className="text-xl font-semibold tracking-tight text-slate-900 dark:text-white mt-6 mb-2.5 first:mt-0"
          >
            {renderInline(text, `h-${i}`)}
          </h2>
        );
      } else if (level === 2) {
        blocks.push(
          <h3
            key={`h-${i}`}
            className="text-lg font-semibold tracking-tight text-slate-900 dark:text-white mt-5 mb-2 first:mt-0"
          >
            {renderInline(text, `h-${i}`)}
          </h3>
        );
      } else {
        blocks.push(
          <h4
            key={`h-${i}`}
            className="text-base font-semibold text-slate-900 dark:text-slate-100 mt-4 mb-1.5 first:mt-0"
          >
            {renderInline(text, `h-${i}`)}
          </h4>
        );
      }
      i++;
      continue;
    }

    // Table
    if (
      line.includes('|') &&
      i + 1 < lines.length &&
      /^\s*\|?[\s:-]+\|[\s|:-]*$/.test(lines[i + 1])
    ) {
      const parseRow = (rowLine: string) =>
        rowLine
          .trim()
          .replace(/^\|/, '')
          .replace(/\|$/, '')
          .split('|')
          .map((c) => c.trim());

      const headers = parseRow(line);
      i += 2; // Skip header and separator
      const rows: string[][] = [];
      while (i < lines.length && lines[i].includes('|') && lines[i].trim() !== '') {
        rows.push(parseRow(lines[i]));
        i++;
      }

      blocks.push(
        <div
          key={`tbl-${i}`}
          className="my-4 overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-800"
        >
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60">
                {headers.map((head, hIdx) => (
                  <th
                    key={hIdx}
                    className="px-3.5 py-2.5 font-semibold text-slate-900 dark:text-slate-100 whitespace-nowrap"
                  >
                    {renderInline(head, `th-${i}-${hIdx}`)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800 tabular-nums">
              {rows.map((row, rIdx) => (
                <tr key={rIdx} className="hover:bg-slate-50/70 dark:hover:bg-slate-900/40">
                  {row.map((cell, cIdx) => (
                    <td
                      key={cIdx}
                      className="px-3.5 py-2.5 text-slate-700 dark:text-slate-300"
                    >
                      {renderInline(cell, `td-${i}-${rIdx}-${cIdx}`)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
      continue;
    }

    // Unordered list
    if (/^\s*[-*+]\s+/.test(line)) {
      const items: string[] = [];
      while (i < lines.length && /^\s*[-*+]\s+/.test(lines[i])) {
        items.push(lines[i].replace(/^\s*[-*+]\s+/, ''));
        i++;
      }
      blocks.push(
        <ul key={`ul-${i}`} className="my-3 space-y-1.5 pl-5 list-disc marker:text-slate-400 dark:marker:text-slate-500">
          {items.map((item, idx) => (
            <li key={idx} className="text-[15px] leading-relaxed text-slate-700 dark:text-slate-300">
              {renderInline(item, `ul-${i}-${idx}`)}
            </li>
          ))}
        </ul>
      );
      continue;
    }

    // Ordered list
    if (/^\s*\d+\.\s+/.test(line)) {
      const items: string[] = [];
      while (i < lines.length && /^\s*\d+\.\s+/.test(lines[i])) {
        items.push(lines[i].replace(/^\s*\d+\.\s+/, ''));
        i++;
      }
      blocks.push(
        <ol key={`ol-${i}`} className="my-3 space-y-1.5 pl-5 list-decimal marker:text-slate-500 dark:marker:text-slate-400 marker:font-mono marker:text-xs">
          {items.map((item, idx) => (
            <li key={idx} className="text-[15px] leading-relaxed text-slate-700 dark:text-slate-300">
              {renderInline(item, `ol-${i}-${idx}`)}
            </li>
          ))}
        </ol>
      );
      continue;
    }

    // Blockquote (clean framed surface without thick left bar)
    if (line.trim().startsWith('>')) {
      const quoteLines: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith('>')) {
        quoteLines.push(lines[i].replace(/^\s*>\s?/, ''));
        i++;
      }
      blocks.push(
        <blockquote
          key={`bq-${i}`}
          className="my-4 px-4 py-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 text-[15px] leading-relaxed text-slate-700 dark:text-slate-300"
        >
          {renderInline(quoteLines.join(' '), `bq-${i}`)}
        </blockquote>
      );
      continue;
    }

    // Paragraph
    const paraLines: string[] = [];
    while (
      i < lines.length &&
      lines[i].trim() !== '' &&
      !lines[i].trim().startsWith('```') &&
      !/^(#{1,4})\s+/.test(lines[i]) &&
      !/^\s*[-*+]\s+/.test(lines[i]) &&
      !/^\s*\d+\.\s+/.test(lines[i]) &&
      !lines[i].trim().startsWith('>') &&
      !/^(-{3,}|\*{3,})$/.test(lines[i].trim())
    ) {
      paraLines.push(lines[i]);
      i++;
    }
    if (paraLines.length > 0) {
      blocks.push(
        <p key={`p-${i}`} className="my-3 first:mt-0 text-[15px] leading-[1.7] text-slate-700 dark:text-slate-300">
          {renderInline(paraLines.join(' '), `p-${i}`)}
        </p>
      );
    }
  }

  return <div className="max-w-[70ch]">{blocks}</div>;
}
