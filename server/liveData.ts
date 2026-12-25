import type {
  GroundedSource,
  LiveFeedResponse,
  LiveNewsStory,
  LiveSportsCard,
  NewsTopic,
  SearchMode,
} from '../src/types/search.ts';

interface RssArticle {
  title: string;
  url: string;
  source: string;
  sourceDomain: string;
  publishedAt: string;
  timeAgo: string;
  relatedHeadlines: string[];
}

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&apos;/g, "'")
    .replace(/&nbsp;/g, ' ')
    .replace(/&#(\d+);/g, (_m, dec) => String.fromCharCode(Number(dec)));
}

function stripCdata(input: string): string {
  return input.replace(/^<!\[CDATA\[([\s\S]*?)\]\]>$/i, '$1').trim();
}

export function extractDomain(uri: string): string {
  try {
    const parsed = new URL(uri);
    return parsed.hostname.replace(/^www\./, '');
  } catch {
    return 'web';
  }
}

function formatTimeAgo(dateStr: string): string {
  const ts = Date.parse(dateStr);
  if (Number.isNaN(ts)) return 'Recent';
  const diffSec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  if (diffSec < 60) return 'Just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDays = Math.floor(diffHr / 24);
  return `${diffDays}d ago`;
}

async function fetchWithTimeout(url: string, timeoutMs = 4500): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, {
      signal: controller.signal,
      headers: {
        'User-Agent': 'VoloX-Search/1.0',
        Accept: 'application/json, application/rss+xml, application/xml, text/xml',
      },
    });
  } finally {
    clearTimeout(timer);
  }
}

function isGoogleHost(rawUrl: string): boolean {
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

function parseRssItems(
  xml: string,
  limit: number,
  fallbackSourceName?: string
): RssArticle[] {
  const items: RssArticle[] = [];
  const itemMatches = xml.match(/<item\b[\s\S]*?<\/item>/gi) || [];

  for (const rawItem of itemMatches) {
    if (items.length >= limit) break;

    const rawTitle = rawItem.match(/<title>([\s\S]*?)<\/title>/i)?.[1] || '';
    const rawLink = rawItem.match(/<link>([\s\S]*?)<\/link>/i)?.[1] || '';
    const rawPubDate = rawItem.match(/<pubDate>([\s\S]*?)<\/pubDate>/i)?.[1] || '';
    const rawSourceTag = rawItem.match(
      /<source(?:\s+url="([^"]*)")?>([\s\S]*?)<\/source>/i
    );
    const rawDesc = rawItem.match(/<description>([\s\S]*?)<\/description>/i)?.[1] || '';

    const fullTitle = decodeHtmlEntities(stripCdata(rawTitle));
    let link = decodeHtmlEntities(stripCdata(rawLink));
    if (!fullTitle || !link) continue;

    const sourceUrl = rawSourceTag?.[1] ? decodeHtmlEntities(rawSourceTag[1]) : '';
    if (isGoogleHost(link)) {
      if (sourceUrl && !isGoogleHost(sourceUrl)) {
        link = sourceUrl;
      } else {
        continue;
      }
    }

    const sourceName = rawSourceTag?.[2]
      ? decodeHtmlEntities(stripCdata(rawSourceTag[2]))
      : fallbackSourceName || extractDomain(link);
    const sourceDomain = extractDomain(sourceUrl || link);

    const cleanTitle = fullTitle.endsWith(` - ${sourceName}`)
      ? fullTitle.slice(0, -(` - ${sourceName}`.length)).trim()
      : fullTitle;

    const decodedDesc = decodeHtmlEntities(stripCdata(rawDesc));
    const anchorTexts: string[] = [];
    const anchorRegex = /<a[^>]*>([\s\S]*?)<\/a>/gi;
    let match: RegExpExecArray | null;
    while ((match = anchorRegex.exec(decodedDesc)) !== null) {
      const txt = match[1].replace(/<[^>]+>/g, '').trim();
      if (txt && txt !== cleanTitle && !anchorTexts.includes(txt)) {
        anchorTexts.push(txt);
      }
      if (anchorTexts.length >= 3) break;
    }

    const plainDesc = decodedDesc.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
    if (anchorTexts.length === 0 && plainDesc && plainDesc !== cleanTitle) {
      anchorTexts.push(plainDesc.slice(0, 160));
    }

    items.push({
      title: cleanTitle,
      url: link,
      source: sourceName,
      sourceDomain,
      publishedAt: rawPubDate.trim(),
      timeAgo: formatTimeAgo(rawPubDate),
      relatedHeadlines: anchorTexts,
    });
  }

  return items;
}

