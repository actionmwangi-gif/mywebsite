import { useEffect, useMemo, useState } from 'react';
import type { FormEvent } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Copy,
  Loader2,
  Lock,
  Pencil,
  Phone,
  RefreshCw,
  Send,
  Share2,
  Smartphone,
} from 'lucide-react';
import { EditMpesaSectionModal } from './EditMpesaSectionModal';
import { buildSectionShareUrl } from '../lib/shareUtils';
import type { SharePayload } from '../lib/shareUtils';
import { DEFAULT_AMOUNT_PRESETS, GIVING_CATEGORIES, OFFICIAL_MPESA_PHONE } from '../types/media';
import type { MpesaConfig, MpesaMode } from '../types/media';

interface MpesaSectionProps {
  mpesaConfig: MpesaConfig;
  isAdmin: boolean;
  onShare: (payload: SharePayload) => void;
}

const MODE_META: Record<MpesaMode, { numberLabel: string }> = {
  paybill: { numberLabel: 'Paybill Number' },
  till: { numberLabel: 'Till Number' },
  pochi: { numberLabel: 'M-Pesa Phone Number' },
};

function formatKes(amount: number): string {
  return `KES ${amount.toLocaleString('en-KE')}`;
}

interface StkStatusState {
  checkoutRequestId: string;
  status: 'pending' | 'success' | 'cancelled' | 'failed' | 'timeout';
  message: string;
  amount: number;
  purpose: string;
  phoneMasked: string;
  receiptNumber: string | null;
}

function isValidKenyanPhoneInput(raw: string): boolean {
  const digits = raw.replace(/\D+/g, '');
  if (digits.startsWith('0') && digits.length === 10) {
    return /^0[17]\d{8}$/.test(digits);
  }
  if ((digits.startsWith('7') || digits.startsWith('1')) && digits.length === 9) {
    return true;
  }
  if (digits.startsWith('254') && digits.length === 12) {
    return /^254[17]\d{8}$/.test(digits);
  }
  return false;
}

