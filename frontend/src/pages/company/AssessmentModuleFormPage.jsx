import { useEffect, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import client from '../../api/client';
import { parseApiError } from '../../utils/apiError';
import { ACTIVE_STATUSES } from '../../utils/options';
import {
  Alert, Button, Card, Input, Modal, PageHeader, Select, Textarea,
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
  const [createdModule, setCreatedModule] = useState(null);
  const [showCreatedModal, setShowCreatedModal] = useState(false);
  const [activeTooltip, setActiveTooltip] = useState(null);
  const [modelFilter, setModelFilter] = useState('all'); // 'all' | 'private' | 'public'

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
        navigate('/company/assessment-modules');
      } else {
        const res = await client.post('/company/owned-assessment-modules', payload);
        setCreatedModule(res.data.data);
        setShowCreatedModal(true);
      }
    } catch (err) {
      setError(parseApiError(err));
    } finally {
      setSaving(false);
    }
  };

  const myModels = models.filter((m) => m.owner_company_id !== null);
  const globalModels = models.filter((m) => !m.owner_company_id);

  const filteredModels = models.filter((m) => {
    if (modelFilter === 'private') return m.owner_company_id !== null;
    if (modelFilter === 'public') return !m.owner_company_id;
    return true;
  });

  const modelOptions = filteredModels.map((m) => ({
    value: String(m.id),
    label: `${m.name} (Target: ${m.target_label || 'None'})`,
  }));

  const toggleTooltip = (name) => {
    setActiveTooltip((prev) => (prev === name ? null : name));
  };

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
              label="Module Name"
              name="name"
              value={form.name}
              placeholder="e.g. Safety Gloves & Hand Protection Check"
              onChange={onChange}
              required
              error={error.errors?.name?.[0]}
            />

            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6, flexWrap: 'wrap', gap: 6 }}>
                <label htmlFor="ai_model_id" style={{ fontSize: '13px', fontWeight: 600, color: 'var(--color-text)', margin: 0 }}>
                  Bound AI Model <span style={{ color: 'var(--color-danger)' }}>*</span>
                </label>
                <div style={{ display: 'flex', gap: 6 }}>
                  {[
                    { key: 'all', label: `All (${models.length})` },
                    { key: 'private', label: `My Models (${myModels.length})` },
                    { key: 'public', label: `System Models (${globalModels.length})` },
                  ].map((tab) => (
                    <button
                      key={tab.key}
                      type="button"
                      onClick={() => {
                        setModelFilter(tab.key);
                        const nextFiltered = models.filter((m) => {
                          if (tab.key === 'private') return m.owner_company_id !== null;
                          if (tab.key === 'public') return !m.owner_company_id;
                          return true;
                        });
                        if (nextFiltered.length > 0 && !nextFiltered.some((m) => String(m.id) === String(form.ai_model_id))) {
                          setForm((f) => ({ ...f, ai_model_id: String(nextFiltered[0].id) }));
                        }
                      }}
                      style={{
                        padding: '3px 10px',
                        borderRadius: '12px',
                        fontSize: '11.5px',
                        fontWeight: 600,
                        cursor: 'pointer',
                        border: '1px solid',
                        borderColor: modelFilter === tab.key ? '#2563eb' : '#cbd5e1',
                        background: modelFilter === tab.key ? '#eff6ff' : '#ffffff',
                        color: modelFilter === tab.key ? '#1d4ed8' : '#64748b',
                        transition: 'all 0.15s ease',
                      }}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>
              </div>
              <Select
                id="ai_model_id"
                name="ai_model_id"
                value={form.ai_model_id}
                onChange={onChange}
                options={modelOptions}
                required
                error={error.errors?.ai_model_id?.[0]}
              />
            </div>

            <Textarea
              label="Candidate Instruction (Shown to Students)"
              name="instruction"
              value={form.instruction}
              placeholder="Explain what practical skill action to demonstrate in front of SkillCam, e.g. 'Put on your safety gloves and show both hands clearly.'"
              onChange={onChange}
              required
              rows={3}
              error={error.errors?.instruction?.[0]}
            />

            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 4 }}>
                <label style={{ fontSize: '13px', fontWeight: 600, color: 'var(--color-text)', margin: 0 }}>
                  AI Multimodal Inspection Criteria (Optional)
                </label>
                <button
                  type="button"
                  onClick={() => toggleTooltip('vlm')}
                  style={{
                    background: 'none',
                    border: 'none',
                    color: '#2563eb',
                    cursor: 'pointer',
                    fontSize: '13px',
                    padding: '0 4px',
                  }}
                  title="Click to view explanation"
                >
                  ⓘ
                </button>
              </div>
              {activeTooltip === 'vlm' && (
                <div style={{ marginBottom: 6, padding: '8px 12px', background: '#eff6ff', borderRadius: 6, fontSize: '12px', color: '#1e40af', border: '1px solid #bfdbfe' }}>
                  Specify safety inspection rules for Google Gemini to verify from candidate keyframe photos, e.g. &quot;Verify anti-static wrist strap is worn and workbench is clean.&quot;
                </div>
              )}
              <Textarea
                name="evaluation_scope"
                value={form.evaluation_scope}
                placeholder="Specify custom safety checklist for Gemini AI multimodal inspection..."
                onChange={onChange}
                rows={2}
                error={error.errors?.evaluation_scope?.[0]}
              />
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
              <div>
                <Input
                  label="Duration (Seconds, 5-300)"
                  name="duration_seconds"
                  type="number"
                  min="5"
                  max="300"
                  value={form.duration_seconds}
                  onChange={onChange}
                  onBlur={(e) => {
                    const val = Number(e.target.value);
                    if (val && val < 5) setForm((f) => ({ ...f, duration_seconds: 5 }));
                    else if (val > 300) setForm((f) => ({ ...f, duration_seconds: 300 }));
                  }}
                  required
                  error={error.errors?.duration_seconds?.[0]}
                />
              </div>

              <Input
                label="Passing Score Threshold (%)"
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
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 4 }}>
                <label style={{ fontSize: '13px', fontWeight: 600, color: 'var(--color-text)', margin: 0 }}>
                  Expected SOP State Sequence (Optional)
                </label>
                <button
                  type="button"
                  onClick={() => toggleTooltip('sop')}
                  style={{
                    background: 'none',
                    border: 'none',
                    color: '#2563eb',
                    cursor: 'pointer',
                    fontSize: '13px',
                    padding: '0 4px',
                  }}
                  title="Click to view explanation"
                >
                  ⓘ
                </button>
              </div>
              {activeTooltip === 'sop' && (
                <div style={{ marginBottom: 6, padding: '8px 12px', background: '#eff6ff', borderRadius: 6, fontSize: '12px', color: '#1e40af', border: '1px solid #bfdbfe' }}>
                  Define the sequential steps candidates must follow. SkillCam dynamically tracks step progress and alerts if a step is skipped.
                </div>
              )}
              <Input
                name="sop_sequence_text"
                value={form.sop_sequence_text}
                placeholder="e.g. Bare hands ready, Put on safety goggles, Grip tool properly (comma-separated)"
                onChange={onChange}
              />

              {(() => {
                const selectedModel = models.find((m) => String(m.id) === String(form.ai_model_id));
                const labels = selectedModel?.labels;
                if (!labels || labels.length === 0) return null;

                const invalidSteps = form.sop_sequence_text
                  ? form.sop_sequence_text.split(',').map((s) => s.trim()).filter((s) => s && !labels.includes(s))
                  : [];

                return (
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
                          title={`Click to add "${lbl}" as next step in sequence`}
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
                          Clear sequence
                        </button>
                      )}
                    </div>
                    {invalidSteps.length > 0 && (
                      <div style={{ marginTop: 8, padding: '8px 12px', background: '#fff1f2', border: '1px solid #fecdd3', borderRadius: 6, fontSize: '12px', color: '#be123c' }}>
                        ⚠ <strong>Unrecognized Class:</strong> "{invalidSteps.join(', ')}" is not trained in this AI model. SkillCam will not be able to detect it during assessment. Please click the blue buttons above to select from <strong>[{labels.join(', ')}]</strong>.
                      </div>
                    )}
                    <div style={{ fontSize: '11.5px', color: '#64748b', marginTop: 6, lineHeight: 1.5 }}>
                      💡 <strong>Important:</strong> The SkillCam SOP State Machine checks for the <em>exact class names</em> your AI model was trained to recognize. For example, if your model has classes <code>[{labels.join(', ')}]</code>, specify them in the sequential order you expect the candidate to demonstrate.
                    </div>
                  </div>
                );
              })()}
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

      {/* Success Modal: Next Steps Guidance */}
      {showCreatedModal && (
        <Modal
          title="🎉 Assessment Module Created!"
          onClose={() => navigate('/company/assessment-modules')}
          actions={
            <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end', width: '100%', flexWrap: 'nowrap' }}>
              <Button
                onClick={() => navigate('/company/assessment-modules')}
                style={{ whiteSpace: 'nowrap', padding: '8px 14px', fontSize: '13px' }}
              >
                View Modules
              </Button>
              <Button
                onClick={() => navigate('/company/jobs')}
                style={{ whiteSpace: 'nowrap', padding: '8px 14px', fontSize: '13px' }}
              >
                View Job Vacancies
              </Button>
              <Button
                variant="primary"
                onClick={() => navigate('/company/jobs/new')}
                style={{ whiteSpace: 'nowrap', padding: '8px 16px', fontSize: '13px', fontWeight: 600 }}
              >
                + Create Job Vacancy Now →
              </Button>
            </div>
          }
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <p style={{ margin: 0, fontSize: '14.5px', color: '#1e293b' }}>
              Your assessment module <strong>&quot;{createdModule?.name}&quot;</strong> has been successfully configured!
            </p>
            <div style={{ padding: '14px 16px', background: '#f0fdf4', border: '1px solid #86efac', borderRadius: 8, fontSize: '13.5px', color: '#166534', lineHeight: 1.6 }}>
              <strong>👉 Recommended Next Step:</strong><br />
              Attach this module to an active job vacancy so candidate applications can take the practical assessment, or create a brand new job vacancy!
            </div>
          </div>
        </Modal>
      )}
    </>
  );
}
