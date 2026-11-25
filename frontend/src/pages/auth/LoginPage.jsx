import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { parseApiError } from '../../utils/apiError';
import { HOME } from '../../utils/roles';
import { Alert, Button, Card, Input } from '../../components/ui';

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
    setProgress(15);
    setError({ message: '', errors: {} });
    try {
      const user = await login(form.email, form.password, (p) => setProgress(p));
      const isValidDestination = fromPath && (
        (user.role === 'company' && fromPath.startsWith('/company')) ||
        (user.role === 'student' && fromPath.startsWith('/student')) ||
        (user.role === 'superadmin' && fromPath.startsWith('/admin'))
      );
      navigate(isValidDestination ? fromPath : HOME[user.role], { replace: true });
    } catch (err) {
      setError(parseApiError(err));
      setProgress(0);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="auth-split-shell">
      {/* Left Brand Showcase Panel */}
      <div className="auth-split-brand">
        <div>
          <Link to="/" style={{ display: 'inline-block' }}>
            <img src="/talentry-white-logo.png" alt="Talentry" style={{ height: 38, width: 'auto' }} />
          </Link>
          <h1 style={{ fontSize: '34px', fontWeight: 800, lineHeight: 1.2, marginTop: 32, marginBottom: 12, color: '#ffffff' }}>
            Show Your Skills. <br />
            Land the Role.
          </h1>
          <p style={{ fontSize: '15.5px', color: '#cbd5e1', lineHeight: 1.6, maxWidth: 440, margin: 0 }}>
            Welcome back to Talentry — where verified practical skills connect TVET talent with leading employers.
          </p>
        </div>

        <div className="auth-split-visual">
          <img src="/images/skillcam-soldering.jpg" alt="SkillCam Practical Assessment" />
        </div>

        <ul className="auth-split-highlights">
          <li><span style={{ color: '#4ade80', fontWeight: 800 }}>✓</span><span>AI-verified hands-on SkillCam assessments</span></li>
          <li><span style={{ color: '#4ade80', fontWeight: 800 }}>✓</span><span>Daily internship tasks &amp; 5-star mentor reviews</span></li>
          <li><span style={{ color: '#4ade80', fontWeight: 800 }}>✓</span><span>Tamper-proof Digital Skill Passport</span></li>
        </ul>
      </div>

      {/* Right Form Panel */}
      <div className="auth-split-form-area">
        <div className="auth-split-form-box">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 18 }}>
            <Link to="/" className="auth-back-home" style={{ marginBottom: 0 }}>
              ← Back to Talentry Home
            </Link>
          </div>

          <div style={{ textAlign: 'center', marginBottom: 18 }}>
            <img
              src="/talentry-logo-full.jpg"
              alt="Talentry Logo"
              style={{ width: 250, maxWidth: '100%', height: 'auto', display: 'inline-block', mixBlendMode: 'multiply' }}
            />
          </div>

          <Card title="Sign in to Talentry">
          {location.state?.roleMismatch && (
            <div style={{ marginBottom: 16, padding: '10px 14px', background: '#eff6ff', border: '1px solid #bfdbfe', borderRadius: '6px', fontSize: '13px', color: '#1e40af', lineHeight: 1.5 }}>
              🔒 <strong>Account Switch Required:</strong> The link you clicked requires an authorized account. Please sign in with your account to proceed.
            </div>
          )}
          {location.state?.resetSuccess && (
            <div style={{ marginBottom: 16, padding: '10px 14px', background: '#f0fdf4', border: '1px solid #bbf7d0', borderRadius: '6px', fontSize: '13px', color: '#166534', lineHeight: 1.5 }}>
              ✅ <strong>Password Updated:</strong> Your password has been reset successfully. Please sign in with your new password.
            </div>
          )}
          <Alert>{error.message}</Alert>

          {saving && (
            <div style={{ marginBottom: 16 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px', fontWeight: 600, color: '#2563eb', marginBottom: 6 }}>
                <span>Authenticating & Preloading Dashboard...</span>
                <span>{progress}%</span>
              </div>
              <div style={{ width: '100%', height: '6px', background: '#e2e8f0', borderRadius: '4px', overflow: 'hidden' }}>
                <div
                  style={{
                    width: `${progress}%`,
                    height: '100%',
                    background: 'linear-gradient(90deg, #2563eb, #3b82f6)',
                    borderRadius: '4px',
                    transition: 'width 0.25s cubic-bezier(0.4, 0, 0.2, 1)',
                  }}
                />
              </div>
            </div>
          )}

          <form onSubmit={onSubmit}>
            <Input label="Email" name="email" type="email" required value={form.email}
              onChange={onChange} error={error.errors.email?.[0]} disabled={saving} />
            <Input label="Password" name="password" type="password" required value={form.password}
              onChange={onChange} error={error.errors.password?.[0]} disabled={saving} />
            <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: -6, marginBottom: 16 }}>
              <Link to="/forgot-password" style={{ fontSize: '12.5px', color: '#2563eb', textDecoration: 'none', fontWeight: 500 }}>
                Forgot password?
              </Link>
            </div>
            <Button type="submit" variant="primary" disabled={saving}>
              {saving ? `Signing in (${progress}%)...` : 'Sign In'}
            </Button>
          </form>
          <p className="text-muted" style={{ marginTop: 18, textAlign: 'center', marginBottom: 0 }}>
            No account yet? <Link to="/register" style={{ color: '#2563eb', fontWeight: 600 }}>Create an account</Link>
          </p>
        </Card>
      </div>
      </div>
    </div>
  );
}