import React, { useState } from 'react';
import { Dumbbell, QrCode } from 'lucide-react';
import { API_BASE } from '../../config/api';
import EmailVerificationPage from './EmailVerificationPage.jsx';

export default function LoginPage({ setTab, onLogin, triggerToast, sessions }) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [loginRole, setLoginRole] = useState('member');

  // OTP Fallback activation
  const [verification, setVerification] = useState(null);

  const handleLogin = async (e) => {
    e.preventDefault();
    if (!username || !password) return triggerToast('Please enter both username and password', 'error');

    setLoading(true);
    try {
      const res = await fetch(`${API_BASE}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password })
      });
      const data = await res.json();
      
      if (!res.ok) {
        if (data.status === 'pending_otp' && data.verificationTicket) {
          // Redirect to OTP verification
          setVerification(data);
          triggerToast(data.message, data.deliverySent ? 'success' : 'warning');
        } else {
          throw new Error(data.message);
        }
      } else {
        if (data.user?.role !== loginRole) {
          throw new Error(`This account is registered as ${data.user?.role}. Please use the ${data.user?.role} login portal.`);
        }
        onLogin(data.token, data.user);
        triggerToast(`Welcome to the ${data.user.role} dashboard!`);
      }
    } catch (err) {
      triggerToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  if (verification) {
    const backToLogin = () => { setVerification(null); setPassword(''); };
    return <EmailVerificationPage verification={verification} triggerToast={triggerToast}
      onVerified={backToLogin} onBack={backToLogin}/>;
  }

  return (
    <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: 'calc(100vh - 73px)', padding: '20px' }}>
      <div className="glass-panel" style={{ width: '100%', maxWidth: '400px', padding: '40px' }}>
        <div style={{ textAlign: 'center', marginBottom: '30px' }}>
          <Dumbbell className="neon-text-purple" size={40} style={{ marginBottom: '14px' }} />
          <h2 style={{ fontSize: '1.8rem', marginBottom: '8px' }}>Welcome Back</h2>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.85rem' }}>Choose the Member or Trainer portal. Administrator access uses a separate secured login page.</p>
        </div>

        <form onSubmit={handleLogin} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
            <label style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>Login Portal</label>
            <select
              className="glass-input"
              value={loginRole}
              onChange={e => setLoginRole(e.target.value)}
              style={{ background: 'var(--bg-secondary)', textTransform: 'capitalize' }}
            >
              <option value="member">Member Login {sessions?.member ? '(Already logged in)' : ''}</option>
              <option value="trainer">Trainer Login {sessions?.trainer ? '(Already logged in)' : ''}</option>
            </select>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
            <label style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>Email or Phone Number</label>
            <input 
              type="text" 
              placeholder="e.g. name@example.com" 
              className="glass-input"
              value={username}
              onChange={e => setUsername(e.target.value)}
            />
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
            <label style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>Password</label>
            <input 
              type="password" 
              placeholder="••••••••" 
              className="glass-input"
              value={password}
              onChange={e => setPassword(e.target.value)}
            />
          </div>

          <button type="submit" className="btn-glow btn-primary-neon" disabled={loading} style={{ width: '100%', marginTop: '10px' }}>
            {loading ? 'Authenticating...' : 'Sign In'}
          </button>
        </form>

        <div style={{ textAlign: 'center', marginTop: '24px', fontSize: '0.85rem' }}>
          <span style={{ color: 'var(--text-secondary)' }}>New to Pulse Gym? </span>
          <button onClick={() => setTab('register')} style={{ background: 'none', border: 'none', color: 'var(--accent-secondary)', fontWeight: 'bold', cursor: 'pointer' }}>
            Create Account
          </button>
          <div style={{ marginTop: '12px' }}>
            <button onClick={() => setTab('admin-login')} style={{ background: 'none', border: 'none', color: 'var(--accent-primary)', fontWeight: '800', cursor: 'pointer' }}>
              Administrator Login
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// FIXED ADMINISTRATOR LOGIN VIEW
// ============================================================================
