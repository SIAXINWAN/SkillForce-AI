import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import client from '../../api/client';
import { parseApiError } from '../../utils/apiError';
import { ACTIVE_STATUSES } from '../../utils/options';
import { Alert, Button, Card, Input, PageHeader, Select, Textarea } from '../../components/ui';

const EMPTY_FORM = {
  name: '',
  description: '',
  instruction: '',
  ai_model_id: '',
  duration_seconds: 10,
  pass_threshold: 70,
  status: 'active',
};

export default function AssessmentModuleFormPage() {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const navigate = useNavigate();

  const [form, setForm] = useState(EMPTY_FORM);
  const [models, setModels] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState({ message: '', errors: {} });

  useEffect(() => {
    const requests = [client.get('/admin/ai-models', { params: { per_page: 100 } })];
    if (isEdit) requests.push(client.get(`/admin/assessment-modules/${id}`));

    Promise.all(requests)
      .then(([modelRes, moduleRes]) => {
        const items = modelRes.data.data.items;
        setModels(items);

        if (moduleRes) {
          const m = moduleRes.data.data;
          setForm({
            name: m.name,
            description: m.description || '',
            instruction: m.instruction,
            ai_model_id: String(m.ai_model?.id ?? ''),
            duration_seconds: m.duration_seconds,
            pass_threshold: m.pass_threshold,
            status: m.status,
          });
        } else if (items.length > 0) {
          setForm((f) => ({ ...f, ai_model_id: String(items[0].id) }));
        }
      })
      .catch((err) => setError(parseApiError(err)))
      .finally(() => setLoading(false));
  }, [id, isEdit]);

  const onChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const onSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError({ message: '', errors: {} });

    const payload = {
      ...form,
      ai_model_id: Number(form.ai_model_id),
      duration_seconds: Number(form.duration_seconds),
      pass_threshold: Number(form.pass_threshold),
    };

    try {
      if (isEdit) await client.put(`/admin/assessment-modules/${id}`, payload);
      else await client.post('/admin/assessment-modules', payload);
      navigate('/admin/assessment-modules');
    } catch (err) {
      setError(parseApiError(err));
      setSaving(false);
    }
  };

  const fieldError = (name) => error.errors[name]?.[0];

  const modelOptions = models.map((m) => ({
    value: String(m.id),
    label: m.name + (m.files_uploaded ? '' : ' (no files)') + (m.status === 'inactive' ? ' [inactive]' : ''),
  }));

  if (loading) return <div className="empty-state">Loading...</div>;

  return (
    <>
      <PageHeader title={isEdit ? 'Edit Assessment Module' : 'New Assessment Module'} />
      <Alert>{error.message}</Alert>
      {models.length === 0 && <Alert>Create an AI model first before creating an assessment module.</Alert>}

      <Card>
        <form onSubmit={onSubmit}>
          <div className="form-grid">
            <Input label="Name" name="name" required value={form.name}
              onChange={onChange} error={fieldError('name')} />
            <Select label="AI model" name="ai_model_id" required value={form.ai_model_id}
              onChange={onChange} options={modelOptions} error={fieldError('ai_model_id')} />
            <Input label="Duration (seconds, 5-60)" name="duration_seconds" type="number" min="5" max="60"
              required value={form.duration_seconds} onChange={onChange} error={fieldError('duration_seconds')} />
            <Input label="Pass score (% of correct frames, 0-100)" name="pass_threshold" type="number"
              min="0" max="100" step="any" required value={form.pass_threshold}
              onChange={onChange} error={fieldError('pass_threshold')} />
            <Select label="Status" name="status" required value={form.status}
              onChange={onChange} options={ACTIVE_STATUSES} error={fieldError('status')} />
          </div>

          <Textarea label="Task instruction (shown to the student)" name="instruction" required
            rows={3} value={form.instruction} onChange={onChange} error={fieldError('instruction')} />
          <Textarea label="Description" name="description" rows={3} value={form.description}
            onChange={onChange} error={fieldError('description')} />

          <div className="form-actions">
            <Button onClick={() => navigate('/admin/assessment-modules')} disabled={saving}>Cancel</Button>
            <Button type="submit" variant="primary" disabled={saving || models.length === 0}>
              {saving ? 'Saving...' : 'Save'}
            </Button>
          </div>
        </form>
      </Card>
    </>
  );
}