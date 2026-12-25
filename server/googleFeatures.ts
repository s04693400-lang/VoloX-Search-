import type {
  GroundedSource,
  ImageSearchResult,
  InstantWidgetData,
  VideoSearchResult,
} from '../src/types/search.ts';

async function fetchJsonWithTimeout<T>(
  url: string,
  timeoutMs = 4500
): Promise<T | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        'User-Agent': 'VoloX-Search/1.0',
        Accept: 'application/json',
      },
    });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export async function fetchSearchSuggestions(rawQuery: string): Promise<string[]> {
  const q = rawQuery.trim();
  if (!q || q.length > 120) return [];

  const encoded = encodeURIComponent(q);
  const [ddg, wiki] = await Promise.all([
    fetchJsonWithTimeout<unknown>(
      `https://duckduckgo.com/ac/?q=${encoded}&type=list`,
      2500
    ),
    fetchJsonWithTimeout<unknown>(
      `https://en.wikipedia.org/w/api.php?action=opensearch&search=${encoded}&limit=6&format=json`,
      2500
    ),
  ]);

  const seen = new Set<string>();
  const suggestions: string[] = [];

  const push = (item: unknown) => {
    if (typeof item !== 'string') return;
    const clean = item.trim();
    if (!clean) return;
    const key = clean.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      suggestions.push(clean);
    }
  };

  if (Array.isArray(ddg) && Array.isArray(ddg[1])) {
    for (const s of ddg[1]) push(s);
  }

  if (Array.isArray(wiki) && Array.isArray(wiki[1])) {
    for (const s of wiki[1]) push(s);
  }

  return suggestions.slice(0, 8);
}

interface CommonsPage {
  pageid?: number;
  title?: string;
  imageinfo?: Array<{
    url?: string;
    thumburl?: string;
    descriptionurl?: string;
    width?: number;
    height?: number;
    mime?: string;
  }>;
}

interface WikiImagePage {
  pageid?: number;
  title?: string;
  fullurl?: string;
  thumbnail?: {
    source?: string;
    width?: number;
    height?: number;
  };
  original?: {
    source?: string;
  };
}

export async function fetchImageResults(
  query: string,
  limit = 20
): Promise<ImageSearchResult[]> {
  const encoded = encodeURIComponent(query.trim());
  const [commonsData, wikiData] = await Promise.all([
    fetchJsonWithTimeout<{ query?: { pages?: Record<string, CommonsPage> } }>(
      `https://commons.wikimedia.org/w/api.php?action=query&generator=search&gsrsearch=${encoded}&gsrnamespace=6&gsrlimit=24&prop=imageinfo&iiprop=url|size|mime&iiurlwidth=640&format=json`,
      5000
    ),
    fetchJsonWithTimeout<{ query?: { pages?: Record<string, WikiImagePage> } }>(
      `https://en.wikipedia.org/w/api.php?action=query&generator=search&gsrsearch=${encoded}&gsrlimit=12&prop=pageimages|info&inprop=url&piprop=thumbnail|original&pithumbsize=640&format=json`,
      4500
    ),
  ]);

  const results: ImageSearchResult[] = [];
  const seenUrls = new Set<string>();

  for (const page of Object.values(commonsData?.query?.pages || {})) {
    const info = page.imageinfo?.[0];
    const mime = info?.mime || '';
    if (
      !info?.url ||
      !mime.startsWith('image/') ||
      mime === 'image/tiff' ||
      mime === 'image/x-xcf'
    ) {
      continue;
    }
    const thumbUrl = info.thumburl || info.url;
    if (seenUrls.has(thumbUrl)) continue;
    seenUrls.add(thumbUrl);

    const cleanTitle = (page.title || 'Image')
      .replace(/^File:/i, '')
      .replace(/\.[a-z0-9]+$/i, '')
      .replace(/_/g, ' ');

    results.push({
      id: `commons-${page.pageid || results.length}`,
      title: cleanTitle,
      imageUrl: info.url,
      thumbUrl,
      sourceUrl: info.descriptionurl || info.url,
      domain: 'commons.wikimedia.org',
      width: info.width,
      height: info.height,
    });
    if (results.length >= limit) break;
  }

  if (results.length < limit) {
    for (const page of Object.values(wikiData?.query?.pages || {})) {
      const thumb = page.thumbnail?.source;
      const orig = page.original?.source || thumb;
      if (!thumb || !orig || seenUrls.has(thumb)) continue;
      seenUrls.add(thumb);
      results.push({
        id: `wiki-${page.pageid || results.length}`,
        title: page.title || query,
        imageUrl: orig,
        thumbUrl: thumb,
        sourceUrl: page.fullurl || orig,
        domain: 'en.wikipedia.org',
        width: page.thumbnail?.width,
        height: page.thumbnail?.height,
      });
      if (results.length >= limit) break;
    }
  }

  return results;
}

