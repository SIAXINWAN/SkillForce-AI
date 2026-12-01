import { useEffect, useRef, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import client from '../../api/client';
import { parseApiError } from '../../utils/apiError';
import { ACTIVE_STATUSES } from '../../utils/options';
import { Alert, Button, Card, Input, Modal, PageHeader, Select, Textarea } from '../../components/ui';

const DEFAULT_SINGLE_ACTION_RUBRICS = [
  {
    title: 'Posture & Holding Stability',
    weight: 40,
    criteria: 'Candidate accurately assumes and maintains the target posture steadily without shaking or dropping.',
    is_standard: true,
  },
  {
    title: 'Demonstration Clarity & Alignment',
    weight: 40,
    criteria: 'Target hand, tool or equipment is oriented correctly and presented clearly in direct view of camera.',
    is_standard: true,
  },
  {
    title: 'Safety & Work Area Discipline',
    weight: 20,
    criteria: 'Candidate demonstrates disciplined physical control, safe body distance, and tidy workshop environment.',
    is_standard: true,
  },
];

const DEFAULT_SOP_RUBRICS = [
  {
    title: 'Procedure & Sequence Compliance',
    weight: 40,
    criteria: 'Candidate adheres strictly to the operational sequence (Step 1 -> Step 2 -> Step 3) with no skipped steps.',
    is_standard: true,
  },
  {
    title: 'Step Execution Accuracy',
    weight: 40,
    criteria: 'Each individual procedure step is executed cleanly with correct tool handling and compliant hand gestures.',
    is_standard: true,
  },
  {
    title: 'Safety & Transition Discipline',
    weight: 20,
    criteria: 'Candidate demonstrates smooth step transitions, steady control, and compliant workshop safety standards.',
    is_standard: true,
  },
];

const EMPTY_FORM = {
  name: '',
  description: '',
  instruction: '',
  evaluation_scope: '',
  ai_model_id: '',
  assessment_type: 'single_action',
  duration_seconds: 10,
  pass_threshold: 70,
  status: 'active',
  target_label: '',
  sop_sequence_text: '',
  scoring_rubrics: [],
};

export default function AssessmentModuleFormPage() {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const defaultModelId = searchParams.get('model_id');
  const draftStorageKey = 'admin_assessment_module_draft';

  const [form, setForm] = useState(() => {
    if (isEdit) return EMPTY_FORM;
    try {
      const saved = JSON.parse(sessionStorage.getItem(draftStorageKey) || 'null');
      return saved?.form ? { ...EMPTY_FORM, ...saved.form } : EMPTY_FORM;
    } catch {
      return EMPTY_FORM;
    }
  });
  const [models, setModels] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState({ message: '', errors: {} });
  const [activeTooltip, setActiveTooltip] = useState(null);
  const [reviewingRubrics, setReviewingRubrics] = useState(false);
  const [rubricAiReview, setRubricAiReview] = useState(() => {
    if (isEdit) return null;
    try {
      const saved = JSON.parse(sessionStorage.getItem(draftStorageKey) || 'null');
      return saved?.rubricAiReview || null;
    } catch {
      return null;
    }
  });
  const [rubricReviewError, setRubricReviewError] = useState('');
  const [rubricCardError, setRubricCardError] = useState('');
  const isApplyingSuggestionRef = useRef(false);

  useEffect(() => {
    if (isEdit) return;
    try {
      sessionStorage.setItem(draftStorageKey, JSON.stringify({ form, rubricAiReview }));
    } catch {
      // Ignore storage quota errors
    }
  }, [isEdit, form, rubricAiReview]);

  useEffect(() => {
    const requests = [client.get('/admin/ai-models', { params: { per_page: 100 } })];
    if (isEdit) requests.push(client.get(`/admin/assessment-modules/${id}`));

    Promise.all(requests)
      .then(([modelRes, moduleRes]) => {
        const items = modelRes.data.data.items || [];
        setModels(items);

        if (moduleRes) {
          const m = moduleRes.data.data;
          const detectedType = m.assessment_type || (Array.isArray(m.sop_sequence) && m.sop_sequence.length > 0 ? 'sop_sequence' : 'single_action');
          setForm({
            name: m.name,
            description: m.description || '',
            instruction: m.instruction,
            evaluation_scope: m.evaluation_scope || '',
            ai_model_id: String(m.ai_model?.id ?? ''),
            assessment_type: detectedType,
            duration_seconds: m.duration_seconds,
            pass_threshold: m.pass_threshold,
            status: m.status,
            target_label: m.target_label || m.ai_model?.target_label || '',
            sop_sequence_text: Array.isArray(m.sop_sequence) ? m.sop_sequence.join(', ') : '',
            scoring_rubrics: Array.isArray(m.scoring_rubrics) ? m.scoring_rubrics : [],
          });
        } else if (items.length > 0) {
          const matched = defaultModelId && items.find((it) => String(it.id) === String(defaultModelId));
          setForm((f) => ({
            ...f,
            ai_model_id: matched ? String(matched.id) : (f.ai_model_id || String(items[0].id)),
          }));
        }
      })
      .catch((err) => setError(parseApiError(err)))
      .finally(() => setLoading(false));
  }, [id, isEdit, defaultModelId]);

  const onChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const selectedModel = models.find((m) => String(m.id) === String(form.ai_model_id));
  const modelLabels = selectedModel?.labels || [];

  const handleTypeSelect = (type) => {
    setForm((prev) => ({
      ...prev,
      assessment_type: type,
      sop_sequence_text: type === 'single_action' ? '' : prev.sop_sequence_text,
    }));
  };

  const addRubricItem = () => {
    setRubricAiReview(null);
    setRubricReviewError('');
    setRubricCardError('');
    setForm((prev) => ({
      ...prev,
      scoring_rubrics: [
        ...prev.scoring_rubrics,
        { title: '', weight: 25, criteria: '', is_standard: false },
      ],
    }));
  };

  const removeRubricItem = (index) => {
    setRubricAiReview(null);
    setRubricReviewError('');
    setRubricCardError('');
    setForm((prev) => ({
      ...prev,
      scoring_rubrics: prev.scoring_rubrics.filter((_, i) => i !== index),
    }));
  };

  const updateRubricItem = (index, field, value) => {
    setRubricAiReview(null); // Invalidate AI review immediately on any edit!
    setRubricReviewError('');
    setRubricCardError('');
    setForm((prev) => {
      const updated = [...prev.scoring_rubrics];
      updated[index] = { ...updated[index], [field]: value, is_standard: false };
      return { ...prev, scoring_rubrics: updated };
    });
  };

  const loadDefaultRubrics = () => {
    setRubricReviewError('');
    setRubricCardError('');
    const rubricsToLoad = form.assessment_type === 'sop_sequence'
      ? DEFAULT_SOP_RUBRICS.map((r) => ({ ...r, is_standard: true }))
      : DEFAULT_SINGLE_ACTION_RUBRICS.map((r) => ({ ...r, is_standard: true }));
    setForm((prev) => ({
      ...prev,
      scoring_rubrics: rubricsToLoad,
    }));
    // Standard TVET rubrics are pre-certified; mark ready immediately without firing redundant AI review
    setRubricAiReview({
      is_ready: true,
      all_pass: true,
      overall_feedback: 'Certified Standard TVET Rubrics loaded. Pre-approved for visual webcam evaluation.',
      items: rubricsToLoad.map((r, i) => ({
        index: i,
        title: r.title,
        weight: r.weight,
        status: 'pass',
        is_standard: true,
        feedback: 'Standard TVET competency criteria pre-certified for visual evaluation.',
      })),
    });
  };

  const totalRubricWeight = form.scoring_rubrics.reduce(
    (sum, item) => sum + (Number(item.weight) || 0),
    0
  );

  const reviewRubricsWithAi = async () => {
    if (form.scoring_rubrics.length === 0) return;
    // Don't call backend if any rubric item is incomplete (user is actively typing a new card)
    const hasIncomplete = form.scoring_rubrics.some(
      (r) => !r.title?.trim() || !r.criteria?.trim()
    );
    if (hasIncomplete) return;

    const hasDetailedDraft = form.scoring_rubrics.some(
      (r) => (r.title?.trim().length ?? 0) >= 2 && (r.criteria?.trim().length ?? 0) >= 8
    );
    if (!hasDetailedDraft) return;

    setReviewingRubrics(true);
    setRubricReviewError('');
    try {
      const res = await client.post('/admin/assessment-modules/review-rubrics', {
        name: form.name || 'Vocational Assessment',
        assessment_type: form.assessment_type,
        target_label: form.target_label,
        instruction: form.instruction,
        scoring_rubrics: form.scoring_rubrics,
      });
      setRubricAiReview(res.data.data);
      setRubricCardError('');
      setError({ message: '', errors: {} });
    } catch (err) {
      setRubricReviewError(err.response?.data?.message || 'Failed to review rubrics with AI.');
    } finally {
      setReviewingRubrics(false);
    }
  };

  // Real-time automatic AI Rubric Audit with Debounce (1200ms)
  // Only auto-triggers on custom or modified rubrics when user has provided meaningful visual criteria details (>= 8 chars)
  useEffect(() => {
    if (isApplyingSuggestionRef.current) {
      isApplyingSuggestionRef.current = false;
      return;
    }
    if (form.scoring_rubrics.length === 0) return;
    const allStandard = form.scoring_rubrics.every((r) => r.is_standard);
    if (allStandard) return;

    const hasIncomplete = form.scoring_rubrics.some(
      (r) => !r.title?.trim() || !r.criteria?.trim()
    );
    if (hasIncomplete) return;

    const hasDetailedDraft = form.scoring_rubrics.some(
      (r) => !r.is_standard && (r.title?.trim().length ?? 0) >= 2 && (r.criteria?.trim().length ?? 0) >= 8
    );
    if (!hasDetailedDraft) return;

    const timer = setTimeout(() => {
      reviewRubricsWithAi();
    }, 1200);

    return () => clearTimeout(timer);
  }, [form.scoring_rubrics, form.assessment_type, form.target_label]);

  const applySingleAiSuggestion = (event) => {
    const index = Number(event.currentTarget.dataset.rubricIndex);
    const item = rubricAiReview?.items?.find((it) => it.index === index);
    if (!item?.suggestion) return;
    isApplyingSuggestionRef.current = true;
    setRubricReviewError('');
    setRubricCardError('');
    setForm((prev) => {
      const updated = [...prev.scoring_rubrics];
      if (updated[index]) {
        updated[index] = {
          ...updated[index],
          title: item.suggestion.title || updated[index].title,
          criteria: item.suggestion.criteria || updated[index].criteria,
          is_standard: true,
        };
      }
      return { ...prev, scoring_rubrics: updated };
    });
    setRubricAiReview((prev) => {
      if (!prev) return null;
      const updatedItems = (prev.items || []).map((it) =>
        it.index === index
          ? {
              ...it,
              title: item.suggestion.title || it.title,
              status: 'pass',
              is_standard: true,
              feedback: 'AI refinement applied. Aligned with TVET visual assessment standards.',
              suggestion: null,
            }
          : it
      );
      const allPass = updatedItems.every((it) => it.status === 'pass');
      return {
        ...prev,
        is_ready: allPass,
        overall_feedback: allPass
          ? 'All rubric criteria are visually observable and ready for webcam AI evaluation.'
          : prev.overall_feedback,
        items: updatedItems,
      };
    });
  };

  const applyAllAiSuggestions = () => {
    if (!rubricAiReview?.items) return;
    isApplyingSuggestionRef.current = true;
    setRubricReviewError('');
    setRubricCardError('');
    setForm((prev) => {
      const updated = [...prev.scoring_rubrics];
      rubricAiReview.items.forEach((it) => {
        if (updated[it.index] && it.suggestion) {
          updated[it.index] = {
            ...updated[it.index],
            title: it.suggestion.title || updated[it.index].title,
            criteria: it.suggestion.criteria || updated[it.index].criteria,
            is_standard: true,
          };
        }
      });
      return { ...prev, scoring_rubrics: updated };
    });
    setRubricAiReview((prev) => (prev ? {
      ...prev,
      is_ready: true,
      all_pass: true,
      overall_feedback: 'All AI suggestions applied! Rubrics are 100% aligned with TVET visual grading standards.',
      items: prev.items.map((it) => ({
        ...it,
        title: it.suggestion?.title || it.title,
        status: 'pass',
        is_standard: true,
        feedback: 'AI refinement applied. Aligned with TVET visual assessment standards.',
        suggestion: null,
      })),
    } : null));
  };

  const onSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError({ message: '', errors: {} });

    let sopArray = null;
    if (form.assessment_type === 'sop_sequence') {
      sopArray = form.sop_sequence_text
        .split(/[,，\n]/)
        .map((s) => s.trim())
        .filter(Boolean);

      if (sopArray.length < 2) {
        setError({
          message: 'SOP Sequence assessment requires at least 2 sequential steps.',
          errors: {},
        });
        setSaving(false);
        return;
      }
    }

    if (form.scoring_rubrics.length > 0) {
      if (Math.abs(totalRubricWeight - 100) > 0.01) {
        const msg = `Total rubric weight must equal exactly 100% (currently ${totalRubricWeight}%). Please adjust weights before saving.`;
        setError({ message: msg, errors: {} });
        setRubricCardError(msg);
        setSaving(false);
        setTimeout(() => {
          document.getElementById('scoring-rubrics-card')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }, 50);
        return;
      }

      const hasEmpty = form.scoring_rubrics.some((r) => !r.title?.trim() || !r.criteria?.trim());
      if (hasEmpty) {
        const msg = 'All rubric items must have a title and detailed visual criteria.';
        setError({ message: msg, errors: {} });
        setRubricCardError(msg);
        setSaving(false);
        setTimeout(() => {
          document.getElementById('scoring-rubrics-card')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }, 50);
        return;
      }

      // Check if audit is currently actively running
      if (reviewingRubrics) {
        const msg = 'AI Visual Audit is currently in progress. Please wait for the analysis to complete before saving.';
        setError({ message: msg, errors: {} });
        setRubricCardError(msg);
        setSaving(false);
        setTimeout(() => {
          document.getElementById('scoring-rubrics-card')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }, 50);
        return;
      }

      // Ensure all custom or edited rubrics have been reviewed
      const allStandard = form.scoring_rubrics.every((r) => r.is_standard);
      if (!allStandard && !rubricAiReview) {
        const msg = 'Custom or modified rubrics must be checked before saving. Please wait a moment or click "Check Clarity".';
        setError({ message: msg, errors: {} });
        setRubricCardError(msg);
        setSaving(false);
        setTimeout(() => {
          document.getElementById('scoring-rubrics-card')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }, 50);
        return;
      }

      // Check if AI review flagged non-visual / placeholder / gibberish items
      const auditPassed = Boolean(rubricAiReview?.is_ready) && (
        !Array.isArray(rubricAiReview?.items) ||
        rubricAiReview.items.every((item) => item.status === 'pass' || item.is_standard)
      );
      if (!allStandard && rubricAiReview && !auditPassed) {
        const msg = 'All rubric criteria must pass visual verification. Please edit the flagged items or click "Apply Suggestions" before saving.';
        setError({ message: msg, errors: {} });
        setRubricCardError(msg);
        setSaving(false);
        setTimeout(() => {
          document.getElementById('scoring-rubrics-card')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }, 50);
        return;
      }
    }

    const payload = {
      name: form.name,
      description: form.description || null,
      instruction: form.instruction,
      evaluation_scope: form.evaluation_scope || null,
      ai_model_id: Number(form.ai_model_id),
      assessment_type: form.assessment_type,
      duration_seconds: Number(form.duration_seconds),
      pass_threshold: Number(form.pass_threshold),
      status: form.status,
      target_label: form.assessment_type === 'single_action'
        ? (form.target_label || selectedModel?.target_label || (modelLabels[0] ?? null))
        : null,
      sop_sequence: sopArray,
      scoring_rubrics: form.scoring_rubrics.length > 0 ? form.scoring_rubrics : null,
    };

    try {
      if (isEdit) await client.put(`/admin/assessment-modules/${id}`, payload);
      else {
        await client.post('/admin/assessment-modules', payload);
        sessionStorage.removeItem(draftStorageKey);
      }
      navigate('/admin/assessment-modules');
    } catch (err) {
      setError(parseApiError(err));
      setTimeout(() => {
        const errBanner = document.getElementById('top-error-banner');
        if (errBanner) {
          errBanner.scrollIntoView({ behavior: 'smooth', block: 'center' });
        } else {
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }
      }, 50);
    } finally {
      setSaving(false);
    }
  };

  const modelOptions = models.map((m) => ({
    value: String(m.id),
    label: `${m.name} (${m.labels?.length || 0} classes)`,
  }));

  const toggleTooltip = (name) => {
    setActiveTooltip((prev) => (prev === name ? null : name));
  };
  const [showGuide, setShowGuide] = useState(false);
  const [guideScenario, setGuideScenario] = useState('ppe');

  return (
    <>
      <PageHeader
        title={isEdit ? `Edit Assessment Module: ${form.name}` : 'Create Assessment Module'}
        breadcrumbs={[
          { label: 'Assessment Modules', to: '/admin/assessment-modules' },
          { label: isEdit ? (form.name || 'Edit Module') : 'Create Module' },
        ]}
        action={
          <div style={{ display: 'flex', gap: 8 }}>
            <Button variant="secondary" onClick={() => setShowGuide(true)}>📘 Module Handbook</Button>
            <Button onClick={() => navigate('/admin/assessment-modules')}>Cancel</Button>
          </div>
        }
      />

      {showGuide && (
        <Modal
          title="Assessment Module Handbook"
          size="xl"
          onClose={() => setShowGuide(false)}
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 10 }}>
              <div style={{ padding: '12px 14px', borderRadius: 10, background: '#eff6ff', border: '1px solid #bfdbfe' }}>
                <div style={{ fontSize: '11px', fontWeight: 700, color: '#1d4ed8', textTransform: 'uppercase' }}>Step 1 · Model</div>
                <div style={{ fontWeight: 700, fontSize: '13.5px', color: '#0f172a', marginTop: 2 }}>Bind Vision Model</div>
                <div style={{ fontSize: '12px', color: '#475569', marginTop: 4 }}>Pick a trained model or Teachable Machine upload.</div>
              </div>
              <div style={{ padding: '12px 14px', borderRadius: 10, background: '#f0fdf4', border: '1px solid #bbf7d0' }}>
                <div style={{ fontSize: '11px', fontWeight: 700, color: '#15803d', textTransform: 'uppercase' }}>Step 2 · Mode</div>
                <div style={{ fontWeight: 700, fontSize: '13.5px', color: '#0f172a', marginTop: 2 }}>Single Action vs SOP</div>
                <div style={{ fontSize: '12px', color: '#475569', marginTop: 4 }}>Choose posture holding or step-by-step workflow.</div>
              </div>
              <div style={{ padding: '12px 14px', borderRadius: 10, background: '#fff7ed', border: '1px solid #fed7aa' }}>
                <div style={{ fontSize: '11px', fontWeight: 700, color: '#c2410c', textTransform: 'uppercase' }}>Step 3 · Standards</div>
                <div style={{ fontWeight: 700, fontSize: '13.5px', color: '#0f172a', marginTop: 2 }}>Rubrics &amp; Threshold</div>
                <div style={{ fontSize: '12px', color: '#475569', marginTop: 4 }}>Set 100% total criteria weight and passing score.</div>
              </div>
            </div>

            <div style={{ padding: '14px 16px', borderRadius: 10, background: '#f8fafc', border: '1px solid #e2e8f0' }}>
              <div style={{ fontWeight: 700, fontSize: '13.5px', color: '#0f172a', marginBottom: 8 }}>
                Quick Scenario Guide:
              </div>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 12 }}>
                {[
                  { id: 'ppe', label: 'Single Action (e.g., PPE / Posture)' },
                  { id: 'sop', label: 'Sequential Steps (e.g., Wiring / Assembly)' },
                ].map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setGuideScenario(item.id)}
                    style={{
                      padding: '6px 12px',
                      borderRadius: 999,
                      border: '1px solid',
                      borderColor: guideScenario === item.id ? '#2563eb' : '#cbd5e1',
                      background: guideScenario === item.id ? '#2563eb' : '#ffffff',
                      color: guideScenario === item.id ? '#ffffff' : '#334155',
                      fontSize: '12.5px',
                      fontWeight: 600,
                      cursor: 'pointer',
                    }}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
              <div style={{ padding: '10px 12px', borderRadius: 8, background: '#ffffff', border: '1px solid #e2e8f0', fontSize: '13px', color: '#334155' }}>
                {guideScenario === 'ppe'
                  ? 'Use Single Action when candidates must hold a posture, tool grip, or wear PPE steadily for the full timer.'
                  : 'Use Sequential SOP when candidates must complete ordered steps (Step 1 → Step 2 → Step 3).'}
              </div>
            </div>
          </div>
        </Modal>
      )}

      <Card>
        {loading ? (
          <div className="empty-state">Loading module details...</div>
        ) : (
          <form onSubmit={onSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
            {error.message && <Alert>{error.message}</Alert>}

            {/* Compact Assessment Mode Selector */}
            <div>
              <label style={{ fontSize: '13px', fontWeight: 700, color: '#1e293b', marginBottom: 6, display: 'block' }}>
                Assessment Mode <span style={{ color: 'var(--color-danger)' }}>*</span>
              </label>
              <div className="auth-segmented-control" style={{ maxWidth: 420, marginBottom: 6 }}>
                <button
                  type="button"
                  className={`auth-segment-btn${form.assessment_type === 'single_action' ? ' active' : ''}`}
                  onClick={() => handleTypeSelect('single_action')}
                >
                  Single Action
                </button>
                <button
                  type="button"
                  className={`auth-segment-btn${form.assessment_type === 'sop_sequence' ? ' active' : ''}`}
                  onClick={() => handleTypeSelect('sop_sequence')}
                >
                  Sequential SOP
                </button>
              </div>
              <div style={{ fontSize: '12px', color: '#64748b' }}>
                {form.assessment_type === 'single_action'
                  ? 'Candidate holds a single posture or tool grip steadily.'
                  : 'Candidate completes a multi-step procedure in sequence (Step 1 → 2 → 3).'}
              </div>
            </div>

            <Input
              label="Module Name"
              name="name"
              value={form.name}
              placeholder="e.g. Workshop Lathe Inspection Checklist"
              onChange={onChange}
              required
              error={error.errors?.name?.[0]}
            />

            <Select
              label="Bound AI Vision Model *"
              name="ai_model_id"
              value={form.ai_model_id}
              onChange={onChange}
              options={modelOptions}
              required
              error={error.errors?.ai_model_id?.[0]}
            />

            {/* Target Skill Action Selection for Single Action Mode */}
            {form.assessment_type === 'single_action' && (
              <div>
                <label style={{ fontSize: '13px', fontWeight: 600, color: 'var(--color-text)', display: 'block', marginBottom: 6 }}>
                  Target Skill Action to Detect & Maintain <span style={{ color: 'var(--color-danger)' }}>*</span>
                </label>
                {selectedModel?.target_label ? (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                    <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                      <span
                        className="badge badge-blue"
                        style={{
                          border: '2px solid #2563eb',
                          padding: '6px 14px',
                          fontSize: '13px',
                          fontWeight: 700,
                          background: '#eff6ff',
                          color: '#1d4ed8',
                        }}
                      >
                        🎯 {selectedModel.target_label} <span style={{ fontSize: '11px', color: '#166534', marginLeft: 6 }}>✓ Pre-set in Trained Model</span>
                      </span>
                    </div>
                    <span style={{ fontSize: '12px', color: '#64748b' }}>
                      Target action is pre-configured in this model. Candidates will be assessed on maintaining &quot;{selectedModel.target_label}&quot;.
                    </span>
                  </div>
                ) : modelLabels.length > 0 ? (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
                      {modelLabels.map((lbl) => {
                        const isSelected = form.target_label
                          ? form.target_label === lbl
                          : modelLabels[0] === lbl;
                        return (
                          <button
                            key={lbl}
                            type="button"
                            onClick={() => setForm((prev) => ({ ...prev, target_label: lbl }))}
                            className={`badge ${isSelected ? 'badge-blue' : 'badge-gray'}`}
                            style={{
                              cursor: 'pointer',
                              border: isSelected ? '2px solid #2563eb' : '1px solid #cbd5e1',
                              padding: '6px 14px',
                              fontSize: '13px',
                              fontWeight: isSelected ? 700 : 500,
                              background: isSelected ? '#eff6ff' : '#f8fafc',
                              color: isSelected ? '#1d4ed8' : '#334155',
                            }}
                          >
                            {isSelected ? '🎯 ' : ''}{lbl}
                          </button>
                        );
                      })}
                    </div>
                    <span style={{ fontSize: '12px', color: '#64748b' }}>
                      Click to choose which trained class the candidate must perform and hold in front of the camera.
                    </span>
                  </div>
                ) : (
                  <Input
                    name="target_label"
                    value={form.target_label || selectedModel?.target_label || ''}
                    placeholder="e.g. Good, Pen, Glove"
                    onChange={onChange}
                    required
                  />
                )}
              </div>
            )}

            {/* SOP Sequence Configuration (Only shown in SOP Workflow mode) */}
            {form.assessment_type === 'sop_sequence' && (
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 4 }}>
                  <label style={{ fontSize: '13px', fontWeight: 600, color: 'var(--color-text)', margin: 0 }}>
                    SOP Sequential Workflow Steps <span style={{ color: 'var(--color-danger)' }}>*</span>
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
                    In Sequential SOP mode, candidates must complete each step in order. Dynamic target tracking per step; no static target label required.
                  </div>
                )}
                <Input
                  name="sop_sequence_text"
                  value={form.sop_sequence_text}
                  placeholder="e.g. Bare hands ready, Put on safety goggles, Grip tool properly (comma-separated)"
                  onChange={onChange}
                  required
                />

                {modelLabels.length > 0 && (
                  <div style={{ marginTop: 8, padding: '12px 14px', background: '#f8fafc', borderRadius: 8, border: '1px solid #e2e8f0' }}>
                    <div style={{ fontSize: '12px', fontWeight: 600, color: '#334155', marginBottom: 8 }}>
                      Available Trained Classes (Click to append into SOP Sequence):
                    </div>
                    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
                      {modelLabels.map((lbl) => (
                        <button
                          key={lbl}
                          type="button"
                          onClick={() => {
                            const existing = form.sop_sequence_text
                              ? form.sop_sequence_text.split(',').map((s) => s.trim()).filter(Boolean)
                              : [];
                            existing.push(lbl);
                            setForm((prev) => ({ ...prev, sop_sequence_text: existing.join(', ') }));
                          }}
                          className="badge badge-blue"
                          style={{ cursor: 'pointer', border: 'none', padding: '5px 12px', fontSize: '12px' }}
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
                          style={{ fontSize: '11.5px', padding: '3px 10px', marginLeft: 8 }}
                        >
                          Clear Sequence
                        </button>
                      )}
                    </div>

                    {form.sop_sequence_text && (
                      <div style={{ marginTop: 10, display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                        <span style={{ fontSize: '12px', fontWeight: 600, color: '#475569' }}>Configured Flow:</span>
                        {form.sop_sequence_text.split(',').map((s) => s.trim()).filter(Boolean).map((step, idx, arr) => (
                          <span key={idx} style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                            <span className="badge badge-green" style={{ fontSize: '11.5px' }}>
                              {idx + 1}. {step}
                            </span>
                            {idx < arr.length - 1 && <span style={{ color: '#94a3b8', fontSize: '12px' }}>➔</span>}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            <Textarea
              label="Candidate Instruction (Shown to Students)"
              name="instruction"
              value={form.instruction}
              placeholder="Explain clearly what the candidate must demonstrate in front of SkillCam..."
              onChange={onChange}
              required
              rows={3}
              error={error.errors?.instruction?.[0]}
            />

            {/* Quality Rubrics (Gemini AI Evaluation) */}
            <div id="scoring-rubrics-card" style={{ padding: '16px', background: '#f8fafc', borderRadius: 8, border: '1px solid #e2e8f0' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8, flexWrap: 'wrap', gap: 8 }}>
                <div>
                  <label style={{ fontSize: '13.5px', fontWeight: 700, color: '#0f172a', margin: 0, display: 'block' }}>
                    Quality Standards &amp; Scoring Rubrics
                  </label>
                  <div style={{ fontSize: '12px', color: '#64748b', marginTop: 2 }}>
                    Define specific evaluation criteria used to grade candidate performance.
                  </div>
                </div>

                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  <Button
                    type="button"
                    size="sm"
                    onClick={loadDefaultRubrics}
                    style={{ fontSize: '11.5px' }}
                  >
                    Load Standard TVET Rubrics
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    onClick={reviewRubricsWithAi}
                    disabled={reviewingRubrics || form.scoring_rubrics.length === 0}
                    style={{ fontSize: '11.5px' }}
                  >
                    {reviewingRubrics ? 'Checking Rubrics…' : 'Check Clarity'}
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="primary"
                    onClick={addRubricItem}
                    style={{ fontSize: '11.5px' }}
                  >
                    + Add Rubric Item
                  </Button>
                </div>
              </div>

              {/* Validation error specifically highlighted when viewport scrolls to this card */}
              {rubricCardError && (
                <div style={{
                  marginBottom: 12,
                  padding: '12px 16px',
                  borderRadius: 8,
                  background: '#fef2f2',
                  border: '2px solid #ef4444',
                  color: '#991b1b',
                  fontSize: '13px',
                  fontWeight: 600,
                  display: 'flex',
                  alignItems: 'center',
                  gap: 8,
                  boxShadow: '0 2px 8px rgba(239, 68, 68, 0.15)',
                }}>
                  <span style={{ fontSize: '18px' }}>⛔</span>
                  <span>{rubricCardError}</span>
                </div>
              )}

              {/* Patient review notice when AI is automatically analyzing */}
              {reviewingRubrics && (
                <div style={{
                  marginBottom: 12,
                  padding: '10px 14px',
                  borderRadius: 6,
                  background: '#eff6ff',
                  border: '1px solid #bfdbfe',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 10,
                  fontSize: '12.5px',
                  color: '#1d4ed8',
                }}>
                  <span style={{ fontSize: '16px' }}>⏳</span>
                  <span>
                    <strong>AI Visual Audit in Progress:</strong> Please be patient. AI is analyzing your rubric criteria against Gemini Vision measurable standards in the background...
                  </span>
                </div>
              )}

              {form.scoring_rubrics.length === 0 ? (
                <div style={{ padding: '14px', background: '#ffffff', borderRadius: 6, border: '1px dashed #cbd5e1', textAlign: 'center', fontSize: '12.5px', color: '#64748b' }}>
                  No custom rubrics configured. Gemini will perform general execution quality analysis. Click <strong>&quot;Load Standard TVET Rubrics&quot;</strong> or <strong>&quot;+ Add Rubric Item&quot;</strong> above to specify your scoring breakdown.
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginTop: 10 }}>
                  {form.scoring_rubrics.map((rubric, idx) => (
                    <div
                      key={idx}
                      style={{
                        padding: '12px',
                        background: '#ffffff',
                        borderRadius: 6,
                        border: '1px solid #e2e8f0',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 8,
                      }}
                    >
                      <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
                        <div style={{ flex: 3 }}>
                          <Input
                            placeholder="Criterion Title (e.g. Hand Posture Accuracy)"
                            value={rubric.title}
                            onChange={(e) => updateRubricItem(idx, 'title', e.target.value)}
                            required
                          />
                        </div>
                        <div style={{ flex: 1, display: 'flex', alignItems: 'center', gap: 4 }}>
                          <Input
                            type="number"
                            min="1"
                            max="100"
                            placeholder="Weight %"
                            value={rubric.weight}
                            onChange={(e) => updateRubricItem(idx, 'weight', Number(e.target.value))}
                            required
                          />
                          <span style={{ fontSize: '13px', fontWeight: 600, color: '#475569' }}>%</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => removeRubricItem(idx)}
                          style={{
                            background: '#fee2e2',
                            color: '#dc2626',
                            border: 'none',
                            borderRadius: 4,
                            padding: '6px 10px',
                            cursor: 'pointer',
                            fontSize: '12px',
                            fontWeight: 700,
                          }}
                          title="Delete rubric criterion"
                        >
                          ✕
                        </button>
                      </div>
                      <Input
                        placeholder="Detailed standard / instruction for Gemini AI (e.g. Fingers extended straight, centered in video frame)"
                        value={rubric.criteria}
                        onChange={(e) => updateRubricItem(idx, 'criteria', e.target.value)}
                      />
                    </div>
                  ))}

                  <div style={{ display: 'flex', justifyContent: 'flex-end', alignItems: 'center', gap: 8, fontSize: '12.5px', marginTop: 4 }}>
                    <span style={{ color: totalRubricWeight === 100 ? '#16a34a' : '#d97706', fontWeight: 700 }}>
                      Total Rubric Weight: {totalRubricWeight}% {totalRubricWeight === 100 ? '✓' : '(Recommended: 100%)'}
                    </span>
                  </div>
                </div>
              )}

              {rubricReviewError && (
                <div style={{ marginTop: 12 }}>
                  <Alert>{rubricReviewError}</Alert>
                </div>
              )}

              {reviewingRubrics && (
                <div style={{
                  marginTop: 12,
                  padding: '10px 14px',
                  borderRadius: 8,
                  background: '#eff6ff',
                  border: '1px solid #bfdbfe',
                  color: '#1d4ed8',
                  fontSize: '13px',
                  fontWeight: 600,
                  display: 'flex',
                  alignItems: 'center',
                  gap: 10,
                }}>
                  <span className="inline-spin" aria-hidden="true" />
                  <span>Review is in progress — checking rubric clarity and visual alignment...</span>
                </div>
              )}

              {/* Interactive AI Rubric Audit & Alignment Card */}
              {!reviewingRubrics && rubricAiReview && (() => {
                const isAuditReady = Boolean(rubricAiReview.is_ready) && (
                  !Array.isArray(rubricAiReview.items) ||
                  rubricAiReview.items.every((item) => item.status === 'pass' || item.is_standard)
                );
                return (
                <div
                  style={{
                    marginTop: 14,
                    padding: '16px',
                    borderRadius: 8,
                    background: isAuditReady ? '#f0fdf4' : '#fffbeb',
                    border: isAuditReady ? '1.5px solid #86efac' : '1.5px solid #fde68a',
                    boxShadow: '0 2px 10px rgba(0,0,0,0.04)',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <span style={{ fontSize: '18px' }}>{isAuditReady ? '🟢' : '⚠️'}</span>
                      <strong style={{ fontSize: '14px', color: isAuditReady ? '#166534' : '#92400e' }}>
                        {isAuditReady
                          ? '100% Visual Alignment Verified (Ready to Save)'
                          : 'Action Required: Refine Flagged Rubrics Before Saving'}
                      </strong>
                    </div>

                    <div style={{ display: 'flex', gap: 8 }}>
                      <Button
                        type="button"
                        size="sm"
                        variant="primary"
                        onClick={applyAllAiSuggestions}
                        style={{ fontSize: '11.5px', background: '#0284c7', borderColor: '#0284c7' }}
                      >
                        Apply Suggestions
                      </Button>
                      <button
                        type="button"
                        onClick={() => setRubricAiReview(null)}
                        style={{
                          background: 'transparent',
                          border: 'none',
                          color: '#64748b',
                          cursor: 'pointer',
                          fontSize: '12px',
                          textDecoration: 'underline',
                        }}
                      >
                        Dismiss
                      </button>
                    </div>
                  </div>

                  <p style={{ margin: '8px 0 12px', fontSize: '13px', color: rubricAiReview.is_ready ? '#15803d' : '#78350f', lineHeight: 1.5 }}>
                    {rubricAiReview.overall_feedback}
                  </p>

                  {Array.isArray(rubricAiReview.items) && rubricAiReview.items.length > 0 && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 10 }}>
                      {rubricAiReview.items.map((item, i) => {
                        const isPass = item.status === 'pass';
                        return (
                          <div
                            key={i}
                            style={{
                              padding: '10px 12px',
                              background: '#ffffff',
                              borderRadius: 6,
                              border: isPass ? '1px solid #bbf7d0' : '1px solid #fed7aa',
                              fontSize: '12.5px',
                            }}
                          >
                            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 4 }}>
                              <span style={{ fontWeight: 700, color: '#1e293b' }}>
                                #{i + 1} {form.scoring_rubrics[i]?.title || item.title} ({form.scoring_rubrics[i]?.weight ?? item.weight}%)
                              </span>
                              <span
                                style={{
                                  fontSize: '11px',
                                  fontWeight: 700,
                                  padding: '2px 8px',
                                  borderRadius: 10,
                                  background: item.is_standard ? '#e0f2fe' : isPass ? '#dcfce7' : '#ffedd5',
                                  color: item.is_standard ? '#0369a1' : isPass ? '#166534' : '#c2410c',
                                }}
                              >
                                {item.is_standard
                                  ? '★ Official TVET Benchmark'
                                  : isPass
                                  ? '✓ Visually Verifiable'
                                  : '⚠️ Non-Visual / Needs Refinement'}
                              </span>
                            </div>
                            {!item.is_standard && form.scoring_rubrics[i]?.criteria && (
                              <div style={{ fontSize: '11.5px', color: '#64748b', fontStyle: 'italic', marginBottom: 4 }}>
                                Evaluated criteria: &ldquo;{form.scoring_rubrics[i].criteria}&rdquo;
                              </div>
                            )}
                            <div style={{ color: '#475569', fontSize: '12px', marginBottom: item.suggestion ? 6 : 0 }}>
                              {item.feedback}
                            </div>

                            {item.suggestion && (
                              <div
                                style={{
                                  marginTop: 6,
                                  padding: '8px 10px',
                                  background: '#f8fafc',
                                  borderRadius: 4,
                                  border: '1px dashed #cbd5e1',
                                  display: 'flex',
                                  justifyContent: 'space-between',
                                  alignItems: 'center',
                                  gap: 8,
                                }}
                              >
                                <div style={{ fontSize: '12px' }}>
                                  <strong style={{ color: '#4338ca' }}>💡 Do you mean:</strong>{' '}
                                  <span style={{ fontWeight: 600, color: '#0f172a' }}>{item.suggestion.title}</span> —{' '}
                                  <span style={{ color: '#64748b' }}>{item.suggestion.criteria}</span>
                                </div>
                                <Button
                                  type="button"
                                  size="sm"
                                  variant="primary"
                                  data-rubric-index={item.index}
                                  onClick={applySingleAiSuggestion}
                                  style={{ fontSize: '11.5px', padding: '4px 12px', height: '28px', flexShrink: 0 }}
                                >
                                  Apply
                                </Button>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
                );
              })()}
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
              placeholder="Optional notes regarding this assessment module..."
              onChange={onChange}
              rows={2}
              error={error.errors?.description?.[0]}
            />

            {error.message && (
              <div id="bottom-error-banner" style={{ marginTop: 16 }}>
                <Alert>{error.message}</Alert>
              </div>
            )}

            <div className="form-actions" style={{ display: 'flex', gap: 10, marginTop: 8 }}>
              <Button type="submit" variant="primary" disabled={saving || reviewingRubrics}>
                {saving
                  ? 'Saving...'
                  : reviewingRubrics
                  ? 'Review in progress...'
                  : isEdit
                  ? 'Update Module'
                  : 'Create Module'}
              </Button>
              <Button type="button" onClick={() => navigate('/admin/assessment-modules')}>
                Cancel
              </Button>
            </div>
          </form>
        )}
      </Card>
    </>
  );
}
