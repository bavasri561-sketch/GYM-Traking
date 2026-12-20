import React, { useState } from 'react';
import { Shield, ShieldAlert, ShieldCheck, Mail, Lock } from 'lucide-react';
import { API_BASE } from '../../config/api';

export default function AdminLoginPage({ setTab, onLogin, triggerToast }) {
  const [email, setEmail] = useState('admin1@gmail.com');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const handleAdminLogin = async (e) => {
    e.preventDefault();
    if (!password) return triggerToast('Please enter the administrator password.', 'error');

    setLoading(true);
    try {
      const res = await fetch(`${API_BASE}/auth/admin-login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Administrator login failed.');
      onLogin(data.token, data.user);
      triggerToast('Administrator login successful.');
    } catch (err) {
      triggerToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="admin-login-page">
      <div className="admin-login-shell glass-panel">
        <div className="admin-login-badge"><ShieldCheck size={34} /></div>
        <div className="admin-login-heading">
          <span>SECURE ADMINISTRATOR ACCESS</span>
          <h2>Admin Login</h2>
          <p>This portal is reserved for the fixed Pulse Gym system administrator account.</p>
        </div>

        <form onSubmit={handleAdminLogin} className="admin-login-form">
          <label className="field-stack">
            <span>Administrator Email</span>
            <div className="admin-input-wrap">
              <Mail size={18} />
              <input
                type="email"
                className="glass-input"
                value={email}
                readOnly
                aria-readonly="true"
              />
              <span className="locked-chip">LOCKED</span>
            </div>
            <small>Fixed system email. This address cannot be edited.</small>
          </label>

          <label className="field-stack">
            <span>Password</span>
            <div className="admin-input-wrap">
              <Lock size={18} />
              <input
                type={showPassword ? 'text' : 'password'}
                className="glass-input"
                value={password}
                onChange={e => setPassword(e.target.value)}
                placeholder="Enter administrator password"
                autoComplete="current-password"
              />
              <button type="button" className="admin-show-password" onClick={() => setShowPassword(v => !v)}>
                {showPassword ? 'Hide' : 'Show'}
              </button>
            </div>
          </label>

          <button type="submit" className="btn-glow btn-primary-neon admin-login-submit" disabled={loading || !password}>
            <Shield size={17} /> {loading ? 'Authenticating...' : 'Open Admin Console'}
          </button>
        </form>

        <div className="admin-login-note">
          <ShieldAlert size={16} />
          <span>Administrator registration is disabled and these credentials cannot be changed from the application.</span>
        </div>

        <div className="admin-login-links">
          <button type="button" onClick={() => setTab('login')}>Member / Trainer Login</button>
          <button type="button" onClick={() => setTab('landing')}>Back to Home</button>
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// REGISTRATION VIEW
// ============================================================================
