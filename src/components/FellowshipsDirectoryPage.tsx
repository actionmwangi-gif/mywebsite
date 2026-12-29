import { useMemo, useState } from 'react';
import {
  ArrowRight,
  Clock,
  MapPin,
  Pencil,
  Search,
  Share2,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { getFellowshipProfile } from '../data/fellowshipProfiles';
import { buildAbsoluteRouteUrl } from '../lib/router';
import type { SharePayload } from '../lib/shareUtils';
import type { MinistryItem } from '../types/media';

interface FellowshipsDirectoryPageProps {
  ministries: MinistryItem[];
  isAdmin: boolean;
  onOpenFellowship: (id: string) => void;
  onNavigate: (path: string) => void;
  onOpenEditMinistries: () => void;
  onOpenAddMember?: () => void;
  onShare: (payload: SharePayload) => void;
}

export function FellowshipsDirectoryPage({
  ministries,
  isAdmin,
  onOpenFellowship,
  onNavigate,
  onOpenEditMinistries,
  onOpenAddMember,
  onShare,
}: FellowshipsDirectoryPageProps) {
  const [searchQuery, setSearchQuery] = useState('');

  const filteredMinistries = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return ministries;
    return ministries.filter((item) => {
      const profile = getFellowshipProfile(item);
      return (
        item.name.toLowerCase().includes(q) ||
        item.summary.toLowerCase().includes(q) ||
        item.leaderName.toLowerCase().includes(q) ||
        item.meetingTime.toLowerCase().includes(q) ||
        item.location.toLowerCase().includes(q) ||
        profile.whoCanJoin.toLowerCase().includes(q)
      );
    });
  }, [ministries, searchQuery]);

  return (
    <div className="bg-gradient-to-br from-[#F8FAFC] via-[#EEF2FF] to-[#E0F2FE] min-h-[75vh]">
      {/* Page Hero */}
      <section className="relative overflow-hidden bg-gradient-to-br from-[#071530] via-[#0B1F44] to-[#1D4ED8] text-white border-b-4 border-sky-400">
        <div
          className="absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(56,189,248,0.22),transparent_55%)]"
          aria-hidden="true"
        />
        <div className="relative max-w-[1280px] mx-auto px-5 sm:px-8 py-14 sm:py-16">
          <nav aria-label="Breadcrumb" className="text-xs text-sky-200 mb-5 flex items-center gap-2">
            <button
              type="button"
              onClick={() => onNavigate('/')}
              className="hover:text-white underline-offset-4 hover:underline cursor-pointer"
            >
              Home
            </button>
            <span aria-hidden="true">/</span>
            <span className="text-white font-medium">Fellowships</span>
          </nav>

          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
            <div className="max-w-2xl space-y-3">
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-sky-300 inline-flex items-center gap-2">
                <Users className="w-4 h-4" aria-hidden="true" />
                <span>FGCK Shiloh Nakuru Community</span>
              </p>
              <h1
                className="font-display text-3xl sm:text-5xl font-semibold tracking-tight leading-tight"
                style={{ textWrap: 'balance' }}
              >
                Fellowships &amp; Ministries
              </h1>
              <p className="text-base text-blue-100 leading-relaxed">
                Explore each dedicated fellowship page to learn when they meet, what to expect,
                watch related messages, and find your place to grow and serve.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3 shrink-0">
              <button
                type="button"
                onClick={() =>
                  onShare({
                    kind: 'ministry',
                    title: 'Fellowships & Ministries — FGCK Shiloh Nakuru',
                    text: 'Explore dedicated pages for Worship, Youth, Women, Men, Sunday School, and Outreach fellowships at FGCK Shiloh Nakuru.',
                    url: buildAbsoluteRouteUrl('/fellowships'),
                  })
                }
                className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold text-white bg-white/15 hover:bg-white/25 border border-white/25 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Share2 className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Share Directory</span>
              </button>

              {isAdmin && onOpenAddMember && (
                <button
                  type="button"
                  onClick={onOpenAddMember}
                  className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <UserPlus className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Add Member</span>
                </button>
              )}

              {isAdmin && (
                <button
                  type="button"
                  onClick={onOpenEditMinistries}
                  className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold text-[#0B1F44] bg-white hover:bg-sky-50 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Edit Fellowships</span>
                </button>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Search & Fellowship Cards */}
      <section className="max-w-[1280px] mx-auto px-5 sm:px-8 py-12 sm:py-16 space-y-10">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="relative w-full sm:max-w-md">
            <Search
              className="w-4 h-4 text-slate-400 pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search fellowships by name, day, or group..."
              aria-label="Search fellowships"
              className="w-full h-11 pl-10 pr-10 rounded-xl bg-white border border-sky-200 text-sm text-[#0B1F44] placeholder:text-slate-400 shadow-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Clear search"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-md text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          <p className="text-sm text-slate-600 tabular-nums">
            Showing <span className="font-semibold text-[#0B1F44]">{filteredMinistries.length}</span>{' '}
            {filteredMinistries.length === 1 ? 'fellowship' : 'fellowships'}
          </p>
        </div>

        {filteredMinistries.length === 0 ? (
          <div className="bg-white rounded-2xl border border-sky-200 p-10 text-center space-y-3">
            <p className="font-display text-xl font-semibold text-[#0B1F44]">
              No matching fellowships found
            </p>
            <p className="text-sm text-slate-600">
              Try clearing your search to browse every fellowship group at FGCK Shiloh Nakuru.
            </p>
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 cursor-pointer"
            >
              Show All Fellowships
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-7">
            {filteredMinistries.map((item) => {
              const profile = getFellowshipProfile(item);
              const detailPath = `/fellowships/${encodeURIComponent(item.id)}`;
              return (
                <article
                  key={item.id}
                  className="group bg-white rounded-2xl border border-indigo-100 hover:border-blue-300 shadow-xs hover:shadow-lg transition-all overflow-hidden flex flex-col"
                >
                  <button
                    type="button"
                    onClick={() => onOpenFellowship(item.id)}
                    className="relative aspect-[16/10] w-full overflow-hidden bg-slate-900 text-left cursor-pointer block focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700"
                    aria-label={`Open ${item.name} page`}
                  >
                    <img
                      src={profile.imageUrl}
                      alt={profile.imageAlt}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                    />
                    <div
                      className={`absolute inset-0 bg-gradient-to-t from-slate-950/70 via-slate-950/15 to-transparent`}
                      aria-hidden="true"
                    />
                    <span className="absolute bottom-3 left-4 text-xs font-medium text-sky-200">
                      {item.leaderName || 'FGCK Shiloh Nakuru'}
                    </span>
                  </button>

                  <div className="p-6 flex-1 flex flex-col justify-between gap-5">
                    <div className="space-y-2.5">
                      <h2 className="font-display text-2xl font-semibold text-[#0B1F44] leading-snug group-hover:text-blue-800 transition-colors">
                        <a
                          href={detailPath}
                          onClick={(e) => {
                            e.preventDefault();
                            onOpenFellowship(item.id);
                          }}
                        >
                          {item.name}
                        </a>
                      </h2>
                      <p className="text-sm text-slate-600 leading-relaxed">{item.summary}</p>
                    </div>

                    <div className="space-y-4">
                      <div className="pt-4 border-t border-slate-100 space-y-1.5 text-xs text-slate-600">
                        {item.meetingTime && (
                          <p className="flex items-center gap-2 tabular-nums">
                            <Clock className="w-3.5 h-3.5 text-blue-700 shrink-0" aria-hidden="true" />
                            <span>{item.meetingTime}</span>
                          </p>
                        )}
                        {item.location && (
                          <p className="flex items-center gap-2">
                            <MapPin className="w-3.5 h-3.5 text-blue-700 shrink-0" aria-hidden="true" />
                            <span>{item.location}</span>
                          </p>
                        )}
                      </div>

                      <div className="flex items-center justify-between gap-3">
                        <a
                          href={detailPath}
                          onClick={(e) => {
                            e.preventDefault();
                            onOpenFellowship(item.id);
                          }}
                          className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 ${profile.accentButton}`}
                        >
                          <span>Visit Fellowship Page</span>
                          <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                        </a>

                        <button
                          type="button"
                          onClick={() =>
                            onShare({
                              kind: 'ministry',
                              title: `${item.name} — FGCK Shiloh Nakuru`,
                              text: `${item.name}: ${item.summary}`,
                              url: buildAbsoluteRouteUrl(detailPath),
                              imageUrl: profile.imageUrl,
                            })
                          }
                          aria-label={`Share ${item.name}`}
                          className="p-2.5 rounded-lg text-slate-500 hover:text-blue-700 hover:bg-blue-50 transition-colors cursor-pointer shrink-0"
                        >
                          <Share2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}

        {/* Helpful Next Steps Strip */}
        <div className="bg-white rounded-2xl border border-sky-200 p-6 sm:p-8 flex flex-col md:flex-row md:items-center justify-between gap-6 shadow-xs">
          <div className="space-y-1.5 max-w-xl">
            <h2 className="font-display text-2xl font-semibold text-[#0B1F44]">
              New to FGCK Shiloh Nakuru?
            </h2>
            <p className="text-sm text-slate-600 leading-relaxed">
              Visit us this Sunday, share a prayer need with our pastors, or stop by any fellowship
              gathering above—everyone is warmly welcome.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => onNavigate('/visit')}
              className="px-4 py-2.5 rounded-lg text-sm font-semibold bg-[#0B1F44] hover:bg-[#12377A] text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Plan Your Visit
            </button>
            <button
              type="button"
              onClick={() => onNavigate('/prayer')}
              className="px-4 py-2.5 rounded-lg text-sm font-semibold bg-sky-50 hover:bg-sky-100 text-blue-900 border border-sky-200 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Prayer Wall
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
