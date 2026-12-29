import { useEffect, useState } from 'react';
import type { ChangeEvent, FormEvent } from 'react';
import type { User } from 'firebase/auth';
import { addDoc, collection, doc, serverTimestamp, updateDoc } from 'firebase/firestore';
import { Check, Link2, Upload, X } from 'lucide-react';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  COVER_PRESETS,
  detectVideoSource,
  getCategoryFallbackCover,
  isValidPlayableUrl,
} from '../lib/videoUtils';
import { FIELD_LIMITS, VIDEO_CATEGORIES } from '../types/media';
import type { VideoCategory, VideoRecord, VideoSourceType, VisibilityStatus } from '../types/media';

interface UploadVideoModalProps {
  user: User;
  editingVideo: VideoRecord | null;
  onClose: () => void;
}

export function UploadVideoModal({ user, editingVideo, onClose }: UploadVideoModalProps) {
  const [uploadTab, setUploadTab] = useState<'link' | 'file'>(
    editingVideo?.sourceType === 'uploaded' ? 'file' : 'link'
  );
  const [title, setTitle] = useState(editingVideo?.title || '');
  const [speaker, setSpeaker] = useState(editingVideo?.speaker || '');
  const [category, setCategory] = useState<VideoCategory>(
    editingVideo?.category || 'Sunday Service'
  );
  const [series, setSeries] = useState(editingVideo?.series || '');
  const [videoUrl, setVideoUrl] = useState(editingVideo?.videoUrl || '');
  const [sourceType, setSourceType] = useState<VideoSourceType>(
    editingVideo?.sourceType || 'youtube'
  );
  const [thumbnailUrl, setThumbnailUrl] = useState(editingVideo?.thumbnailUrl || '');
  const [duration, setDuration] = useState(editingVideo?.duration || '35:00');
  const [serviceDate, setServiceDate] = useState(
    editingVideo?.serviceDate || new Date().toISOString().slice(0, 10)
  );
  const [description, setDescription] = useState(editingVideo?.description || '');
  const [visibility, setVisibility] = useState<VisibilityStatus>(
    editingVideo?.visibility || 'published'
  );
  const [featured, setFeatured] = useState(editingVideo?.featured || false);

  const [uploadingFile, setUploadingFile] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploadedFileName, setUploadedFileName] = useState('');
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const handleUrlChange = (raw: string) => {
    setVideoUrl(raw);
    const detected = detectVideoSource(raw);
    setSourceType(detected.sourceType);
    if (detected.suggestedThumbnail && !thumbnailUrl) {
      setThumbnailUrl(detected.suggestedThumbnail);
    }
  };

  const handleFileSelect = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg('');

    const allowedTypes = ['video/mp4', 'video/webm', 'video/quicktime'];
    if (!allowedTypes.includes(file.type)) {
      setErrorMsg('Please select an MP4, WebM, or MOV video file.');
      return;
    }

    if (file.size > 150 * 1024 * 1024) {
      setErrorMsg(
        'Video file must be 150 MB or smaller for direct upload. For larger services, paste a YouTube or Vimeo link.'
      );
      return;
    }

    setUploadingFile(true);
    setUploadProgress(0);

    try {
      const idToken = await user.getIdToken();
      const result = await new Promise<{ videoUrl: string }>((resolve, reject) => {
        const xhr = new XMLHttpRequest();
        xhr.open('POST', '/api/videos/upload');
        xhr.setRequestHeader('Authorization', `Bearer ${idToken}`);
        xhr.setRequestHeader('Content-Type', file.type);

        xhr.upload.onprogress = (evt) => {
          if (evt.lengthComputable) {
            setUploadProgress(Math.round((evt.loaded / evt.total) * 100));
          }
        };

        xhr.onload = () => {
          if (xhr.status >= 200 && xhr.status < 300) {
            resolve(JSON.parse(xhr.responseText) as { videoUrl: string });
          } else {
            try {
              const parsed = JSON.parse(xhr.responseText) as { error?: string };
              reject(new Error(parsed.error || `Upload failed (${xhr.status})`));
            } catch {
              reject(new Error(`Upload failed (${xhr.status})`));
            }
          }
        };

        xhr.onerror = () => reject(new Error('Network error while uploading video file.'));
        xhr.send(file);
      });

      setVideoUrl(result.videoUrl);
      setSourceType('uploaded');
      setUploadedFileName(file.name);
      if (!title) {
        setTitle(
          file.name
            .replace(/\.[^.]+$/, '')
            .replace(/[_-]+/g, ' ')
            .slice(0, FIELD_LIMITS.TITLE_MAX)
        );
      }
      if (!thumbnailUrl) {
        setThumbnailUrl(getCategoryFallbackCover(category));
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to upload video.');
    } finally {
      setUploadingFile(false);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    const cleanTitle = title.trim().slice(0, FIELD_LIMITS.TITLE_MAX);
    const cleanSpeaker = speaker.trim().slice(0, FIELD_LIMITS.SPEAKER_MAX);
    const cleanSeries = series.trim().slice(0, FIELD_LIMITS.SERIES_MAX);
    const cleanUrl = videoUrl.trim().slice(0, FIELD_LIMITS.URL_MAX);
    const cleanThumb = (thumbnailUrl.trim() || getCategoryFallbackCover(category)).slice(
      0,
      FIELD_LIMITS.URL_MAX
    );
    const cleanDuration = (duration.trim() || '30:00').slice(0, FIELD_LIMITS.DURATION_MAX);
    const cleanDate = (serviceDate.trim() || new Date().toISOString().slice(0, 10)).slice(0, 30);
    const cleanDesc = description.trim().slice(0, FIELD_LIMITS.DESCRIPTION_MAX);

    if (cleanTitle.length < FIELD_LIMITS.TITLE_MIN) {
      setErrorMsg('Please enter a video title (at least 2 characters).');
      return;
    }
    if (cleanSpeaker.length < FIELD_LIMITS.SPEAKER_MIN) {
      setErrorMsg('Please enter the preacher, worship leader, or ministry name.');
      return;
    }
    if (!isValidPlayableUrl(cleanUrl)) {
      setErrorMsg(
        uploadTab === 'file'
          ? 'Please upload a video file first before publishing.'
          : 'Please paste a valid YouTube, Vimeo, or direct MP4/WebM video URL.'
      );
      return;
    }

    setSaving(true);
    const authorName = (user.displayName || user.email?.split('@')[0] || 'Shiloh Media Team')
      .trim()
      .slice(0, FIELD_LIMITS.AUTHOR_NAME_MAX);

    try {
      if (editingVideo) {
        const path = `videos/${editingVideo.id}`;
        try {
          await updateDoc(doc(db, 'videos', editingVideo.id), {
            title: cleanTitle,
            description: cleanDesc,
            speaker: cleanSpeaker,
            category,
            series: cleanSeries,
            sourceType,
            videoUrl: cleanUrl,
            thumbnailUrl: cleanThumb,
            duration: cleanDuration,
            serviceDate: cleanDate,
            visibility,
            featured,
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, path);
        }
      } else {
        const path = 'videos';
        try {
          await addDoc(collection(db, 'videos'), {
            title: cleanTitle,
            description: cleanDesc,
            speaker: cleanSpeaker,
            category,
            series: cleanSeries,
            sourceType,
            videoUrl: cleanUrl,
            thumbnailUrl: cleanThumb,
            duration: cleanDuration,
            serviceDate: cleanDate,
            visibility,
            featured,
            amenCount: 0,
            authorUid: user.uid,
            authorName,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.CREATE, path);
        }
      }
      onClose();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to save video.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-sm overflow-y-auto p-4 sm:p-6 flex items-start justify-center"
      role="dialog"
      aria-modal="true"
      aria-label={editingVideo ? 'Edit Video' : 'Post Video'}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-2xl bg-white border border-blue-100 rounded-2xl overflow-hidden my-6 shadow-xl">
        <div className="px-6 py-4 bg-blue-50/70 border-b border-blue-100 flex items-center justify-between">
          <div>
            <p className="text-xs font-medium uppercase tracking-widest text-blue-700">
              Shiloh Media Studio
            </p>
            <h2 className="font-display text-xl font-semibold text-[#0B1F44]">
              {editingVideo ? 'Edit Video Details' : 'Post a New Video'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close studio"
            className="w-10 h-10 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-blue-100/70 flex items-center justify-center cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-5">
          <div className="grid grid-cols-2 gap-2 p-1 bg-blue-50 rounded-lg border border-blue-100">
            <button
              type="button"
              onClick={() => setUploadTab('link')}
              className={`inline-flex items-center justify-center gap-2 py-2.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                uploadTab === 'link'
                  ? 'bg-white text-blue-900 shadow-sm'
                  : 'text-slate-600 hover:text-blue-900'
              }`}
            >
              <Link2 className="w-4 h-4" aria-hidden="true" />
              <span>Paste Video Link</span>
            </button>
            <button
              type="button"
              onClick={() => setUploadTab('file')}
              className={`inline-flex items-center justify-center gap-2 py-2.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                uploadTab === 'file'
                  ? 'bg-white text-blue-900 shadow-sm'
                  : 'text-slate-600 hover:text-blue-900'
              }`}
            >
              <Upload className="w-4 h-4" aria-hidden="true" />
              <span>Upload Video File</span>
            </button>
          </div>

          {uploadTab === 'link' ? (
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-slate-700">
                Video URL (YouTube, Vimeo, or Direct MP4/WebM)
              </label>
              <input
                type="url"
                value={videoUrl}
                onChange={(e) => handleUrlChange(e.target.value)}
                maxLength={FIELD_LIMITS.URL_MAX}
                placeholder="https://www.youtube.com/watch?v=..."
                className="w-full h-11 px-3.5 text-sm bg-white border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-700/30 focus:border-blue-700"
              />
              <p className="text-xs text-slate-500">
                Detected format: <span className="font-medium text-blue-800">{sourceType}</span>
              </p>
            </div>
          ) : (
            <div className="space-y-2">
              <label className="block text-xs font-semibold text-slate-700">
                Upload Video File (MP4, WebM, MOV · max 150 MB)
              </label>
              <label className="flex flex-col items-center justify-center gap-2 px-4 py-6 bg-blue-50/40 border border-dashed border-blue-300 hover:border-blue-600 rounded-xl cursor-pointer transition-colors">
                <Upload className="w-6 h-6 text-blue-700" aria-hidden="true" />
                <span className="text-sm font-medium text-slate-800">
                  {uploadingFile
                    ? `Uploading video (${uploadProgress}%)...`
                    : uploadedFileName || (sourceType === 'uploaded' && videoUrl)
                    ? `Ready: ${uploadedFileName || videoUrl}`
                    : 'Choose a video file from your device'}
                </span>
                <input
                  type="file"
                  accept="video/mp4,video/webm,video/quicktime"
                  onChange={handleFileSelect}
                  disabled={uploadingFile}
                  className="sr-only"
                />
              </label>
              {uploadingFile && (
                <div className="w-full h-2 bg-blue-100 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-blue-700 transition-all duration-150"
                    style={{ width: `${uploadProgress}%` }}
                  />
                </div>
              )}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-slate-700">Video Title *</label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                maxLength={FIELD_LIMITS.TITLE_MAX}
                placeholder="e.g. Walking in Covenant Grace"
                className="w-full h-11 px-3.5 text-sm bg-white border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-700/30"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-slate-700">
                Preacher / Ministry *
              </label>
              <input
                type="text"
                required
                value={speaker}
                onChange={(e) => setSpeaker(e.target.value)}
                maxLength={FIELD_LIMITS.SPEAKER_MAX}
                placeholder="e.g. Pastor Mwangi / Shiloh Choir"
                className="w-full h-11 px-3.5 text-sm bg-white border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-700/30"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            <div className="space-y-1.5 sm:col-span-2 lg:col-span-1">
              <label className="block text-xs font-semibold text-slate-700">Category</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as VideoCategory)}
                className="w-full h-11 px-3 text-sm bg-white border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-700/30"
              >
                {VIDEO_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-slate-700">
                Series (Optional)
              </label>
              <input
                type="text"
                value={series}
                onChange={(e) => setSeries(e.target.value)}
                maxLength={FIELD_LIMITS.SERIES_MAX}
                placeholder="e.g. Faith Series"
                className="w-full h-11 px-3 text-sm bg-white border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-700/30"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-slate-700">Service Date</label>
              <input
                type="date"
                value={serviceDate}
                onChange={(e) => setServiceDate(e.target.value)}
                className="w-full h-11 px-3 text-sm bg-white border border-slate-200 rounded-lg text-slate-900 tabular-nums focus:outline-none focus:ring-2 focus:ring-blue-700/30"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-slate-700">Duration</label>
              <input
                type="text"
                value={duration}
                onChange={(e) => setDuration(e.target.value)}
                maxLength={FIELD_LIMITS.DURATION_MAX}
                placeholder="42:15"
                className="w-full h-11 px-3 text-sm bg-white border border-slate-200 rounded-lg text-slate-900 tabular-nums focus:outline-none focus:ring-2 focus:ring-blue-700/30"
              />
            </div>
          </div>

          <div className="space-y-2">
            <label className="block text-xs font-semibold text-slate-700">
              Cover Image (Auto-filled for YouTube or choose a Sanctuary Cover)
            </label>
            <div className="grid grid-cols-5 gap-2">
              {COVER_PRESETS.map((preset) => {
                const selected = thumbnailUrl === preset.url;
                return (
                  <button
                    key={preset.url}
                    type="button"
                    onClick={() => setThumbnailUrl(preset.url)}
                    className={`relative aspect-video rounded-lg overflow-hidden border transition-all cursor-pointer ${
                      selected
                        ? 'border-blue-700 ring-2 ring-blue-700/30'
                        : 'border-slate-200 opacity-85 hover:opacity-100'
                    }`}
                    title={preset.label}
                  >
                    <img
                      src={preset.url}
                      alt={preset.label}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                    {selected && (
                      <span className="absolute top-1 right-1 w-5 h-5 rounded-full bg-blue-700 text-white flex items-center justify-center">
                        <Check className="w-3 h-3" />
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
            <input
              type="text"
              value={thumbnailUrl}
              onChange={(e) => setThumbnailUrl(e.target.value)}
              maxLength={FIELD_LIMITS.URL_MAX}
              placeholder="Optional custom cover image URL"
              className="w-full h-10 px-3.5 text-xs bg-white border border-slate-200 rounded-lg text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-700/30"
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-slate-700">
              Sermon Notes &amp; Scripture References
            </label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              maxLength={FIELD_LIMITS.DESCRIPTION_MAX}
              rows={3}
              placeholder="Key scriptures, prayer points, or summary for the congregation..."
              className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-700/30"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 pt-2 border-t border-slate-200">
            <div className="flex items-center gap-3">
              <label className="text-xs font-semibold text-slate-700">Visibility:</label>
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
                    {status === 'published' ? 'Published' : 'Save as Draft'}
                  </button>
                ))}
              </div>
            </div>

            <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={featured}
                onChange={(e) => setFeatured(e.target.checked)}
                className="w-4 h-4 accent-blue-700 rounded"
              />
              <span>Feature in Hero Spotlight</span>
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
              disabled={saving || uploadingFile}
              className="px-6 py-2.5 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-50 rounded-lg transition-colors cursor-pointer"
            >
              {saving
                ? 'Saving...'
                : editingVideo
                ? 'Save Changes'
                : visibility === 'published'
                ? 'Publish Video'
                : 'Save Draft'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
