import crypto from 'node:crypto';
import type { Request, Response } from 'express';

const OFFICIAL_MPESA_PHONE = '0725480983';

export type StkPaymentStatus = 'pending' | 'success' | 'cancelled' | 'failed' | 'timeout';

interface TrackedTransaction {
  checkoutRequestId: string;
  merchantRequestId: string;
  phoneMasked: string;
  recipientPhone: string;
  amount: number;
  purpose: string;
  accountReference: string;
  status: StkPaymentStatus;
  resultCode: string | null;
  resultDesc: string;
  receiptNumber: string | null;
  createdAt: number;
  updatedAt: number;
  lastQueriedAt: number;
}

interface DarajaEnvConfig {
  configured: boolean;
  environment: 'sandbox' | 'production';
  baseUrl: string;
  consumerKey: string;
  consumerSecret: string;
  shortCode: string;
  partyB: string;
  passkey: string;
  transactionType: 'CustomerPayBillOnline' | 'CustomerBuyGoodsOnline';
  configuredCallbackUrl: string;
  callbackToken: string;
}

const MAX_TRACKED_TXNS = 500;
const TXN_TTL_MS = 2 * 60 * 60 * 1000; // 2 hours
const QUERY_MIN_INTERVAL_MS = 8_000; // Throttle Daraja STK Query calls per checkoutId
const FETCH_TIMEOUT_MS = 15_000;

const PROCESS_CALLBACK_TOKEN = crypto.randomBytes(24).toString('hex');
const trackedTxns = new Map<string, TrackedTransaction>();
const rateLimitBuckets = new Map<string, number[]>();

let cachedToken: { value: string; expiresAt: number; key: string } | null = null;

function readDarajaConfig(): DarajaEnvConfig {
  const envRaw = (process.env.MPESA_ENVIRONMENT || 'sandbox').trim().toLowerCase();
  const environment: 'sandbox' | 'production' =
    envRaw === 'production' || envRaw === 'live' ? 'production' : 'sandbox';
  const baseUrl =
    environment === 'production'
      ? 'https://api.safaricom.co.ke'
      : 'https://sandbox.safaricom.co.ke';

  const consumerKey = (process.env.MPESA_CONSUMER_KEY || '').trim();
  const consumerSecret = (process.env.MPESA_CONSUMER_SECRET || '').trim();
  const shortCode = (process.env.MPESA_SHORTCODE || '').trim().replace(/\s+/g, '');
  const passkey = (process.env.MPESA_PASSKEY || '').trim();
  const partyBRaw = (process.env.MPESA_PARTY_B || '').trim().replace(/\s+/g, '');
  const txTypeRaw = (process.env.MPESA_TRANSACTION_TYPE || '').trim();
  const transactionType: 'CustomerPayBillOnline' | 'CustomerBuyGoodsOnline' =
    txTypeRaw === 'CustomerBuyGoodsOnline' ? 'CustomerBuyGoodsOnline' : 'CustomerPayBillOnline';
  const configuredCallbackUrl = (process.env.MPESA_CALLBACK_URL || '').trim();
  const envCallbackToken = (process.env.MPESA_CALLBACK_TOKEN || '').trim();

  const configured = Boolean(consumerKey && consumerSecret && shortCode && passkey);

  return {
    configured,
    environment,
    baseUrl,
    consumerKey,
    consumerSecret,
    shortCode,
    partyB: partyBRaw || shortCode,
    passkey,
    transactionType,
    configuredCallbackUrl,
    callbackToken: envCallbackToken || PROCESS_CALLBACK_TOKEN,
  };
}

