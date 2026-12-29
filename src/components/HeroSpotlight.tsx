import { Camera, Download, Pencil, Play, Share2, Video } from 'lucide-react';
import { isValidImageUrl } from '../lib/photoUpload';
import {
  createImageSharePayload,
  getImageDownloadUrl,
  getShareBaseUrl,
  triggerFileDownload,
} from '../lib/shareUtils';
import type { SharePayload } from '../lib/shareUtils';
import {
  CHURCH_LOGO_URL,
  formatReadableDate,
  getCategoryFallbackCover,
  SANCTUARY_IMAGES,
} from '../lib/videoUtils';
import type { SiteConfig, VideoRecord } from '../types/media';

interface HeroSpotlightProps {
  siteConfig: SiteConfig;
  featuredVideo: VideoRecord | null;
  publishedVideosCount: number;
  upcomingEventsCount: number;
  isAdmin: boolean;
  onWatchVideo: (video: VideoRecord) => void;
  onOpenUpload: () => void;
  onOpenEditSite: () => void;
  onShare: (payload: SharePayload) => void;
}

export function HeroSpotlight({
  siteConfig,
  featuredVideo,
  publishedVideosCount,
  upcomingEventsCount,
  isAdmin,
  onWatchVideo,
  onOpenUpload,
  onOpenEditSite,
  onShare,
}: HeroSpotlightProps) {
  const activeLogoUrl =
    siteConfig.logoUrl && siteConfig.logoUrl.trim() && isValidImageUrl(siteConfig.logoUrl)
      ? siteConfig.logoUrl.trim()
      : CHURCH_LOGO_URL;
  const heroCover =
    siteConfig.heroPhotoUrl &&
    siteConfig.heroPhotoUrl.trim() &&
    isValidImageUrl(siteConfig.heroPhotoUrl)
      ? siteConfig.heroPhotoUrl.trim()
      : SANCTUARY_IMAGES.hero;

  const coverSrc = featuredVideo
    ? featuredVideo.thumbnailUrl || getCategoryFallbackCover(featuredVideo.category)
    : heroCover;
  const coverTitle = featuredVideo
    ? `${featuredVideo.title} cover`
    : 'FGCK Shiloh Worship Centre Nakuru';

  const handleDownloadCover = () => {
    const dl = getImageDownloadUrl(coverSrc, coverTitle);
    triggerFileDownload(dl.url, dl.filename);
  };

  return (
    <section
      id="top"
      className="relative overflow-hidden border-b border-sky-300/40 bg-gradient-to-br from-[#0B1F44] via-[#164296] to-[#0EA5E9]"
    >
      {/* Subtle luminous background accents */}
      <div
        className="pointer-events-none absolute -top-28 -left-24 w-96 h-96 rounded-full bg-sky-300/20 blur-3xl"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute -bottom-32 right-0 w-[28rem] h-[28rem] rounded-full bg-cyan-300/20 blur-3xl"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute top-1/3 left-1/2 -translate-x-1/2 w-[36rem] h-64 rounded-full bg-indigo-400/15 blur-3xl"
        aria-hidden="true"
      />

      <div className="relative max-w-[1280px] mx-auto px-5 sm:px-8 pt-10 pb-12 lg:pt-12 lg:pb-14">
        {/* Grand Full-Width Church Name Masthead */}
        <div className="relative pb-8 mb-8 lg:pb-10 lg:mb-10 border-b border-white/25">
          {isAdmin && (
            <div className="flex justify-end mb-4 lg:mb-0 lg:absolute lg:top-0 lg:right-0">
              <button
                type="button"
                onClick={onOpenEditSite}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-white/15 hover:bg-white/25 border border-white/30 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer backdrop-blur-sm"
              >
                <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Edit Text &amp; Photos</span>
              </button>
            </div>
          )}

          <div className="flex flex-col sm:flex-row items-center sm:items-center gap-5 sm:gap-7 text-center sm:text-left">
            <img
              src={activeLogoUrl}
              alt="Full Gospel Churches of Kenya — Shiloh Worship Centre crest"
              className="w-24 h-24 sm:w-28 sm:h-28 lg:w-32 lg:h-32 rounded-full bg-white p-1.5 object-contain shadow-2xl ring-4 ring-amber-300/85 shrink-0"
            />
            <div className="min-w-0 flex-1 space-y-1.5">
              <h1 className="font-display font-bold text-white drop-shadow-md">
                <span
                  className="block uppercase font-bold tracking-[0.07em] text-amber-300 leading-tight"
                  style={{ fontSize: 'clamp(1.25rem, 2.75vw, 2.35rem)', textWrap: 'balance' }}
                >
                  Full Gospel Churches of Kenya
                </span>
                <span
                  className="block font-bold tracking-tight text-white leading-[0.98] mt-1"
                  style={{ fontSize: 'clamp(3rem, 7.6vw, 6.25rem)', textWrap: 'balance' }}
                >
                  Shiloh Nakuru
                </span>
              </h1>
              <p className="text-xs sm:text-sm font-semibold uppercase tracking-[0.22em] text-sky-200 pt-1">
                Worship Centre · Nakuru, Kenya
              </p>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
          {/* Left Column: Editorial Tagline & Primary Actions */}
          <div className="lg:col-span-6 flex flex-col justify-between py-1">
            <div className="space-y-4">
              <h2
                className="font-display font-semibold tracking-tight text-white leading-[1.12] drop-shadow-xs"
                style={{ fontSize: 'clamp(1.65rem, 2.8vw, 2.45rem)', textWrap: 'balance' }}
              >
                {siteConfig.heroTitle}
              </h2>

              <p className="text-base text-sky-50/90 leading-relaxed max-w-xl">
                {siteConfig.heroSubtitle}
              </p>
            </div>

            <div className="pt-8 flex flex-wrap items-center gap-4">
              {featuredVideo ? (
                <button
                  type="button"
                  onClick={() => onWatchVideo(featuredVideo)}
                  className="inline-flex items-center gap-2.5 px-6 py-3 text-sm font-semibold text-[#0B1F44] bg-white hover:bg-sky-50 rounded-lg shadow-sm transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-blue-900"
                >
                  <Play className="w-4 h-4 fill-current text-blue-700" aria-hidden="true" />
                  <span>Watch Featured Message</span>
                </button>
              ) : isAdmin ? (
                <button
                  type="button"
                  onClick={onOpenUpload}
                  className="inline-flex items-center gap-2.5 px-6 py-3 text-sm font-semibold text-[#0B1F44] bg-white hover:bg-sky-50 rounded-lg shadow-sm transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-blue-900"
                >
                  <Video className="w-4 h-4 text-blue-700" aria-hidden="true" />
                  <span>Post First Video</span>
                </button>
              ) : (
                <a
                  href="#videos"
                  className="inline-flex items-center gap-2.5 px-6 py-3 text-sm font-semibold text-[#0B1F44] bg-white hover:bg-sky-50 rounded-lg shadow-sm transition-colors whitespace-nowrap shrink-0"
                >
                  <Play className="w-4 h-4 fill-current text-blue-700" aria-hidden="true" />
                  <span>Explore Video Gallery</span>
                </a>
              )}

              <button
                type="button"
                onClick={() =>
                  onShare({
                    kind: 'site',
                    title: siteConfig.heroTitle,
                    text: `${siteConfig.heroTitle} — ${siteConfig.heroSubtitle}`,
                    url: getShareBaseUrl(),
                    imageUrl: coverSrc,
                  })
                }
                className="inline-flex items-center gap-2 px-4 py-3 text-sm font-medium text-white bg-white/15 border border-white/30 hover:bg-white/25 backdrop-blur-sm rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <Share2 className="w-4 h-4 text-sky-200" aria-hidden="true" />
                <span>Share</span>
              </button>

              <a
                href="#events"
                className="text-sm font-medium text-white hover:text-sky-200 underline underline-offset-4 decoration-sky-300/80 hover:decoration-white transition-colors whitespace-nowrap shrink-0 py-2"
              >
                Events Board
              </a>
            </div>
          </div>

          {/* Right Column: Matching-Height Visual Spotlight */}
          <div className="lg:col-span-6">
            <div className="relative h-72 sm:h-96 lg:h-full min-h-[340px] rounded-2xl overflow-hidden bg-[#0B1F44] border-2 border-white/35 shadow-2xl group">
              <img
                src={coverSrc}
                alt={
                  featuredVideo
                    ? featuredVideo.title
                    : 'Full Gospel Churches of Kenya — Shiloh Worship Centre, Nakuru'
                }
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover object-center transition-transform duration-500 ease-out group-hover:scale-[1.02]"
              />
              <div
                className="absolute inset-0 bg-gradient-to-t from-[#081733]/90 via-[#081733]/30 to-transparent"
                aria-hidden="true"
              />

              {/* Top-Left Admin Replace Photo Control */}
              {isAdmin && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onOpenEditSite();
                  }}
                  title="Replace hero photo or logo"
                  className="absolute top-3.5 left-3.5 z-10 inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#0B1F44] bg-white/95 hover:bg-blue-700 hover:text-white rounded-lg shadow-sm transition-colors cursor-pointer"
                >
                  <Camera className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Replace Photo</span>
                </button>
              )}

              {/* Top-Right Download & Share Photo Controls */}
              <div className="absolute top-3.5 right-3.5 z-10 flex items-center gap-2">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleDownloadCover();
                  }}
                  title="Download image"
                  aria-label={`Download ${coverTitle}`}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#0B1F44] bg-white/95 hover:bg-blue-700 hover:text-white rounded-lg shadow-sm transition-colors cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Save</span>
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onShare(createImageSharePayload(coverTitle, coverSrc));
                  }}
                  title="Share image"
                  aria-label={`Share ${coverTitle}`}
                  className="inline-flex items-center justify-center w-8 h-8 text-[#0B1F44] bg-white/95 hover:bg-blue-700 hover:text-white rounded-lg shadow-sm transition-colors cursor-pointer"
                >
                  <Share2 className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>

              {featuredVideo ? (
                <button
                  type="button"
                  onClick={() => onWatchVideo(featuredVideo)}
                  className="absolute inset-0 w-full h-full flex flex-col justify-end p-6 sm:p-8 text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
                >
                  <div className="flex items-end justify-between gap-4">
                    <div className="space-y-1.5 min-w-0">
                      <p className="text-xs font-medium text-sky-300 tracking-wide">
                        {featuredVideo.category} · {featuredVideo.speaker} ·{' '}
                        {formatReadableDate(featuredVideo.serviceDate, featuredVideo.createdAtMs)}
                      </p>
                      <h2 className="font-display text-xl sm:text-2xl font-semibold text-white line-clamp-2">
                        {featuredVideo.title}
                      </h2>
                    </div>
                    <span className="shrink-0 w-12 h-12 rounded-full bg-white text-blue-800 flex items-center justify-center shadow-sm group-hover:bg-blue-600 group-hover:text-white transition-colors">
                      <Play className="w-5 h-5 fill-current ml-0.5" aria-hidden="true" />
                    </span>
                  </div>
                </button>
              ) : (
                <div className="absolute inset-x-0 bottom-0 p-6 sm:p-8">
                  <p className="text-xs font-semibold uppercase tracking-wider text-amber-300">
                    Full Gospel Churches of Kenya
                  </p>
                  <p className="font-display text-2xl font-semibold text-white mt-1">
                    Shiloh Nakuru · Worshipping in Spirit &amp; Truth
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Full-Width Operational Utility Strip */}
        <div className="mt-10 pt-7 border-t border-white/25 grid grid-cols-2 lg:grid-cols-4 gap-6">
          <div>
            <p className="text-xs text-sky-200">Sunday Worship</p>
            <p className="text-sm font-semibold text-white mt-1 tabular-nums">
              {siteConfig.sundaySummary}
            </p>
          </div>
          <div>
            <p className="text-xs text-sky-200">Midweek Fellowship</p>
            <p className="text-sm font-semibold text-white mt-1 tabular-nums">
              {siteConfig.midweekSummary}
            </p>
          </div>
          <div>
            <p className="text-xs text-sky-200">Published Videos</p>
            <p className="text-sm font-semibold text-white mt-1 tabular-nums">
              {publishedVideosCount} {publishedVideosCount === 1 ? 'Message' : 'Messages'}
            </p>
          </div>
          <div>
            <p className="text-xs text-sky-200">Board Updates</p>
            <p className="text-sm font-semibold text-white mt-1 tabular-nums">
              {upcomingEventsCount} {upcomingEventsCount === 1 ? 'Active Notice' : 'Active Notices'}
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
