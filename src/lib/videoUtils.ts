import type { VideoCategory, VideoSourceType } from '../types/media';

export const CHURCH_LOGO_URL =
  '/assets/aistudio/file_000000005064820c8496adc219855bc5_8e32179a.png';

export const YOUTUBE_CHANNEL_URL =
  'https://www.youtube.com/channel/UCTbjHWpuK-fnqZkf2atmDpg';

export const SANCTUARY_IMAGES = {
  hero: '/assets/aistudio/IMG_20261220_140330_4_d01894ba.jpg',
  sermon: '/src/assets/images/sunday_sermon_cover_1797340042773.jpg',
  worship: '/src/assets/images/worship_choir_cover_1797340044453.jpg',
  youth: '/src/assets/images/youth_fellowship_cover_1797340043647.jpg',
  revival: '/src/assets/images/revival_prayer_cover_1797340044525.jpg',
} as const;

export const COVER_PRESETS: Array<{ label: string; url: string }> = [
  { label: 'Sunday Pulpit', url: SANCTUARY_IMAGES.sermon },
  { label: 'Praise & Worship', url: SANCTUARY_IMAGES.worship },
  { label: 'Youth Fellowship', url: SANCTUARY_IMAGES.youth },
  { label: 'Revival & Prayer', url: SANCTUARY_IMAGES.revival },
  { label: 'Shiloh Sanctuary', url: SANCTUARY_IMAGES.hero },
];

export const SANCTUARY_GALLERY: Array<{
  id: string;
  title: string;
  caption: string;
  url: string;
}> = [
  {
    id: 'shiloh-sanctuary',
    title: 'Shiloh Worship Centre',
    caption: 'Main sanctuary exterior, FGCK Shiloh Nakuru.',
    url: SANCTUARY_IMAGES.hero,
  },
  {
    id: 'sunday-pulpit',
    title: 'Sunday Service & Word',
    caption: 'Teaching and preaching from the Shiloh pulpit.',
    url: SANCTUARY_IMAGES.sermon,
  },
  {
    id: 'praise-worship',
    title: 'Praise & Worship Ministry',
    caption: 'Choir and worship team leading the congregation.',
    url: SANCTUARY_IMAGES.worship,
  },
  {
    id: 'youth-fellowship',
    title: 'Youth Fellowship',
    caption: 'Young believers growing together in faith and Word.',
    url: SANCTUARY_IMAGES.youth,
  },
  {
    id: 'revival-prayer',
    title: 'Revival & Prayer',
    caption: 'Intercession, revival meetings, and corporate prayer.',
    url: SANCTUARY_IMAGES.revival,
  },
];

export function getCategoryFallbackCover(category: VideoCategory): string {
  switch (category) {
    case 'Sunday Service':
      return SANCTUARY_IMAGES.sermon;
    case 'Praise & Worship':
      return SANCTUARY_IMAGES.worship;
    case 'Youth Fellowship':
      return SANCTUARY_IMAGES.youth;
    case 'Crusade & Revival':
      return SANCTUARY_IMAGES.revival;
    case 'Bible Study':
      return SANCTUARY_IMAGES.youth;
    case 'Testimonies':
      return SANCTUARY_IMAGES.hero;
    default:
      return SANCTUARY_IMAGES.hero;
  }
}

export function extractYouTubeId(rawUrl: string): string | null {
  try {
    const parsed = new URL(rawUrl.trim());
    const host = parsed.hostname.replace(/^www\./, '').toLowerCase();
    if (host === 'youtu.be') {
      const id = parsed.pathname.slice(1).split('/')[0];
      return id && /^[a-zA-Z0-9_-]{6,20}$/.test(id) ? id : null;
    }
    if (host === 'youtube.com' || host === 'm.youtube.com' || host === 'youtube-nocookie.com') {
      if (parsed.pathname === '/watch') {
        const v = parsed.searchParams.get('v');
        return v && /^[a-zA-Z0-9_-]{6,20}$/.test(v) ? v : null;
      }
      const match = parsed.pathname.match(/^\/(embed|shorts|live|v)\/([a-zA-Z0-9_-]{6,20})/);
      if (match) return match[2];
    }
  } catch {
    return null;
  }
  return null;
}

export function extractVimeoId(rawUrl: string): string | null {
  try {
    const parsed = new URL(rawUrl.trim());
    const host = parsed.hostname.replace(/^www\./, '').toLowerCase();
    if (host === 'vimeo.com' || host === 'player.vimeo.com') {
      const match = parsed.pathname.match(/(?:\/video)?\/(\d{5,15})/);
      return match ? match[1] : null;
    }
  } catch {
    return null;
  }
  return null;
}

export function detectVideoSource(rawUrl: string): {
  sourceType: VideoSourceType;
  suggestedThumbnail: string;
} {
  const trimmed = rawUrl.trim();
  if (trimmed.startsWith('/api/videos/stream/')) {
    return { sourceType: 'uploaded', suggestedThumbnail: '' };
  }
  const ytId = extractYouTubeId(trimmed);
  if (ytId) {
    return {
      sourceType: 'youtube',
      suggestedThumbnail: `https://img.youtube.com/vi/${ytId}/hqdefault.jpg`,
    };
  }
  const vimeoId = extractVimeoId(trimmed);
  if (vimeoId) {
    return { sourceType: 'vimeo', suggestedThumbnail: '' };
  }
  return { sourceType: 'direct', suggestedThumbnail: '' };
}

export function isValidPlayableUrl(rawUrl: string): boolean {
  const trimmed = rawUrl.trim();
  if (trimmed.startsWith('/api/videos/stream/')) {
    return /^\/api\/videos\/stream\/[a-f0-9-]+\.(mp4|webm|mov)$/i.test(trimmed);
  }
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function getEmbedUrl(sourceType: VideoSourceType, videoUrl: string): string | null {
  if (sourceType === 'youtube') {
    const id = extractYouTubeId(videoUrl);
    return id ? `https://www.youtube.com/embed/${id}?autoplay=1&rel=0` : null;
  }
  if (sourceType === 'vimeo') {
    const id = extractVimeoId(videoUrl);
    return id ? `https://player.vimeo.com/video/${id}?autoplay=1` : null;
  }
  return null;
}

export function formatReadableDate(dateStr: string, fallbackMs?: number): string {
  if (dateStr && /^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
    const [y, m, d] = dateStr.split('-').map(Number);
    const dt = new Date(y, m - 1, d);
    return dt.toLocaleDateString('en-KE', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
  }
  if (fallbackMs) {
    return new Date(fallbackMs).toLocaleDateString('en-KE', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
  }
  return dateStr || 'Recent';
}
