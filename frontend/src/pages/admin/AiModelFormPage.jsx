import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import client from '../../api/client';
import { parseApiError } from '../../utils/apiError';
import { ACTIVE_STATUSES } from '../../utils/options';
import { Alert, Button, Card, Input, PageHeader, Select, Textarea } from '../../components/ui';

const EMPTY_FORM = { name: '', description: '', target_label: '', status: 'active' };
const EMPTY_FILES = { model_json: null, metadata_json: null, weights_bin: null };

// Read the "labels" array of a Teachable Machine metadata.json (from a File or a URL)
async function readLabels(source) {
  try {
    const text = typeof source === 'string'
      ? await fetch(source).then((r) => r.text())
      : await source.text();
    const meta = JSON.parse(text);
    return Array.isArray(meta.labels) ? meta.labels : [];
  } catch {
    return [];
  }
}

export default function AiModelFormPage() {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const navigate = useNavigate();

  const [form, setForm] = useState(EMPTY_FORM);
  const [files, setFiles] = useState(EMPTY_FILES);
  const [labels, setLabels] = useState([]);
  const [filesUploaded, setFilesUploaded] = useState(true);
  const [loading, setLoading] = useState(isEdit);
  const [loadError, setLoadError] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState({ message: '', errors: {} });

  useEffect(() => {
    if (!isEdit) return undefined;
    let cancelled = false;

    client
      .get(`/admin/ai-models/${id}`)
      .then(async (res) => {
        const m = res.data.data;
        if (cancelled) return;
        setForm({
          name: m.name,
          description: m.description || '',
          target_label: m.target_label,
          status: m.status,
        });
        setFilesUploaded(m.files_uploaded);

        if (m.files_uploaded) {
          const found = await readLabels(m.files.metadata_url);
          if (!cancelled) setLabels(found);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(parseApiError(err));
          setLoadError(true);
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [id, isEdit]);

  const onChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const onFileChange = async (e) => {
    const { name } = e.target;
    const file = e.target.files[0] || null;
    setFiles((f) => ({ ...f, [name]: file }));

    if (name === 'metadata_json' && file) {
      const found = await readLabels(file);
      setLabels(found);
      // Keep the target label valid for the newly selected metadata
      setForm((f) => (found.length && !found.includes(f.target_label)
        ? { ...f, target_label: found[0] }
        : f));
    }
  };

  const onSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError({ message: '', errors: {} });

    // Files are sent as multipart/form-data (do not set Content-Type manually)
    const body = new FormData();
    body.append('name', form.name);
    body.append('description', form.description);
    body.append('target_label', form.target_label);
    body.append('status', form.status);
    Object.entries(files).forEach(([key, file]) => {
      if (file) body.append(key, file);
    });

    try {
      // Multipart updates must use POST
      if (isEdit) await client.post(`/admin/ai-models/${id}`, body);
      else await client.post('/admin/ai-models', body);
      navigate('/admin/ai-models');
    } catch (err) {
      setError(parseApiError(err));
      setSaving(false);
    }
  };

  const fieldError = (name) => error.errors[name]?.[0];

  if (loading) return <div className="empty-state">Loading...</div>;

  if (loadError) {
    return (
      <>
        <PageHeader
          title="Edit AI Model"
          breadcrumbs={[{ label: 'AI Models', to: '/admin/ai-models' }, { label: 'Edit AI Model' }]}
        />
        <Alert>{error.message}</Alert>
      </>
    );
  }

  return (
    <>
      <PageHeader
        title={isEdit ? 'Edit AI Model' : 'New AI Model'}
        breadcrumbs={[
          { label: 'AI Models', to: '/admin/ai-models' },
          { label: isEdit ? (form.name || 'Edit AI Model') : 'New AI Model' },
        ]}
      />
      <Alert>{error.message}</Alert>

      <Card>
        <form onSubmit={onSubmit}>
          <div className="form-grid">
            <Input label="Name" name="name" required value={form.name}
              onChange={onChange} error={fieldError('name')} />
            <Select label="Status" name="status" required value={form.status}
              onChange={onChange} options={ACTIVE_STATUSES} error={fieldError('status')} />

            {labels.length > 0 ? (
              <Select label="Target label" name="target_label" required value={form.target_label}
                onChange={onChange} error={fieldError('target_label')}
                options={labels.map((l) => ({ value: l, label: l }))} />
            ) : (
              <Input label="Target label" name="target_label" required value={form.target_label}
                onChange={onChange} error={fieldError('target_label')} />
            )}
          </div>

          <Textarea label="Description" name="description" rows={3} value={form.description}
            onChange={onChange} error={fieldError('description')} />

          <h2 style={{ margin: '16px 0 4px' }}>Model files</h2>
          <p className="text-muted">
            In Teachable Machine choose Export Model → TensorFlow.js → Download, then upload the three files
            from the zip. The target label is the class the student must perform (it is read from metadata.json).
          </p>
          {isEdit && filesUploaded && (
            <p className="text-muted">Leave the files empty to keep the current ones.</p>
          )}
          {isEdit && !filesUploaded && (
            <p style={{ color: 'var(--color-warning)' }}>
              This model has no real files yet. Upload all three files together.
            </p>
          )}

          <div className="form-grid">
            <Input label="model.json" name="model_json" type="file" accept=".json"
              required={!isEdit} onChange={onFileChange} error={fieldError('model_json')} />
            <Input label="metadata.json" name="metadata_json" type="file" accept=".json"
              required={!isEdit} onChange={onFileChange} error={fieldError('metadata_json')} />
            <Input label="weights.bin" name="weights_bin" type="file" accept=".bin"
              required={!isEdit} onChange={onFileChange} error={fieldError('weights_bin')} />
          </div>

          <div className="form-actions">
            <Button onClick={() => navigate('/admin/ai-models')} disabled={saving}>Cancel</Button>
            <Button type="submit" variant="primary" disabled={saving}>
              {saving ? 'Uploading...' : 'Save'}
            </Button>
          </div>
        </form>
      </Card>
    </>
  );
}