import React, { useEffect, useState } from 'react';
import { Mail, RefreshCw, ShieldCheck } from 'lucide-react';
import { API_BASE } from '../../config/api';

// Shared activation screen for registration and pending-account login.
export default function EmailVerificationPage({ verification, onVerified, onBack, triggerToast }) {
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [retryAt, setRetryAt] = useState(() => Date.now() + (verification.retryAfter || 0) * 1000);
  const [now, setNow] = useState(Date.now);
  const [message, setMessage] = useState(verification.message || '');
  const [sent, setSent] = useState(Boolean(verification.deliverySent));
  const [error, setError] = useState('');
  const remaining = Math.max(0, Math.ceil((retryAt - now) / 1000));

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  async function call(endpoint, payload) {
    const response = await fetch(`${API_BASE}/auth/${endpoint}`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ verificationTicket: verification.verificationTicket, ...payload })
    });
    const data = await response.json();
    if (Number(data.retryAfter) > 0) {
      setNow(Date.now());
      setRetryAt(Date.now() + Number(data.retryAfter) * 1000);
    }
    return { response, data };
  }

  const verify = async event => {
    event.preventDefault();
    if (busy || !/^\d{6}$/.test(code)) return;
    setBusy(true);
    setError('');
    try {
      const { response, data } = await call('verify-otp', { code });
      if (!response.ok || !data.success) throw new Error(data.message || 'Unable to verify code.');
      triggerToast?.('Email verified. Your account is active. Please sign in.');
      onVerified();
    } catch (err) { setError(err.message || 'Verification failed.'); }
    finally { setBusy(false); }
  };

  const resend = async () => {
    if (busy || remaining > 0) return;
    setBusy(true);
    setError('');
    try {
      const { response, data } = await call('resend-otp', {});
      if (typeof data.deliverySent === 'boolean') setSent(data.deliverySent);
      setMessage(data.message || '');
      if (!response.ok || !data.success) throw new Error(data.message || 'Unable to send code.');
      setCode('');
      triggerToast?.('A new verification code has been sent to your email.');
    } catch (err) { setError(err.message || 'Unable to resend code.'); }
    finally { setBusy(false); }
  };

  return (
    <div className="email-verification-shell">
      <section className="glass-panel email-verification-panel">
        <div className="email-verification-icon"><Mail size={28}/></div>
        <h2>Verify your email</h2>
        <p>{sent ? 'Enter the 6-digit code sent to' : 'Email verification is required for'} <strong>{verification.maskedEmail}</strong>.</p>
        <p className="email-verification-hint">The code expires in 15 minutes. Check your inbox and spam folder.</p>
        {message && !error && <div className={`email-verification-message ${sent ? 'sent' : ''}`} role="status">{message}</div>}
        {error && <div className="email-verification-error" role="alert">{error}</div>}
        <form onSubmit={verify}>
          <label htmlFor="email-otp-code">Verification code</label>
          <input id="email-otp-code" className="glass-input email-otp-input" inputMode="numeric" autoComplete="one-time-code"
            placeholder="000000" value={code} maxLength={6} onChange={event => setCode(event.target.value.replace(/\D/g, '').slice(0, 6))} required/>
          <button type="submit" className="btn-glow btn-primary-neon" disabled={busy || code.length !== 6}><ShieldCheck size={17}/> {busy ? 'Please wait...' : 'Verify & Activate Account'}</button>
        </form>
        <button type="button" className="btn-glow btn-outline-glass" onClick={resend} disabled={busy || remaining > 0}>
          <RefreshCw size={16}/> {remaining > 0 ? `Resend in ${remaining}s` : 'Resend OTP'}
        </button>
        <button type="button" className="email-verification-back" disabled={busy} onClick={onBack}>Back to Login</button>
      </section>
    </div>
  );
}
