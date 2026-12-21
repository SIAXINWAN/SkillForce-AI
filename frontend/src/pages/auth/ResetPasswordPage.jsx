import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import client from '../../api/client';
import { parseApiError } from '../../utils/apiError';
import { Alert, Button, Input } from '../../components/ui';
import PasswordRequirements, { checkPasswordStrength } from '../../components/auth/PasswordRequirements';

export default function ResetPasswordPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  const token = searchParams.get('token') || '';
  const email = searchParams.get('email') || '';

  const [form, setForm] = useState({
    password: '',
    password_confirmation: '',
  });
  const [passwordFocused, setPasswordFocused] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState({ message: '', errors: {} });

  const onChange = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value });
    if (error.errors[e.target.name]) {
      setError((prev) => {
        const next = { ...prev.errors };
        delete next[e.target.name];
        return { ...prev, errors: next };
      });
    }
  };

  const fieldError = (name) => error.errors[name]?.[0];

  const pwd = form.password || '';
  const { isStrong: isPasswordStrong } = checkPasswordStrength(pwd);
  const passwordsMatch = !!pwd && !!form.password_confirmation && pwd === form.password_confirmation;

  const onSubmit = async (e) => {
    e.preventDefault();
    if (!isPasswordStrong) {
      setError({
        message: 'Password does not meet the security requirements.',
        errors: { password: ['Please meet all password requirements listed below.'] },
      });
      return;
    }
    if (form.password !== form.password_confirmation) {
      setError({
        message: 'Passwords do not match.',
        errors: { password_confirmation: ['The password confirmation does not match.'] },
      });
      return;
    }

    setSaving(true);
    setError({ message: '', errors: {} });
    try {
      await client.post('/auth/reset-password', {
        email,
        token,
        password: form.password,
        password_confirmation: form.password_confirmation,
      });
      navigate('/login', {
        replace: true,
        state: { resetSuccess: true },
      });
    } catch (err) {
      setError(parseApiError(err));
    } finally {
      setSaving(false);
    }
  };

  const isLinkInvalid = !token || !email;

  return (
    <div className="auth-centered-bg">
      <div className="auth-centered-box">
        <div className="auth-card-clean auth-reset-card">
          <div className="auth-brand-header">
            <Link to="/" aria-label="Talentry home">
              <img src="/talentry-logo-cropped.png" alt="Talentry" className="auth-brand-logo-img" />
            </Link>
            <h1 className="auth-header-title">Set new password</h1>
            {!isLinkInvalid && <p className="auth-header-subtitle">Choose a strong password for your account</p>}
          </div>
          {isLinkInvalid ? (
            <div style={{ textAlign: 'center', padding: '8px 0' }}>
              <div style={{ fontSize: '32px', marginBottom: 8 }}>⚠️</div>
              <h3 style={{ margin: '0 0 8px', fontSize: '15px', color: '#b91c1c' }}>Invalid Reset Link</h3>
              <p style={{ fontSize: '13px', color: '#64748b', lineHeight: 1.5, margin: '0 0 16px' }}>
                This password reset link is invalid or incomplete. Please request a new password reset link from the forgot password page.
              </p>
              <Button variant="primary" onClick={() => navigate('/forgot-password')}>
                Request New Link &rarr;
              </Button>
            </div>
          ) : (
            <>
              {error.message && <Alert>{error.message}</Alert>}

              <p style={{ margin: '0 0 16px', fontSize: '13px', color: '#64748b', lineHeight: 1.5 }}>
                Resetting password for <strong style={{ color: '#1e293b' }}>{email}</strong>.
              </p>

              <form onSubmit={onSubmit} noValidate>
                <Input
                  label="New Password"
                  name="password"
                  type="password"
                  required
                  placeholder="Enter new strong password"
                  value={form.password}
                  onChange={onChange}
                  onFocus={() => setPasswordFocused(true)}
                  onBlur={() => setPasswordFocused(false)}
                  error={fieldError('password')}
                />

                {/* Interactive Password Requirements Checklist */}
                <PasswordRequirements password={form.password} isFocused={passwordFocused} />

                <Input
                  label="Confirm New Password"
                  name="password_confirmation"
                  type="password"
                  required
                  placeholder="Repeat new password"
                  value={form.password_confirmation}
                  onChange={onChange}
                  error={fieldError('password_confirmation')}
                />

                {/* Password Match Confirmation Status */}
                {form.password_confirmation && (
                  <div
                    style={{
                      fontSize: '12px',
                      marginTop: '-6px',
                      marginBottom: '14px',
                      color: passwordsMatch ? '#15803d' : '#b91c1c',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '5px',
                      fontWeight: 500,
                    }}
                  >
                    <span>{passwordsMatch ? '✓' : '✕'}</span>
                    <span>{passwordsMatch ? 'Passwords match' : 'Passwords do not match'}</span>
                  </div>
                )}

                <Button type="submit" variant="primary" disabled={saving} style={{ width: '100%', marginTop: 8 }}>
                  {saving ? 'Resetting password...' : 'Update Password'}
                </Button>
              </form>

              <p className="text-muted" style={{ marginTop: 16, textAlign: 'center' }}>
                Remember your password? <Link to="/login">Sign in</Link>
              </p>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
