import { useState } from 'react';
import { Link } from 'react-router-dom';
import client from '../../api/client';
import { parseApiError } from '../../utils/apiError';
import { Alert, Button, Card, Input } from '../../components/ui';

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [submitted, setSubmitted] = useState(false);

  const onSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      await client.post('/auth/forgot-password', { email });
      setSubmitted(true);
    } catch (err) {
      setError(parseApiError(err).message || 'Failed to send password reset email.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="auth-page">
      <div className="auth-card">
        <div style={{ textAlign: 'center', marginBottom: 20 }}>
          <img
            src="/talentry-logo-cropped.png"
            alt="Talentry Logo"
            className="auth-brand-logo"
            style={{ maxWidth: 210, height: 'auto', display: 'inline-block', userSelect: 'none', pointerEvents: 'none' }}
          />
        </div>

        <Card title="Forgot password?">
          {error && <Alert>{error}</Alert>}

          {submitted ? (
            <div style={{ textAlign: 'center', padding: '10px 0' }}>
              <div style={{ fontSize: '38px', marginBottom: 12 }}>✉️</div>
              <h3 style={{ margin: '0 0 8px', fontSize: '16px', color: '#0f172a' }}>Check your inbox</h3>
              <p style={{ fontSize: '13.5px', color: '#475569', lineHeight: 1.6, margin: '0 0 20px' }}>
                If an account exists for <strong style={{ color: '#1e293b' }}>{email}</strong>, we have sent a secure password reset link. Please check your email and click the link to choose a new password.
              </p>
              <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: 8, padding: '10px 14px', fontSize: '12px', color: '#64748b', marginBottom: 20 }}>
                ⏳ The link is valid for <strong>60 minutes</strong>. If you do not see it, check your spam or junk folder.
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <Button variant="secondary" onClick={() => { setSubmitted(false); setEmail(''); }}>
                  Send to another email
                </Button>
                <Link to="/login" style={{ fontSize: '13px', color: '#2563eb', textDecoration: 'none', fontWeight: 600 }}>
                  &larr; Back to Sign in
                </Link>
              </div>
            </div>
          ) : (
            <>
              <p style={{ margin: '0 0 16px', fontSize: '13px', color: '#64748b', lineHeight: 1.5 }}>
                Enter the email address associated with your Talentry account and we will send you a secure link to reset your password.
              </p>
              <form onSubmit={onSubmit}>
                <Input
                  label="Email address"
                  name="email"
                  type="email"
                  required
                  placeholder="name@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  onClear={() => setEmail('')}
                />
                <Button type="submit" variant="primary" disabled={saving}>
                  {saving ? 'Sending link...' : 'Send Reset Link'}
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
