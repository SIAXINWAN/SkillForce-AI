import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import client from '../../api/client';
import { parseApiError } from '../../utils/apiError';
import { APPLICATION_STATUSES } from '../../utils/options';
import { ResumeFileActions } from '../../components/resume';
import { Alert, Badge, Button, Card, PageHeader, Select, Table, Textarea } from '../../components/ui';

export default function ApplicantDetailsPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [status, setStatus] = useState('');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    client.get(`/company/applications/${id}`)
      .then((res) => {
        setData(res.data.data);
        setStatus(res.data.data.status);
        setNotes(res.data.data.company_notes || '');
      })
      .catch((err) => setError(parseApiError(err).message));
  }, [id]);

  const save = async () => {
    setSaving(true);
    try {
      const res = await client.patch(`/company/applications/${id}/status`, { status, company_notes: notes });
      setData(res.data.data);
      setNotice('Application updated successfully.');
      setError('');
    } catch (err) {
      setError(parseApiError(err).message);
    } finally {
      setSaving(false);
    }
  };

  if (!data) return <><PageHeader title="Applicant Details" /><Alert>{error || 'Loading...'}</Alert></>;

  return (
    <>
      <PageHeader
        title="Applicant Details"
        action={
          <div style={{ display: 'flex', gap: '8px' }}>
            <Button onClick={() => navigate(`/company/applications/${id}/resume`)}>
              Full Resume Page
            </Button>
            <Button onClick={() => navigate(-1)}>Back</Button>
          </div>
        }
      />
      <Alert type="success">{notice}</Alert>
      <Alert>{error}</Alert>
      <Card>
        <h2>{data.student?.name}</h2>
        <p className="text-muted">
          {data.student?.email} · {data.student?.institution || '-'} · {data.student?.programme || '-'}
        </p>
        <p><strong>Job Applied:</strong> {data.job?.title || '-'}</p>
        <p><strong>Current Status:</strong> <Badge status={data.status} /></p>
        <p><strong>Cover note:</strong> {data.cover_note || 'No cover note.'}</p>

        {/* Candidate Resume Section with direct Open & Download */}
        <h3 style={{ marginTop: '24px', marginBottom: '8px' }}>Candidate Resume</h3>
        {data.resume ? (
          <div style={{ maxWidth: 450, marginBottom: '20px' }}>
            <ResumeFileActions
              url={`/company/applications/${id}/resume`}
              name={data.resume.name}
            />
          </div>
        ) : (
          <p className="text-muted" style={{ marginBottom: '20px' }}>
            This candidate did not upload a resume.
          </p>
        )}

        {/* Status & Review Notes update */}
        <h3 style={{ marginTop: '20px', marginBottom: '12px' }}>Review & Status</h3>
        <div style={{ display: 'grid', gridTemplateColumns: '240px 1fr', gap: '16px', alignItems: 'start' }}>
          <Select
            label="Application Status"
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            options={APPLICATION_STATUSES}
          />
          <Textarea
            label="Internal Company Notes"
            rows={3}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Private notes for your hiring team..."
          />
        </div>
        <div style={{ marginTop: '12px' }}>
          <Button variant="primary" onClick={save} disabled={saving}>
            {saving ? 'Saving...' : 'Update Application'}
          </Button>
        </div>

        {/* Assessment Results table if available */}
        {(data.assessment_results || []).length > 0 && (
          <>
            <h3 style={{ marginTop: '28px', marginBottom: '12px' }}>Visual Skill Assessments</h3>
            <Table
              columns={[
                { key: 'module_name', header: 'Module' },
                {
                  key: 'skillcam_score',
                  header: 'SkillCam Score',
                  render: (row) => <strong>{row.skillcam_score}%</strong>,
                },
                {
                  key: 'prediction_confidence',
                  header: 'Confidence',
                  render: (row) => `${row.prediction_confidence}%`,
                },
                {
                  key: 'passed',
                  header: 'Result',
                  render: (row) => <Badge status={row.passed ? 'passed' : 'failed'} />,
                },
              ]}
              rows={data.assessment_results}
              emptyText="No assessment completed yet"
            />
          </>
        )}
      </Card>
    </>
  );
}
