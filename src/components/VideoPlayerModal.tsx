import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import type { User } from 'firebase/auth';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  writeBatch,
} from 'firebase/firestore';
import { Download, ExternalLink, Heart, MessageSquare, Share2, Trash2, X } from 'lucide-react';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  createVideoSharePayload,
  getImageDownloadUrl,
  getVideoDownloadInfo,
  triggerFileDownload,
} from '../lib/shareUtils';
import type { SharePayload } from '../lib/shareUtils';
import { formatReadableDate, getCategoryFallbackCover, getEmbedUrl } from '../lib/videoUtils';
import { FIELD_LIMITS } from '../types/media';
import type { VideoCommentRecord, VideoRecord } from '../types/media';

interface VideoPlayerModalProps {
  video: VideoRecord;
  user: User | null;
  isAdmin: boolean;
  onClose: () => void;
  onRequestSignIn: () => void;
  onShare: (payload: SharePayload) => void;
}

export function VideoPlayerModal({
  video,
  user,
  isAdmin,
  onClose,
  onRequestSignIn,
  onShare,
}: VideoPlayerModalProps) {
  const [comments, setComments] = useState<VideoCommentRecord[]>([]);
  const [commentsLoading, setCommentsLoading] = useState(true);
  const [commentText, setCommentText] = useState('');
  const [submittingComment, setSubmittingComment] = useState(false);
  const [hasAmened, setHasAmened] = useState(false);
  const [amenBusy, setAmenBusy] = useState(false);
  const [actionError, setActionError] = useState('');

  const embedUrl = getEmbedUrl(video.sourceType, video.videoUrl);
  const videoDownload = getVideoDownloadInfo(video);
  const coverUrl = video.thumbnailUrl || getCategoryFallbackCover(video.category);
  const coverDownload = getImageDownloadUrl(coverUrl, `${video.title}-cover`);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  useEffect(() => {
    let active = true;
    const uid = user?.uid;
    if (!uid) {
      setHasAmened(false);
      return;
    }
    const checkAmen = async () => {
      const path = `videos/${video.id}/amens/${uid}`;
      try {
        const snap = await getDoc(doc(db, 'videos', video.id, 'amens', uid));
        if (active) setHasAmened(snap.exists());
      } catch (err) {
        handleFirestoreError(err, OperationType.GET, path);
      }
    };
    void checkAmen();
    return () => {
      active = false;
    };
  }, [video.id, user?.uid]);

  useEffect(() => {
    setCommentsLoading(true);
    const path = `videos/${video.id}/comments`;
    const q = query(
      collection(db, 'videos', video.id, 'comments'),
      orderBy('createdAt', 'desc'),
      limit(40)
    );
    const unsubscribe = onSnapshot(
      q,
      (snap) => {
        const items: VideoCommentRecord[] = snap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            text: String(data.text || ''),
            authorUid: String(data.authorUid || ''),
            authorName: String(data.authorName || 'Member'),
            authorPhoto: String(data.authorPhoto || ''),
            createdAtMs:
              typeof data.createdAt?.toMillis === 'function'
                ? data.createdAt.toMillis()
                : Date.now(),
          };
        });
        setComments(items);
        setCommentsLoading(false);
      },
      (err) => {
        setCommentsLoading(false);
        handleFirestoreError(err, OperationType.LIST, path);
      }
    );
    return unsubscribe;
  }, [video.id]);

  const handleAmen = async () => {
    setActionError('');
    if (!user) {
      onRequestSignIn();
      return;
    }
    if (!user.emailVerified) {
      setActionError('Please use a verified Google account to send an Amen.');
      return;
    }
    if (hasAmened || amenBusy || video.visibility !== 'published') return;

    setAmenBusy(true);
    const batch = writeBatch(db);
    const amenRef = doc(db, 'videos', video.id, 'amens', user.uid);
    const videoRef = doc(db, 'videos', video.id);

    batch.set(amenRef, {
      uid: user.uid,
      createdAt: serverTimestamp(),
    });
    batch.update(videoRef, {
      amenCount: video.amenCount + 1,
      updatedAt: serverTimestamp(),
    });

    try {
      await batch.commit();
      setHasAmened(true);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `videos/${video.id}/amens/${user.uid}`);
    } finally {
      setAmenBusy(false);
    }
  };

  const handlePostComment = async (e: FormEvent) => {
    e.preventDefault();
    setActionError('');
    if (!user) {
      onRequestSignIn();
      return;
    }
    if (!user.emailVerified) {
      setActionError('Please sign in with a verified Google account to comment.');
      return;
    }
    const trimmed = commentText.trim().slice(0, FIELD_LIMITS.COMMENT_MAX);
    if (!trimmed || submittingComment) return;

    setSubmittingComment(true);
    const path = `videos/${video.id}/comments`;
    try {
      const displayName = (user.displayName || user.email?.split('@')[0] || 'Shiloh Member')
        .trim()
        .slice(0, FIELD_LIMITS.COMMENT_AUTHOR_NAME_MAX);
      await addDoc(collection(db, 'videos', video.id, 'comments'), {
        text: trimmed,
        authorUid: user.uid,
        authorName: displayName,
        authorPhoto: (user.photoURL || '').slice(0, 400),
        createdAt: serverTimestamp(),
      });
      setCommentText('');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, path);
    } finally {
      setSubmittingComment(false);
    }
  };

  const handleDeleteComment = async (commentId: string) => {
    const path = `videos/${video.id}/comments/${commentId}`;
    try {
      await deleteDoc(doc(db, 'videos', video.id, 'comments', commentId));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, path);
    }
  };

  const handleShare = () => {
    onShare(createVideoSharePayload(video));
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#081733]/85 backdrop-blur-sm overflow-y-auto p-3 sm:p-6 flex items-start justify-center"
      role="dialog"
      aria-modal="true"
      aria-label={video.title}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-5xl bg-white rounded-2xl overflow-hidden border border-blue-900/30 my-4 shadow-2xl">
        {/* Top Modal Bar */}
        <div className="px-5 sm:px-7 py-4 bg-[#0B1F44] text-white flex items-center justify-between gap-4">
          <div className="min-w-0">
            <p className="text-xs text-sky-300 truncate">
              {video.category} · {video.speaker} ·{' '}
              {formatReadableDate(video.serviceDate, video.createdAtMs)}
            </p>
            <h2 className="font-display text-lg sm:text-xl font-semibold text-white truncate">
              {video.title}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close video player"
            className="w-10 h-10 rounded-lg bg-blue-900/80 hover:bg-blue-800 text-blue-100 flex items-center justify-center transition-colors shrink-0 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Cinema Video Viewport */}
        <div className="bg-black aspect-video w-full">
          {embedUrl ? (
            <iframe
              src={embedUrl}
              title={video.title}
              className="w-full h-full border-0"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
              allowFullScreen
            />
          ) : (
            <video
              src={video.videoUrl}
              poster={video.thumbnailUrl || undefined}
              controls
              autoPlay
              playsInline
              preload="metadata"
              className="w-full h-full object-contain bg-black"
            />
          )}
        </div>

        {/* Video Info + Reflections Split */}
        <div className="p-5 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-8 bg-white">
          <div className="lg:col-span-7 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-blue-100">
              <div className="text-xs text-slate-600 space-x-2">
                <span className="font-semibold text-[#0B1F44]">{video.speaker}</span>
                {video.series && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>Series: {video.series}</span>
                  </>
                )}
                <span aria-hidden="true">·</span>
                <span className="tabular-nums">{video.duration}</span>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleAmen}
                  disabled={hasAmened || amenBusy || video.visibility !== 'published'}
                  className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                    hasAmened
                      ? 'bg-blue-50 text-blue-800 border border-blue-200 cursor-default'
                      : 'bg-blue-700 text-white hover:bg-blue-800'
                  }`}
                >
                  <Heart
                    className={`w-3.5 h-3.5 ${hasAmened ? 'fill-current text-blue-700' : ''}`}
                    aria-hidden="true"
                  />
                  <span className="tabular-nums">
                    {hasAmened ? 'Amen Sent' : 'Amen'} ({video.amenCount})
                  </span>
                </button>

                <button
                  type="button"
                  onClick={handleShare}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-slate-50 border border-slate-200 hover:bg-blue-50 hover:text-blue-900 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Share2 className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Share</span>
                </button>

                {videoDownload.canDownloadFile ? (
                  <>
                    <button
                      type="button"
                      onClick={() =>
                        triggerFileDownload(videoDownload.url, videoDownload.filename)
                      }
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-blue-900 bg-blue-50 border border-blue-200 hover:bg-blue-100 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <Download className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Download Video</span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        triggerFileDownload(coverDownload.url, coverDownload.filename)
                      }
                      className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-blue-50 hover:text-blue-900 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <Download className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Cover</span>
                    </button>
                  </>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() =>
                        triggerFileDownload(coverDownload.url, coverDownload.filename)
                      }
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-blue-900 bg-blue-50 border border-blue-200 hover:bg-blue-100 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <Download className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Download Cover</span>
                    </button>
                    <a
                      href={video.videoUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-blue-50 hover:text-blue-900 rounded-lg transition-colors whitespace-nowrap"
                    >
                      <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Open on {video.sourceType === 'vimeo' ? 'Vimeo' : 'YouTube'}</span>
                    </a>
                  </>
                )}
              </div>
            </div>

            {actionError && (
              <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
                {actionError}
              </p>
            )}

            <div className="space-y-2">
              <h3 className="text-sm font-semibold text-[#0B1F44]">Message Notes</h3>
              <p className="text-sm text-slate-600 leading-relaxed whitespace-pre-line">
                {video.description ||
                  'Join FGCK Shiloh Nakuru in worship and the Word. Share this recording with family and friends.'}
              </p>
            </div>
          </div>

          <div className="lg:col-span-5 lg:border-l lg:border-blue-100 lg:pl-7 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-[#0B1F44] inline-flex items-center gap-2">
                <MessageSquare className="w-4 h-4 text-blue-700" aria-hidden="true" />
                <span>Community Reflections</span>
              </h3>
              <span className="text-xs text-slate-500 tabular-nums">{comments.length}</span>
            </div>

            {video.visibility === 'published' && (
              <form onSubmit={handlePostComment} className="space-y-2">
                <textarea
                  value={commentText}
                  onChange={(e) => setCommentText(e.target.value)}
                  maxLength={FIELD_LIMITS.COMMENT_MAX}
                  rows={2}
                  placeholder={
                    user
                      ? 'Share how this message blessed you...'
                      : 'Sign in with Google to leave a reflection...'
                  }
                  className="w-full px-3.5 py-2.5 text-sm bg-slate-50/70 border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-700/30"
                />
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs text-slate-400 tabular-nums">
                    {commentText.length}/{FIELD_LIMITS.COMMENT_MAX}
                  </span>
                  {user ? (
                    <button
                      type="submit"
                      disabled={!commentText.trim() || submittingComment}
                      className="px-4 py-1.5 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-50 rounded-lg transition-colors cursor-pointer"
                    >
                      {submittingComment ? 'Posting...' : 'Post Comment'}
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={onRequestSignIn}
                      className="px-4 py-1.5 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors cursor-pointer"
                    >
                      Sign In to Comment
                    </button>
                  )}
                </div>
              </form>
            )}

            <div className="space-y-3 max-h-72 overflow-y-auto pr-1">
              {commentsLoading ? (
                <p className="text-xs text-slate-500">Loading reflections...</p>
              ) : comments.length === 0 ? (
                <p className="text-xs text-slate-500 py-3">
                  Be the first to leave an encouraging word on this message.
                </p>
              ) : (
                comments.map((comment) => (
                  <div
                    key={comment.id}
                    className="p-3 bg-blue-50/40 border border-blue-100 rounded-lg space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-[#0B1F44] truncate">
                        {comment.authorName}
                      </span>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="text-[11px] text-slate-400 tabular-nums">
                          {formatReadableDate('', comment.createdAtMs)}
                        </span>
                        {(isAdmin || user?.uid === comment.authorUid) && (
                          <button
                            type="button"
                            onClick={() => handleDeleteComment(comment.id)}
                            aria-label="Delete comment"
                            className="text-slate-400 hover:text-red-700 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                    <p className="text-xs text-slate-700 leading-relaxed whitespace-pre-line">
                      {comment.text}
                    </p>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
