import { useEffect, useMemo, useRef, useState } from 'react';
import type { ChangeEvent } from 'react';
import type { User } from 'firebase/auth';
import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import {
  ArrowLeft,
  ArrowRight,
  Calendar,
  Camera,
  Check,
  Clock,
  Copy,
  HandHeart,
  HeartHandshake,
  Loader2,
  MapPin,
  Play,
  RotateCcw,
  Share2,
  Users,
} from 'lucide-react';
import { FellowshipMembersPanel } from './FellowshipMembersPanel';
import { getFellowshipProfile } from '../data/fellowshipProfiles';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { uploadAdminImage } from '../lib/photoUpload';
import { buildAbsoluteRouteUrl } from '../lib/router';
import type { SharePayload } from '../lib/shareUtils';
import { formatReadableDate, getCategoryFallbackCover } from '../lib/videoUtils';
import type { AnnouncementRecord, MinistryItem, VideoRecord } from '../types/media';

interface FellowshipDetailPageProps {
  ministry: MinistryItem;
  allMinistries: MinistryItem[];
  storedMinistryIds: string[];
  videos: VideoRecord[];
  announcements: AnnouncementRecord[];
  user: User | null;
  isAdmin: boolean;
  onNavigate: (path: string) => void;
  onOpenFellowship: (id: string) => void;
  onWatchVideo: (video: VideoRecord) => void;
  onShare: (payload: SharePayload) => void;
}

