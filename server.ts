import crypto from 'node:crypto';
import dns from 'node:dns';
import fs from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import { Readable } from 'node:stream';
import type { ReadableStream as NodeReadableStream } from 'node:stream/web';
import dotenv from 'dotenv';
import express from 'express';
import type { Request, Response } from 'express';
import {
  handleGetMpesaConfig,
  handleMpesaCallback,
  handleStkPush,
  handleStkStatus,
} from './server/mpesa.ts';

dotenv.config();

interface FirebaseAppletConfig {
  projectId: string;
  apiKey: string;
  firestoreDatabaseId: string;
}

const ROOT_DIR = process.cwd();
const UPLOADS_DIR = path.resolve(ROOT_DIR, 'uploads');
const DIST_DIR = path.resolve(ROOT_DIR, 'dist');
const BOOTSTRAP_ADMIN_EMAIL = 'actionmwangi@gmail.com';
const MAX_VIDEO_BYTES = 150 * 1024 * 1024; // 150 MB
const MAX_IMAGE_BYTES = 15 * 1024 * 1024; // 15 MB
const MAX_PROXY_VIDEO_BYTES = 200 * 1024 * 1024; // 200 MB
const MAX_PROXY_IMAGE_BYTES = 25 * 1024 * 1024; // 25 MB
const DEFAULT_OG_IMAGE_PATH = '/assets/aistudio/IMG_20261220_140330_4_d01894ba.jpg';

fs.mkdirSync(UPLOADS_DIR, { recursive: true });

function loadFirebaseConfig(): FirebaseAppletConfig {
  const raw = fs.readFileSync(path.resolve(ROOT_DIR, 'firebase-applet-config.json'), 'utf8');
  return JSON.parse(raw) as FirebaseAppletConfig;
}

const MIME_TO_EXT: Record<string, string> = {
  'video/mp4': 'mp4',
  'video/webm': 'webm',
  'video/quicktime': 'mov',
  'video/x-m4v': 'm4v',
  'video/ogg': 'ogv',
  'image/jpeg': 'jpg',
  'image/jpg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/gif': 'gif',
};

const EXT_TO_MIME: Record<string, string> = {
  mp4: 'video/mp4',
  webm: 'video/webm',
  mov: 'video/quicktime',
};

const IMAGE_MIME_TO_EXT: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/jpg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/gif': 'gif',
};

const IMAGE_EXT_TO_MIME: Record<string, string> = {
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  gif: 'image/gif',
};

function sanitizeDownloadFilename(rawName: unknown, ext: string, fallback = 'fgck-shiloh-media'): string {
  const safeExt = ext.replace(/[^a-z0-9]/gi, '').toLowerCase() || 'bin';
  const base = String(rawName || '')
    .trim()
    .replace(/\.[^/.]+$/, '')
    .replace(/[^a-zA-Z0-9\s-_]/g, '')
    .trim()
    .replace(/\s+/g, '-')
    .slice(0, 80);
  return `${base || fallback}.${safeExt}`;
}

function isPrivateOrReservedIp(ip: string): boolean {
  const normalized = ip.toLowerCase().trim();
  if (normalized.startsWith('::ffff:')) {
    return isPrivateOrReservedIp(normalized.slice('::ffff:'.length));
  }
  const version = net.isIP(normalized);
  if (version === 4) {
    const parts = normalized.split('.').map(Number);
    if (parts.length !== 4 || parts.some((n) => Number.isNaN(n))) return true;
    const [a, b] = parts;
    if (a === 0 || a === 10 || a === 127) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true;
    if (a >= 224) return true;
    return false;
  }
  if (version === 6) {
    if (normalized === '::' || normalized === '::1') return true;
    if (normalized.startsWith('fc') || normalized.startsWith('fd')) return true;
    if (normalized.startsWith('fe8') || normalized.startsWith('fe9') || normalized.startsWith('fea') || normalized.startsWith('feb')) {
      return true;
    }
    return false;
  }
  return true;
}

async function validateExternalMediaUrl(rawUrl: string): Promise<URL> {
  const parsed = new URL(rawUrl);
  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    throw new Error('Only HTTP and HTTPS media URLs are supported.');
  }
  const hostname = parsed.hostname.toLowerCase();
  if (
    !hostname ||
    hostname === 'localhost' ||
    hostname.endsWith('.localhost') ||
    hostname.endsWith('.local') ||
    hostname.endsWith('.internal')
  ) {
    throw new Error('Host is not allowed.');
  }

  const literalIp = net.isIP(hostname.replace(/^\[|\]$/g, ''));
  if (literalIp !== 0) {
    if (isPrivateOrReservedIp(hostname.replace(/^\[|\]$/g, ''))) {
      throw new Error('Private IP addresses are not allowed.');
    }
    return parsed;
  }

  const records = await dns.promises.lookup(hostname, { all: true, verbatim: true });
  if (!records.length || records.some((r) => isPrivateOrReservedIp(r.address))) {
    throw new Error('Resolved destination is not a public host.');
  }
  return parsed;
}

