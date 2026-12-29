import { ArrowRight, Clock, MapPin, Pencil, Share2, UserPlus, Users } from 'lucide-react';
import { getFellowshipProfile } from '../data/fellowshipProfiles';
import { buildAbsoluteRouteUrl } from '../lib/router';
import type { SharePayload } from '../lib/shareUtils';
import type { MinistryItem } from '../types/media';

interface MinistriesSectionProps {
  ministries: MinistryItem[];
  isAdmin: boolean;
  onOpenFellowship: (id: string) => void;
  onViewAllFellowships: () => void;
  onOpenEditMinistries: () => void;
  onOpenAddMember?: () => void;
  onShare: (payload: SharePayload) => void;
}

export function MinistriesSection({
  ministries,
  isAdmin,
  onOpenFellowship,
  onViewAllFellowships,
  onOpenEditMinistries,
  onOpenAddMember,
  onShare,
}: MinistriesSectionProps) {
  return (
    <section
      id="ministries"
      className="py-16 sm:py-20 bg-gradient-to-br from-[#EEF2FF] via-[#F8FAFC] to-[#E0F2FE] border-b border-sky-200/80"
    >
      <div className="max-w-[1280px] mx-auto px-5 sm:px-8 space-y-10">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 pb-6 border-b border-indigo-200/70">
          <div className="space-y-2 max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-widest text-indigo-700 inline-flex items-center gap-1.5">
              <Users className="w-4 h-4" aria-hidden="true" />
              <span>Fellowship &amp; Service</span>
            </p>
            <h2
              className="font-display text-3xl font-semibold tracking-tight text-[#0B1F44]"
              style={{ textWrap: 'balance' }}
            >
              Fellowships &amp; Ministries
            </h2>
            <p className="text-sm text-slate-600 leading-relaxed">
              Visit the dedicated page for each fellowship to see meeting schedules, focus areas,
              related sermons, and how to get involved.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={onViewAllFellowships}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold text-white bg-[#0B1F44] hover:bg-[#12377A] rounded-lg shadow-xs transition-colors cursor-pointer whitespace-nowrap"
            >
              <span>All Fellowships</span>
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={() =>
                onShare({
                  kind: 'ministry',
                  title: 'Fellowships & Ministries — FGCK Shiloh Nakuru',
                  text: 'Explore fellowship groups for worship, youth, women, men, children, and outreach at FGCK Shiloh Nakuru.',
                  url: buildAbsoluteRouteUrl('/fellowships'),
                })
              }
              className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold text-blue-900 bg-white border border-blue-200 hover:bg-blue-50 rounded-lg shadow-xs transition-colors cursor-pointer whitespace-nowrap"
            >
              <Share2 className="w-3.5 h-3.5 text-blue-700" aria-hidden="true" />
              <span>Share</span>
            </button>

            {isAdmin && onOpenAddMember && (
              <button
                type="button"
                onClick={onOpenAddMember}
                className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg shadow-xs transition-colors cursor-pointer whitespace-nowrap"
              >
                <UserPlus className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Add Member</span>
              </button>
            )}

            {isAdmin && (
              <button
                type="button"
                onClick={onOpenEditMinistries}
                className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg shadow-xs transition-colors cursor-pointer whitespace-nowrap"
              >
                <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Edit</span>
              </button>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {ministries.map((item, idx) => {
            const profile = getFellowshipProfile(item);
            const detailPath = `/fellowships/${encodeURIComponent(item.id)}`;
            return (
              <article
                key={item.id}
                className="group bg-white rounded-2xl border border-indigo-100 hover:border-blue-300 shadow-xs hover:shadow-md transition-all overflow-hidden flex flex-col justify-between"
              >
                <div>
                  <button
                    type="button"
                    onClick={() => onOpenFellowship(item.id)}
                    aria-label={`Open ${item.name} fellowship page`}
                    className="relative aspect-[16/10] w-full overflow-hidden bg-slate-900 block cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700"
                  >
                    <img
                      src={profile.imageUrl}
                      alt={profile.imageAlt}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                    />
                    <div
                      className="absolute inset-0 bg-gradient-to-t from-slate-950/60 via-transparent to-transparent"
                      aria-hidden="true"
                    />
                    <span className="absolute bottom-2.5 left-4 text-[11px] font-semibold text-white/95 tabular-nums">
                      {String(idx + 1).padStart(2, '0')}
                      {item.leaderName ? ` · ${item.leaderName}` : ''}
                    </span>
                  </button>

                  <div className="p-6 pb-4 space-y-2.5">
                    <h3 className="font-display text-xl font-semibold text-[#0B1F44] leading-snug group-hover:text-blue-800 transition-colors">
                      <a
                        href={detailPath}
                        onClick={(e) => {
                          e.preventDefault();
                          onOpenFellowship(item.id);
                        }}
                      >
                        {item.name}
                      </a>
                    </h3>
                    <p className="text-sm text-slate-600 leading-relaxed">{item.summary}</p>
                  </div>
                </div>

                <div className="px-6 pb-6 pt-3 border-t border-slate-100 space-y-3.5">
                  <div className="space-y-1.5 text-xs text-slate-600 min-w-0">
                    {item.meetingTime && (
                      <p className="flex items-center gap-1.5 tabular-nums">
                        <Clock className="w-3.5 h-3.5 text-blue-700 shrink-0" aria-hidden="true" />
                        <span className="truncate">{item.meetingTime}</span>
                      </p>
                    )}
                    {item.location && (
                      <p className="flex items-center gap-1.5">
                        <MapPin className="w-3.5 h-3.5 text-blue-700 shrink-0" aria-hidden="true" />
                        <span className="truncate">{item.location}</span>
                      </p>
                    )}
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    <a
                      href={detailPath}
                      onClick={(e) => {
                        e.preventDefault();
                        onOpenFellowship(item.id);
                      }}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-700 hover:text-blue-900 whitespace-nowrap"
                    >
                      <span>Open Fellowship Page</span>
                      <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                    </a>

                    <button
                      type="button"
                      onClick={() =>
                        onShare({
                          kind: 'ministry',
                          title: `${item.name} — FGCK Shiloh Nakuru`,
                          text: [
                            `${item.name} at FGCK Shiloh Nakuru.`,
                            item.summary,
                            item.meetingTime ? `Meets: ${item.meetingTime}` : '',
                            item.location ? `Venue: ${item.location}` : '',
                          ]
                            .filter(Boolean)
                            .join(' '),
                          url: buildAbsoluteRouteUrl(detailPath),
                          imageUrl: profile.imageUrl,
                        })
                      }
                      aria-label={`Share ${item.name}`}
                      title="Share fellowship"
                      className="p-2 rounded-lg text-slate-500 hover:text-blue-700 hover:bg-blue-50 transition-colors cursor-pointer shrink-0"
                    >
                      <Share2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