const TOPIC_FEEDS: Record<NewsTopic, Array<{ url: string; source: string }>> = {
  top: [
    { url: 'https://feeds.bbci.co.uk/news/rss.xml', source: 'BBC News' },
    { url: 'https://feeds.npr.org/1001/rss.xml', source: 'NPR' },
    { url: 'https://rss.nytimes.com/services/xml/rss/nyt/HomePage.xml', source: 'NYTimes' },
  ],
  world: [
    { url: 'https://feeds.bbci.co.uk/news/world/rss.xml', source: 'BBC World' },
    { url: 'https://rss.nytimes.com/services/xml/rss/nyt/World.xml', source: 'NYTimes' },
  ],
  tech: [
    { url: 'https://feeds.bbci.co.uk/news/technology/rss.xml', source: 'BBC Tech' },
    { url: 'https://techcrunch.com/feed/', source: 'TechCrunch' },
    { url: 'https://feeds.arstechnica.com/arstechnica/index', source: 'Ars Technica' },
  ],
  science: [
    { url: 'https://feeds.bbci.co.uk/news/science_and_environment/rss.xml', source: 'BBC Science' },
    { url: 'https://feeds.npr.org/1007/rss.xml', source: 'NPR Science' },
  ],
  sports: [
    { url: 'https://feeds.bbci.co.uk/sport/rss.xml', source: 'BBC Sport' },
  ],
  business: [
    { url: 'https://feeds.bbci.co.uk/news/business/rss.xml', source: 'BBC Business' },
    { url: 'https://search.cnbc.com/rs/search/combinedcms/view.xml?partnerId=wrss01&id=100003114', source: 'CNBC' },
  ],
};

const newsCache = new Map<NewsTopic, { ts: number; data: LiveNewsStory[] }>();
let feedCache: { ts: number; data: LiveFeedResponse } | null = null;
const CACHE_TTL_MS = 120_000;

export async function fetchLiveNews(topic: NewsTopic = 'top', limit = 12): Promise<LiveNewsStory[]> {
  const cached = newsCache.get(topic);
  if (cached && Date.now() - cached.ts < CACHE_TTL_MS) {
    return cached.data.slice(0, limit);
  }

  const feeds = TOPIC_FEEDS[topic] || TOPIC_FEEDS.top;
  const feedResults = await Promise.all(
    feeds.map(async (f) => {
      try {
        const res = await fetchWithTimeout(f.url, 5500);
        if (!res.ok) return [] as RssArticle[];
        const xml = await res.text();
        return parseRssItems(xml, 10, f.source);
      } catch {
        return [] as RssArticle[];
      }
    })
  );

  // Interleave stories across publishers for balanced diversity
  const merged: RssArticle[] = [];
  const seenUrls = new Set<string>();
  const maxPerFeed = Math.max(...feedResults.map((r) => r.length), 0);
  for (let i = 0; i < maxPerFeed; i++) {
    for (const arr of feedResults) {
      const item = arr[i];
      if (item && !seenUrls.has(item.url) && !isGoogleHost(item.url)) {
        seenUrls.add(item.url);
        merged.push(item);
      }
      if (merged.length >= 20) break;
    }
    if (merged.length >= 20) break;
  }

  if (merged.length === 0) {
    throw new Error(`Unable to fetch ${topic} news right now.`);
  }

  const stories: LiveNewsStory[] = merged.map((item, idx) => ({
    id: `${topic}-${idx}-${Buffer.from(item.url).toString('base64').slice(0, 10)}`,
    title: item.title,
    source: item.source,
    sourceDomain: item.sourceDomain,
    url: item.url,
    publishedAt: item.publishedAt,
    timeAgo: item.timeAgo,
    topic,
    relatedHeadlines: item.relatedHeadlines,
    query: item.title,
  }));

  newsCache.set(topic, { ts: Date.now(), data: stories });
  return stories.slice(0, limit);
}

interface EspnCompetitor {
  homeAway?: string;
  winner?: boolean;
  score?: string;
  team?: {
    abbreviation?: string;
    shortDisplayName?: string;
    displayName?: string;
    color?: string;
  };
}

interface EspnEvent {
  id?: string;
  shortName?: string;
  name?: string;
  status?: {
    type?: {
      state?: string;
      shortDetail?: string;
      completed?: boolean;
    };
  };
  competitions?: Array<{
    competitors?: EspnCompetitor[];
  }>;
}

