import crypto from 'crypto';
import express from 'express';
import fs from 'fs';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

const ALLOWED_MYINSTANTS_HOSTS = new Set([
  'myinstants.com',
  'www.myinstants.com',
]);

function isAllowedMyInstantsUrl(rawUrl: string): URL | null {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return null;
    }
    const hostname = parsed.hostname.toLowerCase();
    // Block loopback, private, and link-local addresses
    if (
      hostname === 'localhost' ||
      hostname === '127.0.0.1' ||
      hostname === '0.0.0.0' ||
      hostname === '::1' ||
      hostname.startsWith('10.') ||
      hostname.startsWith('192.168.') ||
      hostname.startsWith('169.254.') ||
      /^172\.(1[6-9]|2\d|3[0-1])\./.test(hostname)
    ) {
      return null;
    }
    if (
      ALLOWED_MYINSTANTS_HOSTS.has(hostname) ||
      hostname.endsWith('.myinstants.com')
    ) {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

interface MyInstantsResult {
  id: string;
  title: string;
  pageUrl: string;
  mp3Url: string;
  color: string;
}

const OFFLINE_STARTER_CATALOG: MyInstantsResult[] = [
  {
    id: 'starter-vine-boom',
    title: 'Vine Boom',
    pageUrl: 'https://www.myinstants.com/en/instant/vine-boom-sound-70972/',
    mp3Url: 'https://www.myinstants.com/media/sounds/vine-boom.mp3',
    color: '#DC2626',
  },
  {
    id: 'starter-bruh',
    title: 'Bruh Sound Effect',
    pageUrl: 'https://www.myinstants.com/en/instant/bruh/',
    mp3Url: 'https://www.myinstants.com/media/sounds/movie_1.mp3',
    color: '#2563EB',
  },
  {
    id: 'starter-emotional-damage',
    title: 'Emotional Damage',
    pageUrl: 'https://www.myinstants.com/en/instant/emotional-damage-95663/',
    mp3Url: 'https://www.myinstants.com/media/sounds/emotional-damage-meme.mp3',
    color: '#EAB308',
  },
  {
    id: 'starter-airhorn',
    title: 'MLG Airhorn',
    pageUrl: 'https://www.myinstants.com/en/instant/mlg-airhorn/',
    mp3Url: 'https://www.myinstants.com/media/sounds/airhorn.mp3',
    color: '#16A34A',
  },
  {
    id: 'starter-tada',
    title: 'Ta Da Fanfare',
    pageUrl: 'https://www.myinstants.com/en/instant/ta-da/',
    mp3Url: 'https://www.myinstants.com/media/sounds/ta-da_yrvBrlS.mp3',
    color: '#F59E0B',
  },
  {
    id: 'starter-bonk',
    title: 'Bonk Sound',
    pageUrl: 'https://www.myinstants.com/en/instant/bonk-meme-97753/',
    mp3Url: 'https://www.myinstants.com/media/sounds/bonk_7zCVDtL.mp3',
    color: '#EF4444',
  },
  {
    id: 'starter-oof',
    title: 'Classic Oof',
    pageUrl: 'https://www.myinstants.com/en/instant/oof/',
    mp3Url: 'https://www.myinstants.com/media/sounds/roblox-death-sound_1.mp3',
    color: '#0EA5E9',
  },
  {
    id: 'starter-victory',
    title: 'Victory Horn',
    pageUrl: 'https://www.myinstants.com/en/instant/victory/',
    mp3Url: 'https://www.myinstants.com/media/sounds/victoryff.mp3',
    color: '#10B981',
  },
  {
    id: 'starter-yeet',
    title: 'Yeet!',
    pageUrl: 'https://www.myinstants.com/en/instant/yeet/',
    mp3Url: 'https://www.myinstants.com/media/sounds/yeet_1.mp3',
    color: '#8B5CF6',
  },
  {
    id: 'starter-sad-violin',
    title: 'Sad Violin',
    pageUrl: 'https://www.myinstants.com/en/instant/sad-violin/',
    mp3Url: 'https://www.myinstants.com/media/sounds/tf_nemesis.mp3',
    color: '#6366F1',
  },
  {
    id: 'starter-rimshot',
    title: 'Ba Dum Tss',
    pageUrl: 'https://www.myinstants.com/en/instant/ba-dum-tss/',
    mp3Url: 'https://www.myinstants.com/media/sounds/badumtss.mp3',
    color: '#14B8A6',
  },
  {
    id: 'starter-faaah',
    title: 'Dramatic Boom',
    pageUrl: 'https://www.myinstants.com/en/instant/dramatic-chipmunk/',
    mp3Url: 'https://www.myinstants.com/media/sounds/dramatic.swf.mp3',
    color: '#F97316',
  },
];

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .trim();
}

