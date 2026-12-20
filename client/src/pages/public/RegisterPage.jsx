import React, { useState } from 'react';
import { Shield, Award, CheckCircle, RefreshCw, ShieldCheck, Lock } from 'lucide-react';
import { API_BASE } from '../../config/api';
import EmailVerificationPage from './EmailVerificationPage.jsx';

export default function RegisterPage({ setTab, triggerToast }) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState('member');
  const [loading, setLoading] = useState(false);

  // Password visibility
  const [showPassword, setShowPassword] = useState(false);

  // OTP
  const [verification, setVerification] = useState(null);

  // =========================================================
  // PASSWORD RULES
  // =========================================================
  const passwordRules = {
    length: password.length === 8,
    uppercase: /[A-Z]/.test(password),
    lowercase: /[a-z]/.test(password),
    number: /[0-9]/.test(password),
    special: /[^A-Za-z0-9]/.test(password)
  };

  const isPasswordValid =
    passwordRules.length &&
    passwordRules.uppercase &&
    passwordRules.lowercase &&
    passwordRules.number &&
    passwordRules.special;

  // =========================================================
  // REGISTER
  // =========================================================
  const handleRegister = async (e) => {
    e.preventDefault();

    if (!name.trim()) {
      return triggerToast(
        'Please enter your full name.',
        'error'
      );
    }

    if (!email.trim()) {
      return triggerToast(
        'Please enter a valid email address for OTP verification.',
        'error'
      );
    }

    if (!password) {
      return triggerToast(
        'Please enter a password.',
        'error'
      );
    }

    // EXACTLY 8 CHARACTERS
    if (password.length !== 8) {
      return triggerToast(
        'Password must contain exactly 8 characters.',
        'error'
      );
    }

    if (!/[A-Z]/.test(password)) {
      return triggerToast(
        'Password must contain at least one uppercase letter.',
        'error'
      );
    }

    if (!/[a-z]/.test(password)) {
      return triggerToast(
        'Password must contain at least one lowercase letter.',
        'error'
      );
    }

    if (!/[0-9]/.test(password)) {
      return triggerToast(
        'Password must contain at least one number.',
        'error'
      );
    }

    if (!/[^A-Za-z0-9]/.test(password)) {
      return triggerToast(
        'Password must contain at least one special character.',
        'error'
      );
    }

    setLoading(true);

    try {
      const res = await fetch(
        `${API_BASE}/auth/register`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            name: name.trim(),
            email: email.trim(),
            phone: phone.trim(),
            password,
            role
          })
        }
      );

      const data = await res.json();

      if (!res.ok) {
        throw new Error(
          data.message || 'Registration failed.'
        );
      }

      if (!data.verificationTicket) throw new Error('Account created. Sign in to continue email verification.');
      setVerification(data);
      triggerToast(data.message, data.deliverySent ? 'success' : 'warning');

    } catch (err) {
      triggerToast(
        err.message,
        'error'
      );

    } finally {
      setLoading(false);
    }
  };

  if (verification) {
    return <EmailVerificationPage verification={verification} triggerToast={triggerToast}
      onVerified={() => setTab('login')} onBack={() => setTab('login')}/>;
  }

  return (
    <div
      style={{
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'center',
        minHeight: 'calc(100vh - 73px)',
        padding: '30px 20px'
      }}
    >
      <div
        className="glass-panel"
        style={{
          width: '100%',
          maxWidth: '700px',
          padding: '40px'
        }}
      >
        {/* HEADER */}
        <div
          style={{
            textAlign: 'center',
            marginBottom: '28px'
          }}
        >
          <div
            style={{
              width: '70px',
              height: '70px',
              borderRadius: '22px',
              margin: '0 auto 18px',
              display: 'flex',
              justifyContent: 'center',
              alignItems: 'center',
              background:
                'linear-gradient(135deg, rgba(168,85,247,.18), rgba(6,182,212,.12))',
              border:
                '1px solid rgba(168,85,247,.35)'
            }}
          >
            <Award
              className="neon-text-purple"
              size={34}
            />
          </div>

          <h2
            style={{
              fontSize: '1.9rem',
              marginBottom: '8px'
            }}
          >
            Create Your Pulse Account
          </h2>

          <p
            style={{
              color: 'var(--text-secondary)',
              fontSize: '0.88rem'
            }}
          >
            Join Pulse Gym and start tracking your
            fitness journey.
          </p>
        </div>

        {/* FORM */}
        <form
          onSubmit={handleRegister}
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: '16px'
          }}
        >
          {/* NAME */}
          <label className="field-stack">
            <span>Full Name *</span>

            <input
              type="text"
              placeholder="Enter your full name"
              className="glass-input"
              value={name}
              onChange={(e) =>
                setName(e.target.value)
              }
              required
            />
          </label>

          {/* EMAIL + PHONE */}
          <div className="form-grid">
            <label className="field-stack">
              <span>Email Address (required for OTP)</span>

              <input
                type="email"
                required
                maxLength={100}
                placeholder="example@email.com"
                className="glass-input"
                value={email}
                onChange={(e) =>
                  setEmail(e.target.value)
                }
              />
            </label>

            <label className="field-stack">
              <span>Phone Number (optional)</span>

              <input
                type="tel"
                placeholder="+94 77 123 4567"
                className="glass-input"
                value={phone}
                onChange={(e) =>
                  setPhone(e.target.value)
                }
              />
            </label>
          </div>

          {/* PASSWORD */}
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              gap: '7px'
            }}
          >
            <label
              style={{
                fontSize: '0.85rem',
                color: 'var(--text-secondary)'
              }}
            >
              Password *
            </label>

            <div
              style={{
                position: 'relative'
              }}
            >
              <Lock
                size={18}
                style={{
                  position: 'absolute',
                  left: '14px',
                  top: '50%',
                  transform:
                    'translateY(-50%)',
                  color:
                    'var(--text-muted)',
                  pointerEvents: 'none'
                }}
              />

              <input
                type={
                  showPassword
                    ? 'text'
                    : 'password'
                }
                placeholder="Create 8-character password"
                className="glass-input"
                value={password}
                maxLength={8}
                onChange={(e) =>
                  setPassword(
                    e.target.value.slice(0, 8)
                  )
                }
                style={{
                  width: '100%',
                  paddingLeft: '44px',
                  paddingRight: '100px'
                }}
                required
              />

              <button
                type="button"
                onClick={() =>
                  setShowPassword(
                    !showPassword
                  )
                }
                style={{
                  position: 'absolute',
                  right: '12px',
                  top: '50%',
                  transform:
                    'translateY(-50%)',
                  background: 'none',
                  border: 'none',
                  color:
                    'var(--accent-secondary)',
                  cursor: 'pointer',
                  fontWeight: '700',
                  fontSize: '0.76rem'
                }}
              >
                {showPassword
                  ? 'HIDE'
                  : 'SHOW'}
              </button>
            </div>

            {/* PASSWORD COUNTER */}
            <div
              style={{
                display: 'flex',
                justifyContent:
                  'space-between',
                alignItems: 'center'
              }}
            >
              <span
                style={{
                  color:
                    password.length === 8
                      ? 'var(--success)'
                      : 'var(--text-muted)',
                  fontSize: '0.75rem'
                }}
              >
                Password must be exactly
                8 characters
              </span>

              <strong
                style={{
                  fontSize: '0.75rem',
                  color:
                    password.length === 8
                      ? 'var(--success)'
                      : password.length > 0
                      ? 'var(--accent-secondary)'
                      : 'var(--text-muted)'
                }}
              >
                {password.length}/8
              </strong>
            </div>

            {/* PASSWORD RULES */}
            <div
              style={{
                display: 'grid',
                gridTemplateColumns:
                  'repeat(2, 1fr)',
                gap: '7px',
                padding: '14px',
                borderRadius: '14px',
                background:
                  'rgba(255,255,255,.025)',
                border:
                  '1px solid var(--glass-border)'
              }}
            >
              <PasswordRule
                valid={
                  passwordRules.length
                }
                text="Exactly 8 characters"
              />

              <PasswordRule
                valid={
                  passwordRules.uppercase
                }
                text="1 uppercase letter"
              />

              <PasswordRule
                valid={
                  passwordRules.lowercase
                }
                text="1 lowercase letter"
              />

              <PasswordRule
                valid={
                  passwordRules.number
                }
                text="1 number"
              />

              <PasswordRule
                valid={
                  passwordRules.special
                }
                text="1 special character"
              />
            </div>

            {password.length === 8 &&
              isPasswordValid && (
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '7px',
                    color:
                      'var(--success)',
                    fontSize: '0.8rem',
                    fontWeight: '700'
                  }}
                >
                  <ShieldCheck
                    size={16}
                  />
                  Strong password ready
                </div>
              )}
          </div>

          {/* ROLE */}
          <label className="field-stack">
            <span>
              Select Account Role (Member / Trainer only)
            </span>

            <select
              className="glass-input"
              value={role}
              onChange={(e) =>
                setRole(e.target.value)
              }
              style={{
                background: 'var(--bg-secondary)'
              }}
            >
              <option value="member">
                Gym Member
              </option>

              <option value="trainer">
                Gym Personal Trainer
              </option>

            </select>
          </label>

          {/* REGISTER BUTTON */}
          <button
            type="submit"
            className="btn-glow btn-primary-neon"
            disabled={
              loading ||
              !name.trim() ||
              !email.trim() ||
              !isPasswordValid
            }
            style={{
              width: '100%',
              marginTop: '8px',
              opacity:
                isPasswordValid
                  ? 1
                  : 0.55,
              cursor:
                isPasswordValid
                  ? 'pointer'
                  : 'not-allowed'
            }}
          >
            {loading ? (
              <>
                <RefreshCw
                  size={17}
                  className="spin"
                />
                Creating Account...
              </>
            ) : (
              <>
                <ShieldCheck
                  size={17}
                />
                Register & Send OTP
              </>
            )}
          </button>
        </form>

        {/* LOGIN */}
        <div
          style={{
            textAlign: 'center',
            marginTop: '22px',
            fontSize: '0.85rem'
          }}
        >
          <span
            style={{
              color:
                'var(--text-secondary)'
            }}
          >
            Already have an account?{' '}
          </span>

          <button
            type="button"
            onClick={() =>
              setTab('login')
            }
            style={{
              background: 'none',
              border: 'none',
              color:
                'var(--accent-secondary)',
              fontWeight: 'bold',
              cursor: 'pointer'
            }}
          >
            Sign In
          </button>
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// PASSWORD RULE INDICATOR
// ============================================================================
function PasswordRule({
  valid,
  text
}) {
  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: '7px',
        color: valid
          ? 'var(--success)'
          : 'var(--text-muted)',
        fontSize: '0.75rem',
        transition:
          'all .2s ease'
      }}
    >
      {valid ? (
        <CheckCircle size={14} />
      ) : (
        <div
          style={{
            width: '14px',
            height: '14px',
            borderRadius: '50%',
            border:
              '1px solid currentColor'
          }}
        />
      )}

      {text}
    </div>
  );
}

// ============================================================================
// MEMBER DASHBOARD SUBPANEL VIEWS
// ============================================================================
