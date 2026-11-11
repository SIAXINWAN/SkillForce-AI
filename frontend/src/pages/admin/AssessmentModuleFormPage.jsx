import { useEffect, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import client from '../../api/client';
import { parseApiError } from '../../utils/apiError';
import { ACTIVE_STATUSES } from '../../utils/options';
import { Alert, Button, Card, Input, PageHeader, Select, Textarea } from '../../components/ui';

const EMPTY_FORM = {
  name: '',
  description: '',
  instruction: '',
  evaluation_scope: '',
  ai_model_id: '',
  duration_seconds: 10,
  pass_threshold: 70,
  status: 'active',
  sop_sequence_text: '',
};

export default function AssessmentModuleFormPage() {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const defaultModelId = searchParams.get('model_id');

  const [form, setForm] = useState(EMPTY_FORM);
  const [models, setModels] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState({ message: '', errors: {} });
  const [activeTooltip, setActiveTooltip] = useState(null);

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
            evaluation_scope: m.evaluation_scope || '',
            ai_model_id: String(m.ai_model?.id ?? ''),
            duration_seconds: m.duration_seconds,
            pass_threshold: m.pass_threshold,
            status: m.status,
            sop_sequence_text: Array.isArray(m.sop_sequence) ? m.sop_sequence.join(', ') : '',
          });
        } else if (items.length > 0) {
          const matched = defaultModelId && items.find((it) => String(it.id) === String(defaultModelId));
          setForm((f) => ({
            ...f,
            ai_model_id: matched ? String(matched.id) : String(items[0].id),
            name: matched ? `${matched.name} Assessment` : f.name,
          }));
        }
      })
      .catch((err) => setError(parseApiError(err)))
      .finally(() => setLoading(false));
  }, [id, isEdit, defaultModelId]);

  const onChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const onSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError({ message: '', errors: {} });

    const sopArray = form.sop_sequence_text
      .split(/[,，\n]/)
      .map((s) => s.trim())
      .filter(Boolean);

    const payload = {
      name: form.name,
      description: form.description || null,
      instruction: form.instruction,
      evaluation_scope: form.evaluation_scope || null,
      ai_model_id: Number(form.ai_model_id),
      duration_seconds: Number(form.duration_seconds),
      pass_threshold: Number(form.pass_threshold),
      status: form.status,
      sop_sequence: sopArray.length > 0 ? sopArray : null,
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
    label: `${m.name} (Target: ${m.target_label || 'None'})${m.files_uploaded ? '' : ' (no files)'}${m.status === 'inactive' ? ' [inactive]' : ''}`,
  }));

  const selectedModel = models.find((m) => String(m.id) === String(form.ai_model_id));
  const labels = selectedModel?.labels;

  if (loading) return <div className="empty-state">Loading...</div>;

  return (
    <>
      <PageHeader title={isEdit ? 'Edit Assessment Module' : 'New Assessment Module'} />
      <Alert>{error.message}</Alert>
      {models.length === 0 && <Alert>Create an AI model first before creating an assessment module.</Alert>}

      <Card>
        <form onSubmit={onSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <Input
            label="Module Name"
            name="name"
            required
            value={form.name}
            onChange={onChange}
            error={fieldError('name')}
          />

          <Select
            label="Bound AI Model"
            name="ai_model_id"
            required
            value={form.ai_model_id}
            onChange={onChange}
            options={modelOptions}
            error={fieldError('ai_model_id')}
          />

          <Textarea
            label="Candidate Instruction (Shown to Students)"
            name="instruction"
            required
            rows={3}
            value={form.instruction}
            onChange={onChange}
            error={fieldError('instruction')}
          />

          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 4 }}>
              <label style={{ fontSize: '13px', fontWeight: 600, color: 'var(--color-text)', margin: 0 }}>
                AI Multimodal Inspection Criteria (Optional)
              </label>
              <button
                type="button"
                onClick={() => setActiveTooltip((prev) => (prev === 'vlm' ? null : 'vlm'))}
                style={{ background: 'none', border: 'none', color: '#2563eb', cursor: 'pointer', fontSize: '13px', padding: '0 4px' }}
                title="Click to view explanation"
              >
                ⓘ
              </button>
            </div>
            {activeTooltip === 'vlm' && (
              <div style={{ marginBottom: 6, padding: '8px 12px', background: '#eff6ff', borderRadius: 6, fontSize: '12px', color: '#1e40af', border: '1px solid #bfdbfe' }}>
                Specify safety inspection rules for Google Gemini to verify from candidate keyframe photos.
              </div>
            )}
            <Textarea
              name="evaluation_scope"
              value={form.evaluation_scope}
              placeholder="Specify custom safety checklist for Gemini AI multimodal inspection..."
              onChange={onChange}
              rows={2}
              error={fieldError('evaluation_scope')}
            />
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
            <Input
              label="Duration (Seconds, 5-300)"
              name="duration_seconds"
              type="number"
              min="5"
              max="300"
              required
              value={form.duration_seconds}
              onChange={onChange}
              error={fieldError('duration_seconds')}
            />
            <Input
              label="Pass Benchmark (% of correct frames, 0-100)"
              name="pass_threshold"
              type="number"
              min="0"
              max="100"
              step="any"
              required
              value={form.pass_threshold}
              onChange={onChange}
              error={fieldError('pass_threshold')}
            />
          </div>

          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 4 }}>
              <label style={{ fontSize: '13px', fontWeight: 600, color: 'var(--color-text)', margin: 0 }}>
                Expected SOP State Sequence (Optional)
              </label>
              <button
                type="button"
                onClick={() => setActiveTooltip((prev) => (prev === 'sop' ? null : 'sop'))}
                style={{ background: 'none', border: 'none', color: '#2563eb', cursor: 'pointer', fontSize: '13px', padding: '0 4px' }}
                title="Click to view explanation"
              >
                ⓘ
              </button>
            </div>
            {activeTooltip === 'sop' && (
              <div style={{ marginBottom: 6, padding: '8px 12px', background: '#eff6ff', borderRadius: 6, fontSize: '12px', color: '#1e40af', border: '1px solid #bfdbfe' }}>
                SkillCam verifies that candidates follow this exact sequential order during assessment. If a step is skipped, a compliance warning is recorded.
              </div>
            )}
            <Input
              name="sop_sequence_text"
              value={form.sop_sequence_text}
              placeholder="e.g. Bare hands, Safety gloves on, Proper tool grip (comma-separated)"
              onChange={onChange}
            />

            {labels && labels.length > 0 && (
              <div style={{ marginTop: 8, padding: '10px 14px', background: '#f8fafc', borderRadius: 6, border: '1px solid #e2e8f0' }}>
                <div style={{ fontSize: '12px', fontWeight: 600, color: '#334155', marginBottom: 6 }}>
                  Trained Classes in Selected AI Model (Click to add to SOP Sequence):
                </div>
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
                  {labels.map((lbl) => (
                    <button
                      key={lbl}
                      type="button"
                      onClick={() => {
                        const existing = form.sop_sequence_text ? form.sop_sequence_text.split(',').map((s) => s.trim()).filter(Boolean) : [];
                        existing.push(lbl);
                        setForm((prev) => ({ ...prev, sop_sequence_text: existing.join(', ') }));
                      }}
                      className="badge badge-blue"
                      style={{ cursor: 'pointer', border: 'none', padding: '4px 10px', fontSize: '12px' }}
                      title={`Click to add "${lbl}" as next step`}
                    >
                      + {lbl}
                    </button>
                  ))}
                  {form.sop_sequence_text && (
                    <button
                      type="button"
                      onClick={() => setForm((prev) => ({ ...prev, sop_sequence_text: '' }))}
                      className="btn btn-sm"
                      style={{ fontSize: '11px', padding: '2px 8px', marginLeft: 8 }}
                    >
                      Clear
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>

          <Select
            label="Status"
            name="status"
            required
            value={form.status}
            onChange={onChange}
            options={ACTIVE_STATUSES}
            error={fieldError('status')}
          />

          <Textarea
            label="Internal Notes / Description"
            name="description"
            rows={2}
            value={form.description}
            onChange={onChange}
            error={fieldError('description')}
          />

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