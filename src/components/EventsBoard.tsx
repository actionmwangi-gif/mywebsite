import { useMemo, useState } from 'react';
import type { User } from 'firebase/auth';
import { doc, getDoc, serverTimestamp, writeBatch } from 'firebase/firestore';
import {
  Calendar,
  Check,
  Download,
  MapPin,
  Pencil,
  Pin,
  Plus,
  Share2,
  Trash2,
  Users,
} from 'lucide-react';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  createEventSharePayload,
  getImageDownloadUrl,
  triggerFileDownload,
} from '../lib/shareUtils';
import type { SharePayload } from '../lib/shareUtils';
import { formatReadableDate } from '../lib/videoUtils';
import { ANNOUNCEMENT_TYPES, FIELD_LIMITS } from '../types/media';
import type { AnnouncementRecord, AnnouncementType, VisibilityStatus } from '../types/media';

interface EventsBoardProps {
  announcements: AnnouncementRecord[];
  loading: boolean;
  user: User | null;
  isAdmin: boolean;
  highlightedEventId?: string | null;
  onRequestSignIn: () => void;
  onOpenNewAnnouncement: () => void;
  onEditAnnouncement: (item: AnnouncementRecord) => void;
  onTogglePin: (item: AnnouncementRecord) => void;
  onDeleteAnnouncement: (item: AnnouncementRecord) => void;
  onShare: (payload: SharePayload) => void;
}

