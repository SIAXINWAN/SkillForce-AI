import { useEffect, useState } from 'react';
import client from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { parseApiError } from '../../utils/apiError';
import { Alert, Button, Card, Input, PageHeader, Textarea } from '../../components/ui';

const EMPTY_PROFILE = {
  name: '',
  email: '',
  phone: '',
  institution: '',
  programme: '',
  graduation_year: '',
  bio: '',
  skills: '',
};

export default function ProfilePage() {
  const { user, updateUser } = useAuth();
  const profileCacheKey = `student-profile-cache-${user.id}`;
  const [form, setForm] = useState(() => {
    try {
      return {
        ...EMPTY_PROFILE,
        name: user.name || '',
        email: user.email || '',
        ...(JSON.parse(sessionStorage.getItem(`student-profile-cache-${user.id}`)) || {}),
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
    client.get('/student/profile')
      .then((response) => {
        const profile = response.data.data || {};
        const cachedProfile = {
          ...EMPTY_PROFILE,
          ...profile,
          name: profile.name ?? user.name ?? '',
          email: profile.email ?? user.email ?? '',
          skills: (profile.skills || []).join(', '),
        };
        sessionStorage.setItem(profileCacheKey, JSON.stringify(cachedProfile));
        setForm(cachedProfile);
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
        phone: form.phone.trim(),
        institution: form.institution.trim(),
        programme: form.programme.trim(),
        graduation_year: form.graduation_year || null,
        skills: form.skills.split(',').map((skill) => skill.trim()).filter(Boolean),
      };
      const response = await client.put('/student/profile', payload);
      const profile = response.data.data || {};
      const cachedProfile = {
        ...EMPTY_PROFILE,
        ...profile,
        name: profile.name ?? payload.name,
        email: profile.email ?? user.email ?? '',
        skills: (profile.skills || []).join(', '),
      };
      sessionStorage.setItem(profileCacheKey, JSON.stringify(cachedProfile));
      setForm(cachedProfile);
      updateUser({ name: cachedProfile.name });
      setNotice('Student profile updated.');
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
              <Input label="Full Name" name="name" required value={form.name || ''} onChange={onChange} error={fieldError('name')} />
              <Input label="Email" name="email" type="email" value={form.email || ''} disabled title="Registered account email cannot be changed" />
              <Input label="Phone" name="phone" required value={form.phone || ''} onChange={onChange} error={fieldError('phone')} />
              <Input label="Institution" name="institution" required value={form.institution || ''} onChange={onChange} error={fieldError('institution')} />
              <Input label="Programme" name="programme" required value={form.programme || ''} onChange={onChange} error={fieldError('programme')} />
              <Input label="Graduation Year" name="graduation_year" type="number" value={form.graduation_year || ''} onChange={onChange} error={fieldError('graduation_year')} />
            </div>
            <Textarea label="Bio" name="bio" value={form.bio || ''} onChange={onChange} error={fieldError('bio')} />
            <Input label="Skills (comma-separated)" name="skills" value={form.skills || ''} onChange={onChange} error={fieldError('skills')} />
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