export function MpesaSection({ mpesaConfig, isAdmin, onShare }: MpesaSectionProps) {
  const purposes = useMemo(
    () => (mpesaConfig.purposes.length > 0 ? mpesaConfig.purposes : [...GIVING_CATEGORIES]),
    [mpesaConfig.purposes]
  );
  const amountPresets = useMemo(
    () =>
      mpesaConfig.amountPresets.length > 0
        ? mpesaConfig.amountPresets
        : [...DEFAULT_AMOUNT_PRESETS],
    [mpesaConfig.amountPresets]
  );

  const [selectedCategory, setSelectedCategory] = useState<string>(purposes[0] || 'Tithe');
  const [selectedAmount, setSelectedAmount] = useState<number>(
    amountPresets.includes(1000) ? 1000 : amountPresets[0] || 500
  );
  const [customAmount, setCustomAmount] = useState<string>('');
  const [copiedField, setCopiedField] = useState<'number' | 'account' | 'summary' | null>(null);

  const [editorOpen, setEditorOpen] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState('');

  // STK Push (prompt on phone) state
  const [stkConfigured, setStkConfigured] = useState<boolean | null>(null);
  const [stkEnvironment, setStkEnvironment] = useState<'sandbox' | 'production'>('sandbox');
  const [phoneInput, setPhoneInput] = useState('');
  const [stkSending, setStkSending] = useState(false);
  const [stkChecking, setStkChecking] = useState(false);
  const [stkError, setStkError] = useState('');
  const [stkStatus, setStkStatus] = useState<StkStatusState | null>(null);

  // Keep selected purpose/amount valid when admin edits options
  useEffect(() => {
    if (!purposes.includes(selectedCategory)) {
      setSelectedCategory(purposes[0] || 'Tithe');
    }
  }, [purposes, selectedCategory]);

  useEffect(() => {
    if (customAmount.trim() === '' && !amountPresets.includes(selectedAmount)) {
      setSelectedAmount(amountPresets[0] || 500);
    }
  }, [amountPresets, selectedAmount, customAmount]);

  useEffect(() => {
    if (!copiedField) return;
    const timer = window.setTimeout(() => setCopiedField(null), 2200);
    return () => window.clearTimeout(timer);
  }, [copiedField]);

  useEffect(() => {
    if (!saveSuccess) return;
    const timer = window.setTimeout(() => setSaveSuccess(''), 3500);
    return () => window.clearTimeout(timer);
  }, [saveSuccess]);

  useEffect(() => {
    let active = true;
    fetch('/api/mpesa/config')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active || !data) {
          if (active) setStkConfigured(false);
          return;
        }
        setStkConfigured(Boolean(data.stkConfigured));
        setStkEnvironment(data.environment === 'production' ? 'production' : 'sandbox');
      })
      .catch(() => {
        if (active) setStkConfigured(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!stkStatus || stkStatus.status !== 'pending') return;
    let cancelled = false;
    let attempts = 0;
    const maxAttempts = 28;

    const interval = window.setInterval(async () => {
      attempts += 1;
      if (attempts > maxAttempts) {
        window.clearInterval(interval);
        if (!cancelled) {
          setStkStatus((prev) =>
            prev && prev.status === 'pending'
              ? {
                  ...prev,
                  status: 'timeout',
                  message:
                    'Still waiting for confirmation. If you entered your PIN, tap Check Status below.',
                }
              : prev
          );
        }
        return;
      }

      try {
        const res = await fetch(
          `/api/mpesa/status/${encodeURIComponent(stkStatus.checkoutRequestId)}`
        );
        if (!res.ok) return;
        const data = (await res.json()) as StkStatusState;
        if (!cancelled && data && data.status) {
          setStkStatus(data);
        }
      } catch {
        // Ignore transient network hiccups while polling
      }
    }, 3000);

    return () => {
      cancelled = true;
      window.clearInterval(interval);
    };
  }, [stkStatus?.checkoutRequestId, stkStatus?.status]);

  const activeAmount = useMemo(() => {
    const parsed = Number(customAmount.replace(/[^0-9]/g, ''));
    if (customAmount.trim() !== '' && Number.isFinite(parsed) && parsed > 0) {
      return parsed;
    }
    return selectedAmount;
  }, [customAmount, selectedAmount]);

  const activeNumber = mpesaConfig.businessNumber.trim() || OFFICIAL_MPESA_PHONE;
  const hasPublishedNumber = mpesaConfig.enabled && mpesaConfig.businessNumber.trim().length > 0;
  const activeModeMeta = MODE_META[mpesaConfig.mode] || MODE_META.pochi;
  const accountReference = selectedCategory.toUpperCase();

  const givingSummary = useMemo(() => {
    const lines = ['FGCK Shiloh Nakuru — Lipa na M-Pesa'];
    if (hasPublishedNumber) {
      lines.push(`${activeModeMeta.numberLabel}: ${mpesaConfig.businessNumber.trim()}`);
      if (mpesaConfig.mode === 'paybill') {
        lines.push(`Account: ${accountReference}`);
      }
    }
    lines.push(`Purpose: ${selectedCategory}`);
    if (activeAmount > 0) {
      lines.push(`Amount: ${formatKes(activeAmount)}`);
    }
    return lines.join('\n');
  }, [
    hasPublishedNumber,
    activeModeMeta.numberLabel,
    mpesaConfig.businessNumber,
    mpesaConfig.mode,
    accountReference,
    selectedCategory,
    activeAmount,
  ]);

  const instructions = useMemo(() => {
    const numberText = hasPublishedNumber
      ? mpesaConfig.businessNumber.trim()
      : 'the church number';
    const amountText = activeAmount > 0 ? formatKes(activeAmount) : 'your amount';

    if (mpesaConfig.mode === 'till') {
      return [
        'Open M-Pesa on your phone or dial *334#.',
        'Select Lipa na M-Pesa, then Buy Goods and Services.',
        `Enter Till Number ${numberText}.`,
        `Enter ${amountText}, confirm the church name, and enter your M-Pesa PIN.`,
      ];
    }

    if (mpesaConfig.mode === 'pochi') {
      return [
        'Open M-Pesa on your phone or dial *334#.',
        'Select Pochi la Biashara or Send Money.',
        `Enter Phone Number ${numberText}.`,
        `Enter ${amountText}, confirm the recipient name, and enter your M-Pesa PIN.`,
      ];
    }

    return [
      'Open M-Pesa on your phone or dial *334#.',
      'Select Lipa na M-Pesa, then Pay Bill.',
      `Enter Business Number ${numberText} and Account ${accountReference}.`,
      `Enter ${amountText}, confirm the church name, and enter your M-Pesa PIN.`,
    ];
  }, [hasPublishedNumber, mpesaConfig.businessNumber, mpesaConfig.mode, accountReference, activeAmount]);

  async function copyText(value: string, field: 'number' | 'account' | 'summary') {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedField(field);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = value;
      textarea.setAttribute('readonly', '');
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
      setCopiedField(field);
    }
  }

  function handleShareGiving() {
    onShare({
      kind: 'giving',
      title: 'Give via Lipa na M-Pesa — FGCK Shiloh Nakuru',
      text: givingSummary,
      url: buildSectionShareUrl('#give'),
    });
  }

  async function handleSendStkPrompt(e: FormEvent) {
    e.preventDefault();
    setStkError('');

    if (!isValidKenyanPhoneInput(phoneInput)) {
      setStkError('Enter a valid Kenyan M-Pesa number (e.g. 0712 345 678 or 0110 123 456).');
      return;
    }

    if (!Number.isFinite(activeAmount) || activeAmount < 1 || activeAmount > 150000) {
      setStkError('Enter an amount between KES 1 and KES 150,000.');
      return;
    }

    setStkSending(true);
    try {
      const res = await fetch('/api/mpesa/stk-push', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          phone: phoneInput.trim(),
          amount: activeAmount,
          purpose: selectedCategory,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as Partial<StkStatusState> & {
        error?: string;
      };

      if (!res.ok || !data.checkoutRequestId) {
        setStkError(
          data.error || 'Could not send the M-Pesa prompt. Please use the manual instructions.'
        );
        return;
      }

      setStkStatus({
        checkoutRequestId: data.checkoutRequestId,
        status: data.status || 'pending',
        message: data.message || 'Prompt sent! Check your phone and enter your M-Pesa PIN.',
        amount: data.amount || activeAmount,
        purpose: data.purpose || selectedCategory,
        phoneMasked: data.phoneMasked || phoneInput.trim(),
        receiptNumber: data.receiptNumber || null,
      });
    } catch {
      setStkError('Network error while contacting the server. Please try again.');
    } finally {
      setStkSending(false);
    }
  }

  async function handleManualStatusCheck() {
    if (!stkStatus) return;
    setStkChecking(true);
    setStkError('');
    try {
      const res = await fetch(
        `/api/mpesa/status/${encodeURIComponent(stkStatus.checkoutRequestId)}`
      );
      const data = (await res.json().catch(() => ({}))) as Partial<StkStatusState> & {
        error?: string;
      };
      if (res.ok && data.checkoutRequestId && data.status) {
        setStkStatus(data as StkStatusState);
      } else {
        setStkError(data.error || 'Could not check payment status right now.');
      }
    } catch {
      setStkError('Network error while checking status.');
    } finally {
      setStkChecking(false);
    }
  }

  return (
    <section
      id="give"
      aria-labelledby="give-heading"
      className="py-16 sm:py-20 bg-gradient-to-br from-[#ECFDF5] via-[#E0F2FE] to-[#DBEAFE] border-y border-emerald-200/80 scroll-mt-16"
    >
      <div className="max-w-[1280px] mx-auto px-5 sm:px-8">
        {/* Section Header */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-10 sm:mb-12">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-emerald-800 mb-3">
              {mpesaConfig.sectionKicker}
            </p>
            <h2
              id="give-heading"
              className="font-display text-3xl sm:text-4xl font-semibold tracking-tight text-[#0B1F44]"
            >
              {mpesaConfig.sectionTitle}
            </h2>
            {mpesaConfig.sectionSubtitle && (
              <p className="mt-3 text-base text-slate-700 leading-relaxed">
                {mpesaConfig.sectionSubtitle}
              </p>
            )}
          </div>

          {isAdmin && (
            <button
              type="button"
              onClick={() => setEditorOpen(true)}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-semibold text-white bg-emerald-700 hover:bg-emerald-800 shadow-xs transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700 focus-visible:ring-offset-2"
            >
              <Pencil className="w-4 h-4" aria-hidden="true" />
              <span>Edit Section</span>
            </button>
          )}
        </div>

        {saveSuccess && (
          <p
            role="status"
            className="mb-6 text-sm font-medium text-emerald-900 bg-emerald-100/90 border border-emerald-300 rounded-xl px-4 py-3"
          >
            {saveSuccess}
          </p>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Left Column: Giving Purpose + Amount Reference + Optional STK Push */}
          <div className="lg:col-span-6 bg-white rounded-2xl border border-emerald-200/80 shadow-sm p-6 sm:p-7 space-y-6">
            <div>
              <h3 className="text-sm font-semibold text-[#0B1F44] mb-3">
                1. Choose a Giving Purpose
              </h3>
              <div className="flex flex-wrap gap-2" role="group" aria-label="Giving purpose">
                {purposes.map((category) => {
                  const isSelected = selectedCategory === category;
                  return (
                    <button
                      key={category}
                      type="button"
                      onClick={() => setSelectedCategory(category)}
                      aria-pressed={isSelected}
                      className={`px-3.5 py-2 rounded-lg text-sm font-medium border transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700 focus-visible:ring-offset-1 ${
                        isSelected
                          ? 'bg-emerald-700 text-white border-emerald-700 shadow-xs'
                          : 'bg-white text-slate-700 border-slate-200 hover:border-emerald-300 hover:bg-emerald-50/70'
                      }`}
                    >
                      {category}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <h3 className="text-sm font-semibold text-[#0B1F44] mb-3">
                2. Amount Reference (KES)
              </h3>
              <div className="grid grid-cols-3 gap-2.5" role="group" aria-label="Quick amount presets">
                {amountPresets.map((amount) => {
                  const isSelected = customAmount.trim() === '' && selectedAmount === amount;
                  return (
                    <button
                      key={amount}
                      type="button"
                      onClick={() => {
                        setSelectedAmount(amount);
                        setCustomAmount('');
                      }}
                      aria-pressed={isSelected}
                      className={`px-3 py-2.5 rounded-lg text-sm font-semibold tabular-nums border transition-colors whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700 focus-visible:ring-offset-1 ${
                        isSelected
                          ? 'bg-[#0B1F44] text-white border-[#0B1F44]'
                          : 'bg-slate-50 text-slate-800 border-slate-200 hover:border-emerald-300 hover:bg-emerald-50/60'
                      }`}
                    >
                      {amount.toLocaleString('en-KE')}
                    </button>
                  );
                })}
              </div>

              <div className="mt-3">
                <label htmlFor="mpesa-custom-amount" className="sr-only">
                  Enter a custom amount in Kenyan Shillings
                </label>
                <div className="relative">
                  <span className="pointer-events-none absolute inset-y-0 left-3.5 flex items-center text-sm font-medium text-slate-500">
                    KES
                  </span>
                  <input
                    id="mpesa-custom-amount"
                    type="text"
                    inputMode="numeric"
                    value={customAmount}
                    onChange={(e) => setCustomAmount(e.target.value.replace(/[^0-9]/g, '').slice(0, 7))}
                    placeholder="Other amount"
                    className="w-full rounded-lg border border-slate-200 bg-white pl-12 pr-4 py-2.5 text-sm font-medium text-[#0B1F44] tabular-nums placeholder:text-slate-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700 focus-visible:border-emerald-700"
                  />
                </div>
              </div>
            </div>

            {mpesaConfig.stkEnabled && (
              <div className="pt-2 border-t border-slate-100 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-semibold text-[#0B1F44]">
                    3. Send Prompt to Your Phone
                  </h3>
                  {stkConfigured && stkEnvironment === 'sandbox' && (
                    <span className="text-xs font-medium text-slate-500">Test mode</span>
                  )}
                </div>

                <div className="flex items-center justify-between gap-3 rounded-lg bg-emerald-50/80 border border-emerald-200 px-3.5 py-2.5 text-xs">
                  <span className="inline-flex items-center gap-1.5 text-emerald-900 font-medium">
                    <Lock className="w-3.5 h-3.5 text-emerald-700 shrink-0" aria-hidden="true" />
                    <span>Locked Receiving Number</span>
                  </span>
                  <span className="font-semibold text-[#0B1F44] tabular-nums tracking-wide">
                    {activeNumber}
                  </span>
                </div>

                {stkStatus ? (
                  <div
                    role="status"
                    aria-live="polite"
                    className={`rounded-xl border p-4 space-y-3 ${
                      stkStatus.status === 'success'
                        ? 'bg-emerald-50 border-emerald-200 text-emerald-950'
                        : stkStatus.status === 'pending'
                          ? 'bg-sky-50 border-sky-200 text-[#0B1F44]'
                          : 'bg-slate-50 border-slate-200 text-slate-800'
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      {stkStatus.status === 'pending' ? (
                        <Loader2
                          className="w-5 h-5 text-blue-700 animate-spin shrink-0 mt-0.5"
                          aria-hidden="true"
                        />
                      ) : stkStatus.status === 'success' ? (
                        <CheckCircle2
                          className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5"
                          aria-hidden="true"
                        />
                      ) : (
                        <AlertCircle
                          className="w-5 h-5 text-slate-600 shrink-0 mt-0.5"
                          aria-hidden="true"
                        />
                      )}
                      <div className="space-y-1 min-w-0">
                        <p className="text-sm font-semibold">
                          {stkStatus.status === 'pending'
                            ? 'Check your phone to enter your M-Pesa PIN'
                            : stkStatus.status === 'success'
                              ? 'Thank you — Gift confirmed!'
                              : stkStatus.status === 'cancelled'
                                ? 'Prompt cancelled'
                                : stkStatus.status === 'timeout'
                                  ? 'Waiting for confirmation'
                                  : 'Transaction not completed'}
                        </p>
                        <p className="text-sm text-slate-700 leading-relaxed">{stkStatus.message}</p>
                        <p className="text-xs text-slate-600 tabular-nums pt-0.5">
                          {stkStatus.purpose} · {formatKes(stkStatus.amount)} ·{' '}
                          {stkStatus.phoneMasked}
                        </p>
                        {stkStatus.receiptNumber && (
                          <p className="text-xs font-semibold text-emerald-800 tabular-nums">
                            M-Pesa Receipt: {stkStatus.receiptNumber}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      {(stkStatus.status === 'pending' || stkStatus.status === 'timeout') && (
                        <button
                          type="button"
                          onClick={handleManualStatusCheck}
                          disabled={stkChecking}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold bg-white hover:bg-sky-100 text-[#0B1F44] border border-sky-200 transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
                        >
                          <RefreshCw
                            className={`w-3.5 h-3.5 ${stkChecking ? 'animate-spin' : ''}`}
                            aria-hidden="true"
                          />
                          <span>{stkChecking ? 'Checking...' : 'Check Status'}</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          setStkStatus(null);
                          setStkError('');
                        }}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold bg-emerald-700 hover:bg-emerald-800 text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <span>{stkStatus.status === 'success' ? 'Give Again' : 'Try Again'}</span>
                      </button>
                    </div>
                  </div>
                ) : (
                  <form onSubmit={handleSendStkPrompt} className="space-y-3">
                    <div className="flex flex-col sm:flex-row gap-2.5">
                      <div className="relative flex-1">
                        <Phone
                          className="pointer-events-none w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2"
                          aria-hidden="true"
                        />
                        <input
                          id="mpesa-phone-input"
                          type="tel"
                          inputMode="tel"
                          autoComplete="tel"
                          value={phoneInput}
                          onChange={(e) => {
                            setPhoneInput(e.target.value.slice(0, 16));
                            if (stkError) setStkError('');
                          }}
                          placeholder="0712 345 678"
                          aria-label="Safaricom M-Pesa phone number"
                          className="w-full rounded-lg border border-slate-200 bg-white pl-10 pr-3.5 py-2.5 text-sm font-medium text-[#0B1F44] tabular-nums placeholder:text-slate-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700 focus-visible:border-emerald-700"
                        />
                      </div>
                      <button
                        type="submit"
                        disabled={stkSending || stkConfigured === false}
                        className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg text-sm font-semibold bg-emerald-700 hover:bg-emerald-800 disabled:opacity-55 disabled:cursor-not-allowed text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700 focus-visible:ring-offset-2"
                      >
                        {stkSending ? (
                          <>
                            <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                            <span>Sending...</span>
                          </>
                        ) : (
                          <>
                            <Send className="w-4 h-4" aria-hidden="true" />
                            <span>Send M-Pesa Prompt</span>
                          </>
                        )}
                      </button>
                    </div>

                    {stkError && (
                      <p
                        role="alert"
                        className="text-xs font-medium text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2"
                      >
                        {stkError}
                      </p>
                    )}

                    {stkConfigured === false ? (
                      <p className="text-xs text-slate-600 leading-relaxed">
                        Safaricom requires a registered Paybill or Till (Daraja API) linked to{' '}
                        <span className="font-semibold text-[#0B1F44] tabular-nums">
                          {activeNumber}
                        </span>{' '}
                        to send an automatic phone pop-up. Until that is connected, send directly to{' '}
                        <span className="font-semibold text-[#0B1F44] tabular-nums">
                          {activeNumber}
                        </span>{' '}
                        via M-Pesa Send Money or Pochi la Biashara using the steps beside this form.
                      </p>
                    ) : (
                      <p className="text-xs text-slate-500 leading-relaxed">
                        You will receive an M-Pesa pop-up on your phone for{' '}
                        <span className="font-semibold text-slate-700 tabular-nums">
                          {formatKes(activeAmount)}
                        </span>{' '}
                        ({selectedCategory}) going only to{' '}
                        <span className="font-semibold text-slate-700 tabular-nums">
                          {activeNumber}
                        </span>
                        . Enter your PIN on the phone to finish.
                      </p>
                    )}
                  </form>
                )}
              </div>
            )}

            {/* Ready-to-copy summary */}
            <div className="rounded-xl bg-gradient-to-br from-emerald-50/90 to-sky-50/90 border border-emerald-200/70 p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold uppercase tracking-wider text-emerald-900">
                  Ready-to-Copy Note
                </span>
                <span className="text-xs font-medium text-slate-600 tabular-nums">
                  {activeAmount > 0 ? formatKes(activeAmount) : 'Any amount'}
                </span>
              </div>
              <pre className="whitespace-pre-wrap font-sans text-sm text-[#0B1F44] leading-relaxed">
                {givingSummary}
              </pre>
              <div className="flex flex-wrap items-center gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => copyText(givingSummary, 'summary')}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-medium bg-[#0B1F44] hover:bg-[#12377A] text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {copiedField === 'summary' ? (
                    <>
                      <Check className="w-4 h-4" aria-hidden="true" />
                      <span>Copied Details</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-4 h-4" aria-hidden="true" />
                      <span>Copy Details</span>
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={handleShareGiving}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-medium bg-white hover:bg-sky-50 text-[#0B1F44] border border-sky-200 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Share2 className="w-4 h-4 text-blue-700" aria-hidden="true" />
                  <span>Share Giving Details</span>
                </button>
              </div>
            </div>
          </div>

          {/* Right Column: Official M-Pesa Card */}
          <div className="lg:col-span-6 bg-white rounded-2xl border border-emerald-200/80 shadow-sm overflow-hidden">
            <div
              className="h-1.5 w-full bg-gradient-to-r from-emerald-600 via-teal-500 to-blue-700"
              aria-hidden="true"
            />
            <div className="p-6 sm:p-7 space-y-5">
              <div className="flex items-start justify-between gap-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-emerald-100 text-emerald-800 flex items-center justify-center shrink-0">
                    <Smartphone className="w-5 h-5" aria-hidden="true" />
                  </div>
                  <div>
                    <h3 className="font-display text-xl font-semibold text-[#0B1F44]">
                      Lipa na M-Pesa
                    </h3>
                    <p className="text-xs font-medium text-emerald-800">
                      {activeModeMeta.numberLabel}
                    </p>
                  </div>
                </div>

                {isAdmin && (
                  <button
                    type="button"
                    onClick={() => setEditorOpen(true)}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold text-blue-900 bg-blue-50 hover:bg-blue-100 border border-blue-200 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Edit</span>
                  </button>
                )}
              </div>

              {hasPublishedNumber ? (
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-4 rounded-xl bg-slate-50 border border-slate-200 px-4 py-3.5">
                    <div className="min-w-0">
                      <p className="text-xs font-medium text-slate-500">
                        {activeModeMeta.numberLabel}
                      </p>
                      <p className="font-display text-2xl sm:text-3xl font-semibold tracking-wide text-[#0B1F44] tabular-nums truncate">
                        {mpesaConfig.businessNumber.trim()}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => copyText(mpesaConfig.businessNumber.trim(), 'number')}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold text-emerald-900 bg-emerald-100 hover:bg-emerald-200 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      {copiedField === 'number' ? (
                        <>
                          <Check className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Copied</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Copy</span>
                        </>
                      )}
                    </button>
                  </div>

                  {mpesaConfig.mode === 'paybill' && (
                    <div className="flex items-center justify-between gap-4 rounded-xl bg-sky-50/70 border border-sky-200 px-4 py-3.5">
                      <div className="min-w-0">
                        <p className="text-xs font-medium text-slate-600">Account Number</p>
                        <p className="text-lg font-semibold text-[#0B1F44] tracking-wide truncate">
                          {accountReference}
                        </p>
                        {mpesaConfig.accountFormat && (
                          <p className="text-xs text-slate-500 mt-0.5">
                            {mpesaConfig.accountFormat}
                          </p>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => copyText(accountReference, 'account')}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold text-blue-900 bg-white hover:bg-blue-50 border border-blue-200 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        {copiedField === 'account' ? (
                          <>
                            <Check className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Copied</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Copy</span>
                          </>
                        )}
                      </button>
                    </div>
                  )}
                </div>
              ) : (
                <div className="rounded-xl bg-sky-50/80 border border-sky-200/90 px-4 py-4 space-y-2.5">
                  <p className="text-sm font-medium text-[#0B1F44]">
                    Official M-Pesa number coming soon.
                  </p>
                  <p className="text-sm text-slate-600 leading-relaxed">
                    The church office will post the verified Paybill, Till, or phone number here
                    shortly. In the meantime, you can give in person during any worship service.
                  </p>
                  {isAdmin && (
                    <button
                      type="button"
                      onClick={() => setEditorOpen(true)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Add Church M-Pesa Number</span>
                    </button>
                  )}
                </div>
              )}

              {/* Step-by-step Instructions */}
              <div className="pt-1">
                <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-3">
                  How to Give via M-Pesa
                </h4>
                <ol className="space-y-2.5">
                  {instructions.map((step, index) => (
                    <li key={index} className="flex items-start gap-3 text-sm text-slate-700">
                      <span className="w-6 h-6 rounded-full bg-emerald-100 text-emerald-800 text-xs font-semibold flex items-center justify-center shrink-0 tabular-nums mt-0.5">
                        {index + 1}
                      </span>
                      <span className="leading-relaxed">{step}</span>
                    </li>
                  ))}
                </ol>
              </div>

              {mpesaConfig.treasuryNote && (
                <p className="pt-4 border-t border-slate-100 text-xs text-slate-600 leading-relaxed">
                  {mpesaConfig.treasuryNote}
                </p>
              )}
            </div>
          </div>
        </div>
      </div>

      {editorOpen && isAdmin && (
        <EditMpesaSectionModal
          config={mpesaConfig}
          onClose={() => setEditorOpen(false)}
          onSaved={() => setSaveSuccess('M-Pesa giving section updated.')}
        />
      )}
    </section>
  );
}
