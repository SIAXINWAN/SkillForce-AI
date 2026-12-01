import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { parseApiError } from '../../utils/apiError';
import { HOME } from '../../utils/roles';
import { Alert, Button, Input } from '../../components/ui';

export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ email: '', password: '' });
  const [error, setError] = useState({ message: '', errors: {} });
  const [saving, setSaving] = useState(false);
  const [progress, setProgress] = useState(0);

  const onChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const location = useLocation();
  const fromPath = location.state?.from?.pathname;

  const onSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setProgress(12);
    setError({ message: '', errors: {} });

    // Smooth animated progress increments before server response
    const timer = setInterval(() => {
      setProgress((prev) => {
        if (prev >= 65) {
          clearInterval(timer);
          return 65;
        }
        return prev + Math.floor(Math.random() * 12) + 8;
      });
    }, 180);

    try {
      const user = await login(form.email, form.password, (p) => {
        clearInterval(timer);
        setProgress(p);
      });
      clearInterval(timer);
      setProgress(100);

      // Brief pause at 100% so user sees completion before navigating
      await new Promise((resolve) => setTimeout(resolve, 250));

      const isValidDestination = fromPath && (
        (user.role === 'company' && fromPath.startsWith('/company')) ||
        (user.role === 'student' && fromPath.startsWith('/student')) ||
        (user.role === 'superadmin' && fromPath.startsWith('/admin'))
      );
      navigate(isValidDestination ? fromPath : HOME[user.role], { replace: true });
    } catch (err) {
      clearInterval(timer);
      setError(parseApiError(err));
      setProgress(0);
      setSaving(false);
    }
  };

  return (
    <div className="auth-centered-bg">
      <div className="auth-centered-box">
        <div className="auth-card-clean">
          <div className="auth-brand-header">
            <Link to="/">
              <img
                src="/talentry-logo-cropped.png"
                alt="Talentry"
                className="auth-brand-logo-img"
              />
            </Link>
            <h1 className="auth-header-title">Sign in to Talentry</h1>
            <p className="auth-header-subtitle">Enter your credentials to access your account</p>
          </div>

          {location.state?.roleMismatch && (
            <div style={{ marginBottom: 14, padding: '10px 14px', background: '#eff6ff', border: '1px solid #bfdbfe', borderRadius: '8px', fontSize: '13px', color: '#1e40af', lineHeight: 1.5 }}>
              🔒 <strong>Account Switch Required:</strong> Please sign in with an authorized account to access that page.
            </div>
          )}
          {location.state?.resetSuccess && (
            <div style={{ marginBottom: 14, padding: '10px 14px', background: '#f0fdf4', border: '1px solid #bbf7d0', borderRadius: '8px', fontSize: '13px', color: '#166534', lineHeight: 1.5 }}>
              ✅ <strong>Password Updated:</strong> Your password has been reset successfully. Please sign in with your new password.
            </div>
          )}
          {error.message && <Alert>{error.message}</Alert>}

          {saving && (
            <div style={{ marginBottom: 14 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px', fontWeight: 600, color: '#2563eb', marginBottom: 6 }}>
                <span>Signing in...</span>
                <span>{progress}%</span>
              </div>
              <div style={{ width: '100%', height: '5px', background: '#e2e8f0', borderRadius: '4px', overflow: 'hidden' }}>
                <div
                  style={{
                    width: `${progress}%`,
                    height: '100%',
                    background: '#2563eb',
                    borderRadius: '4px',
                    transition: 'width 0.2s ease',
                  }}
                />
              </div>
            </div>
          )}

          <form onSubmit={onSubmit}>
            <Input
              label="Email"
              name="email"
              type="email"
              required
              placeholder="name@example.com"
              value={form.email}
              onChange={onChange}
              error={error.errors.email?.[0]}
              disabled={saving}
            />
            <Input
              label="Password"
              name="password"
              type="password"
              required
              placeholder="Enter your password"
              value={form.password}
              onChange={onChange}
              error={error.errors.password?.[0]}
              disabled={saving}
            />
            <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: -4, marginBottom: 16 }}>
              <Link to="/forgot-password" style={{ fontSize: '13px', color: '#2563eb', textDecoration: 'none', fontWeight: 500 }}>
                Forgot password?
              </Link>
            </div>
            <Button type="submit" variant="primary" disabled={saving}>
              {saving ? `Signing in (${progress}%)...` : 'Sign In'}
            </Button>
          </form>

          <p style={{ marginTop: 20, textAlign: 'center', marginBottom: 0, fontSize: '13.5px', color: '#64748b' }}>
            No account yet?{' '}
            <Link to="/register" style={{ color: '#2563eb', fontWeight: 600, textDecoration: 'none' }}>
              Create an account
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
