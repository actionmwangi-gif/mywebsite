export type AppRoute =
  | { name: 'home' }
  | { name: 'fellowships' }
  | { name: 'fellowship-detail'; id: string }
  | { name: 'videos' }
  | { name: 'events' }
  | { name: 'prayer' }
  | { name: 'give' }
  | { name: 'visit' };

export function parseRoute(pathname: string): AppRoute {
  const clean = pathname.replace(/\/+$/, '') || '/';

  if (clean === '/' || clean === '/home') {
    return { name: 'home' };
  }
  if (clean === '/fellowships' || clean === '/ministries') {
    return { name: 'fellowships' };
  }
  if (clean.startsWith('/fellowships/')) {
    const id = decodeURIComponent(clean.slice('/fellowships/'.length).split('/')[0] || '').trim();
    if (id) {
      return { name: 'fellowship-detail', id };
    }
    return { name: 'fellowships' };
  }
  if (clean.startsWith('/ministries/')) {
    const id = decodeURIComponent(clean.slice('/ministries/'.length).split('/')[0] || '').trim();
    if (id) {
      return { name: 'fellowship-detail', id };
    }
    return { name: 'fellowships' };
  }
  if (clean === '/videos' || clean === '/sermons') {
    return { name: 'videos' };
  }
  if (clean === '/events' || clean === '/announcements') {
    return { name: 'events' };
  }
  if (clean === '/prayer' || clean === '/prayer-wall') {
    return { name: 'prayer' };
  }
  if (clean === '/give' || clean === '/giving' || clean === '/mpesa') {
    return { name: 'give' };
  }
  if (clean === '/visit' || clean === '/about' || clean === '/schedule' || clean === '/location') {
    return { name: 'visit' };
  }

  return { name: 'home' };
}

export function buildRoutePath(route: AppRoute): string {
  switch (route.name) {
    case 'home':
      return '/';
    case 'fellowships':
      return '/fellowships';
    case 'fellowship-detail':
      return `/fellowships/${encodeURIComponent(route.id)}`;
    case 'videos':
      return '/videos';
    case 'events':
      return '/events';
    case 'prayer':
      return '/prayer';
    case 'give':
      return '/give';
    case 'visit':
      return '/visit';
  }
}

export function buildAbsoluteRouteUrl(path: string): string {
  const cleanPath = path.startsWith('/') ? path : `/${path}`;
  return `${window.location.origin}${cleanPath}`;
}

export function getRouteTitle(route: AppRoute, fellowshipName?: string): string {
  const suffix = 'FGCK Shiloh Nakuru';
  switch (route.name) {
    case 'home':
      return `${suffix} — Sermons, Worship & Fellowship`;
    case 'fellowships':
      return `Fellowships & Ministries — ${suffix}`;
    case 'fellowship-detail':
      return fellowshipName ? `${fellowshipName} — ${suffix}` : `Fellowship — ${suffix}`;
    case 'videos':
      return `Sermon & Worship Videos — ${suffix}`;
    case 'events':
      return `Events & Announcements — ${suffix}`;
    case 'prayer':
      return `Prayer Request Wall — ${suffix}`;
    case 'give':
      return `Give via Lipa na M-Pesa — ${suffix}`;
    case 'visit':
      return `Service Times, About & Location — ${suffix}`;
  }
}