async function fetchEspnLeague(
  endpoint: string,
  leagueLabel: string,
  maxEvents = 2
): Promise<LiveSportsCard[]> {
  try {
    const res = await fetchWithTimeout(endpoint, 4500);
    if (!res.ok) return [];
    const json = (await res.json()) as { events?: EspnEvent[] };
    const events = Array.isArray(json?.events) ? json.events : [];

    const sorted = [...events].sort((a, b) => {
      const rank = (ev: EspnEvent) => {
        const state = ev.status?.type?.state;
        if (state === 'in') return 0;
        if (state === 'post') return 1;
        return 2;
      };
      return rank(a) - rank(b);
    });

    const cards: LiveSportsCard[] = [];
    for (const ev of sorted) {
      if (cards.length >= maxEvents) break;
      const competitors = ev.competitions?.[0]?.competitors;
      if (!competitors || competitors.length < 2) continue;
      const c1 = competitors[0];
      const c2 = competitors[1];
      const abbr1 = c1.team?.abbreviation || 'T1';
      const abbr2 = c2.team?.abbreviation || 'T2';
      if (abbr1 === 'TBC' && abbr2 === 'TBC') continue;

      const state = ev.status?.type?.state || 'pre';
      const statusText =
        ev.status?.type?.shortDetail || (state === 'pre' ? 'Scheduled' : 'Final');
      const score1 = state === 'pre' ? '-' : String(c1.score ?? '0');
      const score2 = state === 'pre' ? '-' : String(c2.score ?? '0');

      const name1 = c1.team?.shortDisplayName || c1.team?.displayName || abbr1;
      const name2 = c2.team?.shortDisplayName || c2.team?.displayName || abbr2;

      cards.push({
        id: `${leagueLabel}-${ev.id || `${abbr1}-${abbr2}`}`,
        league: leagueLabel,
        status: statusText,
        isLive: state === 'in',
        teams: [
          {
            abbr: abbr1,
            name: name1,
            score: score1,
            color: c1.team?.color ? `#${c1.team.color.replace('#', '')}` : '#2563EB',
            winner: Boolean(c1.winner),
          },
          {
            abbr: abbr2,
            name: name2,
            score: score2,
            color: c2.team?.color ? `#${c2.team.color.replace('#', '')}` : '#DC2626',
            winner: Boolean(c2.winner),
          },
        ],
        query: `${name1} vs ${name2} ${leagueLabel} latest score and match report`,
      });
    }
    return cards;
  } catch {
    return [];
  }
}

export async function fetchLiveFeed(): Promise<LiveFeedResponse> {
  if (feedCache && Date.now() - feedCache.ts < CACHE_TTL_MS) {
    return feedCache.data;
  }

  const [plCards, islCards, nbaCards, nflCards, topStories, techStories, scienceStories] =
    await Promise.all([
      fetchEspnLeague(
        'https://site.api.espn.com/apis/site/v2/sports/soccer/eng.1/scoreboard',
        'Premier League',
        2
      ),
      fetchEspnLeague(
        'https://site.api.espn.com/apis/site/v2/sports/soccer/ind.1/scoreboard',
        'ISL',
        1
      ),
      fetchEspnLeague(
        'https://site.api.espn.com/apis/site/v2/sports/basketball/nba/scoreboard',
        'NBA',
        2
      ),
      fetchEspnLeague(
        'https://site.api.espn.com/apis/site/v2/sports/football/nfl/scoreboard',
        'NFL',
        1
      ),
      fetchLiveNews('top', 5).catch(() => [] as LiveNewsStory[]),
      fetchLiveNews('tech', 2).catch(() => [] as LiveNewsStory[]),
      fetchLiveNews('science', 2).catch(() => [] as LiveNewsStory[]),
    ]);

  const sportsCards = [...plCards, ...nbaCards, ...islCards, ...nflCards].slice(0, 6);

  const mergedStories: LiveNewsStory[] = [];
  const seenTitles = new Set<string>();
  for (const s of [...topStories, ...techStories, ...scienceStories]) {
    const key = s.title.toLowerCase();
    if (!seenTitles.has(key)) {
      seenTitles.add(key);
      mergedStories.push(s);
    }
    if (mergedStories.length >= 6) break;
  }

  const data: LiveFeedResponse = {
    sportsCards,
    stories: mergedStories,
    updatedAt: Date.now(),
  };

  feedCache = { ts: Date.now(), data };
  return data;
}

interface WikiPage {
  title?: string;
  fullurl?: string;
  extract?: string;
}

interface HnHit {
  title?: string;
  url?: string;
  story_url?: string;
  created_at?: string;
}

interface DdgResult {
  Text?: string;
  FirstURL?: string;
}

