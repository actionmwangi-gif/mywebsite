import { useEffect, useRef, useState } from 'react';
import type { ChangeEvent, FormEvent } from 'react';
import type { User } from 'firebase/auth';
import { addDoc, collection, doc, serverTimestamp, updateDoc } from 'firebase/firestore';
import { ImagePlus, Loader2, Trash2, Upload, X } from 'lucide-react';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { COVER_PRESETS } from '../lib/videoUtils';
import { ANNOUNCEMENT_TYPES, FIELD_LIMITS } from '../types/media';
import type { AnnouncementRecord, AnnouncementType, VisibilityStatus } from '../types/media';

interface PostAnnouncementModalProps {
  user: User;
  editingAnnouncement: AnnouncementRecord | null;
  onClose: () => void;
}

const MAX_PHOTO_BYTES = 15 * 1024 * 1024;
const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'image/gif'];

function isValidPhotoUrl(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed) return true;
  if (trimmed.startsWith('/api/images/view/')) {
    return /^\/api\/images\/view\/[a-f0-9-]+\.(jpg|jpeg|png|webp|gif)$/i.test(trimmed);
  }
  if (trimmed.startsWith('/src/assets/images/') || trimmed.startsWith('/assets/')) {
    return true;
  }
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function PostAnnouncementModal({
  user,
  editingAnnouncement,
  onClose,
}: PostAnnouncementModalProps) {
  const [title, setTitle] = useState(editingAnnouncement?.title || '');
  const [type, setType] = useState<AnnouncementType>(
    editingAnnouncement?.type || 'Upcoming Event'
  );
  const [eventDate, setEventDate] = useState(editingAnnouncement?.eventDate || '');
  const [eventTime, setEventTime] = useState(editingAnnouncement?.eventTime || '');
  const [location, setLocation] = useState(
    editingAnnouncement?.location || 'FGCK Shiloh Sanctuary, Nakuru'
  );
  const [photoUrl, setPhotoUrl] = useState(editingAnnouncement?.photoUrl || '');
  const [showPhotoControls, setShowPhotoControls] = useState(Boolean(editingAnnouncement?.photoUrl));
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [body, setBody] = useState(editingAnnouncement?.body || '');
  const [pinned, setPinned] = useState(editingAnnouncement?.pinned || false);
  const [visibility, setVisibility] = useState<VisibilityStatus>(
    editingAnnouncement?.visibility || 'published'
  );
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const handlePhotoFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setErrorMsg('');
    const mime = file.type.toLowerCase();
    if (!ALLOWED_IMAGE_TYPES.includes(mime)) {
      setErrorMsg('Please select a JPG, PNG, WebP, or GIF image file.');
      return;
    }
    if (file.size > MAX_PHOTO_BYTES) {
      setErrorMsg('Photo must be 15 MB or smaller.');
      return;
    }

    setUploadingPhoto(true);
    try {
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
        throw new Error(data.error || 'Failed to upload photo.');
      }
      setPhotoUrl(data.photoUrl);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to upload photo right now.');
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    const cleanTitle = title.trim().slice(0, FIELD_LIMITS.TITLE_MAX);
    const cleanBody = body.trim().slice(0, FIELD_LIMITS.DESCRIPTION_MAX);
    const cleanDate = eventDate.trim().slice(0, FIELD_LIMITS.DATE_MAX);
    const cleanTime = eventTime.trim().slice(0, FIELD_LIMITS.TIME_MAX);
    const cleanLocation = location.trim().slice(0, FIELD_LIMITS.LOCATION_MAX);
    const cleanPhotoUrl = showPhotoControls ? photoUrl.trim().slice(0, FIELD_LIMITS.URL_MAX) : '';

    if (cleanTitle.length < FIELD_LIMITS.TITLE_MIN) {
      setErrorMsg('Please enter an event or announcement headline.');
      return;
    }
    if (cleanBody.length < 2) {
      setErrorMsg('Please enter the announcement details.');
      return;
    }
    if (cleanPhotoUrl && !isValidPhotoUrl(cleanPhotoUrl)) {
      setErrorMsg('Please provide a valid image URL (https://...) or upload a photo.');
      return;
    }

    setSaving(true);
    const authorName = (user.displayName || user.email?.split('@')[0] || 'Shiloh Admin')
      .trim()
      .slice(0, FIELD_LIMITS.AUTHOR_NAME_MAX);

    try {
      if (editingAnnouncement) {
        const path = `announcements/${editingAnnouncement.id}`;
        try {
          const updates: Record<string, unknown> = {
            title: cleanTitle,
            body: cleanBody,
            type,
            eventDate: cleanDate,
            eventTime: cleanTime,
            location: cleanLocation,
            pinned,
            visibility,
            updatedAt: serverTimestamp(),
          };
          if (cleanPhotoUrl || editingAnnouncement.photoUrl) {
            updates.photoUrl = cleanPhotoUrl;
          }
          await updateDoc(doc(db, 'announcements', editingAnnouncement.id), updates);
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, path);
        }
      } else {
        const path = 'announcements';
        try {
          const docData: Record<string, unknown> = {
            title: cleanTitle,
            body: cleanBody,
            type,
            eventDate: cleanDate,
            eventTime: cleanTime,
            location: cleanLocation,
            pinned,
            visibility,
            rsvpCount: 0,
            authorUid: user.uid,
            authorName,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          };
          if (cleanPhotoUrl) {
            docData.photoUrl = cleanPhotoUrl;
          }
          await addDoc(collection(db, 'announcements'), docData);
        } catch (err) {
          handleFirestoreError(err, OperationType.CREATE, path);
        }
      }
      onClose();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to save update.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-sm overflow-y-auto p-4 sm:p-6 flex items-start justify-center"
      role="dialog"
      aria-modal="true"
      aria-label={editingAnnouncement ? 'Edit Update' : 'Post Update'}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-xl bg-white border border-blue-100 rounded-2xl overflow-hidden my-8 shadow-xl">
        <div className="px-6 py-4 bg-blue-50/70 border-b border-blue-100 flex items-center justify-between">
          <div>
            <p className="text-xs font-medium uppercase tracking-widest text-blue-700">
              Church Bulletin
            </p>
            <h2 className="font-display text-xl font-semibold text-[#0B1F44]">
              {editingAnnouncement ? 'Edit Board Update' : 'Post Event or Announcement'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="w-10 h-10 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-blue-100/70 flex items-center justify-center cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5 sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700">Headline *</label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                maxLength={FIELD_LIMITS.TITLE_MAX}
                placeholder="e.g. Thanksgiving & Miracle Sunday Service"
                className="w-full h-11 px-3.5 text-sm bg-white border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-700/30"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-slate-700">Notice Type</label>
              <select
                value={type}
                onChange={(e) => setType(e.target.value as AnnouncementType)}
                className="w-full h-11 px-3 text-sm bg-white border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-700/30"
              >
                {ANNOUNCEMENT_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-slate-700">
                Event Date (Optional)
              </label>
              <input
                type="date"
                value={eventDate}
                onChange={(e) => setEventDate(e.target.value)}
                className="w-full h-11 px-3 text-sm bg-white border border-slate-200 rounded-lg text-slate-900 tabular-nums focus:outline-none focus:ring-2 focus:ring-blue-700/30"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-slate-700">
                Time (Optional)
              </label>
              <input
                type="text"
                value={eventTime}
                onChange={(e) => setEventTime(e.target.value)}
                maxLength={FIELD_LIMITS.TIME_MAX}
                placeholder="e.g. 09:00 AM - 01:00 PM"
                className="w-full h-11 px-3.5 text-sm bg-white border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-700/30"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-slate-700">Location</label>
              <input
                type="text"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                maxLength={FIELD_LIMITS.LOCATION_MAX}
                placeholder="FGCK Shiloh Sanctuary, Nakuru"
                className="w-full h-11 px-3.5 text-sm bg-white border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-700/30"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-slate-700">
              Details &amp; Information *
            </label>
            <textarea
              required
              value={body}
              onChange={(e) => setBody(e.target.value)}
              maxLength={FIELD_LIMITS.DESCRIPTION_MAX}
              rows={4}
              placeholder="Share service details, guest ministers, youth outreach plans, or prayer instructions..."
              className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-700/30"
            />
          </div>

          {/* Optional Photo Section — Only shown when needed */}
          <div className="pt-1">
            {!showPhotoControls ? (
              <button
                type="button"
                onClick={() => setShowPhotoControls(true)}
                className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-blue-800 bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded-lg transition-colors cursor-pointer"
              >
                <ImagePlus className="w-4 h-4" aria-hidden="true" />
                <span>Add Photo (Optional — only if needed)</span>
              </button>
            ) : (
              <div className="p-4 rounded-xl bg-blue-50/50 border border-blue-200/80 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-semibold text-[#0B1F44] inline-flex items-center gap-1.5">
                    <ImagePlus className="w-4 h-4 text-blue-700" aria-hidden="true" />
                    <span>Post Photo (Optional)</span>
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setPhotoUrl('');
                      setShowPhotoControls(false);
                    }}
                    className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-red-700 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Remove Photo</span>
                  </button>
                </div>

                {photoUrl && (
                  <div className="aspect-[16/9] w-full rounded-lg overflow-hidden border border-blue-200 bg-white">
                    <img
                      src={photoUrl}
                      alt="Post preview"
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  </div>
                )}

                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp,image/gif"
                    onChange={handlePhotoFileChange}
                    className="hidden"
                  />
                  <button
                    type="button"
                    disabled={uploadingPhoto}
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex items-center justify-center gap-2 px-3.5 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-60 rounded-lg transition-colors cursor-pointer shrink-0"
                  >
                    {uploadingPhoto ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                        <span>Uploading...</span>
                      </>
                    ) : (
                      <>
                        <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Upload Photo</span>
                      </>
                    )}
                  </button>
                  <input
                    type="text"
                    value={photoUrl}
                    onChange={(e) => setPhotoUrl(e.target.value)}
                    maxLength={FIELD_LIMITS.URL_MAX}
                    placeholder="Or paste an image URL (https://...)"
                    className="flex-1 min-w-0 px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-700/30"
                  />
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {COVER_PRESETS.map((preset) => (
                    <button
                      key={preset.label}
                      type="button"
                      onClick={() => setPhotoUrl(preset.url)}
                      className={`px-2.5 py-1 text-[11px] font-medium rounded-md border transition-colors cursor-pointer ${
                        photoUrl === preset.url
                          ? 'bg-blue-700 text-white border-blue-700'
                          : 'bg-white text-slate-700 border-blue-200 hover:bg-blue-50'
                      }`}
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 pt-2 border-t border-slate-200">
            <div className="inline-flex p-1 bg-blue-50 border border-blue-100 rounded-lg">
              {(['published', 'draft'] as const).map((status) => (
                <button
                  key={status}
                  type="button"
                  onClick={() => setVisibility(status)}
                  className={`px-3 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                    visibility === status
                      ? 'bg-white text-blue-900 shadow-sm'
                      : 'text-slate-600 hover:text-blue-900'
                  }`}
                >
                  {status === 'published' ? 'Published' : 'Draft'}
                </button>
              ))}
            </div>

            <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={pinned}
                onChange={(e) => setPinned(e.target.checked)}
                className="w-4 h-4 accent-blue-700 rounded"
              />
              <span>Pin to top of board</span>
            </label>
          </div>

          {errorMsg && (
            <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3.5 py-2.5">
              {errorMsg}
            </p>
          )}

          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving || uploadingPhoto}
              className="px-6 py-2.5 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-50 rounded-lg transition-colors cursor-pointer"
            >
              {saving
                ? 'Saving...'
                : editingAnnouncement
                ? 'Save Changes'
                : 'Publish Notice'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
