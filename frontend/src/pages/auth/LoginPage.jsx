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

  const onChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const location = useLocation();
  const fromPath = location.state?.from?.pathname;

  const onSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError({ message: '', errors: {} });
    try {
      const user = await login(form.email, form.password);
      const isValidDestination = fromPath && (
        (user.role === 'company' && fromPath.startsWith('/company')) ||
        (user.role === 'student' && fromPath.startsWith('/student')) ||
        (user.role === 'superadmin' && fromPath.startsWith('/admin'))
      );
      navigate(isValidDestination ? fromPath : HOME[user.role], { replace: true });
    } catch (err) {
      setError(parseApiError(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="auth-page">
      <div className="auth-card">
        <div style={{ textAlign: 'center', marginBottom: 20 }}>
          <img
            src="/talentry-logo-full.jpg"
            alt="Talentry Logo"
            style={{ maxWidth: 240, height: 'auto', display: 'inline-block' }}
          />
        </div>
        <Card title="Sign in to Talentry">
          {location.state?.roleMismatch && (
            <div style={{ marginBottom: 16, padding: '10px 14px', background: '#eff6ff', border: '1px solid #bfdbfe', borderRadius: '6px', fontSize: '13px', color: '#1e40af', lineHeight: 1.5 }}>
              🔒 <strong>Account Switch Required:</strong> The link you clicked requires an authorized account. Please sign in with your account to proceed.
            </div>
          )}
          <Alert>{error.message}</Alert>
          <form onSubmit={onSubmit}>
            <Input label="Email" name="email" type="email" required value={form.email}
              onChange={onChange} error={error.errors.email?.[0]} />
            <Input label="Password" name="password" type="password" required value={form.password}
              onChange={onChange} error={error.errors.password?.[0]} />
            <Button type="submit" variant="primary" disabled={saving}>
              {saving ? 'Signing in...' : 'Sign In'}
            </Button>
          </form>
          <p className="text-muted">
            No account? <Link to="/register">Register</Link>
          </p>
        </Card>
      </div>
    </div>
  );
}