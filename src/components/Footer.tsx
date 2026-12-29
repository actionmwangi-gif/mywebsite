import { Share2, Youtube } from 'lucide-react';
import { buildAbsoluteRouteUrl } from '../lib/router';
import type { SharePayload } from '../lib/shareUtils';
import { CHURCH_LOGO_URL, SANCTUARY_IMAGES, YOUTUBE_CHANNEL_URL } from '../lib/videoUtils';
import type { MinistryItem } from '../types/media';

interface FooterProps {
  ministries: MinistryItem[];
  logoUrl?: string;
  heroPhotoUrl?: string;
  isSignedIn: boolean;
  isAdmin: boolean;
  userEmail: string | null;
  onNavigate: (path: string) => void;
  onSignIn: () => void;
  onSignOut: () => void;
  onShare: (payload: SharePayload) => void;
}

export function Footer({
  ministries,
  logoUrl,
  heroPhotoUrl,
  isSignedIn,
  isAdmin,
  userEmail,
  onNavigate,
  onSignIn,
  onSignOut,
  onShare,
}: FooterProps) {
  const link = (path: string, label: string) => (
    <a
      key={path}
      href={path}
      onClick={(e) => {
        e.preventDefault();
        onNavigate(path);
      }}
      className="hover:text-white transition-colors"
    >
      {label}
    </a>
  );

  return (
    <footer className="bg-gradient-to-r from-[#071530] via-[#0B1F44] to-[#12377A] text-blue-100 py-14 border-t-2 border-sky-400/70">
      <div className="max-w-[1280px] mx-auto px-5 sm:px-8 space-y-10">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-10">
          {/* Brand Column */}
          <div className="md:col-span-5 space-y-4">
            <div className="flex items-center gap-3.5">
              <img
                src={logoUrl || CHURCH_LOGO_URL}
                alt="Full Gospel Churches of Kenya — Shiloh Worship Centre logo"
                className="w-12 h-12 rounded-full bg-white p-0.5 object-contain shrink-0"
              />
              <div>
                <p className="font-display text-xl font-semibold text-white">FGCK Shiloh Nakuru</p>
                <p className="text-xs text-blue-200/80">
                  Full Gospel Churches of Kenya · Shiloh Sanctuary, Nakuru
                </p>
              </div>
            </div>
            <p className="text-xs text-blue-200/80 leading-relaxed max-w-sm">
              A welcoming church family rooted in Scripture, fervent prayer, joyful worship, and
              compassionate outreach across Nakuru County.
            </p>
            <div className="flex flex-wrap items-center gap-5 pt-1 text-xs">
              <a
                href={YOUTUBE_CHANNEL_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-sky-300 hover:text-white transition-colors"
              >
                <Youtube className="w-4 h-4" aria-hidden="true" />
                <span>YouTube Channel</span>
              </a>
              <button
                type="button"
                onClick={() =>
                  onShare({
                    kind: 'site',
                    title: 'FGCK Shiloh Nakuru — Sermons, Worship & Fellowship',
                    text: 'Watch sermons, explore our fellowship pages, and stay connected with FGCK Shiloh Nakuru.',
                    url: buildAbsoluteRouteUrl('/'),
                    imageUrl: heroPhotoUrl || SANCTUARY_IMAGES.hero,
                  })
                }
                className="inline-flex items-center gap-1.5 text-sky-300 hover:text-white transition-colors cursor-pointer"
              >
                <Share2 className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Share Website</span>
              </button>
            </div>
          </div>

          {/* Explore Pages Column */}
          <div className="md:col-span-3 space-y-3">
            <h3 className="text-xs font-semibold uppercase tracking-[0.16em] text-sky-300">
              Explore
            </h3>
            <ul className="space-y-2 text-xs text-blue-200">
              <li>{link('/', 'Home')}</li>
              <li>{link('/fellowships', 'All Fellowships')}</li>
              <li>{link('/videos', 'Sermons & Videos')}</li>
              <li>{link('/events', 'Events & Announcements')}</li>
              <li>{link('/prayer', 'Prayer Wall')}</li>
              <li>{link('/give', 'Give via M-Pesa')}</li>
              <li>{link('/visit', 'Service Times & Location')}</li>
            </ul>
          </div>

          {/* Fellowship Pages Column */}
          <div className="md:col-span-4 space-y-3">
            <h3 className="text-xs font-semibold uppercase tracking-[0.16em] text-sky-300">
              Fellowship Pages
            </h3>
            <ul className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-2 text-xs text-blue-200">
              {ministries.map((m) => (
                <li key={m.id}>
                  {link(`/fellowships/${encodeURIComponent(m.id)}`, m.name)}
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/* Bottom Bar */}
        <div className="pt-6 border-t border-white/10 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-blue-200/85">
          <p>&copy; {new Date().getFullYear()} FGCK Shiloh Nakuru. All rights reserved.</p>
          {isSignedIn ? (
            <div className="flex flex-wrap items-center gap-3">
              <span>
                {isAdmin ? 'Admin' : 'Signed in'}: {userEmail}
              </span>
              <button
                type="button"
                onClick={onSignOut}
                className="text-sky-300 hover:text-white underline underline-offset-4 cursor-pointer"
              >
                Sign Out
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={onSignIn}
              className="text-sky-300 hover:text-white underline underline-offset-4 cursor-pointer"
            >
              Admin &amp; Member Sign In
            </button>
          )}
        </div>
      </div>
    </footer>
  );
}
