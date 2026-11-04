import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import client from '../../api/client';
import { parseApiError } from '../../utils/apiError';
import { EMPLOYMENT_TYPES, JOB_STATUSES } from '../../utils/options';
import {
  Alert, Button, Card, Input, PageHeader, Select, Textarea,
} from '../../components/ui';

const EMPTY_FORM = {
  title: '',
  description: '',
  requirements: '',
  location: '',
  employment_type: 'contract',
  status: 'draft',
  closing_date: '',
};

export default function JobFormPage() {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const navigate = useNavigate();

  const [form, setForm] = useState(EMPTY_FORM);
  const [catalogue, setCatalogue] = useState([]);
  // selected modules: { [moduleId]: { weight, is_required, attempt_limit, result_policy, notify_student_before_retake } }
  const [selected, setSelected] = useState({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState({ message: '', errors: {} });

  useEffect(() => {
    const requests = [client.get('/company/assessment-modules')];
    if (isEdit) requests.push(client.get(`/company/jobs/${id}`));

    Promise.all(requests)
      .then(([moduleRes, jobRes]) => {
        setCatalogue(moduleRes.data.data);
        if (jobRes) {
          const job = jobRes.data.data;
          setForm({
            title: job.title,
            description: job.description,
            requirements: job.requirements || '',
            location: job.location || '',
            employment_type: job.employment_type,
            status: job.status,
            closing_date: job.closing_date || '',
          });
          const map = {};
          job.assessment_modules.forEach((m) => {
            map[m.id] = {
              weight: m.weight,
              is_required: m.is_required,
              attempt_limit: m.attempt_limit || 'one',
              result_policy: m.result_policy || 'last',
              notify_student_before_retake: Boolean(m.notify_student_before_retake),
            };
          });
          setSelected(map);
        }
      })
      .catch((err) => setError(parseApiError(err)))
      .finally(() => setLoading(false));
  }, [id, isEdit]);

  const onChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const toggleModule = (moduleId) => {
    setSelected((s) => {
      const copy = { ...s };
      if (copy[moduleId]) delete copy[moduleId];
      else copy[moduleId] = {
        weight: 1,
        is_required: true,
        attempt_limit: 'one',
        result_policy: 'last',
        notify_student_before_retake: false,
      };
      return copy;
    });
  };

  const updateModule = (moduleId, patch) => {
    setSelected((s) => ({ ...s, [moduleId]: { ...s[moduleId], ...patch } }));
  };

  const onSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError({ message: '', errors: {} });

    const payload = {
      ...form,
      closing_date: form.closing_date || null,
      assessment_modules: Object.entries(selected).map(([moduleId, v]) => ({
        assessment_module_id: Number(moduleId),
        weight: Number(v.weight),
        is_required: v.is_required,
        attempt_limit: v.attempt_limit || 'one',
        result_policy: v.attempt_limit === 'many' ? (v.result_policy || 'last') : null,
        notify_student_before_retake: Boolean(v.notify_student_before_retake),
      })),
    };

    try {
      if (isEdit) await client.put(`/company/jobs/${id}`, payload);
      else await client.post('/company/jobs', payload);
      navigate('/company/jobs');
    } catch (err) {
      setError(parseApiError(err));
      setSaving(false);
    }
  };

  const fieldError = (name) => error.errors[name]?.[0];

  if (loading) return <div className="empty-state">Loading...</div>;

  return (
    <>
      <PageHeader title={isEdit ? 'Edit Job Vacancy' : 'New Job Vacancy'} />
      <Alert>{error.message}</Alert>

      <Card>
        <form onSubmit={onSubmit}>
          <div className="form-grid">
            <Input label="Title" name="title" required value={form.title}
              onChange={onChange} error={fieldError('title')} />
            <Input label="Location" name="location" value={form.location}
              onChange={onChange} error={fieldError('location')} />
            <Select label="Employment type" name="employment_type" required value={form.employment_type}
              onChange={onChange} options={EMPLOYMENT_TYPES} error={fieldError('employment_type')} />
            <Select label="Status" name="status" required value={form.status}
              onChange={onChange} options={JOB_STATUSES} error={fieldError('status')} />
            <Input label="Closing date" name="closing_date" type="date" value={form.closing_date}
              onChange={onChange} error={fieldError('closing_date')} />
          </div>

          <Textarea label="Description" name="description" required value={form.description}
            onChange={onChange} error={fieldError('description')} />
          <Textarea label="Requirements" name="requirements" value={form.requirements}
            onChange={onChange} error={fieldError('requirements')} />

          <h2 style={{ margin: '16px 0 8px' }}>SkillCam Assessment Modules</h2>
          {catalogue.length === 0 && <div className="text-muted">No assessment modules available.</div>}
          {catalogue.map((m) => {
            const sel = selected[m.id];
            return (
              <div className="module-row" key={m.id}>
                <input type="checkbox" checked={Boolean(sel)} onChange={() => toggleModule(m.id)} />
                <div className="grow">
                  <strong>{m.name}</strong>
                  <div className="text-muted">{m.instruction}</div>
                </div>
                {sel && (
                  <>
                    <label>
                      Weight{' '}
                      <input className="input" type="number" min="1" max="10" value={sel.weight}
                        onChange={(e) => updateModule(m.id, { weight: e.target.value })} />
                    </label>
                    <label>
                      <input type="checkbox" checked={sel.is_required}
                        onChange={(e) => updateModule(m.id, { is_required: e.target.checked })} />{' '}
                      Required
                    </label>
                    <label>
                      Attempt limit{' '}
                      <select className="input" value={sel.attempt_limit || 'one'}
                        onChange={(e) => updateModule(m.id, {
                          attempt_limit: e.target.value,
                          result_policy: e.target.value === 'many' ? (sel.result_policy || 'last') : null,
                        })}>
                        <option value="one">One attempt only</option>
                        <option value="many">Multiple attempts</option>
                      </select>
                    </label>
                    {sel.attempt_limit === 'many' && (
                      <label>
                        Result policy{' '}
                        <select className="input" value={sel.result_policy || 'last'}
                          onChange={(e) => updateModule(m.id, { result_policy: e.target.value })}>
                          <option value="last">Use last result</option>
                          <option value="best">Use best result</option>
                        </select>
                      </label>
                    )}
                    {sel.attempt_limit === 'many' && (
                      <label>
                        Notify before retake{' '}
                        <select className="input" value={String(Boolean(sel.notify_student_before_retake))}
                          onChange={(e) => updateModule(m.id, { notify_student_before_retake: e.target.value === 'true' })}>
                          <option value="false">No</option>
                          <option value="true">Yes</option>
                        </select>
                      </label>
                    )}
                  </>
                )}
              </div>
            );
          })}

          <div className="form-actions">
            <Button onClick={() => navigate('/company/jobs')} disabled={saving}>Cancel</Button>
            <Button type="submit" variant="primary" disabled={saving}>
              {saving ? 'Saving...' : 'Save'}
            </Button>
          </div>
        </form>
      </Card>
    </>
  );
}