import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import type { User } from 'firebase/auth';
import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { X } from 'lucide-react';
import { PhotoUploadField } from './PhotoUploadField';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { isValidImageUrl } from '../lib/photoUpload';
import { CHURCH_LOGO_URL, SANCTUARY_IMAGES } from '../lib/videoUtils';
import type { SiteConfig } from '../types/media';

interface EditSiteModalProps {
  config: SiteConfig;
  user: User;
  onClose: () => void;
}

export function EditSiteModal({ config, user, onClose }: EditSiteModalProps) {
  const [heroPhotoUrl, setHeroPhotoUrl] = useState(config.heroPhotoUrl || '');
  const [logoUrl, setLogoUrl] = useState(config.logoUrl || '');
  const [heroKicker, setHeroKicker] = useState(config.heroKicker);
  const [heroTitle, setHeroTitle] = useState(config.heroTitle);
  const [heroSubtitle, setHeroSubtitle] = useState(config.heroSubtitle);
  const [sundaySummary, setSundaySummary] = useState(config.sundaySummary);
  const [midweekSummary, setMidweekSummary] = useState(config.midweekSummary);
  const [aboutTitle, setAboutTitle] = useState(config.aboutTitle);
  const [aboutBody1, setAboutBody1] = useState(config.aboutBody1);
  const [aboutBody2, setAboutBody2] = useState(config.aboutBody2);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    const cleanHeroPhoto = heroPhotoUrl.trim().slice(0, 500);
    const cleanLogo = logoUrl.trim().slice(0, 500);

    if (!isValidImageUrl(cleanHeroPhoto) || !isValidImageUrl(cleanLogo)) {
      setErrorMsg('Please use valid uploaded images or http/https image URLs.');
      return;
    }

    const payload = {
      heroKicker: heroKicker.trim().slice(0, 120),
      heroTitle: heroTitle.trim().slice(0, 140),
      heroSubtitle: heroSubtitle.trim().slice(0, 600),
      sundaySummary: sundaySummary.trim().slice(0, 80),
      midweekSummary: midweekSummary.trim().slice(0, 80),
      aboutTitle: aboutTitle.trim().slice(0, 140),
      aboutBody1: aboutBody1.trim().slice(0, 1000),
      aboutBody2: aboutBody2.trim().slice(0, 1000),
      heroPhotoUrl: cleanHeroPhoto,
      logoUrl: cleanLogo,
      updatedAt: serverTimestamp(),
    };

    if (payload.heroTitle.length < 2 || payload.aboutTitle.length < 2) {
      setErrorMsg('Please provide valid headlines for both the Hero and About sections.');
      return;
    }

    setSaving(true);
    const path = 'siteConfig/sanctuary';
    try {
      await setDoc(doc(db, 'siteConfig', 'sanctuary'), payload);
      onClose();
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, path);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-sm overflow-y-auto p-4 sm:p-6 flex items-start justify-center"
      role="dialog"
      aria-modal="true"
      aria-label="Edit Sanctuary Content"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-2xl bg-white border border-blue-100 rounded-2xl overflow-hidden my-6 shadow-xl">
        <div className="px-6 py-4 bg-blue-50/70 border-b border-blue-100 flex items-center justify-between">
          <div>
            <p className="text-xs font-medium uppercase tracking-widest text-blue-700">
              Sanctuary Editor
            </p>
            <h2 className="font-display text-xl font-semibold text-slate-900">
              Edit Hero, Photos &amp; About Text
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close editor"
            className="w-10 h-10 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-blue-100/70 flex items-center justify-center cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div className="space-y-4 pb-4 border-b border-slate-200">
            <PhotoUploadField
              label="Home Page Sanctuary Photo"
              value={heroPhotoUrl}
              defaultPreviewUrl={SANCTUARY_IMAGES.hero}
              user={user}
              onChange={setHeroPhotoUrl}
              previewShape="landscape"
              helperText="JPG, PNG, WebP or GIF (max 15 MB)"
            />

            <PhotoUploadField
              label="Church Crest / Logo"
              value={logoUrl}
              defaultPreviewUrl={CHURCH_LOGO_URL}
              user={user}
              onChange={setLogoUrl}
              previewShape="circle"
              helperText="Shown in header, masthead & footer"
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-slate-700">Top Tagline</label>
            <input
              type="text"
              required
              value={heroKicker}
              onChange={(e) => setHeroKicker(e.target.value)}
              maxLength={120}
              className="w-full h-11 px-3.5 text-sm bg-white border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-700/30 focus:border-blue-700"
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-slate-700">Main Hero Headline</label>
            <input
              type="text"
              required
              value={heroTitle}
              onChange={(e) => setHeroTitle(e.target.value)}
              maxLength={140}
              className="w-full h-11 px-3.5 text-sm bg-white border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-700/30 focus:border-blue-700"
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-slate-700">Hero Description</label>
            <textarea
              required
              value={heroSubtitle}
              onChange={(e) => setHeroSubtitle(e.target.value)}
              maxLength={600}
              rows={2}
              className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-700/30 focus:border-blue-700"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-slate-700">
                Sunday Summary (Top Ribbon)
              </label>
              <input
                type="text"
                required
                value={sundaySummary}
                onChange={(e) => setSundaySummary(e.target.value)}
                maxLength={80}
                className="w-full h-11 px-3.5 text-sm bg-white border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-700/30 focus:border-blue-700"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-slate-700">
                Midweek Summary (Top Ribbon)
              </label>
              <input
                type="text"
                required
                value={midweekSummary}
                onChange={(e) => setMidweekSummary(e.target.value)}
                maxLength={80}
                className="w-full h-11 px-3.5 text-sm bg-white border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-700/30 focus:border-blue-700"
              />
            </div>
          </div>

          <div className="pt-2 border-t border-slate-200 space-y-4">
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-slate-700">About Section Title</label>
              <input
                type="text"
                required
                value={aboutTitle}
                onChange={(e) => setAboutTitle(e.target.value)}
                maxLength={140}
                className="w-full h-11 px-3.5 text-sm bg-white border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-700/30 focus:border-blue-700"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-slate-700">
                About Paragraph 1
              </label>
              <textarea
                required
                value={aboutBody1}
                onChange={(e) => setAboutBody1(e.target.value)}
                maxLength={1000}
                rows={3}
                className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-700/30 focus:border-blue-700"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-slate-700">
                About Paragraph 2 (Optional)
              </label>
              <textarea
                value={aboutBody2}
                onChange={(e) => setAboutBody2(e.target.value)}
                maxLength={1000}
                rows={2}
                className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-700/30 focus:border-blue-700"
              />
            </div>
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
              disabled={saving}
              className="px-6 py-2.5 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-50 rounded-lg transition-colors cursor-pointer"
            >
              {saving ? 'Saving...' : 'Save Changes'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
