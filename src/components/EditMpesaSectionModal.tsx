import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { Plus, RotateCcw, Save, Trash2, X } from 'lucide-react';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { DEFAULT_MPESA_CONFIG } from '../types/media';
import type { MpesaConfig, MpesaMode } from '../types/media';

interface EditMpesaSectionModalProps {
  config: MpesaConfig;
  onClose: () => void;
  onSaved: () => void;
}

const MODE_LABELS: Record<MpesaMode, { label: string; numberLabel: string; placeholder: string }> = {
  paybill: {
    label: 'Paybill',
    numberLabel: 'Paybill Number',
    placeholder: 'e.g. 247247',
  },
  till: {
    label: 'Buy Goods Till',
    numberLabel: 'Till Number',
    placeholder: 'e.g. 123456',
  },
  pochi: {
    label: 'Pochi / Phone',
    numberLabel: 'M-Pesa Phone Number',
    placeholder: 'e.g. 0725480983',
  },
};

function sanitizeBusinessNumber(raw: string): string {
  return raw.replace(/[^0-9+\s-]/g, '').trim().slice(0, 24);
}

export function EditMpesaSectionModal({
  config,
  onClose,
  onSaved,
}: EditMpesaSectionModalProps) {
  const [sectionKicker, setSectionKicker] = useState(config.sectionKicker);
  const [sectionTitle, setSectionTitle] = useState(config.sectionTitle);
  const [sectionSubtitle, setSectionSubtitle] = useState(config.sectionSubtitle);

  const [mode, setMode] = useState<MpesaMode>(config.mode);
  const [businessNumber, setBusinessNumber] = useState(config.businessNumber);
  const [accountFormat, setAccountFormat] = useState(config.accountFormat);
  const [treasuryNote, setTreasuryNote] = useState(config.treasuryNote);
  const [enabled, setEnabled] = useState(config.enabled);
  const [stkEnabled, setStkEnabled] = useState(config.stkEnabled);

  const [purposes, setPurposes] = useState<string[]>(() =>
    config.purposes.length > 0 ? [...config.purposes] : [...DEFAULT_MPESA_CONFIG.purposes]
  );
  const [newPurpose, setNewPurpose] = useState('');

  const [amountPresets, setAmountPresets] = useState<string[]>(() =>
    config.amountPresets.length > 0
      ? config.amountPresets.map(String)
      : DEFAULT_MPESA_CONFIG.amountPresets.map(String)
  );
  const [newAmount, setNewAmount] = useState('');

  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const handleAddPurpose = () => {
    const cleaned = newPurpose.trim().slice(0, 40);
    if (!cleaned || purposes.length >= 12) return;
    if (purposes.some((p) => p.toLowerCase() === cleaned.toLowerCase())) {
      setNewPurpose('');
      return;
    }
    setPurposes((prev) => [...prev, cleaned]);
    setNewPurpose('');
  };

  const handleAddAmount = () => {
    const val = Math.round(Number(newAmount.replace(/[^0-9]/g, '')));
    if (!Number.isFinite(val) || val < 1 || val > 150000 || amountPresets.length >= 9) return;
    if (amountPresets.includes(String(val))) {
      setNewAmount('');
      return;
    }
    setAmountPresets((prev) => [...prev, String(val)]);
    setNewAmount('');
  };

  const handleResetDefaults = () => {
    setSectionKicker(DEFAULT_MPESA_CONFIG.sectionKicker);
    setSectionTitle(DEFAULT_MPESA_CONFIG.sectionTitle);
    setSectionSubtitle(DEFAULT_MPESA_CONFIG.sectionSubtitle);
    setMode(DEFAULT_MPESA_CONFIG.mode);
    setBusinessNumber(DEFAULT_MPESA_CONFIG.businessNumber);
    setAccountFormat(DEFAULT_MPESA_CONFIG.accountFormat);
    setTreasuryNote(DEFAULT_MPESA_CONFIG.treasuryNote);
    setEnabled(DEFAULT_MPESA_CONFIG.enabled);
    setStkEnabled(DEFAULT_MPESA_CONFIG.stkEnabled);
    setPurposes([...DEFAULT_MPESA_CONFIG.purposes]);
    setAmountPresets(DEFAULT_MPESA_CONFIG.amountPresets.map(String));
    setErrorMsg('');
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    const cleanKicker = sectionKicker.trim().slice(0, 80);
    const cleanTitle = sectionTitle.trim().slice(0, 120);
    const cleanSubtitle = sectionSubtitle.trim().slice(0, 400);
    const cleanNumber = sanitizeBusinessNumber(businessNumber);

    if (cleanKicker.length < 1 || cleanTitle.length < 2) {
      setErrorMsg('Please enter both a section label and heading.');
      return;
    }

    if (enabled && cleanNumber.length > 0 && cleanNumber.replace(/\D/g, '').length < 4) {
      setErrorMsg('Enter a valid Paybill, Till, or M-Pesa phone number (at least 4 digits).');
      return;
    }

    const cleanPurposes = Array.from(
      new Set(purposes.map((p) => p.trim().slice(0, 40)).filter((p) => p.length > 0))
    ).slice(0, 12);
    if (cleanPurposes.length === 0) {
      setErrorMsg('Keep at least one giving purpose.');
      return;
    }

    const cleanAmounts = Array.from(
      new Set(
        amountPresets
          .map((a) => Math.round(Number(String(a).replace(/[^0-9]/g, ''))))
          .filter((n) => Number.isFinite(n) && n >= 1 && n <= 150000)
      )
    )
      .sort((a, b) => a - b)
      .slice(0, 9);
    if (cleanAmounts.length === 0) {
      setErrorMsg('Keep at least one quick amount preset (KES 1 – 150,000).');
      return;
    }

    setSaving(true);
    try {
      await setDoc(doc(db, 'siteConfig', 'mpesa'), {
        enabled,
        stkEnabled,
        mode,
        businessNumber: cleanNumber,
        accountFormat: accountFormat.trim().slice(0, 80),
        treasuryNote: treasuryNote.trim().slice(0, 300),
        sectionKicker: cleanKicker,
        sectionTitle: cleanTitle,
        sectionSubtitle: cleanSubtitle,
        purposes: cleanPurposes,
        amountPresets: cleanAmounts,
        updatedAt: serverTimestamp(),
      });
      onSaved();
      onClose();
    } catch (err) {
      setErrorMsg('Could not save M-Pesa section changes. Please confirm you are signed in as admin.');
      handleFirestoreError(err, OperationType.WRITE, 'siteConfig/mpesa');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-sm overflow-y-auto p-4 sm:p-6 flex items-start justify-center"
      role="dialog"
      aria-modal="true"
      aria-label="Edit M-Pesa Section"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-2xl bg-white border border-emerald-200 rounded-2xl overflow-hidden my-6 shadow-xl">
        <div className="px-6 py-4 bg-gradient-to-r from-[#064E3B] via-[#047857] to-[#0369A1] text-white flex items-center justify-between gap-4">
          <div>
            <p className="text-xs font-medium uppercase tracking-widest text-emerald-200">
              Admin Settings
            </p>
            <h2 className="font-display text-xl font-semibold">Edit M-Pesa Giving Section</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close editor"
            className="w-9 h-9 rounded-lg bg-white/15 hover:bg-white/25 text-white flex items-center justify-center cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-6 max-h-[78vh] overflow-y-auto">
          {/* 1. Section Text */}
          <div className="space-y-3">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-emerald-800">
              Section Heading &amp; Copy
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="edit-mpesa-kicker" className="block text-xs font-semibold text-slate-700 mb-1">
                  Small Label
                </label>
                <input
                  id="edit-mpesa-kicker"
                  type="text"
                  required
                  maxLength={80}
                  value={sectionKicker}
                  onChange={(e) => setSectionKicker(e.target.value)}
                  className="w-full h-10 px-3 rounded-lg border border-slate-200 text-sm text-[#0B1F44] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700"
                />
              </div>
              <div>
                <label htmlFor="edit-mpesa-title" className="block text-xs font-semibold text-slate-700 mb-1">
                  Section Title
                </label>
                <input
                  id="edit-mpesa-title"
                  type="text"
                  required
                  maxLength={120}
                  value={sectionTitle}
                  onChange={(e) => setSectionTitle(e.target.value)}
                  className="w-full h-10 px-3 rounded-lg border border-slate-200 text-sm text-[#0B1F44] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700"
                />
              </div>
            </div>
            <div>
              <label htmlFor="edit-mpesa-subtitle" className="block text-xs font-semibold text-slate-700 mb-1">
                Subtitle
              </label>
              <textarea
                id="edit-mpesa-subtitle"
                rows={2}
                maxLength={400}
                value={sectionSubtitle}
                onChange={(e) => setSectionSubtitle(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm text-[#0B1F44] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700"
              />
            </div>
          </div>

          {/* 2. Payment Number & Channel */}
          <div className="space-y-3 pt-4 border-t border-slate-100">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-emerald-800">
              Official M-Pesa Details
            </h3>
            <div className="grid grid-cols-3 gap-2">
              {(['paybill', 'till', 'pochi'] as MpesaMode[]).map((m) => {
                const selected = mode === m;
                return (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setMode(m)}
                    aria-pressed={selected}
                    className={`px-3 py-2 rounded-lg text-xs font-semibold border transition-colors cursor-pointer whitespace-nowrap ${
                      selected
                        ? 'bg-emerald-700 text-white border-emerald-700'
                        : 'bg-white text-slate-700 border-slate-200 hover:bg-emerald-50'
                    }`}
                  >
                    {MODE_LABELS[m].label}
                  </button>
                );
              })}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="edit-mpesa-number" className="block text-xs font-semibold text-slate-700 mb-1">
                  {MODE_LABELS[mode].numberLabel}
                </label>
                <input
                  id="edit-mpesa-number"
                  type="text"
                  maxLength={24}
                  value={businessNumber}
                  onChange={(e) => setBusinessNumber(e.target.value.slice(0, 24))}
                  placeholder={MODE_LABELS[mode].placeholder}
                  className="w-full h-10 px-3 rounded-lg border border-slate-200 text-sm font-medium text-[#0B1F44] tabular-nums focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700"
                />
              </div>

              {mode === 'paybill' && (
                <div>
                  <label htmlFor="edit-mpesa-account" className="block text-xs font-semibold text-slate-700 mb-1">
                    Account Reference Guide
                  </label>
                  <input
                    id="edit-mpesa-account"
                    type="text"
                    maxLength={80}
                    value={accountFormat}
                    onChange={(e) => setAccountFormat(e.target.value)}
                    placeholder="Giving purpose (e.g. Tithe)"
                    className="w-full h-10 px-3 rounded-lg border border-slate-200 text-sm text-[#0B1F44] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700"
                  />
                </div>
              )}
            </div>

            <div>
              <label htmlFor="edit-mpesa-note" className="block text-xs font-semibold text-slate-700 mb-1">
                Stewardship / Footer Note
              </label>
              <textarea
                id="edit-mpesa-note"
                rows={2}
                maxLength={300}
                value={treasuryNote}
                onChange={(e) => setTreasuryNote(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm text-[#0B1F44] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700"
              />
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center gap-4 pt-1">
              <label className="flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={enabled}
                  onChange={(e) => setEnabled(e.target.checked)}
                  className="w-4 h-4 rounded border-slate-300 text-emerald-700 focus:ring-emerald-700"
                />
                <span>Show official number publicly</span>
              </label>
              <label className="flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={stkEnabled}
                  onChange={(e) => setStkEnabled(e.target.checked)}
                  className="w-4 h-4 rounded border-slate-300 text-emerald-700 focus:ring-emerald-700"
                />
                <span>Show phone prompt (STK Push) form</span>
              </label>
            </div>
          </div>

          {/* 3. Giving Purposes */}
          <div className="space-y-3 pt-4 border-t border-slate-100">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-emerald-800">
                Giving Purposes ({purposes.length}/12)
              </h3>
            </div>
            <div className="space-y-2">
              {purposes.map((purpose, idx) => (
                <div key={idx} className="flex items-center gap-2">
                  <input
                    type="text"
                    maxLength={40}
                    value={purpose}
                    onChange={(e) =>
                      setPurposes((prev) =>
                        prev.map((item, i) => (i === idx ? e.target.value : item))
                      )
                    }
                    className="flex-1 h-9 px-3 rounded-lg border border-slate-200 text-sm text-[#0B1F44] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700"
                  />
                  <button
                    type="button"
                    disabled={purposes.length <= 1}
                    onClick={() => setPurposes((prev) => prev.filter((_, i) => i !== idx))}
                    aria-label={`Remove ${purpose}`}
                    className="p-2 rounded-lg text-slate-400 hover:text-red-700 hover:bg-red-50 disabled:opacity-30 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
            {purposes.length < 12 && (
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  maxLength={40}
                  value={newPurpose}
                  onChange={(e) => setNewPurpose(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddPurpose();
                    }
                  }}
                  placeholder="Add new purpose (e.g. Choir Fund)"
                  className="flex-1 h-9 px-3 rounded-lg border border-slate-200 bg-slate-50 text-sm text-[#0B1F44] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700"
                />
                <button
                  type="button"
                  onClick={handleAddPurpose}
                  className="inline-flex items-center gap-1 px-3 h-9 rounded-lg text-xs font-semibold text-emerald-900 bg-emerald-100 hover:bg-emerald-200 cursor-pointer whitespace-nowrap"
                >
                  <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Add</span>
                </button>
              </div>
            )}
          </div>

          {/* 4. Quick Amount Presets */}
          <div className="space-y-3 pt-4 border-t border-slate-100">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-emerald-800">
              Quick Amount Buttons in KES ({amountPresets.length}/9)
            </h3>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {amountPresets.map((amt, idx) => (
                <div key={idx} className="flex items-center gap-1.5">
                  <input
                    type="text"
                    inputMode="numeric"
                    value={amt}
                    onChange={(e) => {
                      const clean = e.target.value.replace(/[^0-9]/g, '').slice(0, 6);
                      setAmountPresets((prev) =>
                        prev.map((item, i) => (i === idx ? clean : item))
                      );
                    }}
                    className="w-full h-9 px-3 rounded-lg border border-slate-200 text-sm font-medium text-[#0B1F44] tabular-nums focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700"
                  />
                  <button
                    type="button"
                    disabled={amountPresets.length <= 1}
                    onClick={() => setAmountPresets((prev) => prev.filter((_, i) => i !== idx))}
                    aria-label={`Remove amount ${amt}`}
                    className="p-2 rounded-lg text-slate-400 hover:text-red-700 hover:bg-red-50 disabled:opacity-30 cursor-pointer shrink-0"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
            {amountPresets.length < 9 && (
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  inputMode="numeric"
                  value={newAmount}
                  onChange={(e) => setNewAmount(e.target.value.replace(/[^0-9]/g, '').slice(0, 6))}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddAmount();
                    }
                  }}
                  placeholder="Add amount (e.g. 10000)"
                  className="flex-1 h-9 px-3 rounded-lg border border-slate-200 bg-slate-50 text-sm text-[#0B1F44] tabular-nums focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700"
                />
                <button
                  type="button"
                  onClick={handleAddAmount}
                  className="inline-flex items-center gap-1 px-3 h-9 rounded-lg text-xs font-semibold text-emerald-900 bg-emerald-100 hover:bg-emerald-200 cursor-pointer whitespace-nowrap"
                >
                  <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Add</span>
                </button>
              </div>
            )}
          </div>

          {errorMsg && (
            <p
              role="alert"
              className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3.5 py-2.5"
            >
              {errorMsg}
            </p>
          )}

          {/* Actions */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-slate-100">
            <button
              type="button"
              onClick={handleResetDefaults}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-600 hover:text-[#0B1F44] hover:bg-slate-100 rounded-lg cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Reset Defaults</span>
            </button>

            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={onClose}
                disabled={saving}
                className="px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-100 rounded-lg cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-emerald-700 hover:bg-emerald-800 disabled:opacity-55 rounded-lg cursor-pointer"
              >
                <Save className="w-4 h-4" aria-hidden="true" />
                <span>{saving ? 'Saving...' : 'Save Section'}</span>
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