function escapeHtmlAttr(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function injectAbsoluteSocialMeta(html: string, req: Request): string {
  const configuredAppUrl = (process.env.APP_URL || '').trim().replace(/\/+$/, '');
  const protocol = String(req.headers['x-forwarded-proto'] || req.protocol || 'https').split(',')[0].trim();
  const host = String(req.headers['x-forwarded-host'] || req.get('host') || '').split(',')[0].trim();
  const origin = configuredAppUrl || (host ? `${protocol}://${host}` : '');
  if (!origin) return html;

  const absoluteImage = `${origin}${DEFAULT_OG_IMAGE_PATH}`;
  const absoluteLogo = `${origin}/assets/aistudio/file_000000005064820c8496adc219855bc5_8e32179a.png`;
  const canonicalUrl = `${origin}${req.path || '/'}`;
  const safeImage = escapeHtmlAttr(absoluteImage);
  const safeLogo = escapeHtmlAttr(absoluteLogo);
  const safeUrl = escapeHtmlAttr(canonicalUrl);

  let updated = html
    .replace(/content="\/assets\/aistudio\/IMG_20261220_140330_4_d01894ba\.jpg"/g, `content="${safeImage}"`)
    .replace(/"image": "\/assets\/aistudio\/IMG_20261220_140330_4_d01894ba\.jpg"/g, `"image": "${safeImage}"`)
    .replace(/"logo": "\/assets\/aistudio\/file_000000005064820c8496adc219855bc5_8e32179a\.png"/g, `"logo": "${safeLogo}"`);

  const extraTags = `    <meta property="og:url" content="${safeUrl}" />\n    <link rel="canonical" href="${safeUrl}" />\n`;
  updated = updated.replace('</head>', `${extraTags}  </head>`);
  return updated;
}

async function verifyAdminToken(authHeader: string | undefined): Promise<{ uid: string; email: string } | null> {
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return null;
  }
  const idToken = authHeader.slice('Bearer '.length).trim();
  if (!idToken) {
    return null;
  }

  const config = loadFirebaseConfig();
  const lookupRes = await fetch(
    `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(config.apiKey)}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ idToken }),
    }
  );

  if (!lookupRes.ok) {
    return null;
  }

  const lookupJson = (await lookupRes.json()) as {
    users?: Array<{ localId?: string; email?: string; emailVerified?: boolean }>;
  };

  const user = lookupJson.users?.[0];
  if (!user?.localId || !user.email || !user.emailVerified) {
    return null;
  }

  if (user.email.toLowerCase() === BOOTSTRAP_ADMIN_EMAIL) {
    return { uid: user.localId, email: user.email };
  }

  return null;
}

async function startServer() {
  const app = express();
  const port = Number(process.env.PORT) || 3000;

  // Health check
  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ status: 'ok', sanctuary: 'FGCK Shiloh Nakuru' });
  });

  // Lipa na M-Pesa STK Push (Daraja)
  app.get('/api/mpesa/config', handleGetMpesaConfig);
  app.post('/api/mpesa/stk-push', express.json({ limit: '16kb' }), handleStkPush);
  app.get('/api/mpesa/status/:checkoutRequestId', handleStkStatus);
  app.post('/api/mpesa/callback', express.json({ limit: '64kb' }), handleMpesaCallback);

  // Upload direct video file (MP4, WebM, MOV) — Admin only
  app.post(
    '/api/videos/upload',
    express.raw({
      type: ['video/mp4', 'video/webm', 'video/quicktime'],
      limit: MAX_VIDEO_BYTES,
    }),
    async (req: Request, res: Response) => {
      try {
        const admin = await verifyAdminToken(req.headers.authorization);
        if (!admin) {
          res.status(403).json({ error: 'Verified admin authentication is required to upload videos.' });
          return;
        }

        const contentType = String(req.headers['content-type'] || '').split(';')[0].trim().toLowerCase();
        const ext = MIME_TO_EXT[contentType];
        if (!ext) {
          res.status(400).json({ error: 'Unsupported video format. Please upload MP4, WebM, or MOV.' });
          return;
        }

        if (!Buffer.isBuffer(req.body) || req.body.length === 0) {
          res.status(400).json({ error: 'Empty video payload.' });
          return;
        }

        const filename = `${crypto.randomUUID()}.${ext}`;
        const targetPath = path.join(UPLOADS_DIR, filename);
        await fs.promises.writeFile(targetPath, req.body);

        res.status(201).json({
          videoUrl: `/api/videos/stream/${filename}`,
          filename,
          sizeBytes: req.body.length,
        });
      } catch (err) {
        console.error('Video upload failed:', err);
        res.status(500).json({ error: 'Failed to store uploaded video file.' });
      }
    }
  );

  // Stream or download uploaded video with HTTP 206 Range support
  app.get('/api/videos/stream/:filename', async (req: Request, res: Response) => {
    const filename = String(req.params.filename || '');
    if (!/^[a-f0-9-]+\.(mp4|webm|mov)$/i.test(filename)) {
      res.status(400).json({ error: 'Invalid video filename.' });
      return;
    }

    const filePath = path.join(UPLOADS_DIR, filename);
    if (!fs.existsSync(filePath)) {
      res.status(404).json({ error: 'Video file not found.' });
      return;
    }

    const stat = await fs.promises.stat(filePath);
    const fileSize = stat.size;
    const ext = path.extname(filename).slice(1).toLowerCase();
    const contentType = EXT_TO_MIME[ext] || 'video/mp4';

    if (String(req.query.download || '') === '1') {
      const downloadName = sanitizeDownloadFilename(req.query.name, ext, 'fgck-shiloh-video');
      res.writeHead(200, {
        'Content-Length': fileSize,
        'Content-Type': contentType,
        'Content-Disposition': `attachment; filename="${downloadName}"`,
        'X-Content-Type-Options': 'nosniff',
        'Cache-Control': 'public, max-age=86400',
      });
      fs.createReadStream(filePath).pipe(res);
      return;
    }

    const range = req.headers.range;
    if (range) {
      const parts = range.replace(/bytes=/, '').split('-');
      const start = parseInt(parts[0], 10);
      const end = parts[1] ? parseInt(parts[1], 10) : fileSize - 1;

      if (Number.isNaN(start) || Number.isNaN(end) || start >= fileSize || end >= fileSize || start > end) {
        res.status(416).setHeader('Content-Range', `bytes */${fileSize}`).end();
        return;
      }

      const chunkSize = end - start + 1;
      res.writeHead(206, {
        'Content-Range': `bytes ${start}-${end}/${fileSize}`,
        'Accept-Ranges': 'bytes',
        'Content-Length': chunkSize,
        'Content-Type': contentType,
        'Cache-Control': 'public, max-age=86400',
      });
      fs.createReadStream(filePath, { start, end }).pipe(res);
      return;
    }

    res.writeHead(200, {
      'Content-Length': fileSize,
      'Content-Type': contentType,
      'Accept-Ranges': 'bytes',
      'Cache-Control': 'public, max-age=86400',
    });
    fs.createReadStream(filePath).pipe(res);
  });

  // Upload optional image file for Events Board / posts (JPG, PNG, WebP, GIF) — Admin only
  app.post(
    '/api/images/upload',
    express.raw({
      type: ['image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'image/gif'],
      limit: MAX_IMAGE_BYTES,
    }),
    async (req: Request, res: Response) => {
      try {
        const admin = await verifyAdminToken(req.headers.authorization);
        if (!admin) {
          res.status(403).json({ error: 'Verified admin authentication is required to upload photos.' });
          return;
        }

        const contentType = String(req.headers['content-type'] || '').split(';')[0].trim().toLowerCase();
        const ext = IMAGE_MIME_TO_EXT[contentType];
        if (!ext) {
          res.status(400).json({ error: 'Unsupported image format. Please upload JPG, PNG, WebP, or GIF.' });
          return;
        }

        if (!Buffer.isBuffer(req.body) || req.body.length === 0) {
          res.status(400).json({ error: 'Empty image payload.' });
          return;
        }

        const filename = `${crypto.randomUUID()}.${ext}`;
        const targetPath = path.join(UPLOADS_DIR, filename);
        await fs.promises.writeFile(targetPath, req.body);

        res.status(201).json({
          photoUrl: `/api/images/view/${filename}`,
          filename,
          sizeBytes: req.body.length,
        });
      } catch (err) {
        console.error('Image upload failed:', err);
        res.status(500).json({ error: 'Failed to store uploaded image file.' });
      }
    }
  );

  // Serve or download uploaded event/announcement photo
  app.get('/api/images/view/:filename', async (req: Request, res: Response) => {
    const filename = String(req.params.filename || '');
    if (!/^[a-f0-9-]+\.(jpg|jpeg|png|webp|gif)$/i.test(filename)) {
      res.status(400).json({ error: 'Invalid image filename.' });
      return;
    }

    const filePath = path.join(UPLOADS_DIR, filename);
    if (!fs.existsSync(filePath)) {
      res.status(404).json({ error: 'Image file not found.' });
      return;
    }

    const stat = await fs.promises.stat(filePath);
    const ext = path.extname(filename).slice(1).toLowerCase();
    const contentType = IMAGE_EXT_TO_MIME[ext] || 'image/jpeg';

    const headers: Record<string, string | number> = {
      'Content-Length': stat.size,
      'Content-Type': contentType,
      'X-Content-Type-Options': 'nosniff',
      'Cache-Control': 'public, max-age=86400',
    };

    if (String(req.query.download || '') === '1') {
      const downloadName = sanitizeDownloadFilename(req.query.name, ext, 'fgck-shiloh-photo');
      headers['Content-Disposition'] = `attachment; filename="${downloadName}"`;
    }

    res.writeHead(200, headers);
    fs.createReadStream(filePath).pipe(res);
  });

  // Safe download proxy for external direct image/video URLs (SSRF-protected)
  app.get('/api/media/download', async (req: Request, res: Response) => {
    const rawUrl = String(req.query.url || '').trim();
    if (!rawUrl) {
      res.status(400).json({ error: 'Missing media URL.' });
      return;
    }

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 30000);

    try {
      let currentUrl = await validateExternalMediaUrl(rawUrl);
      let upstream: globalThis.Response | null = null;

      for (let hops = 0; hops < 4; hops++) {
        const candidate = await fetch(currentUrl.toString(), {
          method: 'GET',
          redirect: 'manual',
          signal: controller.signal,
          headers: {
            'User-Agent': 'FGCK-Shiloh-Nakuru-MediaDownloader/1.0',
          },
        });

        if (candidate.status >= 300 && candidate.status < 400) {
          const location = candidate.headers.get('location');
          if (!location) {
            throw new Error('Redirect without target location.');
          }
          currentUrl = await validateExternalMediaUrl(new URL(location, currentUrl).toString());
          continue;
        }

        upstream = candidate;
        break;
      }

      if (!upstream || !upstream.ok || !upstream.body) {
        res.status(502).json({ error: 'Unable to fetch media file for download.' });
        return;
      }

      const contentType = (upstream.headers.get('content-type') || '').split(';')[0].trim().toLowerCase();
      const isVideo = contentType.startsWith('video/');
      const isImage = contentType.startsWith('image/');
      if (!isVideo && !isImage) {
        res.status(415).json({ error: 'Only direct image and video files can be downloaded.' });
        return;
      }

      const maxBytes = isVideo ? MAX_PROXY_VIDEO_BYTES : MAX_PROXY_IMAGE_BYTES;
      const declaredLength = Number(upstream.headers.get('content-length') || '0');
      if (declaredLength > maxBytes) {
        res.status(413).json({ error: 'Media file is too large to download through this server.' });
        return;
      }

      const urlExt = path.extname(currentUrl.pathname).replace('.', '').toLowerCase();
      const ext = MIME_TO_EXT[contentType] || (/^[a-z0-9]{2,5}$/.test(urlExt) ? urlExt : isVideo ? 'mp4' : 'jpg');
      const downloadName = sanitizeDownloadFilename(
        req.query.name,
        ext,
        isVideo ? 'fgck-shiloh-video' : 'fgck-shiloh-image'
      );

      res.setHeader('Content-Type', contentType);
      res.setHeader('Content-Disposition', `attachment; filename="${downloadName}"`);
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Cache-Control', 'public, max-age=3600');
      if (declaredLength > 0) {
        res.setHeader('Content-Length', String(declaredLength));
      }

      let bytesSent = 0;
      const nodeStream = Readable.fromWeb(upstream.body as unknown as NodeReadableStream);
      nodeStream.on('data', (chunk: Buffer) => {
        bytesSent += chunk.length;
        if (bytesSent > maxBytes) {
          controller.abort();
          nodeStream.destroy(new Error('File exceeded allowed download size.'));
        }
      });
      nodeStream.on('error', () => {
        if (!res.headersSent) {
          res.status(502).json({ error: 'Download interrupted.' });
        } else {
          res.end();
        }
      });
      nodeStream.pipe(res);
    } catch (err) {
      if (!res.headersSent) {
        res.status(400).json({
          error: err instanceof Error ? err.message : 'Unable to download media file.',
        });
      }
    } finally {
      clearTimeout(timeout);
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
    app.use(express.static(DIST_DIR, { index: false }));
    app.get('*', (req: Request, res: Response) => {
      try {
        const indexPath = path.join(DIST_DIR, 'index.html');
        const rawHtml = fs.readFileSync(indexPath, 'utf8');
        res.setHeader('Content-Type', 'text/html; charset=utf-8');
        res.send(injectAbsoluteSocialMeta(rawHtml, req));
      } catch {
        res.sendFile(path.join(DIST_DIR, 'index.html'));
      }
    });
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(`FGCK Shiloh Nakuru server listening on port ${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