interface DdgResponse {
  Heading?: string;
  AbstractText?: string;
  AbstractSource?: string;
  AbstractURL?: string;
  Results?: DdgResult[];
  RelatedTopics?: Array<DdgResult & { Topics?: DdgResult[] }>;
}

interface StackOverflowItem {
  title?: string;
  link?: string;
  score?: number;
  answer_count?: number;
  is_answered?: boolean;
}

interface GithubRepo {
  full_name?: string;
  html_url?: string;
  description?: string;
  stargazers_count?: number;
  language?: string;
}

interface OpenAlexWork {
  title?: string;
  publication_year?: number;
  doi?: string;
  id?: string;
  cited_by_count?: number;
}

function isTechnicalQuery(query: string): boolean {
  return /\b(code|coding|programming|typescript|javascript|python|react|node|rust|go|java|c\+\+|css|html|api|sdk|sql|postgres|docker|kubernetes|git|github|npm|bug|error|framework|library|algorithm|function)\b/i.test(
    query
  );
}

function isResearchQuery(query: string): boolean {
  return /\b(research|study|paper|science|physics|biology|chemistry|quantum|fusion|climate|medicine|cancer|neuroscience|ai safety|journal|theory|mechanism)\b/i.test(
    query
  );
}

function extractWeatherLocation(query: string): string | null {
  const match =
    query.match(/weather\s+(?:in|for|at)\s+([a-zA-Z\s,.-]{2,40})/i) ||
    query.match(/^([a-zA-Z\s.-]{2,30})\s+weather\??$/i);
  if (!match?.[1]) return null;
  return match[1].replace(/[?!.]+$/, '').trim();
}

async function fetchLiveWeatherSnippet(city: string): Promise<{
  title: string;
  uri: string;
  snippet: string;
} | null> {
  try {
    const geoRes = await fetchWithTimeout(
      `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(
        city
      )}&count=1`,
      3500
    );
    if (!geoRes.ok) return null;
    const geoJson = (await geoRes.json()) as {
      results?: Array<{
        name: string;
        country?: string;
        latitude: number;
        longitude: number;
      }>;
    };
    const loc = geoJson.results?.[0];
    if (!loc) return null;

    const wxRes = await fetchWithTimeout(
      `https://api.open-meteo.com/v1/forecast?latitude=${loc.latitude}&longitude=${loc.longitude}&current=temperature_2m,relative_humidity_2m,apparent_temperature,wind_speed_10m,weather_code&daily=temperature_2m_max,temperature_2m_min&timezone=auto`,
      3500
    );
    if (!wxRes.ok) return null;
    const wx = (await wxRes.json()) as {
      current?: {
        temperature_2m?: number;
        apparent_temperature?: number;
        relative_humidity_2m?: number;
        wind_speed_10m?: number;
      };
      daily?: {
        temperature_2m_max?: number[];
        temperature_2m_min?: number[];
      };
    };

    const cur = wx.current;
    if (!cur || typeof cur.temperature_2m !== 'number') return null;

    const high = wx.daily?.temperature_2m_max?.[0];
    const low = wx.daily?.temperature_2m_min?.[0];
    const label = [loc.name, loc.country].filter(Boolean).join(', ');

    return {
      title: `Live Weather for ${label} — Open-Meteo`,
      uri: `https://open-meteo.com/en/docs#latitude=${loc.latitude}&longitude=${loc.longitude}`,
      snippet: `Current temperature ${cur.temperature_2m}°C (feels like ${cur.apparent_temperature}°C), humidity ${cur.relative_humidity_2m}%, wind ${cur.wind_speed_10m} km/h.${
        typeof high === 'number' && typeof low === 'number'
          ? ` Today's high ${high}°C / low ${low}°C.`
          : ''
      }`,
    };
  } catch {
    return null;
  }
}

function isSafePublicUrl(rawUrl: string): URL | null {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return null;
    }
    const host = parsed.hostname.toLowerCase();
    if (
      host === 'localhost' ||
      host === '127.0.0.1' ||
      host === '0.0.0.0' ||
      host === '::1' ||
      host === '[::1]' ||
      host.startsWith('fc') ||
      host.startsWith('fd') ||
      host.startsWith('fe80:') ||
      host.startsWith('[fc') ||
      host.startsWith('[fd') ||
      host.startsWith('[fe80:') ||
      host.endsWith('.local') ||
      host.endsWith('.internal') ||
      host.startsWith('10.') ||
      host.startsWith('192.168.') ||
      host.startsWith('169.254.') ||
      /^172\.(1[6-9]|2\d|3[01])\./.test(host)
    ) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

function extractTargetUrls(query: string): string[] {
  const urls: string[] = [];
  const seen = new Set<string>();

  const pushUrl = (candidate: string) => {
    const cleaned = candidate.replace(/[),.;!?]+$/, '');
    const valid = isSafePublicUrl(cleaned);
    if (valid && !seen.has(valid.toString())) {
      seen.add(valid.toString());
      urls.push(valid.toString());
    }
  };

  // 1. Explicit http(s) URLs
  const explicitMatches = query.match(/https?:\/\/[^\s"'<>]+/gi) || [];
  for (const m of explicitMatches) {
    pushUrl(m);
  }

  // 2. Bare domain / site names (e.g. "sri-hari-hara-sudhan-volox-projects.ai.studio" or "github.com/vercel/next.js")
  const domainRegex =
    /(?:^|\s)((?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+(?:com|org|net|io|dev|ai|app|studio|edu|gov|co|in|uk|me|tech|info|xyz)(?:\/[^\s"'<>]*)?)/gi;
  let match: RegExpExecArray | null;
  while ((match = domainRegex.exec(query)) !== null) {
    const raw = match[1];
    if (!/^https?:\/\//i.test(raw)) {
      pushUrl(`https://${raw}`);
    }
  }

  return urls.slice(0, 2);
}

