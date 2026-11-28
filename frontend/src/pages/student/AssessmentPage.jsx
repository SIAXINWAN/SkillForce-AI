import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import client from '../../api/client';
import { parseApiError } from '../../utils/apiError';
import SkillCamRunner from '../../components/skillcam/SkillCamRunner';
import SkillCamVideoRunner from '../../components/skillcam/SkillCamVideoRunner';
import { Alert, Badge, Button, Card, Modal, PageHeader, Table } from '../../components/ui';

export default function AssessmentPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [notice, setNotice] = useState('');
  const [active, setActive] = useState(null);
  const [confirmModule, setConfirmModule] = useState(null);

  const {
    data,
    isLoading: loading,
    error: queryError,
    refetch: load,
  } = useQuery({
    queryKey: ['student-application-assessment', id],
    queryFn: async () => {
      const res = await client.get(`/student/applications/${id}/assessment`);
      return res.data.data;
    },
    refetchInterval: (query) => {
      const modules = query.state.data?.modules;
      const hasProcessing = modules?.some(
        (m) => m.result?.vlm_status === 'processing' || m.result?.raw_result?.vlm_status === 'processing'
      );
      return hasProcessing ? 2500 : false;
    },
  });

  const error = queryError ? parseApiError(queryError).message : '';

  const handleCompleted = (payload) => {
    const r = payload.result;
    const isVlmProcessing =
      r?.vlm_status === 'processing' ||
      r?.raw_result?.vlm_status === 'processing' ||
      r?.evaluation_engine === 'video_vlm' ||
      r?.raw_result?.engine === 'video_vlm';

    if (isVlmProcessing) {
      setNotice(
        'Video demonstration uploaded! Gemini Video AI is analyzing your recording — your score will appear automatically in a few seconds.' +
          (payload.assessment_complete
            ? ' All required modules are submitted.'
            : ' Complete all required modules to finish your assessment.')
      );
    } else {
      setNotice(
        `Assessment submitted! Initial physical demonstration score: ${r.skillcam_score}% (${r.passed ? 'Passed' : 'Not passed'}).` +
          (payload.assessment_complete
            ? ' All required modules are completed.'
            : ' Complete all required modules to finish your assessment.')
      );
    }
    setActive(null);
    load();
  };

  if (loading) return <div className="empty-state">Loading...</div>;

  if (!data) {
    return (
      <>
        <PageHeader
          title="SkillCam Assessment"
          breadcrumbs={[{ label: 'My Applications', to: '/student/applications' }, { label: 'SkillCam Assessment' }]}
        />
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
        {active.evaluation_engine === 'video_vlm' ? (
          <SkillCamVideoRunner
            key={active.id}
            applicationId={data.application_id}
            assessment={active}
            onCompleted={handleCompleted}
            onCancel={() => setActive(null)}
          />
        ) : (
          <SkillCamRunner
            key={active.id}
            applicationId={data.application_id}
            assessment={active}
            framePassConfidence={data.frame_pass_confidence}
            onCompleted={handleCompleted}
            onCancel={() => setActive(null)}
          />
        )}
      </>
    );
  }

  const columns = [
    {
      key: 'name',
      header: 'Module',
      render: (r) => (
        <div>
          <div>
            <strong>{r.name}</strong>
            {r.is_required && <span className="text-muted"> (Required)</span>}
          </div>
          <span
            style={{
              display: 'inline-block',
              marginTop: 3,
              fontSize: '11px',
              fontWeight: 600,
              padding: '1px 7px',
              borderRadius: 999,
              background: r.evaluation_engine === 'video_vlm' ? '#f5f3ff' : '#eff6ff',
              color: r.evaluation_engine === 'video_vlm' ? '#6d28d9' : '#1d4ed8',
            }}
          >
            {r.evaluation_engine === 'video_vlm' ? '🎬 Video AI (Record / Upload)' : '⚡ Live Vision Meter'}
          </span>
        </div>
      ),
    },
    { key: 'instruction', header: 'Task' },
    { key: 'duration_seconds', header: 'Max Duration', render: (r) => `${r.duration_seconds}s` },
    { key: 'pass_threshold', header: 'Pass Benchmark', render: (r) => `${r.pass_threshold}%` },
    {
      key: 'attempt_policy',
      header: 'Attempt Rule',
      render: (r) => {
        const isSingle = (r.attempt_limit ?? 'one') === 'one';
        const isBest = r.result_policy === 'best';
        return (
          <span
            style={{
              fontSize: '11.5px',
              padding: '3px 8px',
              borderRadius: 4,
              whiteSpace: 'nowrap',
              display: 'inline-block',
              background: isSingle ? '#f1f5f9' : isBest ? '#dcfce7' : '#fef3c7',
              color: isSingle ? '#475569' : isBest ? '#15803d' : '#b45309',
              fontWeight: 700,
              border: `1px solid ${isSingle ? '#cbd5e1' : isBest ? '#86efac' : '#fde68a'}`,
            }}
          >
            {isSingle ? '1 Attempt Only' : isBest ? '🏆 Retakes (Best Score)' : '⚠️ Retakes (Last Score)'}
          </span>
        );
      },
    },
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
          <Button
            size="sm"
            variant={disabled ? 'default' : 'primary'}
            disabled={disabled}
            onClick={() => setConfirmModule(r)}
          >
            {closed && !r.result ? 'Closed' : singleAttempt && r.result ? 'Completed' : r.result ? 'Retake' : 'Start'}
          </Button>
        );
      },
    },
  ];

  return (
    <>
      <PageHeader
        title="SkillCam Assessment"
        breadcrumbs={[
          { label: 'My Applications', to: '/student/applications' },
          { label: 'Application Details', to: `/student/applications/${data.application_id}` },
          { label: 'SkillCam Assessment' },
        ]}
      />
      <Alert type="success">{notice}</Alert>
      <Alert>{error}</Alert>
      {closed && <Alert>The assessment is closed because this application is {data.application_status}.</Alert>}

      <Card title="Before you start">
        <ul style={{ margin: 0, paddingLeft: 20 }}>
          <li>Allow camera access when your browser asks.</li>
          <li>Use a well-lit place and keep the camera steady.</li>
          <li>Stay inside the frame and complete the practical skill. (You can submit early once finished).</li>
          <li>Check each module&apos;s attempt rule and passing score below before starting.</li>
        </ul>
        <p style={{ marginTop: 10, marginBottom: 0 }}>
          Assessment status:{' '}
          <Badge status={data.assessment_complete ? 'completed' : 'pending'} />
        </p>
      </Card>

      <div style={{ height: 16 }} />

      <Card>
        <Table columns={columns} rows={data.modules} emptyText="This job has no SkillCam assessment." />
      </Card>

      {/* Confirmation & Instruction Dialog before starting */}
      {confirmModule && (
        <Modal
          title={`Ready to start: ${confirmModule.name}`}
          onClose={() => setConfirmModule(null)}
          onConfirm={() => {
            const m = confirmModule;
            setConfirmModule(null);
            setActive(m);
          }}
          confirmText="▶ I'm Ready — Open Camera"
          confirmVariant="primary"
          actions={
            <>
              <Button onClick={() => setConfirmModule(null)}>Cancel</Button>
              <Button
                variant="primary"
                onClick={() => {
                  const m = confirmModule;
                  setConfirmModule(null);
                  setActive(m);
                }}
              >
                ▶ I&apos;m Ready — Open Camera
              </Button>
            </>
          }
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div style={{ padding: '12px 16px', background: '#f8fafc', borderRadius: 8, border: '1px solid #e2e8f0' }}>
              <div style={{ fontSize: '12px', fontWeight: 600, color: '#64748b' }}>TASK INSTRUCTION:</div>
              <div style={{ fontSize: '14px', fontWeight: 600, color: '#0f172a', marginTop: 4 }}>
                {confirmModule.instruction}
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))', gap: 10 }}>
              <div style={{ padding: '10px', background: '#f1f5f9', borderRadius: 6 }}>
                <div style={{ fontSize: '11px', color: '#64748b' }}>Time Limit</div>
                <div style={{ fontSize: '15px', fontWeight: 700, color: '#0f172a' }}>{confirmModule.duration_seconds}s</div>
                <div style={{ fontSize: '10.5px', color: '#64748b' }}>Early finish allowed</div>
              </div>
              <div style={{ padding: '10px', background: '#f1f5f9', borderRadius: 6 }}>
                <div style={{ fontSize: '11px', color: '#64748b' }}>Pass Benchmark</div>
                <div style={{ fontSize: '15px', fontWeight: 700, color: '#16a34a' }}>{confirmModule.pass_threshold}%</div>
                <div style={{ fontSize: '10.5px', color: '#64748b' }}>Of target frames</div>
              </div>
            </div>

            {/* Prominently Highlighted Score & Attempt Policy */}
            <div
              style={{
                padding: '12px 16px',
                borderRadius: 8,
                background: (confirmModule.attempt_limit ?? 'one') === 'one'
                  ? '#f8fafc'
                  : confirmModule.result_policy === 'best'
                  ? '#f0fdf4'
                  : '#fffbeb',
                border: `1.5px solid ${(confirmModule.attempt_limit ?? 'one') === 'one'
                  ? '#cbd5e1'
                  : confirmModule.result_policy === 'best'
                  ? '#86efac'
                  : '#fde68a'}`,
              }}
            >
              <div style={{ fontSize: '11px', fontWeight: 700, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                Attempt & Score Policy (Important):
              </div>
              {(confirmModule.attempt_limit ?? 'one') === 'one' ? (
                <div style={{ marginTop: 6 }}>
                  <span
                    style={{
                      display: 'inline-block',
                      padding: '4px 10px',
                      borderRadius: 4,
                      background: '#e2e8f0',
                      color: '#334155',
                      fontWeight: 800,
                      fontSize: '13px',
                    }}
                  >
                    🔒 1 Single Attempt Only
                  </span>
                  <div style={{ fontSize: '12px', color: '#64748b', marginTop: 4 }}>
                    Once submitted, your result cannot be retaken. Make sure you are fully ready.
                  </div>
                </div>
              ) : confirmModule.result_policy === 'best' ? (
                <div style={{ marginTop: 6 }}>
                  <span
                    style={{
                      display: 'inline-block',
                      padding: '4px 12px',
                      borderRadius: 4,
                      background: '#16a34a',
                      color: '#ffffff',
                      fontWeight: 800,
                      fontSize: '13.5px',
                      boxShadow: '0 2px 4px rgba(22, 163, 74, 0.25)',
                    }}
                  >
                    🏆 Retakes Keep Best Score
                  </span>
                  <div style={{ fontSize: '12px', color: '#15803d', marginTop: 4, fontWeight: 600 }}>
                    You can practice and retake freely. The system will ALWAYS keep your highest passing score!
                  </div>
                </div>
              ) : (
                <div style={{ marginTop: 6 }}>
                  <span
                    style={{
                      display: 'inline-block',
                      padding: '4px 12px',
                      borderRadius: 4,
                      background: '#d97706',
                      color: '#ffffff',
                      fontWeight: 800,
                      fontSize: '13.5px',
                      boxShadow: '0 2px 4px rgba(217, 119, 6, 0.25)',
                    }}
                  >
                    ⚠️ Retakes Use Last Attempt Score
                  </span>
                  <div style={{ fontSize: '12px', color: '#b45309', marginTop: 4, fontWeight: 600 }}>
                    Notice: Each new attempt will overwrite your previous score with your newest result.
                  </div>
                </div>
              )}
            </div>

            <div style={{ fontSize: '12.5px', color: '#475569', lineHeight: 1.5 }}>
              💡 Once you click <strong>&quot;Open Camera&quot;</strong>, the camera will initialize and display a 3-second countdown before recording. Ensure good lighting and stand clearly within the camera frame.
            </div>
          </div>
        </Modal>
      )}
    </>
  );
}