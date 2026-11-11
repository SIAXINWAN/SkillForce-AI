import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import client from '../../api/client';
import { parseApiError } from '../../utils/apiError';
import { APPLICATION_STATUSES } from '../../utils/options';
import { Alert, Badge, Button, Card, Modal, PageHeader, Select, Table, Textarea } from '../../components/ui';

function summarizeTimeline(timeline) {
  if (!timeline || timeline.length === 0) return [];
  const segments = [];
  let current = { label: timeline[0].label, start: timeline[0].t, end: timeline[0].t };
  for (let i = 1; i < timeline.length; i += 1) {
    const item = timeline[i];
    if (item.label === current.label) {
      current.end = item.t;
    } else {
      segments.push({ ...current });
      current = { label: item.label, start: item.t, end: item.t };
    }
  }
  segments.push(current);
  return segments;
}

export default function ApplicantDetailsPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [status, setStatus] = useState('');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [saving, setSaving] = useState(false);
  const [proofEvidence, setProofEvidence] = useState(null);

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
      setNotice('Application updated.');
      setError('');
    } catch (err) {
      setError(parseApiError(err).message);
    } finally {
      setSaving(false);
    }
  };

  if (!data) return <><PageHeader title="Applicant Details" /><Alert>{error || 'Loading...'}</Alert></>;
  const hired = data.status === 'hired';

  return (
    <>
      <PageHeader title="Applicant Details" action={<Button onClick={() => navigate(-1)}>Back</Button>} />
      <Alert type="success">{notice}</Alert>
      <Alert>{error}</Alert>
      <Card>
        <h2>{data.student?.name}</h2>
        <p className="text-muted">{data.student?.email} · {data.student?.institution || '-'} · {data.student?.programme || '-'}</p>
        <p><strong>Cover note:</strong> {data.cover_note || 'No cover note.'}</p>

        <h3 style={{ marginTop: '24px', marginBottom: '12px' }}>Visual Skill Assessments</h3>
        <Table
          columns={[
            { key: 'module_name', header: 'Module' },
            { key: 'skillcam_score', header: 'SkillCam Score', render: (row) => <strong>{row.skillcam_score}%</strong> },
            {
              key: 'sop',
              header: 'SOP State Machine',
              render: (row) => row.sop ? (
                <Badge status={row.sop.compliant ? 'passed' : 'rejected'} />
              ) : (
                <span className="text-muted" style={{ fontSize: '12px' }}>Standard</span>
              ),
            },
            {
              key: 'ai_evaluation',
              header: 'AI Multimodal Review (Gemini)',
              render: (row) => row.ai_evaluation ? (
                <span className={`badge ${
                  row.ai_evaluation.overall_rating === '优秀' ? 'badge-green' :
                  row.ai_evaluation.overall_rating === '良好' ? 'badge-blue' :
                  row.ai_evaluation.overall_rating === '及格' ? 'badge-orange' : 'badge-red'
                }`} style={{ fontSize: '12px', fontWeight: 600 }}>
                  {row.ai_evaluation.overall_rating}
                </span>
              ) : (
                <span className="text-muted" style={{ fontSize: '12px' }}>Standard</span>
              ),
            },
            { key: 'passed', header: 'Result', render: (row) => <Badge status={row.passed ? 'passed' : 'failed'} /> },
            {
              key: 'evidence',
              header: 'Proof of Work (Captured Frame)',
              render: (row) => row.evidence_url ? (
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <img
                    src={row.evidence_url}
                    alt="Proof of Work"
                    style={{ width: 68, height: 48, objectFit: 'cover', borderRadius: 4, border: '1px solid var(--color-border)', cursor: 'pointer' }}
                    onClick={() => setProofEvidence(row)}
                  />
                  <Button size="sm" onClick={() => setProofEvidence(row)}>View Proof</Button>
                </div>
              ) : (
                <span className="text-muted" style={{ fontSize: '12px' }}>No frame captured</span>
              ),
            },
            {
              key: 'completed_at',
              header: 'Completed At',
              render: (row) => row.completed_at ? new Date(row.completed_at).toLocaleString() : '-',
            },
          ]}
          rows={data.assessment_results || []}
          emptyText="No assessment completed yet"
        />

        {hired && <Alert type="info">This application is hired and can no longer be changed.</Alert>}
        <div style={{ marginTop: 24, display: 'flex', flexDirection: 'column', gap: 16 }}>
          <Select label="Application Status" value={status} disabled={hired || saving} onChange={(event) => setStatus(event.target.value)} options={APPLICATION_STATUSES} />
          <Textarea label="Company Notes" rows={4} value={notes} disabled={hired || saving} onChange={(event) => setNotes(event.target.value)} placeholder="Add private hiring notes about this candidate..." />
          <div className="form-actions">
            <Button variant="primary" disabled={hired || saving} onClick={save}>{saving ? 'Saving...' : 'Save Notes & Status'}</Button>
          </div>
        </div>
      </Card>

      {proofEvidence && (
        <Modal
          title={`Proof of Work: ${proofEvidence.module_name}`}
          confirmText="Close"
          onClose={() => setProofEvidence(null)}
          onConfirm={() => setProofEvidence(null)}
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div style={{ position: 'relative', borderRadius: 8, overflow: 'hidden', background: '#000' }}>
              <img
                src={proofEvidence.evidence_url}
                alt="SkillCam Captured Frame"
                style={{ width: '100%', maxHeight: 420, objectFit: 'contain', display: 'block' }}
              />
              <div style={{ position: 'absolute', bottom: 8, left: 8, background: 'rgba(0,0,0,0.7)', color: '#fff', padding: '4px 10px', borderRadius: 4, fontSize: '12px' }}>
                Verified SkillCam Frame · Score: {proofEvidence.skillcam_score}% · {proofEvidence.passed ? 'PASSED ✓' : 'FAILED ✗'}
              </div>
            </div>

            {proofEvidence.sop && (
              <div style={{
                padding: '10px 14px',
                borderRadius: 6,
                background: proofEvidence.sop.compliant ? '#f0fdf4' : '#fef2f2',
                border: `1px solid ${proofEvidence.sop.compliant ? '#86efac' : '#fca5a5'}`,
              }}>
                <div style={{ fontWeight: 600, color: proofEvidence.sop.compliant ? '#166534' : '#991b1b', display: 'flex', alignItems: 'center', gap: 6 }}>
                  <span>{proofEvidence.sop.compliant ? '✓ SOP State Machine Compliant' : '⚠ SOP Sequence Violation Detected'}</span>
                </div>
                {proofEvidence.sop.violations && proofEvidence.sop.violations.length > 0 && (
                  <div style={{ marginTop: 6, fontSize: '12px', color: '#b91c1c' }}>
                    {proofEvidence.sop.violations.map((msg, i) => (
                      <div key={i}>• {msg}</div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {proofEvidence.ai_evaluation && (
              <div style={{
                padding: '14px 16px',
                borderRadius: 8,
                background: '#f8fafc',
                border: '1px solid var(--color-border)',
                display: 'flex',
                flexDirection: 'column',
                gap: 12,
              }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <span style={{ fontSize: '15px', fontWeight: 700, color: '#0f172a' }}>
                      🤖 AI Multimodal Evaluation Report
                    </span>
                    <span className="badge badge-purple" style={{ fontSize: '11px' }}>
                      {proofEvidence.ai_evaluation.provider === 'gemini'
                        ? (proofEvidence.ai_evaluation.model || 'Google Gemini Multimodal AI')
                        : 'TVET VLM Engine'}
                    </span>
                  </div>
                  <span
                    className={`badge ${
                      ['Excellent', '优秀'].includes(proofEvidence.ai_evaluation.overall_rating) ? 'badge-green' :
                      ['Good', '良好'].includes(proofEvidence.ai_evaluation.overall_rating) ? 'badge-blue' :
                      ['Pass', '及格'].includes(proofEvidence.ai_evaluation.overall_rating) ? 'badge-orange' : 'badge-red'
                    }`}
                    style={{ fontSize: '13px', padding: '3px 10px', fontWeight: 700 }}
                  >
                    Compliance Rating: {proofEvidence.ai_evaluation.overall_rating}
                  </span>
                </div>

                <div style={{ fontSize: '13px', color: '#1e293b', fontStyle: 'italic', background: '#fff', padding: '10px 14px', borderRadius: 6, border: '1px solid #e2e8f0' }}>
                  "{proofEvidence.ai_evaluation.summary}"
                </div>

                {proofEvidence.ai_evaluation.keyframe_urls && proofEvidence.ai_evaluation.keyframe_urls.length > 0 && (
                  <div>
                    <strong style={{ fontSize: '12px', color: '#475569' }}>Keyframe Snapshots Across Timeline:</strong>
                    <div style={{ display: 'flex', gap: 10, marginTop: 6, overflowX: 'auto', paddingBottom: 4 }}>
                      {proofEvidence.ai_evaluation.keyframe_urls.map((kf, i) => (
                        <div key={i} style={{ flexShrink: 0, textAlign: 'center' }}>
                          <img
                            src={kf.url}
                            alt={kf.stage}
                            style={{ width: 120, height: 80, objectFit: 'cover', borderRadius: 6, border: '1px solid var(--color-border)', display: 'block' }}
                          />
                          <span style={{ fontSize: '11px', color: 'var(--color-text-muted)', display: 'block', marginTop: 2 }}>
                            {kf.stage} {kf.time != null ? `(${kf.time}s)` : ''}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {proofEvidence.ai_evaluation.key_observations && proofEvidence.ai_evaluation.key_observations.length > 0 && (
                  <div>
                    <strong style={{ fontSize: '12px', color: '#475569' }}>Phase-by-Phase Observations:</strong>
                    <ul style={{ margin: '4px 0 0', paddingLeft: 18, fontSize: '12px', color: '#334155' }}>
                      {proofEvidence.ai_evaluation.key_observations.map((obs, i) => (
                        <li key={i} style={{ marginBottom: 4 }}>{obs}</li>
                      ))}
                    </ul>
                  </div>
                )}

                {proofEvidence.ai_evaluation.safety_risks && proofEvidence.ai_evaluation.safety_risks.length > 0 && (
                  <div style={{ padding: '8px 12px', background: '#fff1f2', borderRadius: 6, border: '1px solid #fecdd3' }}>
                    <strong style={{ fontSize: '12px', color: '#9f1239' }}>⚠ Identified Safety Risks & Hazards:</strong>
                    <ul style={{ margin: '4px 0 0', paddingLeft: 18, fontSize: '12px', color: '#be123c' }}>
                      {proofEvidence.ai_evaluation.safety_risks.map((risk, i) => (
                        <li key={i}>{risk}</li>
                      ))}
                    </ul>
                  </div>
                )}

                {proofEvidence.ai_evaluation.suggestions && proofEvidence.ai_evaluation.suggestions.length > 0 && (
                  <div>
                    <strong style={{ fontSize: '12px', color: '#475569' }}>TVET Practical Recommendations:</strong>
                    <ul style={{ margin: '4px 0 0', paddingLeft: 18, fontSize: '12px', color: '#334155' }}>
                      {proofEvidence.ai_evaluation.suggestions.map((sug, i) => (
                        <li key={i}>{sug}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )}

            {proofEvidence.timeline && proofEvidence.timeline.length > 0 && (
              <div style={{ marginTop: 4 }}>
                <strong>Detected Action Sequence (SOP Timeline):</strong>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 6 }}>
                  {summarizeTimeline(proofEvidence.timeline).map((seg, i) => (
                    <span key={i} className="badge" style={{ background: '#f1f5f9', color: '#0f172a', padding: '4px 8px' }}>
                      {seg.start}s - {seg.end}s: <strong>{seg.label}</strong>
                    </span>
                  ))}
                </div>
              </div>
            )}
            <div style={{ fontSize: '13px', color: 'var(--color-text-muted)' }}>
              Captured during the live assessment session to prove authentic physical demonstration without fraud.
            </div>
          </div>
        </Modal>
      )}
    </>
  );
}