export function FellowshipDetailPage({
  ministry,
  allMinistries,
  storedMinistryIds,
  videos,
  announcements,
  user,
  isAdmin,
  onNavigate,
  onOpenFellowship,
  onWatchVideo,
  onShare,
}: FellowshipDetailPageProps) {
  const [copiedInfo, setCopiedInfo] = useState(false);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [photoFeedback, setPhotoFeedback] = useState<{ kind: 'ok' | 'err'; text: string } | null>(
    null
  );
  const photoInputRef = useRef<HTMLInputElement>(null);

  const profile = useMemo(() => getFellowshipProfile(ministry), [ministry]);
  const detailPath = `/fellowships/${encodeURIComponent(ministry.id)}`;

  useEffect(() => {
    if (!copiedInfo) return;
    const timer = window.setTimeout(() => setCopiedInfo(false), 2200);
    return () => window.clearTimeout(timer);
  }, [copiedInfo]);

  const relatedVideos = useMemo(() => {
    const published = videos.filter((v) => v.visibility === 'published');
    const exactMatches = published.filter((v) =>
      profile.relatedVideoCategories.includes(v.category)
    );
    if (exactMatches.length > 0) return exactMatches.slice(0, 3);
    return published.slice(0, 3);
  }, [videos, profile.relatedVideoCategories]);

  const relatedEvents = useMemo(() => {
    const published = announcements.filter((a) => a.visibility === 'published');
    const keywordMatches = published.filter((item) => {
      const hay = `${item.title} ${item.body} ${item.type}`.toLowerCase();
      return profile.eventKeywords.some((kw) => hay.includes(kw));
    });
    return keywordMatches.slice(0, 3);
  }, [announcements, profile.eventKeywords]);

  const otherFellowships = useMemo(
    () => allMinistries.filter((m) => m.id !== ministry.id).slice(0, 3),
    [allMinistries, ministry.id]
  );

  async function handleCopyMeetingInfo() {
    const text = [
      `${ministry.name} — FGCK Shiloh Nakuru`,
      ministry.leaderName ? `Led by: ${ministry.leaderName}` : '',
      ministry.meetingTime ? `When: ${ministry.meetingTime}` : '',
      ministry.location ? `Where: ${ministry.location}` : '',
      buildAbsoluteRouteUrl(detailPath),
    ]
      .filter(Boolean)
      .join('\n');

    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
    }
    setCopiedInfo(true);
  }

  function handleSharePage() {
    onShare({
      kind: 'ministry',
      title: `${ministry.name} — FGCK Shiloh Nakuru`,
      text: [
        `${ministry.name} at FGCK Shiloh Nakuru.`,
        ministry.summary,
        ministry.meetingTime ? `Meets: ${ministry.meetingTime}` : '',
        ministry.location ? `Venue: ${ministry.location}` : '',
      ]
        .filter(Boolean)
        .join(' '),
      url: buildAbsoluteRouteUrl(detailPath),
      imageUrl: profile.imageUrl,
    });
  }

  async function saveFellowshipPhoto(nextPhotoUrl: string) {
    const safeId = ministry.id.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 60);
    if (!safeId) {
      throw new Error('Invalid fellowship identifier.');
    }
    const payload = {
      name: (ministry.name || 'Fellowship').trim().slice(0, 80),
      summary: (ministry.summary || 'Fellowship at FGCK Shiloh Nakuru.').trim().slice(0, 400),
      leaderName: (ministry.leaderName || '').trim().slice(0, 80),
      meetingTime: (ministry.meetingTime || '').trim().slice(0, 80),
      location: (ministry.location || '').trim().slice(0, 100),
      photoUrl: nextPhotoUrl.trim().slice(0, 500),
      sortOrder: typeof ministry.sortOrder === 'number' ? ministry.sortOrder : 0,
      active: true,
      updatedAt: serverTimestamp(),
    };
    await setDoc(doc(db, 'ministries', safeId), payload);
  }

  async function handleReplacePhotoFile(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !user) return;

    setPhotoFeedback(null);
    setPhotoBusy(true);
    try {
      const uploadedUrl = await uploadAdminImage(file, user);
      await saveFellowshipPhoto(uploadedUrl);
      setPhotoFeedback({ kind: 'ok', text: 'Photo updated' });
      window.setTimeout(() => setPhotoFeedback(null), 3000);
    } catch (err) {
      try {
        handleFirestoreError(err, OperationType.WRITE, `ministries/${ministry.id}`);
      } catch {
        setPhotoFeedback({
          kind: 'err',
          text: err instanceof Error ? err.message : 'Unable to replace photo.',
        });
      }
    } finally {
      setPhotoBusy(false);
    }
  }

  async function handleResetPhoto() {
    if (!user) return;
    setPhotoFeedback(null);
    setPhotoBusy(true);
    try {
      await saveFellowshipPhoto('');
      setPhotoFeedback({ kind: 'ok', text: 'Default photo restored' });
      window.setTimeout(() => setPhotoFeedback(null), 3000);
    } catch (err) {
      try {
        handleFirestoreError(err, OperationType.WRITE, `ministries/${ministry.id}`);
      } catch {
        setPhotoFeedback({
          kind: 'err',
          text: err instanceof Error ? err.message : 'Unable to reset photo.',
        });
      }
    } finally {
      setPhotoBusy(false);
    }
  }

  return (
    <div className="bg-gradient-to-b from-[#F8FAFC] via-white to-[#EEF2FF]">
      {/* Hero Banner with Bespoke Fellowship Photography */}
      <section className={`relative overflow-hidden bg-gradient-to-br ${profile.heroGradient} text-white`}>
        <img
          src={profile.imageUrl}
          alt={profile.imageAlt}
          className="absolute inset-0 w-full h-full object-cover opacity-35 mix-blend-luminosity"
        />
        <div
          className="absolute inset-0 bg-gradient-to-t from-slate-950/85 via-slate-950/45 to-slate-950/35"
          aria-hidden="true"
        />

        <div className="relative max-w-[1280px] mx-auto px-5 sm:px-8 py-12 sm:py-16 lg:py-20">
          {/* Breadcrumb */}
          <nav aria-label="Breadcrumb" className="text-xs text-sky-200 mb-6 flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => onNavigate('/')}
              className="hover:text-white hover:underline underline-offset-4 cursor-pointer"
            >
              Home
            </button>
            <span aria-hidden="true">/</span>
            <button
              type="button"
              onClick={() => onNavigate('/fellowships')}
              className="hover:text-white hover:underline underline-offset-4 cursor-pointer"
            >
              Fellowships
            </button>
            <span aria-hidden="true">/</span>
            <span className="text-white font-medium">{ministry.name}</span>
          </nav>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-end">
            <div className="lg:col-span-7 space-y-4">
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-sky-200 inline-flex items-center gap-2">
                <Users className="w-4 h-4" aria-hidden="true" />
                <span>{ministry.leaderName || 'FGCK Shiloh Fellowship'}</span>
              </p>
              <h1
                className="font-display text-3xl sm:text-5xl font-semibold tracking-tight leading-tight"
                style={{ textWrap: 'balance' }}
              >
                {ministry.name}
              </h1>
              <p className="text-base sm:text-lg text-blue-100 leading-relaxed max-w-2xl">
                {profile.tagline}
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => onNavigate('/fellowships')}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-xs font-semibold text-white bg-white/15 hover:bg-white/25 border border-white/25 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>All Fellowships</span>
                </button>
                <button
                  type="button"
                  onClick={handleSharePage}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-xs font-semibold text-[#0B1F44] bg-white hover:bg-sky-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Share2 className="w-3.5 h-3.5 text-blue-700" aria-hidden="true" />
                  <span>Share This Fellowship</span>
                </button>
              </div>
            </div>

            <div className="lg:col-span-5 space-y-2">
              <div className="relative rounded-2xl overflow-hidden border border-white/20 shadow-2xl aspect-[16/10] bg-slate-900">
                <img
                  src={profile.imageUrl}
                  alt={profile.imageAlt}
                  className="w-full h-full object-cover"
                />
                {isAdmin && user && (
                  <div className="absolute top-3 right-3 z-10 flex items-center gap-2">
                    <input
                      ref={photoInputRef}
                      type="file"
                      accept="image/jpeg,image/png,image/webp,image/gif"
                      onChange={handleReplacePhotoFile}
                      className="hidden"
                    />
                    {ministry.photoUrl?.trim() && (
                      <button
                        type="button"
                        disabled={photoBusy}
                        onClick={handleResetPhoto}
                        title="Restore default photo"
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium text-slate-900 bg-white/95 hover:bg-slate-100 disabled:opacity-60 shadow-sm transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Reset</span>
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={photoBusy}
                      onClick={() => photoInputRef.current?.click()}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-[#0B1F44] bg-white/95 hover:bg-blue-700 hover:text-white disabled:opacity-60 shadow-sm transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      {photoBusy ? (
                        <>
                          <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                          <span>Uploading...</span>
                        </>
                      ) : (
                        <>
                          <Camera className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Replace Photo</span>
                        </>
                      )}
                    </button>
                  </div>
                )}
              </div>
              {photoFeedback && (
                <p
                  className={`text-xs font-medium px-3 py-1.5 rounded-lg inline-block ${
                    photoFeedback.kind === 'ok'
                      ? 'bg-emerald-500/20 text-emerald-100 border border-emerald-300/30'
                      : 'bg-red-500/25 text-red-100 border border-red-300/30'
                  }`}
                >
                  {photoFeedback.text}
                </p>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Main Content Layout */}
      <section className="max-w-[1280px] mx-auto px-5 sm:px-8 py-12 sm:py-16">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start">
          {/* Left Main Editorial Column */}
          <div className="lg:col-span-8 space-y-10">
            {/* About */}
            <div className="space-y-4">
              <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#0B1F44]">
                About {ministry.name}
              </h2>
              <p className="text-base text-slate-800 font-medium leading-relaxed">
                {ministry.summary}
              </p>
              {profile.aboutParagraphs.map((paragraph, idx) => (
                <p key={idx} className="text-sm sm:text-base text-slate-600 leading-relaxed">
                  {paragraph}
                </p>
              ))}
            </div>

            {/* Scripture Anchor */}
            <figure className={`rounded-2xl border ${profile.accentBorder} ${profile.accentSoftBg} p-6 sm:p-8`}>
              <blockquote className="font-display text-xl sm:text-2xl font-medium text-[#0B1F44] leading-snug">
                &ldquo;{profile.scriptureQuote}&rdquo;
              </blockquote>
              <figcaption className={`mt-3 text-xs font-semibold uppercase tracking-wider ${profile.accentText}`}>
                {profile.scriptureRef}
              </figcaption>
            </figure>

            {/* Focus Areas */}
            <div className="space-y-5">
              <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#0B1F44]">
                What We Do Together
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                {profile.focusAreas.map((area, idx) => (
                  <div
                    key={area.title}
                    className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-2"
                  >
                    <p className={`text-xs font-semibold tabular-nums ${profile.accentText}`}>
                      {String(idx + 1).padStart(2, '0')}
                    </p>
                    <h3 className="font-display text-lg font-semibold text-[#0B1F44]">
                      {area.title}
                    </h3>
                    <p className="text-sm text-slate-600 leading-relaxed">{area.description}</p>
                  </div>
                ))}
              </div>
            </div>

            {/* Admin-Only Fellowship Members Roster */}
            {isAdmin && user && (
              <FellowshipMembersPanel
                ministry={ministry}
                allMinistries={allMinistries}
                storedMinistryIds={storedMinistryIds}
                user={user}
              />
            )}

            {/* Related Events (shown when announcements match) */}
            {relatedEvents.length > 0 && (
              <div className="space-y-5">
                <div className="flex items-end justify-between gap-4">
                  <h2 className="font-display text-2xl font-semibold text-[#0B1F44]">
                    Related Announcements &amp; Events
                  </h2>
                  <button
                    type="button"
                    onClick={() => onNavigate('/events')}
                    className="text-xs font-semibold text-blue-700 hover:text-blue-900 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    View All Events →
                  </button>
                </div>
                <div className="space-y-4">
                  {relatedEvents.map((event) => (
                    <article
                      key={event.id}
                      className="bg-white rounded-2xl border border-sky-200 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-xs"
                    >
                      <div className="space-y-1.5 min-w-0">
                        <p className="text-xs font-semibold text-blue-700">{event.type}</p>
                        <h3 className="font-display text-lg font-semibold text-[#0B1F44]">
                          {event.title}
                        </h3>
                        <p className="text-sm text-slate-600 line-clamp-2">{event.body}</p>
                        <div className="flex flex-wrap items-center gap-4 text-xs text-slate-500 pt-1">
                          {event.eventDate && (
                            <span className="inline-flex items-center gap-1 tabular-nums">
                              <Calendar className="w-3.5 h-3.5 text-blue-700" aria-hidden="true" />
                              {formatReadableDate(event.eventDate)}
                            </span>
                          )}
                          {event.eventTime && (
                            <span className="inline-flex items-center gap-1 tabular-nums">
                              <Clock className="w-3.5 h-3.5 text-blue-700" aria-hidden="true" />
                              {event.eventTime}
                            </span>
                          )}
                          {event.location && (
                            <span className="inline-flex items-center gap-1">
                              <MapPin className="w-3.5 h-3.5 text-blue-700" aria-hidden="true" />
                              {event.location}
                            </span>
                          )}
                        </div>
                      </div>
                    </article>
                  ))}
                </div>
              </div>
            )}

            {/* Related Videos */}
            {relatedVideos.length > 0 && (
              <div className="space-y-5">
                <div className="flex items-end justify-between gap-4">
                  <h2 className="font-display text-2xl font-semibold text-[#0B1F44]">
                    Messages &amp; Worship to Watch
                  </h2>
                  <button
                    type="button"
                    onClick={() => onNavigate('/videos')}
                    className="text-xs font-semibold text-blue-700 hover:text-blue-900 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Full Video Library →
                  </button>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
                  {relatedVideos.map((video) => {
                    const thumb = video.thumbnailUrl || getCategoryFallbackCover(video.category);
                    return (
                      <button
                        key={video.id}
                        type="button"
                        onClick={() => onWatchVideo(video)}
                        className="group bg-white rounded-2xl border border-slate-200 hover:border-blue-300 overflow-hidden text-left shadow-xs hover:shadow-md transition-all cursor-pointer flex flex-col"
                      >
                        <div className="relative aspect-video bg-slate-900 overflow-hidden">
                          <img
                            src={thumb}
                            alt={video.title}
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                          />
                          <div className="absolute inset-0 bg-slate-950/25 flex items-center justify-center">
                            <span className="w-10 h-10 rounded-full bg-white/95 text-blue-800 flex items-center justify-center shadow-md">
                              <Play className="w-4 h-4 fill-current ml-0.5" aria-hidden="true" />
                            </span>
                          </div>
                        </div>
                        <div className="p-4 space-y-1">
                          <p className="text-[11px] font-semibold text-blue-700">
                            {video.category}
                          </p>
                          <h3 className="font-display text-sm font-semibold text-[#0B1F44] line-clamp-2 leading-snug">
                            {video.title}
                          </h3>
                          <p className="text-xs text-slate-500 truncate">{video.speaker}</p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* Right Sticky Info Sidebar */}
          <aside className="lg:col-span-4 space-y-6 lg:sticky lg:top-24">
            {/* Gathering Details */}
            <div className="bg-white rounded-2xl border border-sky-200 shadow-sm overflow-hidden">
              <div
                className={`h-1.5 w-full bg-gradient-to-r ${profile.heroGradient}`}
                aria-hidden="true"
              />
              <div className="p-6 space-y-5">
                <h2 className="font-display text-xl font-semibold text-[#0B1F44]">
                  Gathering Details
                </h2>

                <dl className="space-y-4 text-sm">
                  {ministry.meetingTime && (
                    <div className="flex items-start gap-3">
                      <Clock className="w-4 h-4 text-blue-700 shrink-0 mt-0.5" aria-hidden="true" />
                      <div>
                        <dt className="text-xs font-medium text-slate-500">When We Meet</dt>
                        <dd className="font-semibold text-[#0B1F44] tabular-nums">
                          {ministry.meetingTime}
                        </dd>
                      </div>
                    </div>
                  )}
                  {ministry.location && (
                    <div className="flex items-start gap-3">
                      <MapPin className="w-4 h-4 text-blue-700 shrink-0 mt-0.5" aria-hidden="true" />
                      <div>
                        <dt className="text-xs font-medium text-slate-500">Location</dt>
                        <dd className="font-semibold text-[#0B1F44]">{ministry.location}</dd>
                      </div>
                    </div>
                  )}
                  {ministry.leaderName && (
                    <div className="flex items-start gap-3">
                      <Users className="w-4 h-4 text-blue-700 shrink-0 mt-0.5" aria-hidden="true" />
                      <div>
                        <dt className="text-xs font-medium text-slate-500">Led By</dt>
                        <dd className="font-semibold text-[#0B1F44]">{ministry.leaderName}</dd>
                      </div>
                    </div>
                  )}
                </dl>

                <div className="pt-4 border-t border-slate-100">
                  <p className="text-xs font-medium text-slate-500 mb-1">Who Can Join</p>
                  <p className="text-sm text-slate-700 leading-relaxed">{profile.whoCanJoin}</p>
                </div>

                <div className="space-y-2.5 pt-1">
                  <button
                    type="button"
                    onClick={handleCopyMeetingInfo}
                    className={`w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-sm font-semibold transition-colors cursor-pointer ${profile.accentButton}`}
                  >
                    {copiedInfo ? (
                      <>
                        <Check className="w-4 h-4" aria-hidden="true" />
                        <span>Meeting Info Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-4 h-4" aria-hidden="true" />
                        <span>Copy Meeting Details</span>
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigate('/visit')}
                    className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-sm font-semibold text-[#0B1F44] bg-sky-50 hover:bg-sky-100 border border-sky-200 transition-colors cursor-pointer"
                  >
                    <MapPin className="w-4 h-4 text-blue-700" aria-hidden="true" />
                    <span>Directions &amp; Map</span>
                  </button>
                </div>
              </div>
            </div>

            {/* How to Join */}
            <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4 shadow-xs">
              <h2 className="font-display text-xl font-semibold text-[#0B1F44]">
                How to Get Involved
              </h2>
              <ol className="space-y-3">
                {profile.howToJoinSteps.map((step, idx) => (
                  <li key={idx} className="flex items-start gap-3 text-sm text-slate-700">
                    <span
                      className={`w-6 h-6 rounded-full ${profile.accentSoftBg} ${profile.accentText} text-xs font-semibold flex items-center justify-center shrink-0 tabular-nums mt-0.5`}
                    >
                      {idx + 1}
                    </span>
                    <span className="leading-relaxed">{step}</span>
                  </li>
                ))}
              </ol>

              <div className="pt-4 border-t border-slate-100 grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => onNavigate('/prayer')}
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-lg text-xs font-semibold text-blue-900 bg-blue-50 hover:bg-blue-100 transition-colors cursor-pointer"
                >
                  <HeartHandshake className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Pray With Us</span>
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('/give')}
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-lg text-xs font-semibold text-emerald-900 bg-emerald-50 hover:bg-emerald-100 transition-colors cursor-pointer"
                >
                  <HandHeart className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Support</span>
                </button>
              </div>
            </div>
          </aside>
        </div>
      </section>

      {/* Explore Other Fellowships */}
      {otherFellowships.length > 0 && (
        <section className="py-14 border-t border-indigo-200/70 bg-gradient-to-br from-[#EEF2FF] via-[#F8FAFC] to-[#E0F2FE]">
          <div className="max-w-[1280px] mx-auto px-5 sm:px-8 space-y-8">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.18em] text-indigo-700 mb-1.5">
                  Keep Exploring
                </p>
                <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#0B1F44]">
                  Other Fellowships at Shiloh
                </h2>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('/fellowships')}
                className="inline-flex items-center gap-1.5 text-sm font-semibold text-blue-700 hover:text-blue-900 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span>View All Fellowships</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {otherFellowships.map((other) => {
                const otherProfile = getFellowshipProfile(other);
                return (
                  <button
                    key={other.id}
                    type="button"
                    onClick={() => onOpenFellowship(other.id)}
                    className="group bg-white rounded-2xl border border-indigo-100 hover:border-blue-300 overflow-hidden text-left shadow-xs hover:shadow-md transition-all cursor-pointer flex flex-col"
                  >
                    <div className="relative aspect-[16/10] overflow-hidden bg-slate-900">
                      <img
                        src={otherProfile.imageUrl}
                        alt={otherProfile.imageAlt}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                      />
                    </div>
                    <div className="p-5 space-y-1.5 flex-1 flex flex-col justify-between">
                      <div>
                        <h3 className="font-display text-lg font-semibold text-[#0B1F44] group-hover:text-blue-800 transition-colors">
                          {other.name}
                        </h3>
                        <p className="text-xs text-slate-600 line-clamp-2 mt-1">{other.summary}</p>
                      </div>
                      <p className="text-xs font-semibold text-blue-700 pt-3 inline-flex items-center gap-1">
                        <span>Open page</span>
                        <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
