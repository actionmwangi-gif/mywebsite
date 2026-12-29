import { useEffect, useMemo, useState } from 'react';
import type { FormEvent } from 'react';
import {
  BookOpen,
  Bookmark,
  Calendar,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  PenLine,
  Share2,
  Shuffle,
  Trash2,
} from 'lucide-react';
import { DAILY_VERSES, getEastAfricaDayInfo } from '../data/dailyVerses';
import type { DailyVerseItem } from '../data/dailyVerses';
import { getShareBaseUrl, sanitizeFilename } from '../lib/shareUtils';
import type { SharePayload } from '../lib/shareUtils';
import { CHURCH_LOGO_URL } from '../lib/videoUtils';

interface SavedReflectionNote {
  verseId: string;
  reference: string;
  note: string;
  updatedAtMs: number;
}

interface DailyVerseWidgetProps {
  onShare: (payload: SharePayload) => void;
  initialVerseId?: string | null;
}

const STORAGE_KEY = 'fgck_shiloh_verse_notes_v1';

function loadSavedNotes(): Record<string, SavedReflectionNote> {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return {};
    return parsed as Record<string, SavedReflectionNote>;
  } catch {
    return {};
  }
}

function persistSavedNotes(notes: Record<string, SavedReflectionNote>): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(notes));
  } catch {
    // Ignore storage quota or private browsing restrictions
  }
}

function wrapCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  return lines;
}

async function downloadVerseQuoteCard(
  verse: DailyVerseItem,
  personalNote: string
): Promise<void> {
  const width = 1080;
  const height = 1080;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  // Rich navy-to-cobalt sanctuary gradient background
  const grad = ctx.createLinearGradient(0, 0, width, height);
  grad.addColorStop(0, '#0B1F44');
  grad.addColorStop(0.55, '#164296');
  grad.addColorStop(1, '#0284C7');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  // Subtle decorative glow circles
  const glow1 = ctx.createRadialGradient(180, 180, 10, 180, 180, 340);
  glow1.addColorStop(0, 'rgba(125, 211, 252, 0.24)');
  glow1.addColorStop(1, 'rgba(125, 211, 252, 0)');
  ctx.fillStyle = glow1;
  ctx.fillRect(0, 0, width, height);

  const glow2 = ctx.createRadialGradient(900, 900, 10, 900, 900, 360);
  glow2.addColorStop(0, 'rgba(253, 224, 71, 0.16)');
  glow2.addColorStop(1, 'rgba(253, 224, 71, 0)');
  ctx.fillStyle = glow2;
  ctx.fillRect(0, 0, width, height);

  // Hairline inner frame
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
  ctx.lineWidth = 2;
  ctx.strokeRect(56, 56, width - 112, height - 112);

  // Header kicker
  ctx.textAlign = 'center';
  ctx.fillStyle = '#BAE6FD';
  ctx.font = '600 22px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText(`DAILY WORD  ·  ${verse.theme.toUpperCase()}`, width / 2, 165);

  // Scripture text
  ctx.fillStyle = '#FFFFFF';
  const fontSize = verse.text.length > 200 ? 38 : verse.text.length > 130 ? 44 : 50;
  ctx.font = `italic 500 ${fontSize}px "Fraunces", Georgia, serif`;
  const quoteLines = wrapCanvasText(ctx, `“${verse.text}”`, width - 220);
  const lineHeight = Math.round(fontSize * 1.42);
  const totalQuoteHeight = quoteLines.length * lineHeight;
  let y = personalNote.trim()
    ? Math.max(255, 430 - totalQuoteHeight / 2)
    : Math.max(290, 500 - totalQuoteHeight / 2);

  for (const line of quoteLines) {
    ctx.fillText(line, width / 2, y);
    y += lineHeight;
  }

  // Reference line
  ctx.fillStyle = '#FDE68A';
  ctx.font = '600 30px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText(`${verse.reference}  (${verse.translation})`, width / 2, y + 36);

  // Optional short personal reflection
  const trimmedNote = personalNote.trim();
  if (trimmedNote) {
    const dividerY = y + 76;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)';
    ctx.beginPath();
    ctx.moveTo(width / 2 - 90, dividerY);
    ctx.lineTo(width / 2 + 90, dividerY);
    ctx.stroke();

    ctx.fillStyle = '#E0F2FE';
    ctx.font = '400 24px "Plus Jakarta Sans", system-ui, sans-serif';
    const noteLines = wrapCanvasText(ctx, trimmedNote.slice(0, 170), width - 260).slice(0, 3);
    let noteY = dividerY + 46;
    for (const line of noteLines) {
      ctx.fillText(line, width / 2, noteY);
      noteY += 36;
    }
  }

  // Church footer with logo if available
  const footerY = height - 118;
  try {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = () => reject(new Error('logo load failed'));
      img.src = CHURCH_LOGO_URL;
    });
    ctx.save();
    ctx.beginPath();
    ctx.arc(width / 2, footerY - 56, 30, 0, Math.PI * 2);
    ctx.closePath();
    ctx.clip();
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(width / 2 - 30, footerY - 86, 60, 60);
    ctx.drawImage(img, width / 2 - 27, footerY - 83, 54, 54);
    ctx.restore();
  } catch {
    // Proceed cleanly without logo if blocked
  }

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '600 24px "Fraunces", Georgia, serif';
  ctx.fillText('FGCK Shiloh Nakuru', width / 2, footerY + 6);
  ctx.fillStyle = '#BAE6FD';
  ctx.font = '400 18px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText('Full Gospel Churches of Kenya  ·  Shiloh Worship Centre', width / 2, footerY + 34);

  const link = document.createElement('a');
  link.href = canvas.toDataURL('image/png');
  link.download = `${sanitizeFilename(verse.reference, 'daily-verse')}-fgck-shiloh.png`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

