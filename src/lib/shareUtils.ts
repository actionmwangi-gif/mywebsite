import type { AnnouncementRecord, VideoRecord } from '../types/media';
import { formatReadableDate, getCategoryFallbackCover } from './videoUtils';

export interface SharePayload {
  title: string;
  text: string;
  url: string;
  imageUrl?: string;
  downloadUrl?: string;
  downloadFilename?: string;
  downloadLabel?: string;
  kind?: 'site' | 'video' | 'event' | 'image' | 'schedule' | 'location' | 'verse' | 'prayer' | 'ministry' | 'giving';
}

export function getShareBaseUrl(): string {
  return `${window.location.origin}${window.location.pathname}`;
}

export function buildVideoShareUrl(videoId: string): string {
  return `${getShareBaseUrl()}?video=${encodeURIComponent(videoId)}`;
}

export function buildEventShareUrl(eventId: string): string {
  return `${getShareBaseUrl()}?event=${encodeURIComponent(eventId)}#events`;
}

export function buildSectionShareUrl(hash: string): string {
  const cleanHash = hash.startsWith('#') ? hash : `#${hash}`;
  return `${getShareBaseUrl()}${cleanHash}`;
}

export function sanitizeFilename(raw: string, fallback = 'fgck-shiloh-media', ext?: string): string {
  const base = raw
    .trim()
    .replace(/\.[^/.]+$/, '')
    .replace(/[^a-zA-Z0-9\s-_]/g, '')
    .trim()
    .replace(/\s+/g, '-')
    .toLowerCase()
    .slice(0, 72);
  const safeBase = base || fallback;
  if (!ext) return safeBase;
  return `${safeBase}.${ext.replace(/^\./, '').toLowerCase()}`;
}

export function isSameOriginUrl(rawUrl: string): boolean {
  if (!rawUrl) return false;
  if (rawUrl.startsWith('/') && !rawUrl.startsWith('//')) return true;
  try {
    const parsed = new URL(rawUrl, window.location.origin);
    return parsed.origin === window.location.origin;
  } catch {
    return false;
  }
}

export function inferExtensionFromUrl(rawUrl: string, fallback: string): string {
  try {
    const parsed = new URL(rawUrl, window.location.origin);
    const match = parsed.pathname.match(/\.([a-z0-9]{2,5})$/i);
    if (match) return match[1].toLowerCase();
  } catch {
    // ignore invalid URL
  }
  return fallback;
}

export function getImageDownloadUrl(imageUrl: string, title: string): {
  url: string;
  filename: string;
} {
  const ext = inferExtensionFromUrl(imageUrl, 'jpg');
  const filename = sanitizeFilename(title, 'fgck-shiloh-photo', ext);
  if (imageUrl.startsWith('/api/images/view/')) {
    return {
      url: `${imageUrl}?download=1&name=${encodeURIComponent(filename)}`,
      filename,
    };
  }
  if (isSameOriginUrl(imageUrl)) {
    return { url: imageUrl, filename };
  }
  return {
    url: `/api/media/download?url=${encodeURIComponent(imageUrl)}&name=${encodeURIComponent(filename)}`,
    filename,
  };
}

export function getVideoDownloadInfo(video: VideoRecord): {
  canDownloadFile: boolean;
  url: string;
  filename: string;
  label: string;
} {
  if (video.sourceType === 'uploaded' && video.videoUrl.startsWith('/api/videos/stream/')) {
    const ext = inferExtensionFromUrl(video.videoUrl, 'mp4');
    const filename = sanitizeFilename(video.title, 'fgck-shiloh-video', ext);
    return {
      canDownloadFile: true,
      url: `${video.videoUrl}?download=1&name=${encodeURIComponent(filename)}`,
      filename,
      label: 'Download Video',
    };
  }
  if (video.sourceType === 'direct' && /^https?:\/\//i.test(video.videoUrl)) {
    const ext = inferExtensionFromUrl(video.videoUrl, 'mp4');
    const filename = sanitizeFilename(video.title, 'fgck-shiloh-video', ext);
    return {
      canDownloadFile: true,
      url: `/api/media/download?url=${encodeURIComponent(video.videoUrl)}&name=${encodeURIComponent(filename)}`,
      filename,
      label: 'Download Video',
    };
  }
  const coverUrl = video.thumbnailUrl || getCategoryFallbackCover(video.category);
  const imgInfo = getImageDownloadUrl(coverUrl, `${video.title}-cover`);
  return {
    canDownloadFile: false,
    url: imgInfo.url,
    filename: imgInfo.filename,
    label: 'Download Cover',
  };
}

