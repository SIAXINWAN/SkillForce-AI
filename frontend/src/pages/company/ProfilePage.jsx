import { useEffect, useState } from 'react';
import client from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { parseApiError } from '../../utils/apiError';
import { Alert, Button, Card, Input, PageHeader, Textarea } from '../../components/ui';

const EMPTY_PROFILE = {
  name: '',
  email: '',
  company_name: '',
  industry: '',
  address: '',
  phone: '',
  website: '',
  description: '',
};

export default function ProfilePage() {
  const { user, updateUser } = useAuth();
  const profileCacheKey = `company-profile-cache-${user.id}`;
  const [form, setForm] = useState(() => {
    try {
      return {
        ...EMPTY_PROFILE,
        name: user.name || '',
        email: user.email || '',
        ...(JSON.parse(sessionStorage.getItem(`company-profile-cache-${user.id}`)) || {}),
      };
    } catch {
      return { ...EMPTY_PROFILE, name: user.name || '', email: user.email || '' };
    }
  });
  const [loading, setLoading] = useState(() => !sessionStorage.getItem(profileCacheKey));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState({ message: '', errors: {} });
  const [notice, setNotice] = useState('');

  useEffect(() => {
    client.get('/company/profile')
      .then((response) => {
        const data = response.data.data || {};
        const profile = {
          ...EMPTY_PROFILE,
          ...data,
          name: data.name ?? user.name ?? '',
          email: data.email ?? user.email ?? '',
        };
        sessionStorage.setItem(profileCacheKey, JSON.stringify(profile));
        setForm(profile);
      })
      .catch((err) => setError(parseApiError(err)))
      .finally(() => setLoading(false));
  }, [profileCacheKey, user.email, user.name]);

  const onChange = (event) => setForm({ ...form, [event.target.name]: event.target.value });

  const onSubmit = async (event) => {
    event.preventDefault();
    setSaving(true);
    setNotice('');
    setError({ message: '', errors: {} });
    try {
      const payload = {
        ...form,
        name: form.name.trim(),
        company_name: form.company_name.trim(),
        phone: form.phone.trim(),
      };
      const response = await client.put('/company/profile', payload);
      const data = response.data.data || {};
      const profile = {
        ...EMPTY_PROFILE,
        ...data,
        name: data.name ?? payload.name,
        email: data.email ?? user.email ?? '',
      };
      sessionStorage.setItem(profileCacheKey, JSON.stringify(profile));
      setForm(profile);
      updateUser({ name: profile.name });
      setNotice('Company profile updated.');
    } catch (err) {
      setError(parseApiError(err));
    } finally {
      setSaving(false);
    }
  };

  const fieldError = (name) => error.errors[name]?.[0];

  return (
    <>
      <PageHeader title="My Profile" />
      <Alert type="success">{notice}</Alert>
      <Alert>{error.message}</Alert>
      <Card>
        {loading ? <div className="empty-state">Loading...</div> : (
          <form onSubmit={onSubmit}>
            <div className="form-grid">
              <Input label="Account Name" name="name" required value={form.name || ''} onChange={onChange} error={fieldError('name')} />
              <Input label="Email" name="email" type="email" value={form.email || ''} disabled title="Registered account email cannot be changed" />
              <Input label="Company Name" name="company_name" required value={form.company_name || ''} onChange={onChange} error={fieldError('company_name')} />
              <Input label="Phone" name="phone" required value={form.phone || ''} onChange={onChange} error={fieldError('phone')} />
              <Input label="Industry" name="industry" value={form.industry || ''} onChange={onChange} error={fieldError('industry')} />
              <Input label="Address" name="address" value={form.address || ''} onChange={onChange} error={fieldError('address')} />
              <Input label="Website" name="website" type="url" value={form.website || ''} onChange={onChange} error={fieldError('website')} />
            </div>
            <Textarea label="Description" name="description" value={form.description || ''} onChange={onChange} error={fieldError('description')} />
            <div className="form-actions">
              <Button type="submit" variant="primary" disabled={saving}>
                {saving ? 'Saving...' : 'Save Profile'}
              </Button>
            </div>
          </form>
        )}
      </Card>
    </>
  );
}
