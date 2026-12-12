import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, ThinkingLevel, type Content } from '@google/genai';
import {
  fetchLiveFeed,
  fetchLiveNews,
  retrieveLiveWebContext,
} from './server/liveData.ts';
import { registerAuthRoutes } from './server/auth.ts';
import type { GroundedSource, NewsTopic } from './src/types/search.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

type SearchMode = 'all' | 'web' | 'deep' | 'news';

interface HistoryItem {
  role: 'user' | 'model';
  text: string;
}

interface ImagePayload {
  data: string;
  mimeType: string;
}

interface SearchRequestBody {
  query?: string;
  mode?: SearchMode;
  history?: HistoryItem[];
  image?: ImagePayload;
}

interface RawGroundingChunk {
  web?: {
    uri?: string;
    title?: string;
  };
}

interface RawGroundingSupport {
  segment?: {
    text?: string;
  };
  groundingChunkIndices?: number[];
}

interface GroundedSourceOutput {
  index: number;
  title: string;
  uri: string;
  domain: string;
  snippets: string[];
}

function extractDomain(uri: string): string {
  try {
    const parsed = new URL(uri);
    return parsed.hostname.replace(/^www\./, '');
  } catch {
    return 'web';
  }
}

function buildSystemInstruction(mode: SearchMode): string {
  const now = new Date().toISOString().split('T')[0];

  const baseIdentity = [
    `You are VoloX, an intelligent AI search engine and answer engine.`,
    `CRITICAL IDENTITY RULE: Whenever anyone asks who you are, what you are, what your name is, who created you, or asks about your identity (for example: "who are you", "who are you?", "what is your name", "tell me about yourself"), you MUST clearly respond that you are VoloX — an AI search engine built to search the live web, synthesize accurate answers, and present verified sources.`,
    `Never refer to yourself as Gemini, Google AI, Claude, ChatGPT, or any underlying model or platform name.`,
    `Today's date is ${now}.`,
    `Use clean Markdown formatting: concise headings (## or ###), clear bullet points, comparison tables where useful, and code blocks when answering technical questions.`,
    `Be accurate, direct, and grounded in live web search results whenever factual or current information is needed.`,
  ];

  if (mode === 'web') {
    baseIdentity.push(
      `Search Mode: Web Results. Give a crisp, concise 2-4 sentence overview of the web findings with inline [1], [2] citations so the user can scan the answer quickly alongside the full ranked web links.`
    );
  } else if (mode === 'deep') {
    baseIdentity.push(
      `Search Mode: AI Mode (Deep Research). Provide a comprehensive, multi-angle synthesis organized with clear headings (## Overview, ## Key Findings, ## Details & Context), inline citations [1], [2], and a practical takeaway or comparison table where helpful.`
    );
  } else if (mode === 'news') {
    baseIdentity.push(
      `Search Mode: News. Focus on recent developments, timelines, dates, and key updates reported across current news sources with [1], [2] citations.`
    );
  } else {
    baseIdentity.push(
      `Search Mode: All. Deliver a fast, authoritative synthesized answer upfront followed by concise supporting details and [1], [2] citations.`
    );
  }

  return baseIdentity.join('\n');
}

