import { useMemo, useState } from 'react';
import {
  Download,
  Film,
  Heart,
  Pencil,
  Play,
  Plus,
  Search,
  Share2,
  Star,
  Trash2,
  X,
  Youtube,
  ExternalLink,
} from 'lucide-react';
import {
  createVideoSharePayload,
  getVideoDownloadInfo,
  triggerFileDownload,
} from '../lib/shareUtils';
import type { SharePayload } from '../lib/shareUtils';
import {
  formatReadableDate,
  getCategoryFallbackCover,
  YOUTUBE_CHANNEL_URL,
} from '../lib/videoUtils';
import { VIDEO_CATEGORIES } from '../types/media';
import type { VideoCategory, VideoRecord, VisibilityStatus } from '../types/media';

interface VideoGalleryProps {
  videos: VideoRecord[];
  loading: boolean;
  isAdmin: boolean;
  onWatchVideo: (video: VideoRecord) => void;
  onOpenUpload: () => void;
  onEditVideo: (video: VideoRecord) => void;
  onToggleFeatured: (video: VideoRecord) => void;
  onDeleteVideo: (video: VideoRecord) => void;
  onShare: (payload: SharePayload) => void;
}

export function VideoGallery({
  videos,
  loading,
  isAdmin,
  onWatchVideo,
  onOpenUpload,
  onEditVideo,
  onToggleFeatured,
  onDeleteVideo,
  onShare,
}: VideoGalleryProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<'All' | VideoCategory>('All');
  const [visibilityFilter, setVisibilityFilter] = useState<'all' | VisibilityStatus>('published');
  const [brokenImages, setBrokenImages] = useState<Record<string, boolean>>({});
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const filteredVideos = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return videos.filter((v) => {
      if (!isAdmin && v.visibility !== 'published') return false;
      if (isAdmin && visibilityFilter !== 'all' && v.visibility !== visibilityFilter) return false;
      if (selectedCategory !== 'All' && v.category !== selectedCategory) return false;
      if (!q) return true;
      return (
        v.title.toLowerCase().includes(q) ||
        v.speaker.toLowerCase().includes(q) ||
        v.series.toLowerCase().includes(q) ||
        v.description.toLowerCase().includes(q) ||
        v.category.toLowerCase().includes(q)
      );
    });
  }, [videos, searchQuery, selectedCategory, visibilityFilter, isAdmin]);

  return (
    <section
      id="videos"
      className="py-14 sm:py-18 bg-gradient-to-b from-[#E0F2FE] via-[#F0F9FF] to-[#EFF6FF]"
    >
      <div className="max-w-[1280px] mx-auto px-5 sm:px-8">
        {/* Section Header + Search + Admin Action */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 pb-8 border-b border-sky-200/90">
          <div className="space-y-2">
            <p className="text-xs font-medium tracking-widest uppercase text-blue-700">
              Media Library
            </p>
            <h2 className="font-display text-3xl font-semibold tracking-tight text-[#0B1F44]">
              Watch &amp; Stream Messages
            </h2>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
            <div className="relative min-w-[260px] sm:w-80">
              <Search
                className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search title, preacher, or series..."
                aria-label="Search posted videos"
                className="w-full h-11 pl-10 pr-9 text-sm bg-slate-50/70 border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-700/30 focus:border-blue-700"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Clear search"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            <a
              href={YOUTUBE_CHANNEL_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-2 h-11 px-4 text-sm font-medium text-blue-900 bg-white border border-blue-200 hover:bg-blue-50 hover:border-blue-300 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <Youtube className="w-4 h-4 text-red-600" aria-hidden="true" />
              <span>YouTube Channel</span>
              <ExternalLink className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
            </a>

            {isAdmin && (
              <button
                type="button"
                onClick={onOpenUpload}
                className="inline-flex items-center justify-center gap-2 h-11 px-4 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Plus className="w-4 h-4" aria-hidden="true" />
                <span>Upload / Post Video</span>
              </button>
            )}
          </div>
        </div>

        {/* Category Segmented Controls & Admin Visibility Filter */}
        <div className="pt-6 pb-8 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div
            className="flex items-center gap-1.5 overflow-x-auto pb-1"
            role="tablist"
            aria-label="Filter videos by category"
          >
            <button
              type="button"
              role="tab"
              aria-selected={selectedCategory === 'All'}
              onClick={() => setSelectedCategory('All')}
              className={`px-3.5 py-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                selectedCategory === 'All'
                  ? 'bg-blue-700 text-white'
                  : 'bg-blue-50/80 text-slate-700 hover:bg-blue-100 hover:text-blue-950'
              }`}
            >
              All Videos
            </button>
            {VIDEO_CATEGORIES.map((category) => (
              <button
                key={category}
                type="button"
                role="tab"
                aria-selected={selectedCategory === category}
                onClick={() => setSelectedCategory(category)}
                className={`px-3.5 py-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  selectedCategory === category
                    ? 'bg-blue-700 text-white'
                    : 'bg-blue-50/80 text-slate-700 hover:bg-blue-100 hover:text-blue-950'
                }`}
              >
                {category}
              </button>
            ))}
          </div>

          {isAdmin && (
            <div className="inline-flex items-center p-1 bg-blue-50 border border-blue-100 rounded-lg self-start shrink-0">
              {(['published', 'draft', 'all'] as const).map((status) => (
                <button
                  key={status}
                  type="button"
                  onClick={() => setVisibilityFilter(status)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    visibilityFilter === status
                      ? 'bg-white text-blue-900 shadow-sm'
                      : 'text-slate-600 hover:text-blue-900'
                  }`}
                >
                  {status === 'published' ? 'Published' : status === 'draft' ? 'Drafts' : 'All'}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Loading State */}
        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-7">
            {[1, 2, 3].map((n) => (
              <div
                key={n}
                className="bg-white border border-blue-100 rounded-xl overflow-hidden animate-pulse"
              >
                <div className="aspect-video bg-blue-50" />
                <div className="p-5 space-y-3">
                  <div className="h-3 w-2/3 bg-blue-50 rounded" />
                  <div className="h-5 w-4/5 bg-slate-100 rounded" />
                  <div className="h-3 w-full bg-slate-50 rounded" />
                </div>
              </div>
            ))}
          </div>
        ) : filteredVideos.length === 0 ? (
          /* Clean Empty State */
          <div className="bg-white/90 border border-sky-200 rounded-2xl p-10 sm:p-14 text-center max-w-2xl mx-auto shadow-sm">
            <div className="w-12 h-12 rounded-xl bg-sky-50 border border-sky-200 text-blue-700 flex items-center justify-center mx-auto mb-4">
              <Film className="w-6 h-6" aria-hidden="true" />
            </div>
            <h3 className="font-display text-xl font-semibold text-[#0B1F44]">
              {searchQuery || selectedCategory !== 'All'
                ? 'No matching videos found'
                : 'No videos posted yet'}
            </h3>
            <p className="text-sm text-slate-600 mt-2 leading-relaxed max-w-md mx-auto">
              {searchQuery || selectedCategory !== 'All'
                ? 'Try clearing your search or choosing another ministry category.'
                : 'Sermons, worship sessions, and fellowship recordings posted for FGCK Shiloh Nakuru will appear here for everyone to stream.'}
            </p>
            <div className="mt-6 flex items-center justify-center gap-3">
              {(searchQuery || selectedCategory !== 'All') && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setSelectedCategory('All');
                  }}
                  className="px-4 py-2.5 text-sm font-medium text-blue-900 bg-white border border-blue-200 hover:bg-blue-50 rounded-lg transition-colors cursor-pointer"
                >
                  Reset Filters
                </button>
              )}
              {isAdmin && (
                <button
                  type="button"
                  onClick={onOpenUpload}
                  className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors cursor-pointer"
                >
                  <Plus className="w-4 h-4" aria-hidden="true" />
                  <span>Post First Video</span>
                </button>
              )}
            </div>
          </div>
        ) : (
          /* Video Cards Grid */
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-7">
            {filteredVideos.map((video) => {
              const cover =
                !brokenImages[video.id] && video.thumbnailUrl
                  ? video.thumbnailUrl
                  : getCategoryFallbackCover(video.category);
              const isConfirmingDelete = confirmDeleteId === video.id;

              return (
                <article
                  key={video.id}
                  className="bg-white border border-sky-200/80 hover:border-blue-400 rounded-xl overflow-hidden flex flex-col shadow-xs hover:shadow-md transition-all duration-200 ease-out hover:-translate-y-0.5"
                >
                  {/* Video Thumbnail Trigger */}
                  <button
                    type="button"
                    onClick={() => onWatchVideo(video)}
                    className="relative aspect-video w-full bg-[#0B1F44] overflow-hidden group cursor-pointer text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700"
                    aria-label={`Play ${video.title}`}
                  >
                    {!brokenImages[video.id] ? (
                      <img
                        src={cover}
                        alt={video.title}
                        referrerPolicy="no-referrer"
                        onError={() =>
                          setBrokenImages((prev) => ({ ...prev, [video.id]: true }))
                        }
                        className="w-full h-full object-cover transition-transform duration-300 ease-out group-hover:scale-[1.03]"
                      />
                    ) : (
                      <div className="w-full h-full bg-gradient-to-br from-[#0B1F44] via-blue-900 to-blue-800 flex flex-col items-center justify-center p-4 text-center">
                        <Film className="w-8 h-8 text-sky-300 mb-2" aria-hidden="true" />
                        <span className="text-xs font-medium text-blue-100 line-clamp-1">
                          {video.title}
                        </span>
                      </div>
                    )}

                    <div
                      className="absolute inset-0 bg-[#0B1F44]/20 group-hover:bg-[#0B1F44]/35 transition-colors flex items-center justify-center"
                      aria-hidden="true"
                    >
                      <span className="w-12 h-12 rounded-full bg-white text-blue-800 flex items-center justify-center shadow-sm transition-transform duration-200 group-hover:scale-105 group-hover:bg-blue-700 group-hover:text-white">
                        <Play className="w-5 h-5 fill-current ml-0.5" />
                      </span>
                    </div>

                    <span className="absolute bottom-2.5 right-2.5 px-2 py-0.5 rounded bg-[#0B1F44]/85 text-white text-xs font-medium tabular-nums">
                      {video.duration}
                    </span>
                  </button>

                  {/* Card Body */}
                  <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                    <div className="space-y-2">
                      {/* Zero-Pill Unboxed Metadata */}
                      <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs text-slate-500">
                        <span className="font-semibold text-blue-700">{video.category}</span>
                        <span aria-hidden="true">·</span>
                        <span>{video.speaker}</span>
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums">
                          {formatReadableDate(video.serviceDate, video.createdAtMs)}
                        </span>
                        {video.visibility === 'draft' && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="font-medium text-slate-700">Draft</span>
                          </>
                        )}
                      </div>

                      <h3 className="font-display text-lg font-semibold text-[#0B1F44] leading-snug line-clamp-2">
                        <button
                          type="button"
                          onClick={() => onWatchVideo(video)}
                          className="text-left hover:text-blue-700 transition-colors cursor-pointer"
                        >
                          {video.title}
                        </button>
                      </h3>

                      {video.series && (
                        <p className="text-xs text-slate-500 truncate">Series: {video.series}</p>
                      )}

                      {video.description && (
                        <p className="text-sm text-slate-600 line-clamp-2 leading-relaxed">
                          {video.description}
                        </p>
                      )}
                    </div>

                    {/* Footer Row */}
                    <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 text-xs text-slate-500 tabular-nums">
                        <span className="inline-flex items-center gap-1">
                          <Heart className="w-3.5 h-3.5 text-blue-700" aria-hidden="true" />
                          {video.amenCount}
                        </span>
                        <button
                          type="button"
                          onClick={() => onShare(createVideoSharePayload(video))}
                          title="Share video"
                          aria-label={`Share ${video.title}`}
                          className="p-1.5 rounded-lg text-slate-500 hover:text-blue-700 hover:bg-blue-50 transition-colors cursor-pointer"
                        >
                          <Share2 className="w-4 h-4" />
                        </button>
                        {(() => {
                          const dl = getVideoDownloadInfo(video);
                          return (
                            <button
                              type="button"
                              onClick={() => triggerFileDownload(dl.url, dl.filename)}
                              title={dl.canDownloadFile ? 'Download video' : 'Download cover image'}
                              aria-label={`${dl.label} for ${video.title}`}
                              className="p-1.5 rounded-lg text-slate-500 hover:text-blue-700 hover:bg-blue-50 transition-colors cursor-pointer"
                            >
                              <Download className="w-4 h-4" />
                            </button>
                          );
                        })()}
                      </div>

                      {isAdmin ? (
                        isConfirmingDelete ? (
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                onDeleteVideo(video);
                                setConfirmDeleteId(null);
                              }}
                              className="px-2.5 py-1 text-xs font-medium text-white bg-red-700 hover:bg-red-800 rounded cursor-pointer"
                            >
                              Confirm Delete
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="px-2 py-1 text-xs text-slate-600 hover:text-slate-900 cursor-pointer"
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => onToggleFeatured(video)}
                              title={video.featured ? 'Remove from spotlight' : 'Feature in spotlight'}
                              aria-label={
                                video.featured ? 'Remove from spotlight' : 'Feature in spotlight'
                              }
                              className={`p-2 rounded-lg transition-colors cursor-pointer ${
                                video.featured
                                  ? 'text-blue-700 bg-blue-50'
                                  : 'text-slate-400 hover:text-blue-700 hover:bg-blue-50'
                              }`}
                            >
                              <Star
                                className={`w-4 h-4 ${video.featured ? 'fill-current' : ''}`}
                              />
                            </button>
                            <button
                              type="button"
                              onClick={() => onEditVideo(video)}
                              title="Edit video details"
                              aria-label={`Edit ${video.title}`}
                              className="p-2 rounded-lg text-slate-500 hover:text-blue-700 hover:bg-blue-50 transition-colors cursor-pointer"
                            >
                              <Pencil className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(video.id)}
                              title="Delete video"
                              aria-label={`Delete ${video.title}`}
                              className="p-2 rounded-lg text-slate-400 hover:text-red-700 hover:bg-red-50 transition-colors cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        )
                      ) : (
                        <button
                          type="button"
                          onClick={() => onWatchVideo(video)}
                          className="text-xs font-semibold text-blue-700 hover:text-blue-900 transition-colors cursor-pointer whitespace-nowrap"
                        >
                          Watch Message →
                        </button>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
