import { createHmac, randomBytes, randomInt, timingSafeEqual } from 'node:crypto';
import jwt from 'jsonwebtoken';
import { dbQuery } from '../config/database.js';

export const OTP_TTL_MS = 15 * 60_000;
export const OTP_COOLDOWN_MS = 60_000;
export const OTP_MAX_ATTEMPTS = 5;
export const OTP_MAX_SENDS_PER_HOUR = 5;
const HOUR = 60 * 60_000;

export function validEmail(value) {
  return typeof value === 'string' && value.length <= 100 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

export function otpConfig(env = process.env) {
  const secret = (env.OTP_SECRET || '').trim();
  const key = (env.RESEND_API_KEY || '').trim();
  const from = (env.OTP_FROM_EMAIL || '').trim();
  if (secret.length < 32 || secret === (env.JWT_SECRET || 'pulse_gym_ultra_secure_secret_2026') || !key || !from || /[\r\n]/.test(from)) {
    const error = new Error('Email verification is not configured. Please contact gym administration.');
    error.status = 503;
    throw error;
  }
  return { secret, key, from };
}

export function generateOtp() {
  return String(randomInt(0, 1_000_000)).padStart(6, '0');
}

export function digestOtp(secret, userId, email, nonce, code) {
  return createHmac('sha256', secret).update(JSON.stringify([String(userId), email.toLowerCase(), nonce, code])).digest('hex');
}

export function matchesOtp(expected, actual) {
  return typeof expected === 'string' && typeof actual === 'string' &&
    /^[a-f0-9]{64}$/.test(expected) && /^[a-f0-9]{64}$/.test(actual) &&
    timingSafeEqual(Buffer.from(expected, 'hex'), Buffer.from(actual, 'hex'));
}

export function createVerificationTicket(userId, secret) {
  return jwt.sign({ purpose: 'pulse-email-activation', sub: String(userId) }, secret, {
    algorithm: 'HS256', expiresIn: '1h', audience: 'pulse-email-activation'
  });
}

export function readVerificationTicket(ticket, secret) {
  try {
    if (typeof ticket !== 'string' || ticket.length > 2000) return null;
    const decoded = jwt.verify(ticket, secret, { algorithms: ['HS256'], audience: 'pulse-email-activation' });
    if (decoded.purpose !== 'pulse-email-activation' || !/^\d+$/.test(decoded.sub)) return null;
    const id = Number(decoded.sub);
    return Number.isSafeInteger(id) && id > 0 ? id : null;
  } catch { return null; }
}

export function maskEmail(email) {
  const [local, domain] = email.split('@');
  return `${local.slice(0, 1)}***@${domain}`;
}

// Uses Resend's HTTPS API. No SMTP sockets or client-side credentials.
// The code is present only in the outgoing email body, never logs/responses.
export async function sendOtpEmail(email, code, config, fetchImpl = globalThis.fetch) {
  const result = await fetchImpl('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${config.key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      from: config.from,
      to: [email],
      subject: 'PulseGym — Verify your email',
      text: `Your PulseGym verification code is ${code}. It expires in 15 minutes. If you did not request an account, ignore this email. Never share your code.`
    }),
    signal: AbortSignal.timeout(12_000)
  });
  if (!result.ok) throw new Error('Email provider did not accept the message.');
  const data = await result.json();
  if (typeof data?.id !== 'string' || !data.id) throw new Error('Email provider did not confirm the message.');
}

async function getChallenge(userId, db) {
  return (await db('SELECT * FROM email_otp_challenges WHERE user_id = ?', [userId]))[0];
}

export function nextSendWait(row, now) {
  if (!row) return 0;
  const cooldown = Number(row.issued_at_ms) + OTP_COOLDOWN_MS - now;
  const remainingWindow = Number(row.window_start_ms) + HOUR - now;
  const windowWait = Number(row.send_count) >= OTP_MAX_SENDS_PER_HOUR ? remainingWindow : 0;
  return Math.max(0, Math.ceil(Math.max(cooldown, windowWait) / 1000));
}