function parseMyInstantsSearchHtml(html: string): MyInstantsResult[] {
  const results: MyInstantsResult[] = [];
  const seen = new Set<string>();

  // Match instant cards from MyInstants HTML: play('/media/sounds/...mp3', ...) + link title
  const cardRegex =
    /<div class="instant"[^>]*>[\s\S]*?onclick="play\('([^']+\.(?:mp3|wav|ogg))'[\s\S]*?<a[^>]*href="([^"]+)"[^>]*class="instant-link[^"]*"[^>]*>([\s\S]*?)<\/a>/gi;

  let match: RegExpExecArray | null;
  while ((match = cardRegex.exec(html)) !== null && results.length < 24) {
    const rawSoundPath = match[1];
    const rawPagePath = match[2];
    const rawTitle = decodeHtmlEntities(match[3].replace(/<[^>]+>/g, ''));

    const mp3Url = rawSoundPath.startsWith('http')
      ? rawSoundPath
      : `https://www.myinstants.com${rawSoundPath.startsWith('/') ? '' : '/'}${rawSoundPath}`;
    const pageUrl = rawPagePath.startsWith('http')
      ? rawPagePath
      : `https://www.myinstants.com${rawPagePath.startsWith('/') ? '' : '/'}${rawPagePath}`;

    if (!seen.has(mp3Url) && isAllowedMyInstantsUrl(mp3Url)) {
      seen.add(mp3Url);
      const id = `mi-${crypto.createHash('sha256').update(mp3Url).digest('base64url').slice(0, 16)}`;
      results.push({
        id,
        title: rawTitle || 'Sound Effect',
        pageUrl,
        mp3Url,
        color: '#2563EB',
      });
    }
  }

  return results;
}

async function fetchWithTimeout(url: string, timeoutMs = 7000): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, {
      signal: controller.signal,
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Mobile Safari/537.36',
        Accept: 'text/html,application/xhtml+xml,audio/*;q=0.9,*/*;q=0.8',
      },
    });
  } finally {
    clearTimeout(timer);
  }
}