function safeTokenEquals(provided: string, expected: string): boolean {
  if (!provided || !expected) return false;
  const a = Buffer.from(provided, 'utf8');
  const b = Buffer.from(expected, 'utf8');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

function getClientIp(req: Request): string {
  const fwd = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim();
  return fwd || req.ip || 'unknown';
}

function checkRateLimit(bucketKey: string, maxRequests: number, windowMs: number): boolean {
  const now = Date.now();
  const existing = rateLimitBuckets.get(bucketKey) || [];
  const active = existing.filter((ts) => now - ts < windowMs);
  if (active.length >= maxRequests) {
    rateLimitBuckets.set(bucketKey, active);
    return false;
  }
  active.push(now);
  rateLimitBuckets.set(bucketKey, active);

  // Opportunistic pruning
  if (rateLimitBuckets.size > 1000) {
    for (const [key, timestamps] of rateLimitBuckets.entries()) {
      const pruned = timestamps.filter((ts) => now - ts < windowMs);
      if (pruned.length === 0) rateLimitBuckets.delete(key);
      else rateLimitBuckets.set(key, pruned);
    }
  }
  return true;
}

function pruneTransactions(): void {
  const now = Date.now();
  for (const [id, txn] of trackedTxns.entries()) {
    if (now - txn.updatedAt > TXN_TTL_MS) {
      trackedTxns.delete(id);
    }
  }
  if (trackedTxns.size > MAX_TRACKED_TXNS) {
    const oldest = Array.from(trackedTxns.values())
      .sort((a, b) => a.createdAt - b.createdAt)
      .slice(0, trackedTxns.size - MAX_TRACKED_TXNS);
    for (const item of oldest) {
      trackedTxns.delete(item.checkoutRequestId);
    }
  }
}

export function normalizeKenyanPhone(raw: unknown): string | null {
  const digits = String(raw || '').replace(/\D+/g, '');
  if (!digits) return null;

  let normalized = digits;
  if (digits.startsWith('0') && digits.length === 10) {
    normalized = `254${digits.slice(1)}`;
  } else if ((digits.startsWith('7') || digits.startsWith('1')) && digits.length === 9) {
    normalized = `254${digits}`;
  } else if (digits.startsWith('254') && digits.length === 12) {
    normalized = digits;
  } else {
    return null;
  }

  return /^254[17]\d{8}$/.test(normalized) ? normalized : null;
}

function maskPhone(msisdn: string): string {
  if (msisdn.length < 10) return '254****';
  return `${msisdn.slice(0, 6)}***${msisdn.slice(-3)}`;
}

function formatDarajaTimestamp(date = new Date()): string {
  // Eat / Nairobi timestamp (UTC+3) formatted as YYYYMMDDHHmmss
  const nairobi = new Date(date.getTime() + 3 * 60 * 60 * 1000);
  const pad = (n: number) => String(n).padStart(2, '0');
  return [
    nairobi.getUTCFullYear(),
    pad(nairobi.getUTCMonth() + 1),
    pad(nairobi.getUTCDate()),
    pad(nairobi.getUTCHours()),
    pad(nairobi.getUTCMinutes()),
    pad(nairobi.getUTCSeconds()),
  ].join('');
}

function buildDarajaPassword(shortCode: string, passkey: string, timestamp: string): string {
  return Buffer.from(`${shortCode}${passkey}${timestamp}`, 'utf8').toString('base64');
}

function resolveCallbackUrl(config: DarajaEnvConfig, req: Request): string | null {
  if (config.configuredCallbackUrl) {
    try {
      const parsed = new URL(config.configuredCallbackUrl);
      if (parsed.protocol !== 'https:') return null;
      if (process.env.MPESA_CALLBACK_TOKEN?.trim()) {
        parsed.searchParams.set('token', config.callbackToken);
      }
      return parsed.toString();
    } catch {
      return null;
    }
  }

  const appUrl = (process.env.APP_URL || '').trim().replace(/\/+$/, '');
  const protocol = String(req.headers['x-forwarded-proto'] || req.protocol || 'https')
    .split(',')[0]
    .trim();
  const host = String(req.headers['x-forwarded-host'] || req.get('host') || '')
    .split(',')[0]
    .trim();
  const origin = appUrl || (host ? `${protocol}://${host}` : '');

  if (!origin) return null;
  try {
    const parsed = new URL(`${origin}/api/mpesa/callback`);
    if (parsed.protocol !== 'https:') return null;
    parsed.searchParams.set('token', config.callbackToken);
    return parsed.toString();
  } catch {
    return null;
  }
}

async function fetchWithTimeout(url: string, init: RequestInit): Promise<globalThis.Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

async function getAccessToken(config: DarajaEnvConfig): Promise<string> {
  const cacheKey = `${config.environment}:${config.consumerKey.slice(0, 6)}`;
  if (cachedToken && cachedToken.key === cacheKey && Date.now() < cachedToken.expiresAt) {
    return cachedToken.value;
  }

  const credentials = Buffer.from(
    `${config.consumerKey}:${config.consumerSecret}`,
    'utf8'
  ).toString('base64');

  const res = await fetchWithTimeout(
    `${config.baseUrl}/oauth/v1/generate?grant_type=client_credentials`,
    {
      method: 'GET',
      headers: {
        Authorization: `Basic ${credentials}`,
      },
    }
  );

  if (!res.ok) {
    throw new Error('Unable to authenticate with Safaricom M-Pesa API.');
  }

  const data = (await res.json()) as { access_token?: string; expires_in?: string | number };
  const token = String(data.access_token || '').trim();
  if (!token) {
    throw new Error('Safaricom M-Pesa API did not return an access token.');
  }

  const expiresInSec = Math.max(60, Number(data.expires_in) || 3599);
  cachedToken = {
    value: token,
    expiresAt: Date.now() + (expiresInSec - 60) * 1000,
    key: cacheKey,
  };
  return token;
}

function mapResultCode(resultCode: string, desc: string): { status: StkPaymentStatus; message: string } {
  switch (resultCode) {
    case '0':
      return {
        status: 'success',
        message: desc || 'Payment received. Thank you for giving!',
      };
    case '1032':
      return {
        status: 'cancelled',
        message: 'You cancelled the M-Pesa prompt on your phone.',
      };
    case '1037':
      return {
        status: 'timeout',
        message: 'The prompt timed out before a PIN was entered. Please try again.',
      };
    case '1':
      return {
        status: 'failed',
        message: 'Insufficient M-Pesa balance to complete this gift.',
      };
    case '2001':
      return {
        status: 'failed',
        message: 'Incorrect M-Pesa PIN entered. Please try again.',
      };
    default:
      return {
        status: 'failed',
        message: desc || 'The M-Pesa transaction could not be completed.',
      };
  }
}

function toPublicStatus(txn: TrackedTransaction) {
  return {
    checkoutRequestId: txn.checkoutRequestId,
    status: txn.status,
    resultCode: txn.resultCode,
    message: txn.resultDesc,
    amount: txn.amount,
    purpose: txn.purpose,
    phoneMasked: txn.phoneMasked,
    recipientPhone: txn.recipientPhone,
    receiptNumber: txn.receiptNumber,
    updatedAt: txn.updatedAt,
  };
}

export function handleGetMpesaConfig(req: Request, res: Response): void {
  const config = readDarajaConfig();
  const callbackUrl = resolveCallbackUrl(config, req);
  res.json({
    stkConfigured: config.configured && Boolean(callbackUrl),
    environment: config.environment,
    transactionType: config.transactionType === 'CustomerBuyGoodsOnline' ? 'till' : 'paybill',
    hasCallbackUrl: Boolean(callbackUrl),
    receiverPhone: OFFICIAL_MPESA_PHONE,
  });
}

export async function handleStkPush(req: Request, res: Response): Promise<void> {
  const clientIp = getClientIp(req);
  if (!checkRateLimit(`stk:${clientIp}`, 6, 60_000)) {
    res.status(429).json({
      error: 'Too many M-Pesa requests. Please wait a minute and try again.',
    });
    return;
  }

  const config = readDarajaConfig();
  if (!config.configured) {
    res.status(503).json({
      error: `Automatic phone prompts require a Safaricom Daraja Paybill or Till shortcode linked to ${OFFICIAL_MPESA_PHONE}. You can send directly to ${OFFICIAL_MPESA_PHONE} using the steps beside this form.`,
    });
    return;
  }

  const callbackUrl = resolveCallbackUrl(config, req);
  if (!callbackUrl) {
    res.status(503).json({
      error: 'A public HTTPS callback URL is required to send an M-Pesa phone prompt.',
    });
    return;
  }

  const body = (req.body || {}) as Record<string, unknown>;
  const phone = normalizeKenyanPhone(body.phone);
  if (!phone) {
    res.status(400).json({
      error: 'Enter a valid Kenyan M-Pesa phone number (e.g. 0712 345 678 or 0110 123 456).',
    });
    return;
  }

  const amountRaw = Number(body.amount);
  const amount = Math.round(amountRaw);
  if (!Number.isFinite(amountRaw) || amount < 1 || amount > 150_000) {
    res.status(400).json({
      error: 'Enter an amount between KES 1 and KES 150,000.',
    });
    return;
  }

  const rawPurpose = String(body.purpose || 'Offering')
    .replace(/[^\w\s&'-]/g, '')
    .trim()
    .slice(0, 40);
  const purpose = rawPurpose.length >= 2 ? rawPurpose : 'Offering';
  const accountReference = `SHILOH ${purpose.toUpperCase()}`.replace(/[^A-Z0-9 ]/g, '').slice(0, 12);
  const transactionDesc = `FGCK Shiloh ${purpose}`.replace(/[^A-Za-z0-9 ]/g, '').slice(0, 13);

  try {
    const token = await getAccessToken(config);
    const timestamp = formatDarajaTimestamp();
    const password = buildDarajaPassword(config.shortCode, config.passkey, timestamp);

    const stkPayload = {
      BusinessShortCode: config.shortCode,
      Password: password,
      Timestamp: timestamp,
      TransactionType: config.transactionType,
      Amount: amount,
      PartyA: phone,
      PartyB: config.partyB,
      PhoneNumber: phone,
      CallBackURL: callbackUrl,
      AccountReference: accountReference,
      TransactionDesc: transactionDesc,
    };

    const darajaRes = await fetchWithTimeout(`${config.baseUrl}/mpesa/stkpush/v1/processrequest`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(stkPayload),
    });

    const data = (await darajaRes.json().catch(() => ({}))) as Record<string, unknown>;

    const responseCode = String(data.ResponseCode ?? '');
    const checkoutRequestId = String(data.CheckoutRequestID || '').trim();
    const merchantRequestId = String(data.MerchantRequestID || '').trim();

    if (!darajaRes.ok || responseCode !== '0' || !checkoutRequestId) {
      const safeError = String(
        data.errorMessage || data.ResponseDescription || 'Safaricom could not send the prompt right now.'
      ).slice(0, 180);
      res.status(502).json({ error: safeError });
      return;
    }

    pruneTransactions();
    const now = Date.now();
    const txn: TrackedTransaction = {
      checkoutRequestId,
      merchantRequestId,
      phoneMasked: maskPhone(phone),
      recipientPhone: OFFICIAL_MPESA_PHONE,
      amount,
      purpose,
      accountReference,
      status: 'pending',
      resultCode: null,
      resultDesc: 'Prompt sent! Check your phone and enter your M-Pesa PIN.',
      receiptNumber: null,
      createdAt: now,
      updatedAt: now,
      lastQueriedAt: now,
    };
    trackedTxns.set(checkoutRequestId, txn);

    res.status(201).json(toPublicStatus(txn));
  } catch (err) {
    console.error('M-Pesa STK Push error:', err instanceof Error ? err.message : 'unknown');
    res.status(502).json({
      error: 'Could not reach Safaricom M-Pesa right now. Please try again in a moment.',
    });
  }
}

export async function handleStkStatus(req: Request, res: Response): Promise<void> {
  const clientIp = getClientIp(req);
  if (!checkRateLimit(`status:${clientIp}`, 40, 60_000)) {
    res.status(429).json({ error: 'Too many status checks. Please wait a moment.' });
    return;
  }

  const checkoutRequestId = String(req.params.checkoutRequestId || '').trim();
  if (!/^[A-Za-z0-9_-]{8,100}$/.test(checkoutRequestId)) {
    res.status(400).json({ error: 'Invalid transaction reference.' });
    return;
  }

  const txn = trackedTxns.get(checkoutRequestId);
  if (!txn) {
    res.status(404).json({ error: 'Transaction reference not found or expired.' });
    return;
  }

  // If still pending and enough time has passed, query Daraja STK Query API directly
  const now = Date.now();
  if (txn.status === 'pending' && now - txn.lastQueriedAt >= QUERY_MIN_INTERVAL_MS) {
    const config = readDarajaConfig();
    if (config.configured) {
      txn.lastQueriedAt = now;
      try {
        const token = await getAccessToken(config);
        const timestamp = formatDarajaTimestamp();
        const password = buildDarajaPassword(config.shortCode, config.passkey, timestamp);

        const queryRes = await fetchWithTimeout(`${config.baseUrl}/mpesa/stkpushquery/v1/query`, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            BusinessShortCode: config.shortCode,
            Password: password,
            Timestamp: timestamp,
            CheckoutRequestID: checkoutRequestId,
          }),
        });

        if (queryRes.ok) {
          const data = (await queryRes.json().catch(() => ({}))) as Record<string, unknown>;
          if (data.ResultCode !== undefined && data.ResultCode !== null) {
            const code = String(data.ResultCode);
            const desc = String(data.ResultDesc || '').trim().slice(0, 180);
            const mapped = mapResultCode(code, desc);
            txn.status = mapped.status;
            txn.resultCode = code;
            txn.resultDesc = mapped.message;
            txn.updatedAt = Date.now();
          }
        }
      } catch {
        // Keep current pending status if Daraja query briefly fails
      }
    }
  }

  res.json(toPublicStatus(txn));
}

