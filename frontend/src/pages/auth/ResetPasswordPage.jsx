import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import client from '../../api/client';
import { parseApiError } from '../../utils/apiError';
import { Alert, Button, Card, Input } from '../../components/ui';

export default function ResetPasswordPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  const token = searchParams.get('token') || '';
  const email = searchParams.get('email') || '';

  const [form, setForm] = useState({
    password: '',
    password_confirmation: '',
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState({ message: '', errors: {} });

  const onChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });
  const fieldError = (name) => error.errors[name]?.[0];

  const onSubmit = async (e) => {
    e.preventDefault();
    if (form.password.length < 8) {
      setError({ message: 'Password must be at least 8 characters long.', errors: {} });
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
    <div className="auth-page">
      <div className="auth-card">
        <div style={{ textAlign: 'center', marginBottom: 20 }}>
          <img
            src="/talentry-logo-full.jpg"
            alt="Talentry Logo"
            className="auth-brand-logo"
            style={{ maxWidth: 240, height: 'auto', display: 'inline-block', userSelect: 'none', pointerEvents: 'none' }}
          />
        </div>

        <Card title="Set new password">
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

              <form onSubmit={onSubmit}>
                <Input
                  label="New Password (min 8 characters)"
                  name="password"
                  type="password"
                  required
                  placeholder="Enter new password"
                  value={form.password}
                  onChange={onChange}
                  error={fieldError('password')}
                />

                <Input
                  label="Confirm New Password"
                  name="password_confirmation"
                  type="password"
                  required
                  placeholder="Re-enter new password"
                  value={form.password_confirmation}
                  onChange={onChange}
                  error={fieldError('password_confirmation')}
                />

                <Button type="submit" variant="primary" disabled={saving}>
                  {saving ? 'Resetting password...' : 'Update Password'}
                </Button>
              </form>

              <p className="text-muted" style={{ marginTop: 16 }}>
                Remember your password? <Link to="/login">Sign in</Link>
              </p>
            </>
          )}
        </Card>
      </div>
    </div>
  );
}
