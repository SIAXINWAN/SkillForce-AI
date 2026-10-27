import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import client from '../../api/client';
import { parseApiError } from '../../utils/apiError';
import { APPLICATION_STATUSES } from '../../utils/options';
import { Alert, Badge, Button, Card, PageHeader, Select, Table, Textarea } from '../../components/ui';

export default function ApplicantDetailsPage() {
  const { id } = useParams(); const navigate = useNavigate();
  const [data, setData] = useState(null); const [status, setStatus] = useState(''); const [notes, setNotes] = useState('');
  const [error, setError] = useState(''); const [notice, setNotice] = useState(''); const [saving, setSaving] = useState(false);
  useEffect(() => { client.get(`/company/applications/${id}`).then((res) => { setData(res.data.data); setStatus(res.data.data.status); setNotes(res.data.data.company_notes || ''); }).catch((err) => setError(parseApiError(err).message)); }, [id]);
  const save = async () => { setSaving(true); try { const res = await client.patch(`/company/applications/${id}/status`, { status, company_notes: notes }); setData(res.data.data); setNotice('Application updated.'); setError(''); } catch (err) { setError(parseApiError(err).message); } finally { setSaving(false); } };
  if (!data) return <><PageHeader title="Applicant Details" /><Alert>{error || 'Loading...'}</Alert></>;
  const hired = data.status === 'hired';
  return (
    <>
      <PageHeader title="Applicant Details" action={<Button onClick={() => navigate(-1)}>Back</Button>} />
      <Alert type="success">{notice}</Alert><Alert>{error}</Alert>
      <Card>
        <h2>{data.student?.name}</h2><p>{data.student?.email} · {data.student?.institution || '-'} · {data.student?.programme || '-'}</p>
        <p>Cover note: {data.cover_note || 'No cover note.'}</p>
        <Table columns={[{ key: 'module_name', header: 'Module' }, { key: 'skillcam_score', header: 'SkillCam score', render: (row) => `${row.skillcam_score}%` }, { key: 'passed', header: 'Result', render: (row) => <Badge status={row.passed ? 'passed' : 'failed'} /> }]} rows={data.assessment_results || []} emptyText="No assessment completed yet" />
        {hired && <Alert type="info">This application is hired and can no longer be changed.</Alert>}
        <Select label="Status" value={status} disabled={hired || saving} onChange={(event) => setStatus(event.target.value)} options={APPLICATION_STATUSES} />
        <Textarea label="Company notes" rows={4} value={notes} disabled={hired || saving} onChange={(event) => setNotes(event.target.value)} />
        <div className="form-actions"><Button variant="primary" disabled={hired || saving} onClick={save}>{saving ? 'Saving...' : 'Save'}</Button></div>
      </Card>
    </>
  );
}
