import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import client from '../../api/client';
import { parseApiError } from '../../utils/apiError';
import { EMPLOYMENT_TYPES, JOB_STATUSES } from '../../utils/options';
import { fetchMalaysiaPlaceSuggestions, MALAYSIA_AREAS } from '../../utils/malaysiaLocations';
import useDebouncedValue from '../../hooks/useDebouncedValue';
import { companyAssessmentModulesQuery, companyJobQuery } from '../../queries/companyJobs';
import {
  Alert, Button, Card, DetailPageShell, InfoButton, Input, PageHeader, Select, Textarea,
} from '../../components/ui';

const EMPTY_FORM = {
  title: '',
  description: '',
  requirements: '',
  location: '',
  employment_type: '',
  contract_duration: '',
  salary_min: '',
  salary_max: '',
  status: '',
  closing_date: '',
};

const getTomorrowDateString = () => {
  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  const year = tomorrow.getFullYear();
  const month = String(tomorrow.getMonth() + 1).padStart(2, '0');
  const day = String(tomorrow.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

export default function JobFormPage() {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const modulesQuery = useQuery(companyAssessmentModulesQuery());
  const jobQuery = useQuery({ ...companyJobQuery(id), enabled: isEdit });

  const [form, setForm] = useState(EMPTY_FORM);
  const catalogue = modulesQuery.data || [];
  // selected modules: { [moduleId]: { weight, is_required, attempt_limit, result_policy, notify_student_before_retake } }
  const [selected, setSelected] = useState({});
  const [hydratedJobId, setHydratedJobId] = useState('');
  const [saving, setSaving] = useState(false);
  const [engineFilter, setEngineFilter] = useState('all'); // 'all' | 'teachable_machine' | 'video_vlm'
  const [remoteLocations, setRemoteLocations] = useState([]);
  const debouncedLocation = useDebouncedValue(form.location, 350);
  const [error, setError] = useState({ message: '', errors: {} });

  useEffect(() => {
    let cancelled = false;
    if (!debouncedLocation || debouncedLocation.trim().length < 3) {
      setRemoteLocations([]);
      return undefined;
    }
    fetchMalaysiaPlaceSuggestions(debouncedLocation).then((places) => {
      if (!cancelled) setRemoteLocations(places);
    });
    return () => { cancelled = true; };
  }, [debouncedLocation]);

  const locationSuggestions = Array.from(new Set([...remoteLocations, ...MALAYSIA_AREAS]));

  useEffect(() => {
    const job = jobQuery.data;
    if (!job) return;
    setForm({
      title: job.title,
      description: job.description,
      requirements: job.requirements || '',
      location: job.location || '',
      employment_type: job.employment_type,
      contract_duration: job.contract_duration ? String(job.contract_duration) : '',
      salary_min: job.salary_min !== null && job.salary_min !== undefined ? String(job.salary_min) : '',
      salary_max: job.salary_max !== null && job.salary_max !== undefined ? String(job.salary_max) : '',
      status: job.status,
      closing_date: job.closing_date || '',
    });
    const map = {};
    (job.assessment_modules || []).forEach((module) => {
      map[module.id] = {
        weight: module.weight,
        is_required: module.is_required,
        attempt_limit: module.attempt_limit || 'one',
        result_policy: module.result_policy || 'last',
        notify_student_before_retake: Boolean(module.notify_student_before_retake),
      };
    });
    setSelected(map);
    setHydratedJobId(String(id));
  }, [jobQuery.data]);

  const minClosingDate = getTomorrowDateString();

  const onChange = (e) => {
    const { name, value } = e.target;
    setForm((f) => ({ ...f, [name]: value }));
    if (error.errors[name]) {
      setError((prev) => {
        const nextErrors = { ...prev.errors };
        delete nextErrors[name];
        return {
          ...prev,
          errors: nextErrors,
          message: Object.keys(nextErrors).length ? prev.message : '',
        };
      });
    }
  };

  const toggleModule = (moduleId) => {
    setSelected((s) => {
      const copy = { ...s };
      if (copy[moduleId]) delete copy[moduleId];
      else copy[moduleId] = {
        weight: 1,
        is_required: true,
        attempt_limit: '',
        result_policy: '',
        notify_student_before_retake: true,
      };
      return copy;
    });
  };

  const updateModule = (moduleId, patch) => {
    setSelected((s) => ({ ...s, [moduleId]: { ...s[moduleId], ...patch } }));
  };

  const onSubmit = async (e) => {
    e.preventDefault();
    setError({ message: '', errors: {} });

    const minDate = getTomorrowDateString();
    if (form.closing_date && form.closing_date < minDate) {
      setError({
        message: 'The closing date must be in the future (earliest allowed date is tomorrow).',
        errors: {
          closing_date: ['The closing date cannot be today or in the past. Earliest allowed date is tomorrow.'],
        },
      });
      return;
    }

    const missingAttempt = Object.entries(selected).find(([, v]) => !v.attempt_limit);
    if (missingAttempt) {
      setError({
        message: 'Please select an attempt option for every checked SkillCam assessment module.',
        errors: {},
      });
      return;
    }
    const missingPolicy = Object.entries(selected).find(([, v]) => v.attempt_limit === 'many' && !v.result_policy);
    if (missingPolicy) {
      setError({
        message: 'Please select a scoring policy (last or best result) for modules allowing multiple attempts.',
        errors: {},
      });
      return;
    }

    setSaving(true);

    const payload = {
      ...form,
      contract_duration: form.employment_type === 'contract' && form.contract_duration ? Number(form.contract_duration) : null,
      salary_min: form.salary_min !== '' ? Number(form.salary_min) : null,
      salary_max: form.salary_max !== '' ? Number(form.salary_max) : null,
      closing_date: form.closing_date || null,
      assessment_modules: Object.entries(selected).map(([moduleId, v]) => ({
        assessment_module_id: Number(moduleId),
        weight: Number(v.weight),
        is_required: v.is_required,
        attempt_limit: v.attempt_limit,
        result_policy: v.attempt_limit === 'many' ? v.result_policy : null,
        notify_student_before_retake: true,
      })),
    };

    try {
      const response = isEdit
        ? await client.put(`/company/jobs/${id}`, payload)
        : await client.post('/company/jobs', payload);
      if (isEdit) queryClient.setQueryData(['company-job', String(id)], response.data.data);
      await queryClient.invalidateQueries({ queryKey: ['/company/jobs'] });
      await queryClient.invalidateQueries({ queryKey: ['company-jobs-dropdown'] });
      await queryClient.invalidateQueries({ queryKey: ['/student/jobs'] });
      navigate('/company/jobs');
    } catch (err) {
      setError(parseApiError(err));
      setSaving(false);
    }
  };

  const fieldError = (name) => error.errors[name]?.[0];

  const loading = modulesQuery.isLoading || !modulesQuery.data
    || (isEdit && (jobQuery.isLoading || hydratedJobId !== String(id)));
  const queryFailure = modulesQuery.error || jobQuery.error;
  if (loading || queryFailure) {
    return (
      <DetailPageShell
        isLoading={loading}
        isError={Boolean(queryFailure)}
        error={queryFailure ? parseApiError(queryFailure).message : ''}
        onRetry={() => Promise.all([modulesQuery.refetch(), ...(isEdit ? [jobQuery.refetch()] : [])])}
      />
    );
  }

  return (
    <>
      <PageHeader
        title={isEdit ? 'Edit Job Vacancy' : 'New Job Vacancy'}
        breadcrumbs={[
          { label: 'Job Vacancies', to: '/company/jobs' },
          { label: isEdit ? (form.title || 'Edit Job Vacancy') : 'New Job Vacancy' },
        ]}
      />
      <Alert>{error.message}</Alert>

      <Card>
        <form onSubmit={onSubmit}>
          <div className="form-grid">
            <Input label="Title" name="title" required value={form.title}
              onChange={onChange} error={fieldError('title')} />
            <Input
              label="Location (Malaysia)"
              name="location"
              placeholder="e.g. Shah Alam, Selangor"
              value={form.location}
              suggestions={locationSuggestions}
              onSelectSuggestion={(val) => setForm((f) => ({ ...f, location: val }))}
              onChange={onChange}
              error={fieldError('location')}
            />
            <Select label="Employment type" name="employment_type" required value={form.employment_type}
              onChange={onChange}
              options={[{ value: '', label: 'Select employment type...' }, ...EMPLOYMENT_TYPES]}
              error={fieldError('employment_type')} />
            {form.employment_type === 'contract' && (
              <Input label="Contract duration (months)" name="contract_duration" type="number" min="1" max="120" required
                placeholder="e.g. 6 or 12" value={form.contract_duration} onChange={onChange} error={fieldError('contract_duration')} />
            )}
            <Input label="Salary Min (RM / month, optional)" name="salary_min" type="number" min="0" step="50"
              placeholder="e.g. 1800" value={form.salary_min} onChange={onChange} error={fieldError('salary_min')} />
            <Input label="Salary Max (RM / month, optional)" name="salary_max" type="number" min={form.salary_min || '0'} step="50"
              placeholder="e.g. 2500" value={form.salary_max} onChange={onChange} error={fieldError('salary_max')} />
            <Select label="Status" name="status" required value={form.status}
              onChange={onChange}
              options={[{ value: '', label: 'Select status...' }, ...JOB_STATUSES]}
              error={fieldError('status')} />
            <Input label="Closing date" name="closing_date" type="date" required min={minClosingDate} value={form.closing_date}
              onChange={onChange} error={fieldError('closing_date')} />
          </div>

          <Textarea label="Description" name="description" required value={form.description}
            onChange={onChange} error={fieldError('description')} />
          <Textarea label="Requirements" name="requirements" value={form.requirements}
            onChange={onChange} error={fieldError('requirements')} />

          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10, margin: '20px 0 12px' }}>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                <h2 style={{ margin: 0, fontSize: '16px', fontWeight: 700 }}>SkillCam Assessment Modules</h2>
                <InfoButton title="Module Weight & Assessment Rules" label="Weight Guide">
                  <p style={{ margin: '0 0 8px' }}>
                    <strong>Weight (1–10):</strong> Controls how heavily each module counts toward a candidate&apos;s <strong>Overall SkillCam Match %</strong> (weighted average).
                  </p>
                  <div style={{ background: '#f8fafc', padding: '8px 10px', borderRadius: 6, border: '1px solid #e2e8f0', marginBottom: 8 }}>
                    <strong>Example:</strong> If Module A has Weight <strong>3</strong> and Module B has Weight <strong>1</strong>, Module A makes up <strong>75%</strong> of the final match score.
                  </div>
                  <p style={{ margin: 0 }}>
                    <strong>Required:</strong> Candidate must pass this module to qualify. Unchecking it makes it optional.
                  </p>
                </InfoButton>
              </div>
              <span className="text-muted" style={{ fontSize: '12px' }}>
                Select visual skills required or evaluated for this job vacancy
              </span>
            </div>
            {catalogue.length > 0 && (
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                {[
                  { id: 'all', label: `All (${catalogue.length})` },
                  {
                    id: 'teachable_machine',
                    label: `Trained Vision Model (${catalogue.filter((m) => m.evaluation_engine !== 'video_vlm').length})`,
                  },
                  {
                    id: 'video_vlm',
                    label: `Video Criteria (${catalogue.filter((m) => m.evaluation_engine === 'video_vlm').length})`,
                  },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setEngineFilter(opt.id)}
                    style={{
                      padding: '4px 10px',
                      borderRadius: 999,
                      border: '1px solid',
                      borderColor: engineFilter === opt.id
                        ? (opt.id === 'video_vlm' ? '#10b981' : '#2563eb')
                        : '#cbd5e1',
                      background: engineFilter === opt.id
                        ? (opt.id === 'video_vlm' ? '#d1fae5' : '#dbeafe')
                        : '#ffffff',
                      color: engineFilter === opt.id
                        ? (opt.id === 'video_vlm' ? '#065f46' : '#1e40af')
                        : '#475569',
                      fontSize: '12px',
                      fontWeight: 600,
                      cursor: 'pointer',
                    }}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            )}
          </div>
          {catalogue.length === 0 && <div className="text-muted">No assessment modules available.</div>}
          {catalogue
            .filter((m) => {
              if (engineFilter === 'video_vlm') return m.evaluation_engine === 'video_vlm';
              if (engineFilter === 'teachable_machine') return m.evaluation_engine !== 'video_vlm';
              return true;
            })
            .map((m) => {
            const sel = selected[m.id];
            const isVideoCriteria = m.evaluation_engine === 'video_vlm';
            return (
              <div className={`module-row ${sel ? 'selected' : ''}`} key={m.id}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 12, flex: '1 1 260px' }}>
                  <input
                    type="checkbox"
                    id={`mod-${m.id}`}
                    checked={Boolean(sel)}
                    onChange={() => toggleModule(m.id)}
                    style={{ width: 18, height: 18, cursor: 'pointer' }}
                  />
                  <label htmlFor={`mod-${m.id}`} style={{ cursor: 'pointer', margin: 0 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                      <span style={{ fontWeight: 600, fontSize: '14px', color: '#0f172a' }}>{m.name}</span>
                      <span style={{
                        fontSize: '11px',
                        fontWeight: 700,
                        padding: '2px 9px',
                        borderRadius: 999,
                        background: isVideoCriteria ? '#d1fae5' : '#dbeafe',
                        color: isVideoCriteria ? '#065f46' : '#1e40af',
                        border: isVideoCriteria ? '1px solid #6ee7b7' : '1px solid #93c5fd',
                      }}>
                        {isVideoCriteria ? 'Video Criteria' : 'Trained Vision Model'}
                      </span>
                    </div>
                    <div className="text-muted" style={{ fontSize: '12px' }}>{m.instruction}</div>
                  </label>
                </div>

                {sel && (
                  <div className="module-row-controls">
                    <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: '12px', margin: 0 }}>
                      <span style={{ fontWeight: 600 }}>Weight:</span>
                      <input
                        className="input"
                        type="number"
                        min="1"
                        max="10"
                        value={sel.weight}
                        onChange={(e) => updateModule(m.id, { weight: e.target.value })}
                        style={{ width: 60, padding: '4px 8px' }}
                        title="Relative score weight (1-10) when calculating total Job Match %"
                      />
                    </label>

                    <label
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 6,
                        fontSize: '12px',
                        cursor: 'pointer',
                        padding: '4px 8px',
                        borderRadius: 4,
                        background: sel.is_required ? '#eff6ff' : '#f1f5f9',
                        color: sel.is_required ? '#1d4ed8' : '#64748b',
                        fontWeight: 600,
                        margin: 0,
                      }}
                      title="Mandatory: Student must pass this assessment to be shortlisted. Unchecked = Optional bonus skill."
                    >
                      <input
                        type="checkbox"
                        checked={sel.is_required}
                        onChange={(e) => updateModule(m.id, { is_required: e.target.checked })}
                      />
                      <span>{sel.is_required ? 'Required ✓' : 'Optional (Bonus)'}</span>
                    </label>

                    <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: '12px', margin: 0, whiteSpace: 'nowrap' }}>
                      <span style={{ fontWeight: 600 }}>Attempts <span style={{ color: 'var(--color-danger)' }}>*</span>:</span>
                      <select
                        className="input"
                        required
                        value={sel.attempt_limit ?? ''}
                        onChange={(e) => updateModule(m.id, {
                          attempt_limit: e.target.value,
                          result_policy: e.target.value === 'many' ? (sel.result_policy || '') : '',
                        })}
                        style={{ padding: '4px 8px', fontSize: '12px', width: 'auto' }}
                      >
                        <option value="">Select attempts...</option>
                        <option value="one">1 attempt only</option>
                        <option value="many">Multiple attempts</option>
                      </select>
                    </label>

                    {sel.attempt_limit === 'many' && (
                      <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: '12px', margin: 0, whiteSpace: 'nowrap' }}>
                        <span style={{ fontWeight: 600 }}>Policy <span style={{ color: 'var(--color-danger)' }}>*</span>:</span>
                        <select
                          className="input"
                          required
                          value={sel.result_policy ?? ''}
                          onChange={(e) => updateModule(m.id, { result_policy: e.target.value })}
                          style={{ padding: '4px 8px', fontSize: '12px', width: 'auto' }}
                        >
                          <option value="">Select policy...</option>
                          <option value="last">Use last result</option>
                          <option value="best">Use best result</option>
                        </select>
                      </label>
                    )}
                  </div>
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