export function handleMpesaCallback(req: Request, res: Response): void {
  const config = readDarajaConfig();
  const providedToken = String(req.query.token || '').trim();
  const hasCustomUrlWithoutEnvToken =
    Boolean(config.configuredCallbackUrl) && !process.env.MPESA_CALLBACK_TOKEN?.trim();
  const enforceToken = !hasCustomUrlWithoutEnvToken || Boolean(providedToken);

  if (enforceToken && !safeTokenEquals(providedToken, config.callbackToken)) {
    res.status(403).json({ ResultCode: 1, ResultDesc: 'Unauthorized' });
    return;
  }

  const body = (req.body || {}) as {
    Body?: {
      stkCallback?: {
        MerchantRequestID?: unknown;
        CheckoutRequestID?: unknown;
        ResultCode?: unknown;
        ResultDesc?: unknown;
        CallbackMetadata?: {
          Item?: Array<{ Name?: unknown; Value?: unknown }>;
        };
      };
    };
  };

  const cb = body.Body?.stkCallback;
  const checkoutRequestId = String(cb?.CheckoutRequestID || '').trim();
  if (!checkoutRequestId || !/^[A-Za-z0-9_-]{8,100}$/.test(checkoutRequestId)) {
    res.json({ ResultCode: 0, ResultDesc: 'Accepted' });
    return;
  }

  const txn = trackedTxns.get(checkoutRequestId);
  if (!txn) {
    // Do not create untrusted entries from unsolicited callbacks
    res.json({ ResultCode: 0, ResultDesc: 'Accepted' });
    return;
  }

  const resultCode = String(cb?.ResultCode ?? '');
  const resultDesc = String(cb?.ResultDesc || '').trim().slice(0, 180);
  const mapped = mapResultCode(resultCode, resultDesc);

  let receiptNumber = txn.receiptNumber;
  const items = cb?.CallbackMetadata?.Item;
  if (Array.isArray(items)) {
    const receiptItem = items.find((item) => item?.Name === 'MpesaReceiptNumber');
    if (receiptItem && receiptItem.Value !== undefined && receiptItem.Value !== null) {
      receiptNumber = String(receiptItem.Value).trim().slice(0, 40) || null;
    }
  }

  txn.status = mapped.status;
  txn.resultCode = resultCode;
  txn.resultDesc = mapped.message;
  txn.receiptNumber = receiptNumber;
  txn.updatedAt = Date.now();

  res.json({ ResultCode: 0, ResultDesc: 'Accepted' });
}