interface DailymotionItem {
  id?: string;
  title?: string;
  thumbnail_360_url?: string;
  duration?: number;
  url?: string;
  'owner.screenname'?: string;
}

export async function fetchVideoResults(
  query: string,
  limit = 12
): Promise<VideoSearchResult[]> {
  const encoded = encodeURIComponent(query.trim());
  const data = await fetchJsonWithTimeout<{ list?: DailymotionItem[] }>(
    `https://api.dailymotion.com/videos?search=${encoded}&limit=${limit}&fields=id,title,thumbnail_360_url,duration,owner.screenname,url`,
    5000
  );

  const videos: VideoSearchResult[] = [];
  for (const item of data?.list || []) {
    if (!item.id || !item.title || !item.thumbnail_360_url) continue;
    videos.push({
      id: item.id,
      title: item.title,
      thumbnailUrl: item.thumbnail_360_url,
      embedUrl: `https://www.dailymotion.com/embed/video/${encodeURIComponent(
        item.id
      )}?autoplay=1`,
      sourceUrl:
        item.url || `https://www.dailymotion.com/video/${encodeURIComponent(item.id)}`,
      channel: item['owner.screenname'] || 'Dailymotion',
      durationSec: typeof item.duration === 'number' ? item.duration : undefined,
    });
  }
  return videos;
}

