import { useEffect, useState } from 'react';
import client from '../../api/client';
import { Button, Card, PageHeader } from '../../components/ui';

const NOTICE_TEMPLATES = [
  { label: 'Scheduled System Upgrade', value: 'Talentry is undergoing a scheduled system upgrade. We expect service to resume shortly. Thank you for your patience.' },
  { label: 'AI Engine Calibration', value: 'We are calibrating the Talentry AI assessment engine to improve performance. Please check back shortly.' },
  { label: 'Platform Maintenance', value: 'Talentry is temporarily unavailable while we perform essential platform maintenance. Your work is safe—please check back soon.' },
];

export default function MaintenanceModePage() {
  const [enabled, setEnabled] = useState(false);
  const [message, setMessage] = useState('Talentry is temporarily under maintenance. Please try again later.');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState('');

  useEffect(() => {
    client.get('/admin/maintenance-mode').then(({ data }) => {
      setEnabled(Boolean(data.data?.enabled));
      setMessage(data.data?.message || 'Talentry is temporarily under maintenance. Please try again later.');
    }).catch(() => setNotice('Could not load the current maintenance setting.')).finally(() => setLoading(false));
  }, []);

  async function save(nextEnabled, action = 'toggle') {
    setSaving(true);
    setNotice('');
    try {
      const { data } = await client.put('/admin/maintenance-mode', { enabled: nextEnabled, message });
      setEnabled(Boolean(data.data.enabled));
      setMessage(data.data.message);
      setNotice(action === 'update' ? 'Maintenance notice updated. Users will see the new message.' : nextEnabled ? 'Maintenance mode is on. Admin access remains available.' : 'Maintenance mode is off.');
    } catch (error) {
      setNotice(error.response?.data?.message || 'Could not update maintenance mode.');
    } finally {
      setSaving(false);
    }
  }

  const headerAction = <span className={`maintenance-status-badge ${enabled ? 'is-active' : 'is-inactive'}`}><span />{enabled ? 'Active' : 'Inactive'}</span>;
  return <>
    <PageHeader title="Maintenance Mode" action={headerAction} subtitle="Temporarily pause student and company operations platform-wide." />
    <Card>
      <div style={{ display: 'grid', gap: 16, maxWidth: 680 }}>
        <p style={{ margin: 0 }}>When enabled, non-admin API operations are paused and return a consistent maintenance notice. Superadmins retain access to manage the platform and switch maintenance off.</p>
        <div className="maintenance-templates" aria-label="Notice templates">
          <span>Quick templates</span>
          {NOTICE_TEMPLATES.map((template) => <button type="button" key={template.label} onClick={() => setMessage(template.value)} disabled={loading || saving}>{template.label}</button>)}
        </div>
        <label htmlFor="maintenance-message">Notice shown to users</label>
        <textarea id="maintenance-message" value={message} maxLength={500} rows={4} onChange={(event) => setMessage(event.target.value)} disabled={loading || saving} />
        {notice && <p role="status" style={{ margin: 0 }}>{notice}</p>}
        <div className="maintenance-actions">
          {enabled && <Button onClick={() => save(true, 'update')} disabled={loading || saving}>{saving ? 'Saving…' : 'Update Notice'}</Button>}
          <Button variant={enabled ? 'danger' : 'primary'} onClick={() => save(!enabled)} disabled={loading || saving}>
            {loading ? 'Loading…' : saving ? 'Saving…' : enabled ? 'Disable Maintenance Mode' : 'Enable Maintenance Mode'}
          </Button>
        </div>
      </div>
    </Card>
  </>;
}