interface FetchedWebPage {
  title: string;
  uri: string;
  snippet: string;
  detailedContext: string;
}

async function fetchLiveWebPage(targetUrl: string): Promise<FetchedWebPage | null> {
  const safe = isSafePublicUrl(targetUrl);
  if (!safe) return null;

  try {
    const res = await fetch(safe.toString(), {
      redirect: 'follow',
      signal: AbortSignal.timeout(5500),
      headers: {
        'User-Agent':
          'Mozilla/5.0 (compatible; VoloX/1.0; +https://volox.search)',
        Accept: 'text/html,application/xhtml+xml,text/plain,application/json',
      },
    });

    const finalUrl = res.url || safe.toString();
    const contentType = (res.headers.get('content-type') || '').toLowerCase();

    if (!res.ok) {
      return {
        title: `${extractDomain(finalUrl)} (HTTP ${res.status})`,
        uri: finalUrl,
        snippet: `Returned HTTP status ${res.status} when fetched live.`,
        detailedContext: `URL ${finalUrl} returned HTTP ${res.status} (${res.statusText}).`,
      };
    }

    const rawBody = await res.text();

    if (
      contentType.includes('application/json') ||
      contentType.includes('text/plain')
    ) {
      const trimmed = rawBody.slice(0, 3500);
      return {
        title: extractDomain(finalUrl),
        uri: finalUrl,
        snippet: trimmed.slice(0, 240),
        detailedContext: `URL: ${finalUrl}\nContent-Type: ${contentType}\nContent:\n${trimmed}`,
      };
    }

    const getMeta = (attr: string, name: string): string => {
      const re1 = new RegExp(
        `<meta[^>]+${attr}=["']${name}["'][^>]+content=["']([\\s\\S]*?)["'][^>]*>`,
        'i'
      );
      const re2 = new RegExp(
        `<meta[^>]+content=["']([\\s\\S]*?)["'][^>]+${attr}=["']${name}["'][^>]*>`,
        'i'
      );
      const m = rawBody.match(re1) || rawBody.match(re2);
      return m?.[1] ? decodeHtmlEntities(m[1].replace(/\s+/g, ' ').trim()) : '';
    };

    const rawTitle = rawBody.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] || '';
    const title =
      decodeHtmlEntities(rawTitle.replace(/\s+/g, ' ').trim()) ||
      getMeta('property', 'og:title') ||
      extractDomain(finalUrl);

    const description =
      getMeta('name', 'description') ||
      getMeta('property', 'og:description') ||
      getMeta('name', 'twitter:description');
    const siteName = getMeta('property', 'og:site_name');
    const author = getMeta('name', 'author');
    const keywords = getMeta('name', 'keywords');

    // Extract JSON-LD structured data (essential for modern React/Vite SPAs)
    const ldJsonBlocks: string[] = [];
    const ldRegex =
      /<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;
    let ldMatch: RegExpExecArray | null;
    while ((ldMatch = ldRegex.exec(rawBody)) !== null) {
      const jsonText = ldMatch[1].trim();
      if (jsonText) {
        ldJsonBlocks.push(jsonText.slice(0, 2500));
      }
      if (ldJsonBlocks.length >= 2) break;
    }

    // Extract visible body text
    const bodyOnly =
      rawBody.match(/<body[^>]*>([\s\S]*?)<\/body>/i)?.[1] || rawBody;
    const cleanText = decodeHtmlEntities(
      bodyOnly
        .replace(/<script[\s\S]*?<\/script>/gi, ' ')
        .replace(/<style[\s\S]*?<\/style>/gi, ' ')
        .replace(/<noscript[\s\S]*?<\/noscript>/gi, ' ')
        .replace(/<svg[\s\S]*?<\/svg>/gi, ' ')
        .replace(/<[^>]+>/g, ' ')
        .replace(/\s+/g, ' ')
        .trim()
    ).slice(0, 3200);

    const detailLines = [
      `URL: ${finalUrl}`,
      `Page Title: ${title}`,
      siteName ? `Site Name: ${siteName}` : '',
      author ? `Author: ${author}` : '',
      description ? `Meta Description: ${description}` : '',
      keywords ? `Keywords: ${keywords}` : '',
      ldJsonBlocks.length > 0
        ? `Structured Data (JSON-LD):\n${ldJsonBlocks.join('\n')}`
        : '',
      cleanText.length > 20 ? `Visible Page Text:\n${cleanText}` : '',
    ].filter(Boolean);

    return {
      title,
      uri: finalUrl,
      snippet: description || cleanText.slice(0, 240) || `Fetched live from ${extractDomain(finalUrl)}`,
      detailedContext: detailLines.join('\n'),
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Unable to reach URL.';
    return {
      title: extractDomain(targetUrl),
      uri: targetUrl,
      snippet: `Could not connect directly: ${msg}`,
      detailedContext: `Attempted live fetch of ${targetUrl}, failed with error: ${msg}`,
    };
  }
}