async function createServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  // Search MyInstants live with curated offline-compatible fallback if unreachable
  app.get('/api/myinstants/search', async (req, res) => {
    const q = typeof req.query.q === 'string' ? req.query.q.trim().slice(0, 80) : '';
    if (!q) {
      res.json({ results: OFFLINE_STARTER_CATALOG, source: 'catalog' });
      return;
    }

    try {
      const searchUrl = `https://www.myinstants.com/en/search/?name=${encodeURIComponent(q)}`;
      const upstream = await fetchWithTimeout(searchUrl, 6500);
      if (upstream.ok) {
        const html = await upstream.text();
        const parsed = parseMyInstantsSearchHtml(html);
        if (parsed.length > 0) {
          res.json({ results: parsed, source: 'live' });
          return;
        }
      }
    } catch {
      // Fallback to filtered catalog when network is offline or blocked
    }

    const lower = q.toLowerCase();
    const filtered = OFFLINE_STARTER_CATALOG.filter((item) =>
      item.title.toLowerCase().includes(lower)
    );
    res.json({
      results: filtered.length > 0 ? filtered : OFFLINE_STARTER_CATALOG.slice(0, 6),
      source: 'catalog-fallback',
    });
  });

  // Resolve a MyInstants page URL or direct MP3 URL to a downloadable MP3 URL + title
  app.get('/api/myinstants/resolve', async (req, res) => {
    const rawUrl = typeof req.query.url === 'string' ? req.query.url.trim() : '';
    const parsedUrl = isAllowedMyInstantsUrl(rawUrl);
    if (!parsedUrl) {
      res.status(400).json({
        error: 'Only valid https://www.myinstants.com URLs are allowed.',
      });
      return;
    }

    if (/\.(mp3|wav|ogg)(\?.*)?$/i.test(parsedUrl.pathname)) {
      const slug = path.basename(parsedUrl.pathname).replace(/\.(mp3|wav|ogg)$/i, '');
      const title = slug.replace(/[-_]+/g, ' ').trim() || 'Imported Sound';
      res.json({
        id: `mi-${crypto.createHash('sha256').update(parsedUrl.toString()).digest('base64url').slice(0, 16)}`,
        title,
        pageUrl: parsedUrl.toString(),
        mp3Url: parsedUrl.toString(),
      });
      return;
    }

    try {
      const upstream = await fetchWithTimeout(parsedUrl.toString(), 6500);
      if (!upstream.ok) {
        res.status(502).json({ error: `MyInstants returned HTTP ${upstream.status}` });
        return;
      }
      const html = await upstream.text();
      const soundMatch =
        html.match(/\/media\/sounds\/[^"'\s)]+\.(?:mp3|wav|ogg)/i) ||
        html.match(/property="og:audio"\s+content="([^"]+)"/i);

      if (!soundMatch) {
        res.status(404).json({ error: 'Could not locate an audio file on that MyInstants page.' });
        return;
      }

      const rawAudioPath = soundMatch[1] || soundMatch[0];
      const mp3Url = rawAudioPath.startsWith('http')
        ? rawAudioPath
        : `https://www.myinstants.com${rawAudioPath.startsWith('/') ? '' : '/'}${rawAudioPath}`;

      if (!isAllowedMyInstantsUrl(mp3Url)) {
        res.status(400).json({ error: 'Resolved audio URL is outside the allowed host.' });
        return;
      }

      const titleMatch =
        html.match(/<h1[^>]*id="instant-page-title"[^>]*>([\s\S]*?)<\/h1>/i) ||
        html.match(/<title>([\s\S]*?)<\/title>/i);
      const title = titleMatch
        ? decodeHtmlEntities(titleMatch[1].replace(/<[^>]+>/g, '').replace(/\s*-\s*MyInstants.*$/i, ''))
        : 'MyInstants Effect';

      res.json({
        id: `mi-${crypto.createHash('sha256').update(mp3Url).digest('base64url').slice(0, 16)}`,
        title: title || 'MyInstants Effect',
        pageUrl: parsedUrl.toString(),
        mp3Url,
      });
    } catch {
      res.status(504).json({
        error: 'Network timeout contacting MyInstants. Try uploading a local .mp3/.wav/.ogg file instead.',
      });
    }
  });

  // CORS-safe audio download proxy for browser cache-once storage
  app.get('/api/myinstants/audio', async (req, res) => {
    const rawUrl = typeof req.query.url === 'string' ? req.query.url.trim() : '';
    const parsedUrl = isAllowedMyInstantsUrl(rawUrl);
    if (!parsedUrl) {
      res.status(400).json({ error: 'Invalid or disallowed audio URL.' });
      return;
    }

    try {
      const upstream = await fetchWithTimeout(parsedUrl.toString(), 9000);
      if (!upstream.ok) {
        res.status(502).json({ error: `Upstream audio fetch failed (${upstream.status}).` });
        return;
      }

      const contentLength = Number(upstream.headers.get('content-length') || 0);
      if (contentLength > 10 * 1024 * 1024) {
        res.status(413).json({ error: 'Audio file exceeds 10 MB limit.' });
        return;
      }

      const arrayBuffer = await upstream.arrayBuffer();
      if (arrayBuffer.byteLength > 10 * 1024 * 1024) {
        res.status(413).json({ error: 'Audio file exceeds 10 MB limit.' });
        return;
      }

      const contentType = upstream.headers.get('content-type') || 'audio/mpeg';
      res.setHeader('Content-Type', contentType.startsWith('audio/') ? contentType : 'audio/mpeg');
      res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
      res.send(Buffer.from(arrayBuffer));
    } catch {
      res.status(504).json({
        error: 'Unable to fetch remote audio. You can upload a local MP3/WAV/OGG file as fallback.',
      });
    }
  });

  const httpServer = http.createServer(app);

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: process.env.DISABLE_HMR === 'true' ? false : { server: httpServer },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Ludo Soundboard Arena running on http://localhost:${PORT}`);
  });
}

createServer().catch((err) => {
  console.error('Server boot error:', err);
  process.exit(1);
});