export async function issueEmailOtp(user, config, { db = dbQuery, send = sendOtpEmail, now = Date.now() } = {}) {
  if (!validEmail(user.email) || user.status !== 'pending_otp' || !['member', 'trainer'].includes(user.role)) {
    return { sent: false, retryAfter: 0, message: 'This account cannot receive an activation code. Contact gym administration.' };
  }
  const old = await getChallenge(user.id, db);
  const wait = nextSendWait(old, now);
  if (wait > 0) return {
    sent: old.delivery_status === 'sent' && Number(old.expires_at_ms) > now && Number(old.attempts) < OTP_MAX_ATTEMPTS,
    limited: true, retryAfter: wait,
    message: old.delivery_status === 'sent' && Number(old.expires_at_ms) > now && Number(old.attempts) < OTP_MAX_ATTEMPTS
      ? 'Your last emailed code is still valid. Check your inbox or wait before requesting another.'
      : 'Please wait before requesting another verification code.'
  };
  const code = generateOtp();
  const nonce = randomBytes(24).toString('hex');
  const digest = digestOtp(config.secret, user.id, user.email, nonce, code);
  const newWindow = !old || Number(old.window_start_ms) + HOUR <= now;
  const start = newWindow ? now : Number(old.window_start_ms);
  const count = newWindow ? 1 : Number(old.send_count) + 1;

  // Claim a durable send slot BEFORE calling the provider. Compare-and-swap
  // prevents concurrent requests from issuing multiple codes for one account.
  if (old) {
    const updated = await db(`UPDATE email_otp_challenges SET nonce=?, code_digest=?, issued_at_ms=?,
      expires_at_ms=?, attempts=0, delivery_status='pending', window_start_ms=?, send_count=?
      WHERE user_id=? AND nonce=?`, [nonce, digest, now, now + OTP_TTL_MS, start, count, user.id, old.nonce]);
    if (!updated.affectedRows) return { sent: false, limited: true, retryAfter: 60, message: 'Another code request is in progress. Try again shortly.' };
  } else {
    try {
      await db(`INSERT INTO email_otp_challenges
        (user_id, nonce, code_digest, issued_at_ms, expires_at_ms, attempts, delivery_status, window_start_ms, send_count)
        VALUES (?, ?, ?, ?, ?, 0, 'pending', ?, ?)`, [user.id, nonce, digest, now, now + OTP_TTL_MS, start, count]);
    } catch (error) {
      if (/CONSTRAINT|ER_DUP_ENTRY/i.test(String(error.code || '') + ' ' + error.message)) {
        return { sent: false, limited: true, retryAfter: 60, message: 'Another code request is in progress. Try again shortly.' };
      }
      throw error;
    }
  }

  try {
    await send(user.email, code, config);
  } catch {
    await db("UPDATE email_otp_challenges SET delivery_status='failed' WHERE user_id=? AND nonce=?", [user.id, nonce]);
    return { sent: false, retryAfter: 60, message: 'Email could not be sent. Wait one minute, then try Resend OTP. Your account is still pending.' };
  }
  await db("UPDATE email_otp_challenges SET delivery_status='sent' WHERE user_id=? AND nonce=?", [user.id, nonce]);
  return { sent: true, retryAfter: 60, message: 'Verification code sent to your email. It expires in 15 minutes.' };
}

export async function verifyEmailOtp(user, code, config, { db = dbQuery, now = Date.now() } = {}) {
  if (!user || user.status !== 'pending_otp' || !['member', 'trainer'].includes(user.role) ||
      !validEmail(user.email) || typeof code !== 'string' || !/^\d{6}$/.test(code)) {
    return { ok: false, message: 'Invalid verification code or account state.' };
  }
  const row = await getChallenge(user.id, db);
  if (!row || row.delivery_status !== 'sent' || Number(row.expires_at_ms) <= now) {
    return { ok: false, message: 'Code expired or unavailable. Request a new code.' };
  }
  if (Number(row.attempts) >= OTP_MAX_ATTEMPTS) return { ok: false, message: 'Too many incorrect attempts. Request a new code.' };
  const match = matchesOtp(row.code_digest, digestOtp(config.secret, user.id, user.email, row.nonce, code));
  if (!match) {
    await db(`UPDATE email_otp_challenges SET attempts=attempts+1
      WHERE user_id=? AND nonce=? AND delivery_status='sent' AND attempts<? AND expires_at_ms>?`,
      [user.id, row.nonce, OTP_MAX_ATTEMPTS, now]);
    return { ok: false, message: 'Incorrect verification code. You have up to five attempts per code.' };
  }
  // Atomically consume only the current, fresh challenge once.
  const consumed = await db(`UPDATE email_otp_challenges SET delivery_status='consumed', code_digest=''
    WHERE user_id=? AND nonce=? AND delivery_status='sent' AND attempts<? AND expires_at_ms>?`,
    [user.id, row.nonce, OTP_MAX_ATTEMPTS, now]);
  if (!consumed.affectedRows) return { ok: false, message: 'Code already used or expired. Request a new code.' };
  const activated = await db("UPDATE users SET status='active' WHERE id=? AND status='pending_otp' AND role IN ('member','trainer') AND email=?", [user.id, user.email]);
  if (!activated.affectedRows) return { ok: false, message: 'Account can no longer be activated. Contact the gym.' };
  return { ok: true };
}
