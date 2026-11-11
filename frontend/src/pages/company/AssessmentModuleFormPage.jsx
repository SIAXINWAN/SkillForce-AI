import { useEffect, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import client from '../../api/client';
import { parseApiError } from '../../utils/apiError';
import { ACTIVE_STATUSES } from '../../utils/options';
import {
  Alert, Button, Card, Input, PageHeader, Select, Textarea,
} from '../../components/ui';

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

export default function CompanyAssessmentModuleFormPage() {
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

  useEffect(() => {
    // Request both company-owned and global active AI models
    const requests = [client.get('/company/ai-models', { params: { include_global: 1 } })];
    if (isEdit) requests.push(client.get(`/company/owned-assessment-modules/${id}`));

    Promise.all(requests)
      .then(([modelRes, moduleRes]) => {
        const items = modelRes.data.data || [];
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
            name: matched ? `${matched.name} Practical Check` : f.name,
          }));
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
      if (isEdit) {
        await client.put(`/company/owned-assessment-modules/${id}`, payload);
      } else {
        await client.post('/company/owned-assessment-modules', payload);
      }
      navigate('/company/assessment-modules');
    } catch (err) {
      setError(parseApiError(err));
    } finally {
      setSaving(false);
    }
  };

  const modelOptions = models.map((m) => ({
    value: String(m.id),
    label: `${m.name} (Target: ${m.target_label})${m.owner_company_id ? ' [My Private Model]' : ' [Global Model]'}`,
  }));

  return (
    <>
      <PageHeader
        title={isEdit ? `Edit Assessment Module: ${form.name}` : 'Create Assessment Module'}
        action={<Button onClick={() => navigate('/company/assessment-modules')}>Cancel</Button>}
      />

      <Card>
        {loading ? (
          <div className="empty-state">Loading module details...</div>
        ) : (
          <form onSubmit={onSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            {error.message && <Alert>{error.message}</Alert>}

            <Input
              label="Module Name *"
              name="name"
              value={form.name}
              placeholder="e.g. Safety Gloves & Hand Protection Check"
              onChange={onChange}
              required
              error={error.errors?.name?.[0]}
            />

            <Select
              label="Bound AI Model *"
              name="ai_model_id"
              value={form.ai_model_id}
              onChange={onChange}
              options={modelOptions}
              required
              error={error.errors?.ai_model_id?.[0]}
            />

            <Textarea
              label="Candidate Instruction (Shown to Students) *"
              name="instruction"
              value={form.instruction}
              placeholder="Explain to candidate what practical skill action to demonstrate in front of the SkillCam, e.g. 'Put on your safety gloves and show both the palm and back of your hands to the camera.'"
              onChange={onChange}
              required
              rows={3}
              error={error.errors?.instruction?.[0]}
            />

            <Textarea
              label="AI Multimodal Evaluation Scope & Safety Checklist (Optional for Gemini Inspection)"
              name="evaluation_scope"
              value={form.evaluation_scope}
              placeholder="Specify custom safety inspection criteria for Google Gemini to verify from candidate photos, e.g. 'Verify anti-static wrist strap is worn, check multimeter probe safety distance, and inspect workbench cleanliness.'"
              onChange={onChange}
              rows={3}
              error={error.errors?.evaluation_scope?.[0]}
            />

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
              <Input
                label="Duration (Seconds) *"
                name="duration_seconds"
                type="number"
                min="5"
                max="60"
                value={form.duration_seconds}
                onChange={onChange}
                required
                error={error.errors?.duration_seconds?.[0]}
              />

              <Input
                label="Passing Score Threshold (%) *"
                name="pass_threshold"
                type="number"
                min="0"
                max="100"
                step="0.5"
                value={form.pass_threshold}
                onChange={onChange}
                required
                error={error.errors?.pass_threshold?.[0]}
              />
            </div>

            <div>
              <Input
                label="Expected SOP State Sequence (Phase 1 State Machine)"
                name="sop_sequence_text"
                value={form.sop_sequence_text}
                placeholder="e.g. Bare hands ready, Put on safety goggles, Grip tool properly (comma-separated)"
                onChange={onChange}
              />
              <span className="text-muted" style={{ fontSize: '12px', display: 'block', marginTop: 4 }}>
                SkillCam verifies that candidates follow this exact sequential order during assessment. If a candidate skips a step, a compliance violation will be logged.
              </span>
            </div>

            <Select
              label="Status *"
              name="status"
              value={form.status}
              onChange={onChange}
              options={ACTIVE_STATUSES}
              required
              error={error.errors?.status?.[0]}
            />

            <Textarea
              label="Internal Description / Notes"
              name="description"
              value={form.description}
              placeholder="Optional notes for your hiring team regarding this assessment..."
              onChange={onChange}
              rows={2}
              error={error.errors?.description?.[0]}
            />

            <div className="form-actions" style={{ display: 'flex', gap: 10, marginTop: 8 }}>
              <Button type="submit" variant="primary" disabled={saving}>
                {saving ? 'Saving...' : isEdit ? 'Update Module' : 'Create Module'}
              </Button>
              <Button type="button" onClick={() => navigate('/company/assessment-modules')}>
                Cancel
              </Button>
            </div>
          </form>
        )}
      </Card>
    </>
  );
}
