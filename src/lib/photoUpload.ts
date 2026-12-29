import type { User } from 'firebase/auth';

const ALLOWED_IMAGE_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/gif',
]);

const MAX_PHOTO_BYTES = 15 * 1024 * 1024; // 15 MB

export function isValidImageUrl(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed) return true;
  if (trimmed.startsWith('/api/images/view/') || trimmed.startsWith('/assets/')) {
    return true;
  }
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export async function uploadAdminImage(file: File, user: User): Promise<string> {
  const mime = file.type.toLowerCase();
  if (!ALLOWED_IMAGE_TYPES.has(mime)) {
    throw new Error('Please choose a JPG, PNG, WebP, or GIF image.');
  }
  if (file.size > MAX_PHOTO_BYTES) {
    throw new Error('Image must be 15 MB or smaller.');
  }

  const idToken = await user.getIdToken();
  const res = await fetch('/api/images/upload', {
    method: 'POST',
    headers: {
      'Content-Type': mime === 'image/jpg' ? 'image/jpeg' : mime,
      Authorization: `Bearer ${idToken}`,
    },
    body: file,
  });

  const data = (await res.json().catch(() => ({}))) as { photoUrl?: string; error?: string };
  if (!res.ok || !data.photoUrl) {
    throw new Error(data.error || 'Could not upload image. Please try again.');
  }
  return data.photoUrl;
}
