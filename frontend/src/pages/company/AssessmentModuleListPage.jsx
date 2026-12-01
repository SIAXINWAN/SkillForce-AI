import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import client from '../../api/client';
import { parseApiError } from '../../utils/apiError';
import { formatDateTime } from '../../utils/format';
import {
  Alert, Badge, Button, Card, Modal, PageHeader, Table,
} from '../../components/ui';

export default function CompanyAssessmentModuleListPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { data: items = [], isLoading: loading, error: queryError, refetch: loadModules } = useQuery({
    queryKey: ['company-owned-assessment-modules'],
    queryFn: async () => (await client.get('/company/owned-assessment-modules')).data.data || [],
    staleTime: 3 * 60 * 1000,
  });
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [toDelete, setToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [detailModule, setDetailModule] = useState(null);

  const confirmDelete = async () => {
    if (!toDelete) return;
    setDeleting(true);
    try {
      await client.delete(`/company/owned-assessment-modules/${toDelete.id}`);
      setNotice('Assessment module deleted.');
      setError('');
      await queryClient.invalidateQueries({ queryKey: ['company-owned-assessment-modules'] });
    } catch (err) {
      setNotice('');
      setError(parseApiError(err).message);
    } finally {
      setToDelete(null);
      setDeleting(false);
    }
  };

  const columns = [
    {
      key: 'name',
      header: 'Module Name',
      sortType: 'string',
      render: (r) => (
        <span style={{ fontWeight: 600, color: 'var(--color-primary)' }}>
          {r.name}
        </span>
      ),
    },
    {
      key: 'ai_model',
      header: 'AI Engine / Model',
      sortType: 'string', sortValue: (r) => r.ai_model?.name ?? (r.evaluation_engine === 'video_vlm' ? 'Zero-Training Video AI' : ''),
      render: (r) => (
        r.evaluation_engine === 'video_vlm' ? (
          <Badge status="info">🎬 Zero-Training Video AI</Badge>
        ) : (
          <div>
            <div>{r.ai_model?.name ?? '-'}</div>
            {r.ai_model?.target_label && (
              <span style={{ fontSize: '11px', color: 'var(--color-text-muted)' }}>
                Target: <code>{r.ai_model.target_label}</code>
              </span>
            )}
          </div>
        )
      ),
    },
    {
      key: 'duration_seconds',
      header: 'Duration',
      sortType: 'number',
      render: (r) => `${r.duration_seconds}s`,
    },
    {
      key: 'pass_threshold',
      header: 'Pass Score',
      sortType: 'number',
      render: (r) => `${r.pass_threshold}%`,
    },
    {
      key: 'sop_sequence',
      header: 'SOP Steps',
      render: (r) => r.sop_sequence && r.sop_sequence.length > 0 ? (
        <span className="badge badge-blue" style={{ fontSize: '11px' }}>
          {r.sop_sequence.length} Steps
        </span>
      ) : (
        <span className="text-muted" style={{ fontSize: '12px' }}>Single State</span>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      sortType: 'string',
      render: (r) => <Badge status={r.status} />,
    },
    {
      key: 'actions',
      header: 'Actions',
      render: (r) => (
        <div style={{ display: 'flex', gap: 8 }} onClick={(e) => e.stopPropagation()}>
          <Button size="sm" onClick={() => navigate(`/company/assessment-modules/${r.id}/edit`)}>
            Edit
          </Button>
          <Button size="sm" variant="danger" onClick={() => setToDelete(r)}>
            Delete
          </Button>
        </div>
      ),
    },
  ];

  return (
    <>
      <PageHeader
        title="My Assessment Modules"
        action={
          <Button variant="primary" onClick={() => navigate('/company/assessment-modules/new')}>
            + Create Assessment Module
          </Button>
        }
      />

      <Alert type="success">{notice}</Alert>
      <Alert>{error || (queryError ? parseApiError(queryError).message : '')}</Alert>

      <Card>
        <div style={{ marginBottom: 16 }}>
          <p className="text-muted" style={{ margin: 0 }}>
            These visual assessment modules are created and owned by your company. Attach them to job vacancies to evaluate candidate practical skills using SkillCam.
          </p>
        </div>

        {loading ? (
          <div className="empty-state">Loading your assessment modules...</div>
        ) : (
          <Table
            columns={columns}
            rows={items}
            paginate
            emptyText="No assessment modules created yet. Click '+ Create Assessment Module' to build one with your AI models!"
            onRowClick={(row) => setDetailModule(row)}
          />
        )}
      </Card>

      {detailModule && (
        <Modal
          title={`Assessment Module: ${detailModule.name}`}
          confirmText="Close"
          onClose={() => setDetailModule(null)}
          onConfirm={() => setDetailModule(null)}
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12, fontSize: '13px' }}>
            <div>
              <strong>Module Name:</strong> {detailModule.name}
            </div>
            <div>
              <strong>Bound AI Model:</strong> {detailModule.ai_model?.name ?? '-'}
            </div>
            <div>
              <strong>Target Label:</strong> <Badge status="info">{detailModule.ai_model?.target_label ?? '-'}</Badge>
            </div>
            <div>
              <strong>Status:</strong> <Badge status={detailModule.status} />
            </div>
            <div>
              <strong>Duration:</strong> {detailModule.duration_seconds} seconds
            </div>
            <div>
              <strong>Pass Threshold:</strong> {detailModule.pass_threshold}%
            </div>
            <div>
              <strong>Attempt & Retake Policy:</strong>{' '}
              {detailModule.attempt_limit === 'many' ? `Multiple Attempts (${detailModule.result_policy || 'highest'} score)` : 'Single Attempt'}
            </div>
            {detailModule.sop_sequence && detailModule.sop_sequence.length > 0 && (
              <div>
                <strong>SOP State Machine Sequence:</strong>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 6 }}>
                  {detailModule.sop_sequence.map((step, idx) => (
                    <span key={idx} className="badge badge-blue" style={{ fontSize: '12px' }}>
                      Step {idx + 1}: {step}
                    </span>
                  ))}
                </div>
              </div>
            )}
            <div>
              <strong>Candidate Instruction:</strong>
              <div style={{ margin: '6px 0', padding: '8px 12px', background: '#f8fafc', borderRadius: 6, border: '1px solid var(--color-border)', color: '#334155' }}>
                {detailModule.instruction || 'No instructions provided.'}
              </div>
            </div>
            <div>
              <strong>Description / Notes:</strong>
              <p style={{ margin: '4px 0 0', color: 'var(--color-text-muted)' }}>
                {detailModule.description || 'No internal description.'}
              </p>
            </div>
            {detailModule.created_at && (
              <div>
                <strong>Created At:</strong> {formatDateTime(detailModule.created_at)}
              </div>
            )}
          </div>
        </Modal>
      )}

      {toDelete && (
        <Modal
          title="Delete Assessment Module"
          confirmText="Delete"
          confirmVariant="danger"
          busy={deleting}
          onClose={() => setToDelete(null)}
          onConfirm={confirmDelete}
        >
          Are you sure you want to delete "{toDelete.name}"? If it is already bound to active job vacancies, deactivating it is recommended instead.
        </Modal>
      )}
    </>
  );
}