// Safe recursive-descent arithmetic evaluator (no eval / Function)
function evaluateSafeMath(raw: string): number | null {
  const pctMatch = raw.match(
    /^\s*(\d+(?:\.\d+)?)\s*%\s+of\s+(\d+(?:\.\d+)?)\s*$/i
  );
  if (pctMatch) {
    return (Number(pctMatch[1]) / 100) * Number(pctMatch[2]);
  }

  const normalized = raw
    .replace(/×/g, '*')
    .replace(/÷/g, '/')
    .replace(/−/g, '-')
    .replace(/,/g, '')
    .trim();

  if (!/^[0-9+\-*/().%\s^a-zA-Z]+$/.test(normalized)) return null;
  if (!/[+\-*/%^()]|sqrt\(/i.test(normalized)) return null;

  let pos = 0;
  const src = normalized.replace(/\s+/g, '');

  const parseExpr = (): number => {
    let val = parseTerm();
    while (pos < src.length && (src[pos] === '+' || src[pos] === '-')) {
      const op = src[pos++];
      const right = parseTerm();
      val = op === '+' ? val + right : val - right;
    }
    return val;
  };

  const parseTerm = (): number => {
    let val = parsePower();
    while (
      pos < src.length &&
      (src[pos] === '*' || src[pos] === '/' || src[pos] === '%')
    ) {
      const op = src[pos++];
      const right = parsePower();
      if (op === '*') val *= right;
      else if (op === '/') {
        if (right === 0) throw new Error('Division by zero');
        val /= right;
      } else {
        if (right === 0) throw new Error('Modulo by zero');
        val %= right;
      }
    }
    return val;
  };

  const parsePower = (): number => {
    const base = parseUnary();
    if (pos < src.length && src[pos] === '^') {
      pos++;
      return Math.pow(base, parsePower());
    }
    return base;
  };

  const parseUnary = (): number => {
    if (src[pos] === '-') {
      pos++;
      return -parseUnary();
    }
    if (src[pos] === '+') {
      pos++;
      return parseUnary();
    }
    return parsePrimary();
  };

  const parsePrimary = (): number => {
    if (src.slice(pos, pos + 5).toLowerCase() === 'sqrt(') {
      pos += 5;
      const inner = parseExpr();
      if (src[pos] !== ')') throw new Error('Expected )');
      pos++;
      if (inner < 0) throw new Error('Negative sqrt');
      return Math.sqrt(inner);
    }
    if (src[pos] === '(') {
      pos++;
      const inner = parseExpr();
      if (src[pos] !== ')') throw new Error('Expected )');
      pos++;
      return inner;
    }
    const numMatch = src.slice(pos).match(/^\d+(?:\.\d+)?/);
    if (!numMatch) throw new Error('Invalid token');
    pos += numMatch[0].length;
    return Number(numMatch[0]);
  };

  try {
    const res = parseExpr();
    if (pos !== src.length || !Number.isFinite(res)) return null;
    return res;
  } catch {
    return null;
  }
}

const UNIT_ALIASES: Record<string, { group: string; factor: number; label: string }> = {
  km: { group: 'length', factor: 1000, label: 'km' },
  kilometer: { group: 'length', factor: 1000, label: 'km' },
  kilometers: { group: 'length', factor: 1000, label: 'km' },
  m: { group: 'length', factor: 1, label: 'm' },
  meter: { group: 'length', factor: 1, label: 'm' },
  meters: { group: 'length', factor: 1, label: 'm' },
  cm: { group: 'length', factor: 0.01, label: 'cm' },
  mm: { group: 'length', factor: 0.001, label: 'mm' },
  mi: { group: 'length', factor: 1609.344, label: 'mi' },
  mile: { group: 'length', factor: 1609.344, label: 'mi' },
  miles: { group: 'length', factor: 1609.344, label: 'mi' },
  ft: { group: 'length', factor: 0.3048, label: 'ft' },
  foot: { group: 'length', factor: 0.3048, label: 'ft' },
  feet: { group: 'length', factor: 0.3048, label: 'ft' },
  in: { group: 'length', factor: 0.0254, label: 'in' },
  inch: { group: 'length', factor: 0.0254, label: 'in' },
  inches: { group: 'length', factor: 0.0254, label: 'in' },
  kg: { group: 'mass', factor: 1000, label: 'kg' },
  kilogram: { group: 'mass', factor: 1000, label: 'kg' },
  kilograms: { group: 'mass', factor: 1000, label: 'kg' },
  g: { group: 'mass', factor: 1, label: 'g' },
  gram: { group: 'mass', factor: 1, label: 'g' },
  grams: { group: 'mass', factor: 1, label: 'g' },
  lb: { group: 'mass', factor: 453.59237, label: 'lb' },
  lbs: { group: 'mass', factor: 453.59237, label: 'lb' },
  pound: { group: 'mass', factor: 453.59237, label: 'lb' },
  pounds: { group: 'mass', factor: 453.59237, label: 'lb' },
  oz: { group: 'mass', factor: 28.349523125, label: 'oz' },
  l: { group: 'volume', factor: 1, label: 'L' },
  liter: { group: 'volume', factor: 1, label: 'L' },
  liters: { group: 'volume', factor: 1, label: 'L' },
  ml: { group: 'volume', factor: 0.001, label: 'mL' },
  gal: { group: 'volume', factor: 3.785411784, label: 'gal' },
  gallon: { group: 'volume', factor: 3.785411784, label: 'gal' },
  gallons: { group: 'volume', factor: 3.785411784, label: 'gal' },
  mb: { group: 'data', factor: 1, label: 'MB' },
  gb: { group: 'data', factor: 1024, label: 'GB' },
  tb: { group: 'data', factor: 1024 * 1024, label: 'TB' },
};

const TEMP_UNITS = new Set(['c', 'celsius', 'f', 'fahrenheit', 'k', 'kelvin']);
const CURRENCY_CODES = new Set([
  'USD', 'EUR', 'GBP', 'INR', 'JPY', 'CAD', 'AUD', 'CHF', 'CNY', 'SGD',
  'NZD', 'HKD', 'SEK', 'NOK', 'DKK', 'KRW', 'MXN', 'BRL', 'ZAR', 'TRY',
  'PLN', 'THB', 'MYR', 'IDR', 'PHP', 'CZK', 'HUF', 'ILS',
]);

function convertTemperature(value: number, fromRaw: string, toRaw: string): { toValue: number; fromLabel: string; toLabel: string } | null {
  const norm = (u: string) => {
    const l = u.toLowerCase();
    if (l === 'c' || l === 'celsius') return '°C';
    if (l === 'f' || l === 'fahrenheit') return '°F';
    if (l === 'k' || l === 'kelvin') return 'K';
    return '';
  };
  const from = norm(fromRaw);
  const to = norm(toRaw);
  if (!from || !to || from === to) return null;

  let celsius = value;
  if (from === '°F') celsius = (value - 32) * (5 / 9);
  if (from === 'K') celsius = value - 273.15;

  let out = celsius;
  if (to === '°F') out = celsius * (9 / 5) + 32;
  if (to === 'K') out = celsius + 273.15;

  return {
    toValue: Number(out.toFixed(2)),
    fromLabel: from,
    toLabel: to,
  };
}

export async function resolveInstantWidget(
  rawQuery: string
): Promise<InstantWidgetData | null> {
  const query = rawQuery.trim();
  if (!query) return null;

  // 1. Calculator
  const calcResult = evaluateSafeMath(query);
  if (calcResult !== null) {
    const formatted = Number.isInteger(calcResult)
      ? calcResult.toLocaleString('en-US')
      : Number(calcResult.toFixed(8)).toString();
    return {
      type: 'calculator',
      expression: query,
      result: formatted,
    };
  }

  // 2. Unit & Currency Conversion
  const convMatch = query.match(
    /^\s*(\d+(?:\.\d+)?)\s*([a-zA-Z]+)\s+(?:to|in|into)\s+([a-zA-Z]+)\s*\??\s*$/i
  );
  if (convMatch) {
    const val = Number(convMatch[1]);
    const fromRaw = convMatch[2];
    const toRaw = convMatch[3];
    if (Number.isFinite(val)) {
      if (
        TEMP_UNITS.has(fromRaw.toLowerCase()) &&
        TEMP_UNITS.has(toRaw.toLowerCase())
      ) {
        const temp = convertTemperature(val, fromRaw, toRaw);
        if (temp) {
          return {
            type: 'converter',
            category: 'unit',
            fromValue: val,
            fromUnit: temp.fromLabel,
            toValue: temp.toValue,
            toUnit: temp.toLabel,
          };
        }
      }

      const uFrom = UNIT_ALIASES[fromRaw.toLowerCase()];
      const uTo = UNIT_ALIASES[toRaw.toLowerCase()];
      if (uFrom && uTo && uFrom.group === uTo.group) {
        const converted = (val * uFrom.factor) / uTo.factor;
        return {
          type: 'converter',
          category: 'unit',
          fromValue: val,
          fromUnit: uFrom.label,
          toValue: Number(converted.toFixed(4)),
          toUnit: uTo.label,
        };
      }

      const cFrom = fromRaw.toUpperCase();
      const cTo = toRaw.toUpperCase();
      if (CURRENCY_CODES.has(cFrom) && CURRENCY_CODES.has(cTo) && cFrom !== cTo) {
        const fx = await fetchJsonWithTimeout<{
          date?: string;
          rates?: Record<string, number>;
        }>(
          `https://api.frankfurter.app/latest?amount=${val}&from=${cFrom}&to=${cTo}`,
          3500
        );
        const rateVal = fx?.rates?.[cTo];
        if (typeof rateVal === 'number') {
          return {
            type: 'converter',
            category: 'currency',
            fromValue: val,
            fromUnit: cFrom,
            toValue: Number(rateVal.toFixed(2)),
            toUnit: cTo,
            rateNote: fx?.date ? `Reference rate (${fx.date})` : 'Live FX rate',
          };
        }
      }
    }
  }

  // 3. Dictionary Lookup
  const dictMatch =
    query.match(/^(?:define|definition\s+of|meaning\s+of)\s+([a-zA-Z-]{2,32})\??$/i) ||
    query.match(/^([a-zA-Z-]{2,32})\s+(?:definition|meaning)\??$/i);
  if (dictMatch?.[1]) {
    const word = dictMatch[1].toLowerCase();
    const entries = await fetchJsonWithTimeout<
      Array<{
        word?: string;
        phonetic?: string;
        phonetics?: Array<{ text?: string; audio?: string }>;
        meanings?: Array<{
          partOfSpeech?: string;
          definitions?: Array<{ definition?: string }>;
          synonyms?: string[];
        }>;
      }>
    >(`https://api.dictionaryapi.dev/api/v2/entries/en/${encodeURIComponent(word)}`, 3500);

    const first = entries?.[0];
    if (first?.word && Array.isArray(first.meanings)) {
      const audioUrl = first.phonetics?.find((p) => p.audio && p.audio.startsWith('http'))?.audio;
      const phonetic =
        first.phonetic || first.phonetics?.find((p) => p.text)?.text;
      const meanings = first.meanings
        .slice(0, 3)
        .map((m) => ({
          partOfSpeech: m.partOfSpeech || 'noun',
          definitions: (m.definitions || [])
            .map((d) => d.definition || '')
            .filter(Boolean)
            .slice(0, 2),
          synonyms: (m.synonyms || []).slice(0, 4),
        }))
        .filter((m) => m.definitions.length > 0);

      if (meanings.length > 0) {
        return {
          type: 'dictionary',
          word: first.word,
          phonetic,
          audioUrl,
          meanings,
        };
      }
    }
  }

  // 4. Live Weather Widget
  const wxMatch =
    query.match(/weather\s+(?:in|for|at)\s+([a-zA-Z\s,.-]{2,40})/i) ||
    query.match(/^([a-zA-Z\s.-]{2,30})\s+weather\??$/i);
  if (wxMatch?.[1]) {
    const city = wxMatch[1].replace(/[?!.]+$/, '').trim();
    const geo = await fetchJsonWithTimeout<{
      results?: Array<{
        name: string;
        country?: string;
        latitude: number;
        longitude: number;
      }>;
    }>(
      `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(
        city
      )}&count=1`,
      3000
    );
    const loc = geo?.results?.[0];
    if (loc) {
      const wx = await fetchJsonWithTimeout<{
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
      }>(
        `https://api.open-meteo.com/v1/forecast?latitude=${loc.latitude}&longitude=${loc.longitude}&current=temperature_2m,relative_humidity_2m,apparent_temperature,wind_speed_10m&daily=temperature_2m_max,temperature_2m_min&timezone=auto`,
        3000
      );
      if (wx?.current && typeof wx.current.temperature_2m === 'number') {
        return {
          type: 'weather',
          location: [loc.name, loc.country].filter(Boolean).join(', '),
          tempC: Math.round(wx.current.temperature_2m),
          feelsLikeC: Math.round(
            wx.current.apparent_temperature ?? wx.current.temperature_2m
          ),
          humidity: Math.round(wx.current.relative_humidity_2m ?? 0),
          windKmh: Math.round(wx.current.wind_speed_10m ?? 0),
          highC:
            typeof wx.daily?.temperature_2m_max?.[0] === 'number'
              ? Math.round(wx.daily.temperature_2m_max[0])
              : undefined,
          lowC:
            typeof wx.daily?.temperature_2m_min?.[0] === 'number'
              ? Math.round(wx.daily.temperature_2m_min[0])
              : undefined,
        };
      }
    }
  }

  return null;
}

export function buildPeopleAlsoAsk(
  query: string,
  sources: GroundedSource[]
): string[] {
  const clean = query.replace(/[?!.]+$/, '').trim();
  if (!clean || clean.length < 3 || /^https?:\/\//i.test(clean)) return [];

  const questions = [
    `What are the latest updates on ${clean}?`,
    `How does ${clean} work in practice?`,
    `What are the key benefits and limitations of ${clean}?`,
  ];

  if (sources.length > 0 && sources[0].title) {
    const firstTopic = sources[0].title.split(/[—|-]/)[0].trim();
    if (firstTopic && firstTopic.length > 3 && firstTopic.length < 70) {
      questions.push(`Why is ${firstTopic} important right now?`);
    }
  } else {
    questions.push(`What should beginners know about ${clean}?`);
  }

  return Array.from(new Set(questions)).slice(0, 4);
}