export function EventsBoard({
  announcements,
  loading,
  user,
  isAdmin,
  highlightedEventId,
  onRequestSignIn,
  onOpenNewAnnouncement,
  onEditAnnouncement,
  onTogglePin,
  onDeleteAnnouncement,
  onShare,
}: EventsBoardProps) {
  const [selectedType, setSelectedType] = useState<'All' | AnnouncementType>('All');
  const [visibilityFilter, setVisibilityFilter] = useState<'all' | VisibilityStatus>('published');
  const [rsvpedMap, setRsvpedMap] = useState<Record<string, boolean>>({});
  const [busyRsvpId, setBusyRsvpId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [brokenPhotos, setBrokenPhotos] = useState<Record<string, boolean>>({});
  const [boardError, setBoardError] = useState('');

  const visibleNotices = useMemo(() => {
    return announcements
      .filter((item) => {
        if (!isAdmin && item.visibility !== 'published') return false;
        if (isAdmin && visibilityFilter !== 'all' && item.visibility !== visibilityFilter) return false;
        if (selectedType !== 'All' && item.type !== selectedType) return false;
        return true;
      })
      .sort((a, b) => {
        if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
        return b.createdAtMs - a.createdAtMs;
      });
  }, [announcements, isAdmin, visibilityFilter, selectedType]);

  const handleRsvp = async (item: AnnouncementRecord) => {
    setBoardError('');
    if (!user) {
      onRequestSignIn();
      return;
    }
    if (!user.emailVerified) {
      setBoardError('Please use a verified Google account to confirm attendance.');
      return;
    }
    if (rsvpedMap[item.id] || busyRsvpId === item.id || item.visibility !== 'published') return;

    setBusyRsvpId(item.id);
    try {
      const rsvpRef = doc(db, 'announcements', item.id, 'rsvps', user.uid);
      const existingSnap = await getDoc(rsvpRef);
      if (existingSnap.exists()) {
        setRsvpedMap((prev) => ({ ...prev, [item.id]: true }));
        setBusyRsvpId(null);
        return;
      }

      const batch = writeBatch(db);
      const attendeeName = (user.displayName || user.email?.split('@')[0] || 'Shiloh Member')
        .trim()
        .slice(0, FIELD_LIMITS.AUTHOR_NAME_MAX);

      batch.set(rsvpRef, {
        uid: user.uid,
        attendeeName,
        createdAt: serverTimestamp(),
      });
      batch.update(doc(db, 'announcements', item.id), {
        rsvpCount: item.rsvpCount + 1,
        updatedAt: serverTimestamp(),
      });

      await batch.commit();
      setRsvpedMap((prev) => ({ ...prev, [item.id]: true }));
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `announcements/${item.id}/rsvps/${user.uid}`);
    } finally {
      setBusyRsvpId(null);
    }
  };

  return (
    <section
      id="events"
      className="relative overflow-hidden py-16 sm:py-20 bg-gradient-to-br from-[#DBEAFE] via-[#E0F2FE] to-[#E0E7FF] border-y border-sky-200/90"
    >
      <div className="relative max-w-[1280px] mx-auto px-5 sm:px-8">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 pb-8 border-b border-blue-300/60">
          <div className="space-y-2 max-w-2xl">
            <p className="text-xs font-medium tracking-widest uppercase text-blue-700">
              Church Bulletin
            </p>
            <h2 className="font-display text-3xl font-semibold tracking-tight text-[#0B1F44]">
              Events &amp; Announcements Board
            </h2>
            <p className="text-sm text-slate-600 leading-relaxed">
              Stay informed on upcoming fellowships, crusade dates, midweek prayer gatherings, and
              ministry notices from FGCK Shiloh Nakuru.
            </p>
          </div>

          {isAdmin && (
            <button
              type="button"
              onClick={onOpenNewAnnouncement}
              className="inline-flex items-center justify-center gap-2 h-11 px-5 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer self-start lg:self-auto"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              <span>Post Update</span>
            </button>
          )}
        </div>

        {/* Filter Controls */}
        <div className="pt-6 pb-8 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div
            className="flex items-center gap-1.5 overflow-x-auto pb-1"
            role="tablist"
            aria-label="Filter announcements"
          >
            <button
              type="button"
              role="tab"
              aria-selected={selectedType === 'All'}
              onClick={() => setSelectedType('All')}
              className={`px-3.5 py-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                selectedType === 'All'
                  ? 'bg-blue-700 text-white'
                  : 'bg-white text-slate-700 hover:bg-blue-100/70 hover:text-blue-950 border border-blue-100'
              }`}
            >
              All Notices
            </button>
            {ANNOUNCEMENT_TYPES.map((type) => (
              <button
                key={type}
                type="button"
                role="tab"
                aria-selected={selectedType === type}
                onClick={() => setSelectedType(type)}
                className={`px-3.5 py-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  selectedType === type
                    ? 'bg-blue-700 text-white'
                    : 'bg-white text-slate-700 hover:bg-blue-100/70 hover:text-blue-950 border border-blue-100'
                }`}
              >
                {type}
              </button>
            ))}
          </div>

          {isAdmin && (
            <div className="inline-flex items-center p-1 bg-white border border-blue-100 rounded-lg self-start shrink-0">
              {(['published', 'draft', 'all'] as const).map((status) => (
                <button
                  key={status}
                  type="button"
                  onClick={() => setVisibilityFilter(status)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    visibilityFilter === status
                      ? 'bg-blue-700 text-white'
                      : 'text-slate-600 hover:text-blue-900'
                  }`}
                >
                  {status === 'published' ? 'Published' : status === 'draft' ? 'Drafts' : 'All'}
                </button>
              ))}
            </div>
          )}
        </div>

        {boardError && (
          <p className="mb-6 text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-4 py-2.5">
            {boardError}
          </p>
        )}

        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {[1, 2].map((n) => (
              <div
                key={n}
                className="bg-white border border-blue-100 rounded-xl p-6 space-y-3 animate-pulse"
              >
                <div className="h-3 w-1/2 bg-blue-50 rounded" />
                <div className="h-5 w-3/4 bg-slate-100 rounded" />
                <div className="h-12 w-full bg-slate-50 rounded" />
              </div>
            ))}
          </div>
        ) : visibleNotices.length === 0 ? (
          <div className="bg-white border border-blue-100 rounded-2xl p-10 text-center max-w-2xl mx-auto">
            <Calendar className="w-8 h-8 text-blue-700 mx-auto mb-3" aria-hidden="true" />
            <h3 className="font-display text-xl font-semibold text-[#0B1F44]">
              No announcements posted yet
            </h3>
            <p className="text-sm text-slate-600 mt-2 leading-relaxed">
              Upcoming events, revival schedules, and ministry announcements for FGCK Shiloh Nakuru
              will appear on this board.
            </p>
            {isAdmin && (
              <button
                type="button"
                onClick={onOpenNewAnnouncement}
                className="mt-5 inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors cursor-pointer"
              >
                <Plus className="w-4 h-4" aria-hidden="true" />
                <span>Post First Update</span>
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {visibleNotices.map((item) => {
              const hasRsvped = Boolean(rsvpedMap[item.id]);
              const isConfirmingDelete = confirmDeleteId === item.id;
              const isHighlighted = highlightedEventId === item.id;
              const showPhoto = Boolean(item.photoUrl && !brokenPhotos[item.id]);

              return (
                <article
                  key={item.id}
                  id={`event-${item.id}`}
                  className={`bg-white border rounded-xl overflow-hidden flex flex-col justify-between shadow-xs hover:shadow-md transition-all ${
                    isHighlighted
                      ? 'border-blue-600 ring-2 ring-blue-700/20'
                      : 'border-sky-200/90'
                  }`}
                >
                  <div>
                    {/* Optional Event Photo */}
                    {showPhoto && item.photoUrl && (
                      <div className="relative aspect-[16/9] w-full bg-blue-50 overflow-hidden group border-b border-blue-100">
                        <img
                          src={item.photoUrl}
                          alt={item.title}
                          referrerPolicy="no-referrer"
                          onError={() =>
                            setBrokenPhotos((prev) => ({ ...prev, [item.id]: true }))
                          }
                          className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            const dl = getImageDownloadUrl(item.photoUrl!, item.title);
                            triggerFileDownload(dl.url, dl.filename);
                          }}
                          title="Download photo"
                          aria-label={`Download photo for ${item.title}`}
                          className="absolute bottom-3 right-3 inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#0B1F44] bg-white/95 hover:bg-blue-700 hover:text-white rounded-lg shadow-sm transition-colors cursor-pointer"
                        >
                          <Download className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Save Photo</span>
                        </button>
                      </div>
                    )}

                    <div className="p-6 pb-4 space-y-3">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500">
                        <span className="font-semibold text-blue-700">{item.type}</span>
                        {item.pinned && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="font-medium text-[#0B1F44] inline-flex items-center gap-1">
                              <Pin className="w-3 h-3 text-blue-700" aria-hidden="true" />
                              Pinned
                            </span>
                          </>
                        )}
                        {item.visibility === 'draft' && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="font-medium text-slate-700">Draft</span>
                          </>
                        )}
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums">
                          Posted {formatReadableDate('', item.createdAtMs)}
                        </span>
                      </div>

                      <h3 className="font-display text-xl font-semibold text-[#0B1F44] leading-snug">
                        {item.title}
                      </h3>

                      <p className="text-sm text-slate-600 leading-relaxed whitespace-pre-line">
                        {item.body}
                      </p>

                      {(item.eventDate || item.eventTime || item.location) && (
                        <div className="pt-2 flex flex-wrap gap-x-5 gap-y-2 text-xs text-slate-600">
                          {(item.eventDate || item.eventTime) && (
                            <span className="inline-flex items-center gap-1.5 tabular-nums">
                              <Calendar className="w-3.5 h-3.5 text-blue-700" aria-hidden="true" />
                              {[
                                item.eventDate ? formatReadableDate(item.eventDate) : '',
                                item.eventTime,
                              ]
                                .filter(Boolean)
                                .join(' · ')}
                            </span>
                          )}
                          {item.location && (
                            <span className="inline-flex items-center gap-1.5">
                              <MapPin className="w-3.5 h-3.5 text-blue-700" aria-hidden="true" />
                              {item.location}
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="px-6 py-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleRsvp(item)}
                        disabled={
                          hasRsvped || busyRsvpId === item.id || item.visibility !== 'published'
                        }
                        className={`inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                          hasRsvped
                            ? 'bg-blue-50 text-blue-900 border border-blue-200 cursor-default'
                            : 'bg-blue-50/70 text-blue-900 hover:bg-blue-100'
                        }`}
                      >
                        {hasRsvped ? (
                          <Check className="w-3.5 h-3.5 text-blue-700" aria-hidden="true" />
                        ) : (
                          <Users className="w-3.5 h-3.5 text-blue-700" aria-hidden="true" />
                        )}
                        <span className="tabular-nums">
                          {hasRsvped ? 'Confirmed' : "I'll Be There"} ({item.rsvpCount})
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() => onShare(createEventSharePayload(item))}
                        title="Share this update"
                        aria-label={`Share ${item.title}`}
                        className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-slate-50 border border-slate-200 hover:bg-blue-50 hover:text-blue-900 hover:border-blue-200 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                      >
                        <Share2 className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Share</span>
                      </button>
                    </div>

                    {isAdmin &&
                      (isConfirmingDelete ? (
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              onDeleteAnnouncement(item);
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
                            onClick={() => onTogglePin(item)}
                            title={item.pinned ? 'Unpin notice' : 'Pin notice to top'}
                            aria-label={item.pinned ? 'Unpin notice' : 'Pin notice to top'}
                            className={`p-2 rounded-lg transition-colors cursor-pointer ${
                              item.pinned
                                ? 'text-blue-700 bg-blue-50'
                                : 'text-slate-400 hover:text-blue-700 hover:bg-blue-50'
                            }`}
                          >
                            <Pin className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onEditAnnouncement(item)}
                            title="Edit notice"
                            aria-label={`Edit ${item.title}`}
                            className="p-2 rounded-lg text-slate-500 hover:text-blue-700 hover:bg-blue-50 transition-colors cursor-pointer"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(item.id)}
                            title="Delete notice"
                            aria-label={`Delete ${item.title}`}
                            className="p-2 rounded-lg text-slate-400 hover:text-red-700 hover:bg-red-50 transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      ))}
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