export function DailyVerseWidget({ onShare, initialVerseId }: DailyVerseWidgetProps) {
  const dayInfo = useMemo(() => getEastAfricaDayInfo(), []);

  const [selectedIndex, setSelectedIndex] = useState<number>(() => {
    if (initialVerseId) {
      const idx = DAILY_VERSES.findIndex((v) => v.id === initialVerseId);
      if (idx >= 0) return idx;
    }
    return dayInfo.dayIndex;
  });

  const [savedNotes, setSavedNotes] = useState<Record<string, SavedReflectionNote>>(() =>
    loadSavedNotes()
  );
  const [draftNote, setDraftNote] = useState('');
  const [includeNoteInShare, setIncludeNoteInShare] = useState(true);
  const [showSavedList, setShowSavedList] = useState(false);
  const [statusNotice, setStatusNotice] = useState('');
  const [copiedVerse, setCopiedVerse] = useState(false);
  const [downloadingCard, setDownloadingCard] = useState(false);

  const currentVerse = DAILY_VERSES[selectedIndex] || DAILY_VERSES[0];
  const savedForCurrent = savedNotes[currentVerse.id] || null;
  const isToday = selectedIndex === dayInfo.dayIndex;

  // Sync draft editor whenever switching verses
  useEffect(() => {
    setDraftNote(savedNotes[currentVerse.id]?.note || '');
    setStatusNotice('');
  }, [currentVerse.id]);

  // If URL deep-link ?verse=<id> arrives, jump to it
  useEffect(() => {
    if (!initialVerseId) return;
    const idx = DAILY_VERSES.findIndex((v) => v.id === initialVerseId);
    if (idx >= 0) {
      setSelectedIndex(idx);
      const el = document.getElementById('daily-verse');
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    }
  }, [initialVerseId]);

  const savedNotesList = useMemo(
    () => Object.values(savedNotes).sort((a, b) => b.updatedAtMs - a.updatedAtMs),
    [savedNotes]
  );

  const handleSaveNote = (e: FormEvent) => {
    e.preventDefault();
    const cleaned = draftNote.trim();
    if (!cleaned) {
      setStatusNotice('Write a few words of reflection before saving.');
      return;
    }
    const nextNotes: Record<string, SavedReflectionNote> = {
      ...savedNotes,
      [currentVerse.id]: {
        verseId: currentVerse.id,
        reference: currentVerse.reference,
        note: cleaned.slice(0, 1000),
        updatedAtMs: Date.now(),
      },
    };
    setSavedNotes(nextNotes);
    persistSavedNotes(nextNotes);
    setStatusNotice('Reflection note saved on this device.');
    window.setTimeout(() => setStatusNotice(''), 3000);
  };

  const handleDeleteNote = (verseId: string) => {
    const nextNotes = { ...savedNotes };
    delete nextNotes[verseId];
    setSavedNotes(nextNotes);
    persistSavedNotes(nextNotes);
    if (verseId === currentVerse.id) {
      setDraftNote('');
    }
    setStatusNotice('Reflection note removed.');
    window.setTimeout(() => setStatusNotice(''), 2500);
  };

  const handleCopyVerse = async () => {
    const personal = savedForCurrent?.note.trim() || '';
    const snippet = [
      `“${currentVerse.text}” — ${currentVerse.reference} (${currentVerse.translation})`,
      personal ? `Reflection: ${personal}` : `Reflection: ${currentVerse.reflection}`,
      'FGCK Shiloh Nakuru',
    ].join('\n\n');

    try {
      await navigator.clipboard.writeText(snippet);
      setCopiedVerse(true);
      window.setTimeout(() => setCopiedVerse(false), 2200);
    } catch {
      setStatusNotice('Clipboard access was blocked. Use the Share button instead.');
    }
  };

  const handleShareVerse = () => {
    const personal = includeNoteInShare ? savedForCurrent?.note.trim() || draftNote.trim() : '';
    const shareText = [
      `“${currentVerse.text}” — ${currentVerse.reference} (${currentVerse.translation})`,
      personal
        ? `My reflection: ${personal.slice(0, 220)}`
        : currentVerse.reflection,
    ].join('\n\n');

    const shareUrl = `${getShareBaseUrl()}?verse=${encodeURIComponent(currentVerse.id)}#daily-verse`;
    onShare({
      kind: 'verse',
      title: `Daily Word: ${currentVerse.reference}`,
      text: shareText,
      url: shareUrl,
      imageUrl: CHURCH_LOGO_URL,
    });
  };

  const handleDownloadCard = async () => {
    setDownloadingCard(true);
    try {
      const noteForCard = includeNoteInShare
        ? savedForCurrent?.note.trim() || draftNote.trim()
        : '';
      await downloadVerseQuoteCard(currentVerse, noteForCard);
    } finally {
      setDownloadingCard(false);
    }
  };

  const handlePrev = () => {
    setSelectedIndex((prev) => (prev - 1 + DAILY_VERSES.length) % DAILY_VERSES.length);
  };

  const handleNext = () => {
    setSelectedIndex((prev) => (prev + 1) % DAILY_VERSES.length);
  };

  const handleRandom = () => {
    if (DAILY_VERSES.length <= 1) return;
    let next = selectedIndex;
    while (next === selectedIndex) {
      next = Math.floor(Math.random() * DAILY_VERSES.length);
    }
    setSelectedIndex(next);
  };

  return (
    <section
      id="daily-verse"
      aria-label="Daily Uplifting Bible Verse"
      className="relative overflow-hidden py-14 sm:py-16 bg-gradient-to-br from-[#F0F9FF] via-[#FFFDF7] to-[#EFF6FF] border-b border-sky-200/80"
    >
      {/* Subtle warm sunrise & sky atmospheric washes */}
      <div
        className="pointer-events-none absolute -top-20 -right-24 w-80 h-80 rounded-full bg-amber-200/30 blur-3xl"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute -bottom-24 -left-16 w-80 h-80 rounded-full bg-sky-200/35 blur-3xl"
        aria-hidden="true"
      />

      <div className="relative max-w-[1280px] mx-auto px-5 sm:px-8 space-y-8">
        {/* Section Header + Clean Unboxed Metadata */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-5 border-b border-sky-200/80">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600">
              <span className="font-semibold uppercase tracking-widest text-blue-800 inline-flex items-center gap-1.5">
                <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{isToday ? 'Today’s Word' : 'Daily Word Archive'}</span>
              </span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">{dayInfo.formattedDate}</span>
              <span aria-hidden="true">·</span>
              <span className="text-amber-800 font-medium">{currentVerse.theme}</span>
            </div>
            <h2
              className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-[#0B1F44]"
              style={{ textWrap: 'balance' }}
            >
              Daily Uplifting Scripture
            </h2>
          </div>

          {/* Verse Navigation Controls */}
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handlePrev}
              aria-label="Previous Bible verse"
              className="inline-flex items-center justify-center w-9 h-9 rounded-lg bg-white border border-sky-200 text-[#0B1F44] hover:bg-sky-50 hover:border-blue-300 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700"
            >
              <ChevronLeft className="w-4 h-4" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={handleNext}
              aria-label="Next Bible verse"
              className="inline-flex items-center justify-center w-9 h-9 rounded-lg bg-white border border-sky-200 text-[#0B1F44] hover:bg-sky-50 hover:border-blue-300 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700"
            >
              <ChevronRight className="w-4 h-4" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={handleRandom}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#0B1F44] bg-white border border-sky-200 hover:bg-sky-50 hover:border-blue-300 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700"
            >
              <Shuffle className="w-3.5 h-3.5 text-blue-700" aria-hidden="true" />
              <span>Random Verse</span>
            </button>

            {!isToday && (
              <button
                type="button"
                onClick={() => setSelectedIndex(dayInfo.dayIndex)}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700"
              >
                <Calendar className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Back to Today</span>
              </button>
            )}
          </div>
        </div>

        {/* Main 2-Column Editorial Scripture & Reflection Layout */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
          {/* Left: Dominant Editorial Pull Quote & Curated Reflection */}
          <div className="lg:col-span-7 space-y-6">
            <blockquote className="space-y-4">
              <p
                className="font-display italic font-medium text-[#0B1F44] leading-[1.35] tracking-tight"
                style={{ fontSize: 'clamp(1.45rem, 2.5vw, 2.15rem)' }}
              >
                &ldquo;{currentVerse.text}&rdquo;
              </p>
              <footer className="flex flex-wrap items-center gap-2 text-sm text-slate-600">
                <cite className="not-italic font-semibold text-blue-800">
                  {currentVerse.reference}
                </cite>
                <span aria-hidden="true">·</span>
                <span>World English Bible ({currentVerse.translation})</span>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums text-xs text-slate-500">
                  Verse {selectedIndex + 1} of {DAILY_VERSES.length}
                </span>
              </footer>
            </blockquote>

            {/* Curated Devotional Reflection (Whitespace + Hairline Divider) */}
            <div className="pt-5 border-t border-sky-200/80 space-y-3 max-w-2xl">
              <p className="text-xs font-semibold uppercase tracking-widest text-slate-500">
                Daily Reflection
              </p>
              <p className="text-[15px] text-slate-700 leading-relaxed">
                {currentVerse.reflection}
              </p>
              <p className="text-sm text-blue-900/90 italic leading-relaxed pt-1">
                Prayer: {currentVerse.prayer}
              </p>
            </div>

            {/* Verse Action Row: Copy, Save Card, Share */}
            <div className="pt-2 flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={handleShareVerse}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg shadow-xs transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 focus-visible:ring-offset-2"
              >
                <Share2 className="w-4 h-4" aria-hidden="true" />
                <span>Share Verse</span>
              </button>

              <button
                type="button"
                onClick={() => void handleDownloadCard()}
                disabled={downloadingCard}
                className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-[#0B1F44] bg-white border border-sky-200 hover:bg-sky-50 hover:border-blue-300 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700"
              >
                <Download className="w-4 h-4 text-blue-700" aria-hidden="true" />
                <span>{downloadingCard ? 'Preparing…' : 'Save Quote Card'}</span>
              </button>

              <button
                type="button"
                onClick={() => void handleCopyVerse()}
                className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700"
              >
                {copiedVerse ? (
                  <>
                    <Check className="w-4 h-4 text-emerald-700" aria-hidden="true" />
                    <span className="text-emerald-800">Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-4 h-4 text-slate-500" aria-hidden="true" />
                    <span>Copy Text</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Right: Personal Reflection Notes Card (Saved in localStorage) */}
          <div className="lg:col-span-5 bg-white rounded-2xl border border-sky-200/90 shadow-xs p-6 space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div className="space-y-0.5">
                <h3 className="font-display text-lg font-semibold text-[#0B1F44] flex items-center gap-2">
                  <PenLine className="w-4 h-4 text-blue-700 shrink-0" aria-hidden="true" />
                  <span>My Reflection Notes</span>
                </h3>
                <p className="text-xs text-slate-500">
                  Saved privately on this device for {currentVerse.reference}
                </p>
              </div>

              {savedNotesList.length > 0 && (
                <button
                  type="button"
                  onClick={() => setShowSavedList((prev) => !prev)}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-blue-800 bg-sky-50 hover:bg-sky-100 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer tabular-nums"
                >
                  <Bookmark className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{showSavedList ? 'Hide' : `Saved (${savedNotesList.length})`}</span>
                </button>
              )}
            </div>

            {showSavedList ? (
              <div className="space-y-3 pt-1 max-h-72 overflow-y-auto pr-1">
                {savedNotesList.map((entry) => {
                  const targetIdx = DAILY_VERSES.findIndex((v) => v.id === entry.verseId);
                  return (
                    <div
                      key={entry.verseId}
                      className="pb-3 border-b border-slate-100 last:border-b-0 space-y-1.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            if (targetIdx >= 0) setSelectedIndex(targetIdx);
                            setShowSavedList(false);
                          }}
                          className="text-xs font-semibold text-blue-800 hover:underline cursor-pointer text-left"
                        >
                          {entry.reference}
                        </button>
                        <div className="flex items-center gap-2 text-[11px] text-slate-400">
                          <span className="tabular-nums">
                            {new Date(entry.updatedAtMs).toLocaleDateString('en-KE', {
                              day: 'numeric',
                              month: 'short',
                            })}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleDeleteNote(entry.verseId)}
                            aria-label={`Delete reflection for ${entry.reference}`}
                            className="text-slate-400 hover:text-red-600 transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      </div>
                      <p className="text-xs text-slate-700 leading-relaxed whitespace-pre-wrap">
                        {entry.note}
                      </p>
                    </div>
                  );
                })}
              </div>
            ) : (
              <form onSubmit={handleSaveNote} className="space-y-3.5">
                <label htmlFor="daily-verse-reflection" className="sr-only">
                  Personal reflection note for {currentVerse.reference}
                </label>
                <textarea
                  id="daily-verse-reflection"
                  value={draftNote}
                  onChange={(e) => setDraftNote(e.target.value)}
                  maxLength={1000}
                  rows={4}
                  placeholder="Write what stood out to you, a prayer, or how this verse encourages you today…"
                  className="w-full px-3.5 py-2.5 text-sm text-slate-800 bg-sky-50/40 border border-slate-200 rounded-xl placeholder:text-slate-400 leading-relaxed focus:outline-none focus:ring-2 focus:ring-blue-700/25 focus:border-blue-600 resize-y"
                />

                <div className="flex items-center justify-between gap-3 text-xs text-slate-500">
                  <label className="inline-flex items-center gap-2 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={includeNoteInShare}
                      onChange={(e) => setIncludeNoteInShare(e.target.checked)}
                      className="w-3.5 h-3.5 accent-blue-700 rounded"
                    />
                    <span>Include note when sharing</span>
                  </label>
                  <span className="tabular-nums shrink-0">{draftNote.length}/1000</span>
                </div>

                {statusNotice && (
                  <p className="text-xs font-medium text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-2">
                    {statusNotice}
                  </p>
                )}

                <div className="flex items-center justify-between gap-3 pt-1">
                  <button
                    type="submit"
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#0B1F44] hover:bg-blue-900 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700"
                  >
                    <Bookmark className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{savedForCurrent ? 'Update Note' : 'Save Note'}</span>
                  </button>

                  {savedForCurrent && (
                    <button
                      type="button"
                      onClick={() => handleDeleteNote(currentVerse.id)}
                      className="inline-flex items-center gap-1 px-2.5 py-2 text-xs font-medium text-slate-500 hover:text-red-700 transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Delete</span>
                    </button>
                  )}
                </div>
              </form>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
