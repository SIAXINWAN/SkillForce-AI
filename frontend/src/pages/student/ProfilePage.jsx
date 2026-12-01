import { useEffect, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import client from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { parseApiError } from '../../utils/apiError';
import { Alert, Button, Card, Input, PageHeader, Textarea } from '../../components/ui';
import { MALAYSIAN_INSTITUTIONS } from '../../utils/malaysianInstitutions';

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

function formatProfile(profile, user) {
  return {
    ...EMPTY_PROFILE,
    ...profile,
    name: profile.name ?? user.name ?? '',
    email: profile.email ?? user.email ?? '',
    skills: Array.isArray(profile.skills) ? profile.skills.join(', ') : profile.skills || '',
  };
}

function getInitialProfile(profileCacheKey, user) {
  try {
    const cached = JSON.parse(sessionStorage.getItem(profileCacheKey));
    if (cached) return formatProfile(cached, user);
  } catch {
    // Fall through to the profile included in the authenticated user response.
  }

  return user.student_profile
    ? formatProfile({ ...user.student_profile, name: user.name, email: user.email }, user)
    : undefined;
}

export default function ProfilePage() {
  const { user, updateUser } = useAuth();
  const profileCacheKey = `student-profile-cache-${user.id}`;
  const formDirtyRef = useRef(false);
  const [form, setForm] = useState(() => getInitialProfile(profileCacheKey, user) || formatProfile({}, user));
  const {
    data: profileData,
    isLoading: loading,
    error: queryError,
  } = useQuery({
    queryKey: ['/student/profile', user.id],
    queryFn: async () => {
      const response = await client.get('/student/profile');
      return formatProfile(response.data.data || {}, user);
    },
    initialData: () => getInitialProfile(profileCacheKey, user),
    initialDataUpdatedAt: 0,
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState({ message: '', errors: {} });
  const [notice, setNotice] = useState('');

  useEffect(() => {
    if (!profileData || formDirtyRef.current) return;
    sessionStorage.setItem(profileCacheKey, JSON.stringify(profileData));
    setForm(profileData);
  }, [profileCacheKey, profileData]);

  const onChange = (event) => {
    formDirtyRef.current = true;
    setForm({ ...form, [event.target.name]: event.target.value });
  };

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
      const cachedProfile = formatProfile(response.data.data || {}, {
        ...user,
        name: payload.name,
      });
      sessionStorage.setItem(profileCacheKey, JSON.stringify(cachedProfile));
      formDirtyRef.current = false;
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
      <Alert>{error.message || (queryError ? parseApiError(queryError).message : '')}</Alert>
      <Card>
        {loading ? <div className="empty-state">Loading...</div> : (
          <form onSubmit={onSubmit}>
            <div className="form-grid">
              <Input label="Full Name" name="name" required value={form.name || ''} onChange={onChange} error={fieldError('name')} />
              <Input label="Email" name="email" type="email" value={form.email || ''} disabled title="Registered account email cannot be changed" />
              <Input label="Phone" name="phone" required value={form.phone || ''} onChange={onChange} error={fieldError('phone')} />
              <Input
                label="Institution"
                name="institution"
                placeholder="Search or type your institution name"
                required
                value={form.institution || ''}
                suggestions={MALAYSIAN_INSTITUTIONS}
                onChange={onChange}
                error={fieldError('institution')}
              />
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
