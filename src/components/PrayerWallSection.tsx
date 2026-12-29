import { useMemo, useState } from 'react';
import type { FormEvent } from 'react';
import type { User } from 'firebase/auth';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  serverTimestamp,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import {
  Check,
  CheckCircle2,
  HandHeart,
  Lock,
  Share2,
  Trash2,
} from 'lucide-react';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { buildSectionShareUrl } from '../lib/shareUtils';
import type { SharePayload } from '../lib/shareUtils';
import { CHURCH_LOGO_URL, formatReadableDate } from '../lib/videoUtils';
import { PRAYER_CATEGORIES } from '../types/media';
import type {
  PrayerCategory,
  PrayerRequestRecord,
  PrayerVisibility,
} from '../types/media';

interface PrayerWallSectionProps {
  requests: PrayerRequestRecord[];
  loading: boolean;
  user: User | null;
  isAdmin: boolean;
  onRequestSignIn: () => void;
  onShare: (payload: SharePayload) => void;
}

type WallFilter = 'all' | 'open' | 'answered' | 'private';

export function PrayerWallSection({
  requests,
  loading,
  user,
  isAdmin,
  onRequestSignIn,
  onShare,
}: PrayerWallSectionProps) {
  // Form state
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<PrayerCategory>('Guidance');
  const [message, setMessage] = useState('');
  const [requesterName, setRequesterName] = useState('');
  const [isAnonymous, setIsAnonymous] = useState(false);
  const [visibility, setVisibility] = useState<PrayerVisibility>('public');
  const [contactInfo, setContactInfo] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');
  const [formSuccess, setFormSuccess] = useState('');

  // Wall state
  const [filter, setFilter] = useState<WallFilter>('all');
  const [prayedMap, setPrayedMap] = useState<Record<string, boolean>>({});
  const [busyId, setBusyId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [wallNotice, setWallNotice] = useState('');

  const filteredRequests = useMemo(() => {
    return requests
      .filter((req) => {
        if (!isAdmin && req.visibility !== 'public') return false;
        if (filter === 'private') return req.visibility === 'private';
        if (filter === 'open') return req.status === 'open' && req.visibility === 'public';
        if (filter === 'answered') return req.status === 'answered' && req.visibility === 'public';
        return isAdmin ? req.visibility === 'public' : true;
      })
      .sort((a, b) => b.createdAtMs - a.createdAtMs);
  }, [requests, filter, isAdmin]);

  const privateCount = useMemo(
    () => (isAdmin ? requests.filter((r) => r.visibility === 'private').length : 0),
    [requests, isAdmin]
  );

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFormError('');
    setFormSuccess('');

    const cleanTitle = title.trim().slice(0, 120);
    const cleanMessage = message.trim().slice(0, 1200);
    if (cleanTitle.length < 2) {
      setFormError('Please add a short title for your prayer request.');
      return;
    }
    if (cleanMessage.length < 5) {
      setFormError('Please share a few words describing how we can pray with you.');
      return;
    }

    const displayName = isAnonymous
      ? 'Anonymous'
      : (requesterName.trim() || user?.displayName?.trim() || 'Anonymous').slice(0, 80);

    const safeContact = visibility === 'private' ? contactInfo.trim().slice(0, 80) : '';

    setSubmitting(true);
    try {
      await addDoc(collection(db, 'prayerRequests'), {
        title: cleanTitle,
        message: cleanMessage,
        category,
        requesterName: displayName,
        contactInfo: safeContact,
        isAnonymous,
        visibility,
        status: 'open',
        prayerCount: 0,
        authorUid: user?.uid || '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      setTitle('');
      setMessage('');
      setRequesterName('');
      setContactInfo('');
      setFormSuccess(
        visibility === 'private'
          ? 'Your private prayer request has been sent to our pastoral team.'
          : 'Your prayer request has been posted to the Shiloh Prayer Wall.'
      );
      window.setTimeout(() => setFormSuccess(''), 6000);
    } catch (err) {
      setFormError('Unable to submit your prayer request right now. Please try again.');
      handleFirestoreError(err, OperationType.CREATE, 'prayerRequests');
    } finally {
      setSubmitting(false);
    }
  };

  const handlePrayForRequest = async (item: PrayerRequestRecord) => {
    setWallNotice('');
    if (!user) {
      onRequestSignIn();
      return;
    }
    if (!user.emailVerified) {
      setWallNotice('Please sign in with a verified Google account to record your prayer.');
      return;
    }
    if (prayedMap[item.id] || busyId === item.id || item.visibility !== 'public') return;

    setBusyId(item.id);
    try {
      const markerRef = doc(db, 'prayerRequests', item.id, 'prayers', user.uid);
      const markerSnap = await getDoc(markerRef);
      if (markerSnap.exists()) {
        setPrayedMap((prev) => ({ ...prev, [item.id]: true }));
        setBusyId(null);
        return;
      }

      const batch = writeBatch(db);
      batch.set(markerRef, {
        uid: user.uid,
        createdAt: serverTimestamp(),
      });
      batch.update(doc(db, 'prayerRequests', item.id), {
        prayerCount: item.prayerCount + 1,
        updatedAt: serverTimestamp(),
      });
      await batch.commit();
      setPrayedMap((prev) => ({ ...prev, [item.id]: true }));
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `prayerRequests/${item.id}/prayers/${user.uid}`);
    } finally {
      setBusyId(null);
    }
  };

  const handleToggleAnswered = async (item: PrayerRequestRecord) => {
    if (!isAdmin) return;
    setBusyId(item.id);
    try {
      await updateDoc(doc(db, 'prayerRequests', item.id), {
        status: item.status === 'answered' ? 'open' : 'answered',
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `prayerRequests/${item.id}`);
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (item: PrayerRequestRecord) => {
    setBusyId(item.id);
    try {
      await deleteDoc(doc(db, 'prayerRequests', item.id));
      setConfirmDeleteId(null);
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `prayerRequests/${item.id}`);
    } finally {
      setBusyId(null);
    }
  };

  const handleShareRequest = (item: PrayerRequestRecord) => {
    onShare({
      kind: 'prayer',
      title: `Prayer Request: ${item.title}`,
      text: `Please stand in prayer with FGCK Shiloh Nakuru — "${item.title}" (${item.category}): ${item.message.slice(0, 180)}`,
      url: buildSectionShareUrl('#prayer'),
      imageUrl: CHURCH_LOGO_URL,
    });
  };

  return (
    <section
      id="prayer"
      className="relative overflow-hidden py-16 sm:py-20 bg-gradient-to-br from-[#0B224A] via-[#123C6E] to-[#0E7490] text-white"
    >
      <div
        className="pointer-events-none absolute -top-24 left-10 w-80 h-80 rounded-full bg-cyan-300/20 blur-3xl"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute -bottom-24 right-10 w-96 h-96 rounded-full bg-blue-300/20 blur-3xl"
        aria-hidden="true"
      />

      <div className="relative max-w-[1280px] mx-auto px-5 sm:px-8 space-y-10">
        {/* Section Header */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b border-white/20">
          <div className="space-y-2 max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-widest text-sky-200 inline-flex items-center gap-1.5">
              <HandHeart className="w-4 h-4" aria-hidden="true" />
              <span>Pastoral Care &amp; Intercession</span>
            </p>
            <h2
              className="font-display text-3xl font-semibold tracking-tight text-white"
              style={{ textWrap: 'balance' }}
            >
              Prayer Request Wall
            </h2>
            <p className="text-sm text-sky-100/90 leading-relaxed">
              Share a burden or a praise report with our church family. Post openly, anonymously, or
              confidentially for our pastors and intercessory team alone.
            </p>
          </div>
          <button
            type="button"
            onClick={() =>
              onShare({
                kind: 'prayer',
                title: 'Prayer Wall — FGCK Shiloh Nakuru',
                text: 'Send a prayer request or join FGCK Shiloh Nakuru in praying for one another.',
                url: buildSectionShareUrl('#prayer'),
                imageUrl: CHURCH_LOGO_URL,
              })
            }
            className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold text-white bg-white/15 hover:bg-white/25 border border-white/30 rounded-lg transition-colors whitespace-nowrap shrink-0 self-start md:self-auto cursor-pointer"
          >
            <Share2 className="w-3.5 h-3.5 text-sky-200" aria-hidden="true" />
            <span>Share Prayer Wall</span>
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Left: Prayer Request Submission Form */}
          <div className="lg:col-span-5 bg-white text-slate-900 rounded-2xl border border-sky-200 shadow-lg p-6 space-y-5">
            <div className="space-y-1">
              <h3 className="font-display text-xl font-semibold text-[#0B1F44]">
                Submit a Prayer Request
              </h3>
              <p className="text-xs text-slate-500">
                No account required. Every request is lifted up in prayer by our team.
              </p>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              {/* Visibility Toggle */}
              <div className="grid grid-cols-2 gap-1.5 p-1 bg-slate-100 rounded-lg">
                <button
                  type="button"
                  onClick={() => setVisibility('public')}
                  className={`py-2 px-3 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                    visibility === 'public'
                      ? 'bg-white text-[#0B1F44] shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Public Wall
                </button>
                <button
                  type="button"
                  onClick={() => setVisibility('private')}
                  className={`inline-flex items-center justify-center gap-1.5 py-2 px-3 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                    visibility === 'private'
                      ? 'bg-white text-[#0B1F44] shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Lock className="w-3 h-3" aria-hidden="true" />
                  <span>Pastors Only</span>
                </button>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="prayer-title"
                  className="block text-xs font-semibold text-slate-700"
                >
                  Short Subject *
                </label>
                <input
                  id="prayer-title"
                  type="text"
                  required
                  maxLength={120}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Healing for my mother, Job breakthrough"
                  className="w-full h-11 px-3.5 text-sm bg-white border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-700/25 focus:border-blue-600"
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="prayer-category"
                  className="block text-xs font-semibold text-slate-700"
                >
                  Category
                </label>
                <select
                  id="prayer-category"
                  value={category}
                  onChange={(e) => setCategory(e.target.value as PrayerCategory)}
                  className="w-full h-11 px-3 text-sm bg-white border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-700/25 focus:border-blue-600"
                >
                  {PRAYER_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="prayer-message"
                  className="block text-xs font-semibold text-slate-700"
                >
                  Prayer Request or Praise Report *
                </label>
                <textarea
                  id="prayer-message"
                  required
                  maxLength={1200}
                  rows={4}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="Share how our church family can stand with you in prayer…"
                  className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-200 rounded-lg text-slate-900 leading-relaxed focus:outline-none focus:ring-2 focus:ring-blue-700/25 focus:border-blue-600 resize-y"
                />
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="prayer-name"
                    className="block text-xs font-semibold text-slate-700"
                  >
                    Your Name (Optional)
                  </label>
                  <label className="inline-flex items-center gap-1.5 text-xs text-slate-600 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={isAnonymous}
                      onChange={(e) => setIsAnonymous(e.target.checked)}
                      className="w-3.5 h-3.5 accent-blue-700 rounded"
                    />
                    <span>Post anonymously</span>
                  </label>
                </div>
                <input
                  id="prayer-name"
                  type="text"
                  maxLength={80}
                  disabled={isAnonymous}
                  value={isAnonymous ? '' : requesterName}
                  onChange={(e) => setRequesterName(e.target.value)}
                  placeholder={isAnonymous ? 'Displayed as Anonymous' : user?.displayName || 'Your name'}
                  className="w-full h-11 px-3.5 text-sm bg-white disabled:bg-slate-50 disabled:text-slate-400 border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-700/25 focus:border-blue-600"
                />
              </div>

              {visibility === 'private' && (
                <div className="space-y-1.5">
                  <label
                    htmlFor="prayer-contact"
                    className="block text-xs font-semibold text-slate-700"
                  >
                    Optional Phone or Email for Pastoral Follow-up
                  </label>
                  <input
                    id="prayer-contact"
                    type="text"
                    maxLength={80}
                    value={contactInfo}
                    onChange={(e) => setContactInfo(e.target.value)}
                    placeholder="Only visible to pastors & church admin"
                    className="w-full h-11 px-3.5 text-sm bg-sky-50/60 border border-sky-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-700/25 focus:border-blue-600"
                  />
                </div>
              )}

              {formError && (
                <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3.5 py-2.5">
                  {formError}
                </p>
              )}

              {formSuccess && (
                <p className="text-xs text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg px-3.5 py-2.5">
                  {formSuccess}
                </p>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-3 px-5 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-60 rounded-lg transition-colors cursor-pointer"
              >
                {submitting
                  ? 'Sending…'
                  : visibility === 'private'
                  ? 'Send Confidential Request'
                  : 'Post to Prayer Wall'}
              </button>
            </form>
          </div>

          {/* Right: Community Prayer Wall Feed */}
          <div className="lg:col-span-7 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div
                className="flex flex-wrap items-center gap-1.5"
                role="tablist"
                aria-label="Filter prayer requests"
              >
                {(
                  [
                    { id: 'all', label: 'All Public' },
                    { id: 'open', label: 'Open' },
                    { id: 'answered', label: 'Answered' },
                    ...(isAdmin
                      ? [{ id: 'private' as const, label: `Pastoral Inbox (${privateCount})` }]
                      : []),
                  ] as Array<{ id: WallFilter; label: string }>
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={filter === tab.id}
                    onClick={() => setFilter(tab.id)}
                    className={`px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      filter === tab.id
                        ? 'bg-white text-[#0B1F44]'
                        : 'bg-white/15 text-sky-100 hover:bg-white/25'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            {wallNotice && (
              <p className="text-xs text-amber-100 bg-amber-900/50 border border-amber-300/40 rounded-lg px-4 py-2.5">
                {wallNotice}
              </p>
            )}

            {loading ? (
              <div className="space-y-4">
                {[1, 2].map((n) => (
                  <div
                    key={n}
                    className="bg-white/95 rounded-2xl p-6 space-y-3 animate-pulse"
                  >
                    <div className="h-3 w-1/3 bg-sky-100 rounded" />
                    <div className="h-5 w-2/3 bg-slate-200 rounded" />
                    <div className="h-10 w-full bg-slate-100 rounded" />
                  </div>
                ))}
              </div>
            ) : filteredRequests.length === 0 ? (
              <div className="bg-white/10 backdrop-blur-xs border border-white/20 rounded-2xl p-10 text-center space-y-2">
                <HandHeart className="w-8 h-8 text-sky-200 mx-auto" aria-hidden="true" />
                <h3 className="font-display text-xl font-semibold text-white">
                  {filter === 'private'
                    ? 'No private requests yet'
                    : filter === 'answered'
                    ? 'No answered prayers marked yet'
                    : 'Be the first to share a prayer request'}
                </h3>
                <p className="text-sm text-sky-100/85 max-w-md mx-auto leading-relaxed">
                  Our pastors and members stand ready to pray with you in faith and love.
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                {filteredRequests.map((item) => {
                  const hasPrayed = Boolean(prayedMap[item.id]);
                  const canDelete = isAdmin || (Boolean(user) && item.authorUid === user?.uid);
                  const isConfirming = confirmDeleteId === item.id;

                  return (
                    <article
                      key={item.id}
                      className="bg-white text-slate-900 rounded-2xl border border-sky-200/80 shadow-sm p-5 sm:p-6 space-y-3"
                    >
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500">
                        <span className="font-semibold text-blue-700">{item.category}</span>
                        <span aria-hidden="true">·</span>
                        <span>{item.requesterName}</span>
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums">
                          {formatReadableDate('', item.createdAtMs)}
                        </span>
                        {item.visibility === 'private' && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="inline-flex items-center gap-1 font-semibold text-amber-800">
                              <Lock className="w-3 h-3" aria-hidden="true" />
                              Confidential
                            </span>
                          </>
                        )}
                        {item.status === 'answered' && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="inline-flex items-center gap-1 font-semibold text-emerald-700">
                              <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                              Answered
                            </span>
                          </>
                        )}
                      </div>

                      <h3 className="font-display text-lg font-semibold text-[#0B1F44] leading-snug">
                        {item.title}
                      </h3>

                      <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-line">
                        {item.message}
                      </p>

                      {isAdmin && item.visibility === 'private' && item.contactInfo && (
                        <p className="text-xs text-blue-900 bg-sky-50 border border-sky-200 rounded-lg px-3 py-2">
                          <strong>Follow-up contact:</strong> {item.contactInfo}
                        </p>
                      )}

                      <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
                        <div className="flex items-center gap-2">
                          {item.visibility === 'public' && (
                            <>
                              <button
                                type="button"
                                onClick={() => void handlePrayForRequest(item)}
                                disabled={hasPrayed || busyId === item.id}
                                className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                                  hasPrayed
                                    ? 'bg-emerald-50 text-emerald-800 border border-emerald-200 cursor-default'
                                    : 'bg-sky-50 text-blue-900 hover:bg-sky-100 border border-sky-200'
                                }`}
                              >
                                {hasPrayed ? (
                                  <Check className="w-3.5 h-3.5" aria-hidden="true" />
                                ) : (
                                  <HandHeart className="w-3.5 h-3.5 text-blue-700" aria-hidden="true" />
                                )}
                                <span className="tabular-nums">
                                  {hasPrayed ? 'Prayed' : "I'm Praying"} ({item.prayerCount})
                                </span>
                              </button>

                              <button
                                type="button"
                                onClick={() => handleShareRequest(item)}
                                aria-label={`Share prayer request: ${item.title}`}
                                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-slate-50 border border-slate-200 hover:bg-blue-50 hover:text-blue-900 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                              >
                                <Share2 className="w-3.5 h-3.5" aria-hidden="true" />
                                <span>Share</span>
                              </button>
                            </>
                          )}
                        </div>

                        {(isAdmin || canDelete) && (
                          <div className="flex items-center gap-1.5">
                            {isAdmin && (
                              <button
                                type="button"
                                onClick={() => void handleToggleAnswered(item)}
                                disabled={busyId === item.id}
                                className="px-3 py-1.5 text-xs font-medium text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                              >
                                {item.status === 'answered' ? 'Reopen' : 'Mark Answered'}
                              </button>
                            )}

                            {canDelete &&
                              (isConfirming ? (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => void handleDelete(item)}
                                    className="px-2.5 py-1.5 text-xs font-semibold text-white bg-red-700 hover:bg-red-800 rounded-lg cursor-pointer"
                                  >
                                    Delete
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteId(null)}
                                    className="px-2 py-1.5 text-xs text-slate-600 hover:text-slate-900 cursor-pointer"
                                  >
                                    Cancel
                                  </button>
                                </>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteId(item.id)}
                                  aria-label={`Delete prayer request: ${item.title}`}
                                  className="p-2 rounded-lg text-slate-400 hover:text-red-700 hover:bg-red-50 transition-colors cursor-pointer"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              ))}
                          </div>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