export async function fetchPagePreview(rawUrl: string): Promise<{
  title: string;
  uri: string;
  domain: string;
  description: string;
  content: string;
} | null> {
  const safe = isSafePublicUrl(rawUrl);
  if (!safe || isGoogleHost(safe.toString())) {
    return null;
  }
  const page = await fetchLiveWebPage(safe.toString());
  if (!page || isGoogleHost(page.uri)) {
    return null;
  }
  return {
    title: page.title,
    uri: page.uri,
    domain: extractDomain(page.uri),
    description: page.snippet,
    content: page.detailedContext,
  };
}

export async function retrieveLiveWebContext(
  query: string,
  mode: SearchMode
): Promise<{
  sources: GroundedSource[];
  searchQueries: string[];
  contextPrompt: string;
}> {
  const targetUrls = extractTargetUrls(query);
  const searchQueryText =
    targetUrls.length > 0
      ? query.replace(/https?:\/\/[^\s"'<>]+/gi, '').trim() ||
        extractDomain(targetUrls[0]).replace(/\./g, ' ')
      : query;
  const encodedQuery = encodeURIComponent(searchQueryText);
  const tech = isTechnicalQuery(query);
  const research = isResearchQuery(query);
  const weatherCity = extractWeatherLocation(query);

  const pagesPromise = Promise.all(targetUrls.map((u) => fetchLiveWebPage(u)));

  const weatherPromise = weatherCity
    ? fetchLiveWeatherSnippet(weatherCity)
    : Promise.resolve(null);

  const newsPromise = fetchWithTimeout(
    `https://news.google.com/rss/search?q=${encodedQuery}&hl=en-US&gl=US&ceid=US:en`,
    4500
  )
    .then(async (res) => (res.ok ? parseRssItems(await res.text(), 10) : []))
    .catch(() => [] as RssArticle[]);

  const wikiPromise =
    mode === 'news'
      ? Promise.resolve([] as WikiPage[])
      : fetchWithTimeout(
          `https://en.wikipedia.org/w/api.php?action=query&generator=search&gsrsearch=${encodedQuery}&gsrlimit=4&prop=extracts|info&inprop=url&exintro=1&explaintext=1&exchars=550&format=json`,
          4000
        )
          .then(async (res) => {
            if (!res.ok) return [];
            const data = (await res.json()) as {
              query?: { pages?: Record<string, WikiPage> };
            };
            return Object.values(data?.query?.pages || {});
          })
          .catch(() => [] as WikiPage[]);

  const ddgPromise =
    mode === 'news'
      ? Promise.resolve(null)
      : fetchWithTimeout(
          `https://api.duckduckgo.com/?q=${encodedQuery}&format=json&no_html=1&skip_disambig=1`,
          3500
        )
          .then(async (res) =>
            res.ok ? ((await res.json()) as DdgResponse) : null
          )
          .catch(() => null);

  const hnPromise =
    mode === 'web' || mode === 'deep' || mode === 'all'
      ? fetchWithTimeout(
          `https://hn.algolia.com/api/v1/search?query=${encodedQuery}&hitsPerPage=4&tags=story`,
          3500
        )
          .then(async (res) => {
            if (!res.ok) return [];
            const data = (await res.json()) as { hits?: HnHit[] };
            return Array.isArray(data?.hits) ? data.hits : [];
          })
          .catch(() => [] as HnHit[])
      : Promise.resolve([] as HnHit[]);

  const soPromise =
    (tech && (mode === 'web' || mode === 'deep' || mode === 'all'))
      ? fetchWithTimeout(
          `https://api.stackexchange.com/2.3/search/advanced?order=desc&sort=relevance&q=${encodedQuery}&site=stackoverflow&pagesize=3`,
          3500
        )
          .then(async (res) => {
            if (!res.ok) return [];
            const data = (await res.json()) as { items?: StackOverflowItem[] };
            return Array.isArray(data?.items) ? data.items : [];
          })
          .catch(() => [] as StackOverflowItem[])
      : Promise.resolve([] as StackOverflowItem[]);

  const ghPromise =
    (tech && (mode === 'web' || mode === 'deep'))
      ? fetchWithTimeout(
          `https://api.github.com/search/repositories?q=${encodedQuery}&per_page=3`,
          3500
        )
          .then(async (res) => {
            if (!res.ok) return [];
            const data = (await res.json()) as { items?: GithubRepo[] };
            return Array.isArray(data?.items) ? data.items : [];
          })
          .catch(() => [] as GithubRepo[])
      : Promise.resolve([] as GithubRepo[]);

  const oaPromise =
    (research && (mode === 'deep' || mode === 'web'))
      ? fetchWithTimeout(
          `https://api.openalex.org/works?search=${encodedQuery}&sort=cited_by_count:desc&per-page=3`,
          3500
        )
          .then(async (res) => {
            if (!res.ok) return [];
            const data = (await res.json()) as { results?: OpenAlexWork[] };
            return Array.isArray(data?.results) ? data.results : [];
          })
          .catch(() => [] as OpenAlexWork[])
      : Promise.resolve([] as OpenAlexWork[]);

  const [
    fetchedPages,
    weatherResult,
    newsItems,
    wikiPages,
    ddgData,
    hnHits,
    soItems,
    ghRepos,
    oaWorks,
  ] = await Promise.all([
    pagesPromise,
    weatherPromise,
    newsPromise,
    wikiPromise,
    ddgPromise,
    hnPromise,
    soPromise,
    ghPromise,
    oaPromise,
  ]);

  const sources: GroundedSource[] = [];
  const seenUris = new Set<string>();
  const fetchedPageDetails: string[] = [];

  const addSource = (title: string, uri: string, snippet: string) => {
    if (!uri || !title || seenUris.has(uri) || isGoogleHost(uri)) return;
    seenUris.add(uri);
    sources.push({
      index: sources.length + 1,
      title: decodeHtmlEntities(title.trim()),
      uri,
      domain: extractDomain(uri),
      snippets: snippet ? [decodeHtmlEntities(snippet.trim())] : [],
    });
  };

  for (const page of fetchedPages) {
    if (!page) continue;
    addSource(page.title, page.uri, page.snippet);
    const srcIdx = sources.find((s) => s.uri === page.uri)?.index ?? 1;
    fetchedPageDetails.push(`[Source ${srcIdx}]\n${page.detailedContext}`);
  }

  if (weatherResult) {
    addSource(weatherResult.title, weatherResult.uri, weatherResult.snippet);
  }

  if (mode === 'news') {
    for (const item of newsItems) {
      const snippetParts = [
        `${item.source} (${item.timeAgo})`,
        ...item.relatedHeadlines.slice(0, 1),
      ].filter(Boolean);
      addSource(item.title, item.url, snippetParts.join(' · '));
    }
  } else {
    if (ddgData?.Results) {
      for (const res of ddgData.Results.slice(0, 2)) {
        if (res.FirstURL && res.Text) {
          addSource(res.Text, res.FirstURL, ddgData.AbstractText || '');
        }
      }
    }
    if (ddgData?.AbstractURL && ddgData?.Heading && ddgData?.AbstractText) {
      addSource(
        `${ddgData.Heading} — ${ddgData.AbstractSource || 'Reference'}`,
        ddgData.AbstractURL,
        ddgData.AbstractText
      );
    }

    for (const page of wikiPages) {
      if (page.title && page.fullurl) {
        addSource(
          `${page.title} — Wikipedia`,
          page.fullurl,
          page.extract || ''
        );
      }
    }

    for (const repo of ghRepos) {
      if (repo.full_name && repo.html_url) {
        const stars =
          typeof repo.stargazers_count === 'number'
            ? `${repo.stargazers_count.toLocaleString()} stars`
            : '';
        const meta = [repo.language, stars].filter(Boolean).join(' · ');
        addSource(
          `${repo.full_name} — GitHub`,
          repo.html_url,
          [repo.description, meta].filter(Boolean).join(' — ')
        );
      }
    }

    for (const item of soItems) {
      if (item.title && item.link) {
        addSource(
          `${item.title} — Stack Overflow`,
          item.link,
          `Score ${item.score ?? 0} · ${item.answer_count ?? 0} answers`
        );
      }
    }

    for (const work of oaWorks) {
      const url = work.doi || work.id;
      if (work.title && url) {
        addSource(
          work.title,
          url,
          `Research publication (${work.publication_year ?? 'Recent'}) · ${work.cited_by_count ?? 0} citations`
        );
      }
    }

    for (const item of newsItems.slice(0, 4)) {
      const snippetParts = [
        `${item.source} (${item.timeAgo})`,
        ...item.relatedHeadlines.slice(0, 1),
      ].filter(Boolean);
      addSource(item.title, item.url, snippetParts.join(' · '));
    }

    for (const hit of hnHits) {
      const hitUrl = hit.url || hit.story_url;
      if (hit.title && hitUrl) {
        addSource(
          hit.title,
          hitUrl,
          hit.created_at ? `Web article · ${formatTimeAgo(hit.created_at)}` : ''
        );
      }
    }
  }

  const maxSources = mode === 'web' ? 16 : mode === 'deep' ? 14 : 10;
  const limitedSources = sources.slice(0, maxSources);
  const contextLines = limitedSources.map((src) => {
    const excerpt = src.snippets.length > 0 ? ` — ${src.snippets.join(' ')}` : '';
    return `[${src.index}] ${src.title} (${src.domain})${excerpt}`;
  });

  const contextPromptParts: string[] = [];
  if (fetchedPageDetails.length > 0) {
    contextPromptParts.push(
      `LIVE FETCHED WEBPAGE CONTENT (retrieved directly by VoloX right now):`,
      ...fetchedPageDetails,
      ``
    );
  }
  if (contextLines.length > 0) {
    contextPromptParts.push(
      `LIVE WEB RETRIEVAL RESULTS (retrieved right now for "${query}"):`,
      ...contextLines,
      ``
    );
  }
  if (contextPromptParts.length > 0) {
    contextPromptParts.push(
      `Use the live fetched webpage content and retrieved sources above to answer the user's request directly, accurately, and citing [1], [2], etc. NEVER claim you cannot access or inspect a URL when its live fetched content is provided above.`
    );
  }

  const contextPrompt = contextPromptParts.join('\n');

  const searchQueries = [
    query,
    ...(mode === 'news' ? [`${query} latest updates`] : []),
    ...(mode === 'deep' ? [`${query} analysis and key facts`] : []),
  ];

  return {
    sources: limitedSources,
    searchQueries,
    contextPrompt,
  };
}

export function buildLiveSourcesSynthesis(
  query: string,
  mode: SearchMode,
  sources: GroundedSource[]
): string {
  if (sources.length === 0) {
    return [
      `## Live Web Search: ${query}`,
      ``,
      `No matching live web pages or news entries were returned for this exact query. Try broader keywords, a full domain name, or a specific topic to explore live results.`,
    ].join('\n');
  }

  const heading =
    mode === 'news'
      ? `## Latest News for "${query}"`
      : mode === 'deep'
        ? `## Live Web Research: ${query}`
        : `## Live Results for "${query}"`;

  const lead = sources[0];
  const leadExcerpt =
    lead.snippets.length > 0
      ? lead.snippets[0]
      : `Live result retrieved from ${lead.domain}.`;

  const lines: string[] = [
    heading,
    ``,
    `${leadExcerpt} [${lead.index}]`,
    ``,
    `### Key Findings from Live Sources`,
  ];

  const highlightCount = mode === 'deep' ? 8 : 6;
  for (const src of sources.slice(0, highlightCount)) {
    const detail =
      src.snippets.length > 0
        ? src.snippets[0]
        : `Retrieved live from ${src.domain}`;
    lines.push(`- **${src.title}** (${src.domain}): ${detail} [${src.index}]`);
  }

  if (sources.length > highlightCount) {
    lines.push(
      ``,
      `Showing top ${highlightCount} highlights alongside all ${sources.length} live web sources in the results panel.`
    );
  }

  return lines.join('\n');
}