function buildErrorMessage(error: unknown): { status: number; message: string } {
  const errObj = error as { status?: number; message?: string; code?: number };
  let status = errObj?.status || errObj?.code || 500;
  let rawMessage = errObj?.message || 'Unable to complete the search request.';

  // Unwrap nested JSON error strings returned by SDK
  try {
    const parsedOuter = JSON.parse(rawMessage);
    const inner = parsedOuter?.error;
    if (inner) {
      if (typeof inner.code === 'number') status = inner.code;
      if (typeof inner.message === 'string') {
        try {
          const parsedInner = JSON.parse(inner.message);
          if (parsedInner?.error?.message) {
            rawMessage = parsedInner.error.message;
          }
          if (typeof parsedInner?.error?.code === 'number') {
            status = parsedInner.error.code;
          }
        } catch {
          rawMessage = inner.message;
        }
      }
    }
  } catch {
    // Keep rawMessage as-is
  }

  if (
    rawMessage.includes('API_KEY_INVALID') ||
    rawMessage.includes('PERMISSION_DENIED') ||
    status === 403 ||
    status === 401
  ) {
    return {
      status: 403,
      message:
        'VoloX could not authenticate the search service. Please verify your API key in Settings > Secrets.',
    };
  }

  if (rawMessage.includes('RESOURCE_EXHAUSTED') || status === 429) {
    return {
      status: 429,
      message:
        'Search rate limit reached right now. Please wait a moment and try your query again.',
    };
  }

  if (rawMessage.includes('UNAVAILABLE') || status === 503) {
    return {
      status: 503,
      message:
        'VoloX is experiencing high demand right now. Please try your search again in a moment.',
    };
  }

  return {
    status: typeof status === 'number' && status >= 400 && status < 600 ? status : 500,
    message: rawMessage,
  };
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '10mb' }));

  registerAuthRoutes(app);

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, name: 'VoloX' });
  });

  app.get('/api/feed', async (_req, res) => {
    try {
      const feed = await fetchLiveFeed();
      res.json(feed);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to load live feed.';
      res.status(500).json({ error: msg });
    }
  });

  app.get('/api/news', async (req, res) => {
    const rawTopic = typeof req.query.topic === 'string' ? req.query.topic : 'top';
    const validTopics: NewsTopic[] = [
      'top',
      'world',
      'tech',
      'science',
      'sports',
      'business',
    ];
    const topic: NewsTopic = validTopics.includes(rawTopic as NewsTopic)
      ? (rawTopic as NewsTopic)
      : 'top';
    try {
      const stories = await fetchLiveNews(topic, 15);
      res.json({ topic, stories, updatedAt: Date.now() });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to load live news.';
      res.status(500).json({ error: msg });
    }
  });

  app.post('/api/search', async (req, res) => {
    const body = req.body as SearchRequestBody;
    const rawQuery = typeof body?.query === 'string' ? body.query.trim() : '';
    const image =
      body?.image &&
      typeof body.image.data === 'string' &&
      typeof body.image.mimeType === 'string' &&
      body.image.data.length > 0 &&
      body.image.mimeType.startsWith('image/')
        ? body.image
        : undefined;
    const query =
      rawQuery ||
      (image ? 'Identify what is in this image and provide helpful context.' : '');
    const mode: SearchMode =
      body?.mode === 'web' || body?.mode === 'deep' || body?.mode === 'news'
        ? body.mode
        : 'all';
    const history = Array.isArray(body?.history) ? body.history : [];

    if (!query) {
      res.status(400).json({ error: 'Please enter a search query.' });
      return;
    }

    if (!process.env.GEMINI_API_KEY) {
      res.status(500).json({
        error:
          'Search service is not configured yet. Please set GEMINI_API_KEY in Settings > Secrets.',
      });
      return;
    }

    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    const sendEvent = (payload: Record<string, unknown>) => {
      res.write(`data: ${JSON.stringify(payload)}\n\n`);
    };

    try {
      const contents: Content[] = [];
      for (const item of history.slice(-10)) {
        if (
          (item.role === 'user' || item.role === 'model') &&
          typeof item.text === 'string' &&
          item.text.trim().length > 0
        ) {
          contents.push({
            role: item.role,
            parts: [{ text: item.text }],
          });
        }
      }
      const userParts: Array<
        | { text: string }
        | { inlineData: { mimeType: string; data: string } }
      > = [];
      if (image) {
        userParts.push({
          inlineData: {
            mimeType: image.mimeType,
            data: image.data,
          },
        });
      }
      userParts.push({ text: query });

      contents.push({
        role: 'user',
        parts: userParts,
      });

      const isIdentityQuery =
        /^(hi|hello|hey)?[\s,]*(who|what)\s+(are|is)\s+(you|volox)\??$/i.test(
          query
        ) || /^(tell me about yourself|introduce yourself)\??$/i.test(query);

      const runStream = async (
        useSearchGrounding: boolean,
        customContents: Content[] = contents
      ) => {
        const delays = [400, 900];
        let lastErr: unknown;
        for (let attempt = 0; attempt <= delays.length; attempt++) {
          try {
            return await ai.models.generateContentStream({
              model: 'gemini-4-hydrogen',
              contents: customContents,
              config: {
                systemInstruction: buildSystemInstruction(mode),
                ...(useSearchGrounding ? { tools: [{ googleSearch: {} }] } : {}),
                thinkingConfig: {
                  thinkingLevel:
                    mode === 'deep' ? ThinkingLevel.HIGH : ThinkingLevel.LOW,
                },
              },
            });
          } catch (err) {
            lastErr = err;
            const info = buildErrorMessage(err);
            if (info.status === 503 && attempt < delays.length) {
              await new Promise((r) => setTimeout(r, delays[attempt]));
              continue;
            }
            throw err;
          }
        }
        throw lastErr;
      };

      const runLiveWebFallback = async () => {
        const retrieved = image
          ? { sources: [] as GroundedSource[], searchQueries: [], contextPrompt: '' }
          : await retrieveLiveWebContext(query, mode);

        if (retrieved.sources.length > 0) {
          sendEvent({
            type: 'grounding',
            sources: retrieved.sources,
            searchQueries: retrieved.searchQueries,
          });
        }

        const fallbackContents: Content[] = [...contents];
        if (retrieved.contextPrompt) {
          const lastIdx = fallbackContents.length - 1;
          const lastParts = [...(fallbackContents[lastIdx].parts || [])];
          const textPartIdx = lastParts.findIndex((p) => 'text' in p);
          const augmentedText = `${retrieved.contextPrompt}\n\nUSER QUERY: ${query}`;
          if (textPartIdx >= 0) {
            lastParts[textPartIdx] = { text: augmentedText };
          } else {
            lastParts.push({ text: augmentedText });
          }
          fallbackContents[lastIdx] = {
            role: 'user',
            parts: lastParts,
          };
        }

        const fallbackStream = await runStream(false, fallbackContents);
        return { fallbackStream, retrieved };
      };

      const hasUrlOrDomain =
        /https?:\/\/[^\s"'<>]+/i.test(query) ||
        /(?:^|\s)(?:[a-z0-9-]+\.)+(?:com|org|net|io|dev|ai|app|studio|edu|gov|co|in|uk|me|tech|info|xyz)(?:\/[^\s"'<>]*)?(?:\s|$)/i.test(
          query
        );

      let stream;
      let fallbackSources: GroundedSource[] = [];
      let fallbackQueries: string[] = [];

      if (isIdentityQuery) {
        stream = await runStream(false);
      } else if (hasUrlOrDomain) {
        const fb = await runLiveWebFallback();
        stream = fb.fallbackStream;
        fallbackSources = fb.retrieved.sources;
        fallbackQueries = fb.retrieved.searchQueries;
      } else {
        try {
          stream = await runStream(true);
        } catch (groundingErr) {
          const errInfo = buildErrorMessage(groundingErr);
          if (errInfo.status === 429) {
            const fb = await runLiveWebFallback();
            stream = fb.fallbackStream;
            fallbackSources = fb.retrieved.sources;
            fallbackQueries = fb.retrieved.searchQueries;
          } else {
            throw groundingErr;
          }
        }
      }

      const collectedChunks: RawGroundingChunk[] = [];
      const collectedSupports: RawGroundingSupport[] = [];
      const collectedQueries = new Set<string>(fallbackQueries);
      let hasStreamedText = false;

      try {
        for await (const chunk of stream) {
          if (chunk.text) {
            hasStreamedText = true;
            sendEvent({ type: 'chunk', text: chunk.text });
          }

          const grounding = chunk.candidates?.[0]?.groundingMetadata;
          if (grounding) {
            if (Array.isArray(grounding.groundingChunks)) {
              for (let i = 0; i < grounding.groundingChunks.length; i++) {
                const gChunk = grounding.groundingChunks[i] as RawGroundingChunk;
                if (gChunk?.web?.uri) {
                  collectedChunks[i] = gChunk;
                }
              }
            }
            if (Array.isArray(grounding.groundingSupports)) {
              for (const sup of grounding.groundingSupports as RawGroundingSupport[]) {
                if (sup?.segment?.text && Array.isArray(sup.groundingChunkIndices)) {
                  collectedSupports.push(sup);
                }
              }
            }
            if (Array.isArray(grounding.webSearchQueries)) {
              for (const q of grounding.webSearchQueries) {
                if (typeof q === 'string' && q.trim()) {
                  collectedQueries.add(q.trim());
                }
              }
            }
          }
        }
      } catch (iterErr) {
        const errInfo = buildErrorMessage(iterErr);
        if (!hasStreamedText && !isIdentityQuery && errInfo.status === 429) {
          const fb = await runLiveWebFallback();
          fallbackSources = fb.retrieved.sources;
          fb.retrieved.searchQueries.forEach((q) => collectedQueries.add(q));
          for await (const chunk of fb.fallbackStream) {
            if (chunk.text) {
              sendEvent({ type: 'chunk', text: chunk.text });
            }
          }
        } else {
          throw iterErr;
        }
      }

      const sourceMap = new Map<string, GroundedSourceOutput>();
      const rawIndexToSourceKey = new Map<number, string>();

      collectedChunks.forEach((rawChunk, idx) => {
        const uri = rawChunk?.web?.uri;
        if (!uri) return;
        const domain = extractDomain(uri);
        const title = rawChunk.web?.title?.trim() || domain;

        if (!sourceMap.has(uri)) {
          sourceMap.set(uri, {
            index: sourceMap.size + 1,
            title,
            uri,
            domain,
            snippets: [],
          });
        }
        rawIndexToSourceKey.set(idx, uri);
      });

      for (const support of collectedSupports) {
        const text = support.segment?.text?.trim();
        if (!text || text.length < 15) continue;
        for (const chunkIdx of support.groundingChunkIndices || []) {
          const uri = rawIndexToSourceKey.get(chunkIdx);
          if (!uri) continue;
          const entry = sourceMap.get(uri);
          if (
            entry &&
            entry.snippets.length < 2 &&
            !entry.snippets.some((s) => s === text)
          ) {
            entry.snippets.push(text);
          }
        }
      }

      const finalSources =
        sourceMap.size > 0 ? Array.from(sourceMap.values()) : fallbackSources;

      sendEvent({
        type: 'grounding',
        sources: finalSources,
        searchQueries: Array.from(collectedQueries),
      });
      sendEvent({ type: 'done' });
      res.end();
    } catch (error) {
      const { message } = buildErrorMessage(error);
      sendEvent({ type: 'error', message });
      res.end();
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('/{*splat}', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`VoloX server listening on http://localhost:${PORT}`);
  });
}

startServer();
