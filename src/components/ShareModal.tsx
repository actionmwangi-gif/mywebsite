import { useEffect, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  Mail,
  MessageCircle,
  MessageSquare,
  Send,
  Share2,
  X,
} from 'lucide-react';
import { buildSocialShareLinks, triggerFileDownload } from '../lib/shareUtils';
import type { SharePayload } from '../lib/shareUtils';

interface ShareModalProps {
  payload: SharePayload;
  onClose: () => void;
}

export function ShareModal({ payload, onClose }: ShareModalProps) {
  const [copiedMode, setCopiedMode] = useState<'link' | 'caption' | null>(null);
  const [notice, setNotice] = useState('');

  const links = buildSocialShareLinks(payload);
  const canUseNativeShare =
    typeof navigator !== 'undefined' && typeof navigator.share === 'function';

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const copyText = async (value: string, mode: 'link' | 'caption') => {
    setNotice('');
    try {
      await navigator.clipboard.writeText(value);
      setCopiedMode(mode);
      window.setTimeout(() => setCopiedMode(null), 2200);
    } catch {
      setNotice('Clipboard access was blocked. Copy the link below manually.');
    }
  };

  const handleNativeShare = async () => {
    setNotice('');
    if (!canUseNativeShare) return;
    try {
      await navigator.share({
        title: `${payload.title} — FGCK Shiloh Nakuru`,
        text: payload.text,
        url: payload.url,
      });
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') return;
      setNotice('Could not open device share menu. Use any platform button below.');
    }
  };

  const renderIcon = (id: string) => {
    switch (id) {
      case 'whatsapp':
        return <MessageCircle className="w-4 h-4 shrink-0" aria-hidden="true" />;
      case 'telegram':
        return <Send className="w-4 h-4 shrink-0" aria-hidden="true" />;
      case 'email':
        return <Mail className="w-4 h-4 shrink-0" aria-hidden="true" />;
      case 'sms':
        return <MessageSquare className="w-4 h-4 shrink-0" aria-hidden="true" />;
      default:
        return <ExternalLink className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />;
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#081733]/75 backdrop-blur-sm p-4 flex items-center justify-center overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label={`Share ${payload.title}`}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-lg bg-white rounded-2xl border border-blue-200 shadow-2xl overflow-hidden my-6">
        {/* Header */}
        <div className="px-6 py-4 bg-[#0B1F44] text-white flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5 min-w-0">
            <Share2 className="w-4 h-4 text-sky-300 shrink-0" aria-hidden="true" />
            <h2 className="font-display text-lg font-semibold truncate">Share Content</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close share dialog"
            className="w-9 h-9 rounded-lg bg-blue-900/80 hover:bg-blue-800 text-blue-100 flex items-center justify-center transition-colors cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          {/* Preview Card */}
          <div className="flex items-start gap-3.5 p-3.5 rounded-xl bg-[#EFF6FF] border border-blue-100">
            {payload.imageUrl && (
              <img
                src={payload.imageUrl}
                alt={payload.title}
                referrerPolicy="no-referrer"
                className="w-20 h-16 rounded-lg object-cover shrink-0 border border-blue-200/70 bg-white"
              />
            )}
            <div className="min-w-0 space-y-1">
              <p className="text-sm font-semibold text-[#0B1F44] line-clamp-2 leading-snug">
                {payload.title}
              </p>
              <p className="text-xs text-slate-600 line-clamp-2 leading-relaxed">{payload.text}</p>
            </div>
          </div>

          {/* Native Share (Instagram, TikTok, Threads, Snapchat & mobile apps) */}
          {canUseNativeShare && (
            <button
              type="button"
              onClick={handleNativeShare}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors cursor-pointer"
            >
              <Share2 className="w-4 h-4" aria-hidden="true" />
              <span>Share to Apps (Instagram, TikTok, More…)</span>
            </button>
          )}

          {/* Direct Social Platform Buttons */}
          <div className="space-y-2">
            <p className="text-xs font-medium uppercase tracking-wider text-slate-500">
              Share Directly On
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              {links.map((platform) => (
                <a
                  key={platform.id}
                  href={platform.href}
                  target={platform.id === 'email' || platform.id === 'sms' ? undefined : '_blank'}
                  rel={
                    platform.id === 'email' || platform.id === 'sms'
                      ? undefined
                      : 'noopener noreferrer'
                  }
                  className={`inline-flex items-center justify-center gap-1.5 px-3 py-2.5 text-xs font-semibold border rounded-lg transition-colors ${platform.accentClass}`}
                >
                  {renderIcon(platform.id)}
                  <span>{platform.label}</span>
                </a>
              ))}
            </div>
            <p className="text-[11px] text-slate-500 pt-1">
              For Instagram or TikTok, copy the caption &amp; link below (or use Share to Apps on
              mobile) and paste into your post or story.
            </p>
          </div>

          {/* Copy Link Box */}
          <div className="space-y-2 pt-2 border-t border-blue-100">
            <label
              htmlFor="share-modal-url"
              className="block text-xs font-medium uppercase tracking-wider text-slate-500"
            >
              Direct Link
            </label>
            <div className="flex gap-2">
              <input
                id="share-modal-url"
                type="text"
                readOnly
                value={payload.url}
                onFocus={(e) => e.currentTarget.select()}
                className="flex-1 min-w-0 px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-700/30"
              />
              <button
                type="button"
                onClick={() => copyText(payload.url, 'link')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                {copiedMode === 'link' ? (
                  <>
                    <Check className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Copy Link</span>
                  </>
                )}
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => copyText(`${payload.text}\n${payload.url}`, 'caption')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-blue-900 bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded-lg transition-colors cursor-pointer"
              >
                {copiedMode === 'caption' ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-700" aria-hidden="true" />
                    <span>Caption &amp; Link Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Copy Caption &amp; Link</span>
                  </>
                )}
              </button>

              {payload.downloadUrl && payload.downloadFilename && (
                <button
                  type="button"
                  onClick={() =>
                    triggerFileDownload(payload.downloadUrl!, payload.downloadFilename!)
                  }
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-800 bg-white hover:bg-blue-50 border border-slate-200 hover:border-blue-200 rounded-lg transition-colors cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5 text-blue-700" aria-hidden="true" />
                  <span>{payload.downloadLabel || 'Download File'}</span>
                </button>
              )}
            </div>

            {notice && <p className="text-xs text-amber-800 pt-1">{notice}</p>}
          </div>
        </div>
      </div>
    </div>
  );
}