export function triggerFileDownload(url: string, filename: string): void {
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.rel = 'noopener noreferrer';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

export function createVideoSharePayload(video: VideoRecord): SharePayload {
  const cover = video.thumbnailUrl || getCategoryFallbackCover(video.category);
  const dl = getVideoDownloadInfo(video);
  return {
    kind: 'video',
    title: video.title,
    text: `Watch "${video.title}" by ${video.speaker} (${video.category}) from FGCK Shiloh Nakuru.`,
    url: buildVideoShareUrl(video.id),
    imageUrl: cover,
    downloadUrl: dl.url,
    downloadFilename: dl.filename,
    downloadLabel: dl.label,
  };
}

export function createEventSharePayload(item: AnnouncementRecord): SharePayload {
  const details = [
    item.eventDate ? formatReadableDate(item.eventDate) : '',
    item.eventTime,
    item.location,
  ]
    .filter(Boolean)
    .join(' · ');

  const imgInfo = item.photoUrl ? getImageDownloadUrl(item.photoUrl, item.title) : null;

  return {
    kind: 'event',
    title: item.title,
    text: [
      `${item.type}: ${item.title} — FGCK Shiloh Nakuru.`,
      details,
      item.body.slice(0, 140),
    ]
      .filter(Boolean)
      .join(' '),
    url: buildEventShareUrl(item.id),
    imageUrl: item.photoUrl || undefined,
    downloadUrl: imgInfo?.url,
    downloadFilename: imgInfo?.filename,
    downloadLabel: imgInfo ? 'Download Event Photo' : undefined,
  };
}

export function createImageSharePayload(title: string, imageUrl: string, caption?: string): SharePayload {
  const absoluteImg = isSameOriginUrl(imageUrl)
    ? new URL(imageUrl, window.location.origin).toString()
    : imageUrl;
  const dl = getImageDownloadUrl(imageUrl, title);
  return {
    kind: 'image',
    title,
    text: caption
      ? `${title} — ${caption} (FGCK Shiloh Nakuru)`
      : `View and download "${title}" from FGCK Shiloh Nakuru.`,
    url: absoluteImg,
    imageUrl,
    downloadUrl: dl.url,
    downloadFilename: dl.filename,
    downloadLabel: 'Download Photo',
  };
}

export function buildSocialShareLinks(payload: SharePayload) {
  const encodedUrl = encodeURIComponent(payload.url);
  const combinedText = `${payload.text}\n${payload.url}`;
  const encodedCombined = encodeURIComponent(combinedText);
  const encodedText = encodeURIComponent(payload.text);
  const encodedTitle = encodeURIComponent(`${payload.title} — FGCK Shiloh Nakuru`);

  return [
    {
      id: 'whatsapp',
      label: 'WhatsApp',
      href: `https://wa.me/?text=${encodedCombined}`,
      accentClass: 'bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100',
    },
    {
      id: 'facebook',
      label: 'Facebook',
      href: `https://www.facebook.com/sharer/sharer.php?u=${encodedUrl}&quote=${encodedText}`,
      accentClass: 'bg-blue-50 text-blue-800 border-blue-200 hover:bg-blue-100',
    },
    {
      id: 'x',
      label: 'X / Twitter',
      href: `https://twitter.com/intent/tweet?text=${encodedText}&url=${encodedUrl}`,
      accentClass: 'bg-slate-100 text-slate-900 border-slate-300 hover:bg-slate-200',
    },
    {
      id: 'telegram',
      label: 'Telegram',
      href: `https://t.me/share/url?url=${encodedUrl}&text=${encodedText}`,
      accentClass: 'bg-sky-50 text-sky-800 border-sky-200 hover:bg-sky-100',
    },
    {
      id: 'linkedin',
      label: 'LinkedIn',
      href: `https://www.linkedin.com/sharing/share-offsite/?url=${encodedUrl}`,
      accentClass: 'bg-indigo-50 text-indigo-800 border-indigo-200 hover:bg-indigo-100',
    },
    {
      id: 'email',
      label: 'Email',
      href: `mailto:?subject=${encodedTitle}&body=${encodedCombined}`,
      accentClass: 'bg-slate-50 text-slate-800 border-slate-200 hover:bg-slate-100',
    },
    {
      id: 'sms',
      label: 'SMS',
      href: `sms:?body=${encodedCombined}`,
      accentClass: 'bg-blue-50/70 text-blue-900 border-blue-200 hover:bg-blue-100',
    },
  ];
}
