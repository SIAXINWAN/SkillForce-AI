import { useCallback, useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import client from '../../api/client';
import { parseApiError } from '../../utils/apiError';
import SkillCamRunner from '../../components/skillcam/SkillCamRunner';
import { Alert, Badge, Button, Card, PageHeader, Table } from '../../components/ui';

export default function AssessmentPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [active, setActive] = useState(null);

  const load = useCallback(async () => {
    try {
      const res = await client.get(`/student/applications/${id}/assessment`);
      setData(res.data.data);
      setError('');
    } catch (err) {
      setError(parseApiError(err).message);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  const handleCompleted = (payload) => {
    const r = payload.result;
    setNotice(
      `Result saved: score ${r.skillcam_score}% (${r.passed ? 'Passed' : 'Not passed'}).` +
        (payload.assessment_complete
          ? ' All required modules are completed.'
          : ' Complete all required modules to finish your assessment.')
    );
    setActive(null);
    load();
  };

  if (loading) return <div className="empty-state">Loading...</div>;

  if (!data) {
    return (
      <>
        <PageHeader title="SkillCam Assessment" />
        <Alert>{error}</Alert>
      </>
    );
  }

  const closed = ['hired', 'rejected'].includes(data.application_status);

  if (active) {
    return (
      <>
        <PageHeader
          title={`SkillCam Assessment: ${active.name}`}
          action={<Button onClick={() => setActive(null)}>Cancel & Back</Button>}
        />
        <SkillCamRunner
          key={active.id}
          applicationId={data.application_id}
          assessment={active}
          framePassConfidence={data.frame_pass_confidence}
          onCompleted={handleCompleted}
          onCancel={() => setActive(null)}
        />
      </>
    );
  }

  const hasMultipleAttempts = data.modules.some((m) => (m.attempt_limit ?? 'one') === 'many');
  const shouldNotifyRetake = data.modules.some(
    (m) => (m.attempt_limit ?? 'one') === 'many' && Boolean(m.notify_student_before_retake)
  );

  const columns = [
    {
      key: 'name',
      header: 'Module',
      render: (r) => (
        <>
          <strong>{r.name}</strong>
          {r.is_required && <span className="text-muted"> (Required)</span>}
        </>
      ),
    },
    { key: 'instruction', header: 'Task' },
    { key: 'duration_seconds', header: 'Duration', render: (r) => `${r.duration_seconds}s` },
    { key: 'pass_threshold', header: 'Pass Score', render: (r) => `${r.pass_threshold}%` },
    {
      key: 'result',
      header: 'Result',
      render: (r) =>
        r.result ? (
          <>
            <Badge status={r.result.passed ? 'passed' : 'failed'} /> {r.result.skillcam_score}%
          </>
        ) : (
          <Badge status="not_done" />
        ),
    },
    {
      key: 'actions',
      header: 'Actions',
      render: (r) => {
        const singleAttempt = (r.attempt_limit ?? 'one') === 'one';
        const disabled = closed || (singleAttempt && Boolean(r.result));

        return (
          <Button size="sm" variant="primary" disabled={disabled} onClick={() => setActive(r)}>
            {singleAttempt && r.result ? 'Completed' : r.result ? 'Retake' : 'Start'}
          </Button>
        );
      },
    },
  ];

  const retakeNote = hasMultipleAttempts
    ? shouldNotifyRetake
      ? 'You may retake a module. The company configured this assessment to use the ' +
        (data.modules.some((m) => (m.attempt_limit ?? 'one') === 'many' && (m.result_policy ?? 'last') === 'best')
          ? 'best result'
          : 'last result') +
        ' when multiple attempts are submitted.'
      : 'This assessment allows multiple attempts. The company decided the final result using the configured policy.'
    : 'This assessment allows one attempt only. Once you submit a result, it cannot be retaken.';

  return (
    <>
      <PageHeader title="SkillCam Assessment" action={<Button onClick={() => navigate(-1)}>Back</Button>} />
      <Alert type="success">{notice}</Alert>
      <Alert>{error}</Alert>
      {closed && <Alert>The assessment is closed because this application is {data.application_status}.</Alert>}

      <Card title="Before you start">
        <ul style={{ margin: 0, paddingLeft: 20 }}>
          <li>Allow camera access when your browser asks.</li>
          <li>Use a well-lit place and keep the camera steady.</li>
          <li>Stay inside the frame and perform the task for the whole recording time.</li>
          <li>{retakeNote}</li>
        </ul>
        <p style={{ marginBottom: 0 }}>
          Assessment status:{' '}
          <Badge status={data.assessment_complete ? 'completed' : 'pending'} />
        </p>
      </Card>

      <div style={{ height: 16 }} />

      <Card>
        <Table columns={columns} rows={data.modules} emptyText="This job has no SkillCam assessment." />
      </Card>
    </>
  );
}