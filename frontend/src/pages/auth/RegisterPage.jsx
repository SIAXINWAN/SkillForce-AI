import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { parseApiError } from '../../utils/apiError';
import { HOME } from '../../utils/roles';
import { Alert, Button, Card, Input, Select } from '../../components/ui';

const ROLE_OPTIONS = [
  { value: 'student', label: 'Student / TVET Trainee' },
  { value: 'company', label: 'Company' },
];

export default function RegisterPage() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({
    name: '', email: '', password: '', password_confirmation: '', role: 'student', company_name: '',
  });
  const [error, setError] = useState({ message: '', errors: {} });
  const [saving, setSaving] = useState(false);

  const onChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const onSubmit = async (e) => {
    e.preventDefault();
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
      const payload = { ...form };
      if (payload.role !== 'company') delete payload.company_name;
      const user = await register(payload);
      navigate(HOME[user.role], { replace: true });
    } catch (err) {
      setError(parseApiError(err));
    } finally {
      setSaving(false);
    }
  };

  const fieldError = (name) => error.errors[name]?.[0];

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
        <Card title="Create an account">
          <Alert>{error.message}</Alert>
          <form onSubmit={onSubmit}>
            <Select label="I am a" name="role" required value={form.role}
              onChange={onChange} options={ROLE_OPTIONS} error={fieldError('role')} />
            <Input label="Full name" name="name" required value={form.name}
              onChange={onChange} error={fieldError('name')} />
            {form.role === 'company' && (
              <Input label="Company name" name="company_name" required value={form.company_name}
                onChange={onChange} error={fieldError('company_name')} />
            )}
            <Input label="Email" name="email" type="email" required value={form.email}
              onChange={onChange} error={fieldError('email')} />
            <Input label="Password (min 8 characters)" name="password" type="password" required
              value={form.password} onChange={onChange} error={fieldError('password')} />
            <Input label="Confirm Password" name="password_confirmation" type="password" required
              value={form.password_confirmation} onChange={onChange} error={fieldError('password_confirmation')} />
            <Button type="submit" variant="primary" disabled={saving}>
              {saving ? 'Saving...' : 'Register'}
            </Button>
          </form>
          <p className="text-muted">
            Already registered? <Link to="/login">Sign in</Link>
          </p>
        </Card>
      </div>
    </div>
  );
}