import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import client from '../../api/client';
import { parseApiError } from '../../utils/apiError';
import { formatDateTime } from '../../utils/format';
import {
  Alert, Badge, Button, Card, Modal, PageHeader, Table,
} from '../../components/ui';

export default function CompanyAiModelListPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { data: items = [], isLoading: loading, error: queryError, refetch: loadModels } = useQuery({
    queryKey: ['company-ai-models'],
    queryFn: async () => (await client.get('/company/ai-models')).data.data || [],
    staleTime: 3 * 60 * 1000,
  });
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [toDelete, setToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const [detailModel, setDetailModel] = useState(null);

  const confirmDelete = async () => {
    if (!toDelete) return;
    setDeleting(true);
    try {
      await client.delete(`/company/ai-models/${toDelete.id}`);
      setNotice('AI model deleted.');
      setError('');
      await queryClient.invalidateQueries({ queryKey: ['company-ai-models'] });
    } catch (err) {
      setNotice('');
      setError(parseApiError(err).message);
    } finally {
      setToDelete(null);
      setDeleting(false);
    }
  };

  const toggleStatus = async (model) => {
    try {
      const nextStatus = model.status === 'active' ? 'inactive' : 'active';
      await client.post(`/company/ai-models/${model.id}`, {
        name: model.name,
        target_label: model.target_label,
        status: nextStatus,
      });
      setNotice(`AI model status updated to ${nextStatus}.`);
      setError('');
      loadModels();
    } catch (err) {
      setError(parseApiError(err).message);
    }
  };

  const columns = [
    {
      key: 'name',
      header: 'Name',
      sortType: 'string',
      render: (r) => (
        <span style={{ fontWeight: 600, color: 'var(--color-primary)' }}>
          {r.name}
        </span>
      ),
    },
    { key: 'target_label', header: 'Target Label' },
    {
      key: 'status',
      header: 'Status',
      render: (r) => <Badge status={r.status} />,
    },
    {
      key: 'source',
      header: 'Type',
      render: (r) => (
        <span className="badge" style={{ textTransform: 'capitalize' }}>
          {r.source || 'trained'}
        </span>
      ),
    },
    {
      key: 'assessment_modules_count',
      header: 'Assessment Modules',
      sortType: 'number',
      render: (r) => r.assessment_modules_count ?? 0,
    },
    {
      key: 'actions',
      header: 'Actions',
      render: (r) => (
        <div style={{ display: 'flex', gap: 8 }} onClick={(e) => e.stopPropagation()}>
          <Button
            size="sm"
            variant={r.status === 'active' ? 'default' : 'primary'}
            onClick={() => toggleStatus(r)}
          >
            {r.status === 'active' ? 'Deactivate' : 'Activate'}
          </Button>
          <Button
            size="sm"
            variant="danger"
            disabled={r.assessment_modules_count > 0}
            title={r.assessment_modules_count > 0 ? `Cannot delete: used by ${r.assessment_modules_count} assessment module(s)` : 'Delete AI model'}
            onClick={() => setToDelete(r)}
          >
            Delete
          </Button>
        </div>
      ),
    },
  ];

  return (
    <>
      <PageHeader
        title="My AI Models"
        action={
          <Button variant="primary" onClick={() => navigate('/company/ai-models/train')}>
            + Train New Model
          </Button>
        }
      />

      <Alert type="success">{notice}</Alert>
      <Alert>{error || (queryError ? parseApiError(queryError).message : '')}</Alert>

      <Card>
        <div style={{ marginBottom: 16 }}>
          <p className="text-muted" style={{ margin: 0 }}>
            These models are exclusively owned and visible to your company. Train custom vision models using the SkillCam trainer to attach to your job vacancy assessments. Click any row to view complete details.
          </p>
        </div>

        {loading ? (
          <div className="empty-state">Loading your models...</div>
        ) : (
          <Table
            columns={columns}
            rows={items}
            paginate
            emptyText="No company AI models found. Click '+ Train New Model' to create one!"
            onRowClick={(row) => setDetailModel(row)}
          />
        )}
      </Card>

      {detailModel && (
        <Modal
          title={`AI Model: ${detailModel.name}`}
          confirmText="Close"
          onClose={() => setDetailModel(null)}
          onConfirm={() => setDetailModel(null)}
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12, fontSize: '13px' }}>
            <div>
              <strong>Model Name:</strong> {detailModel.name}
            </div>
            <div>
              <strong>Target Label:</strong> <Badge status="info">{detailModel.target_label}</Badge>
            </div>
            <div>
              <strong>Status:</strong> <Badge status={detailModel.status} />
            </div>
            <div>
              <strong>Model Source:</strong> {detailModel.source || 'trained'}
            </div>
            <div>
              <strong>Description:</strong>
              <p style={{ margin: '4px 0 0', color: 'var(--color-text-muted)' }}>
                {detailModel.description || 'No description provided.'}
              </p>
            </div>
            <div>
              <strong>Associated Assessment Modules:</strong> {detailModel.assessment_modules_count ?? 0}
            </div>
            {detailModel.created_at && (
              <div>
                <strong>Created At:</strong> {formatDateTime(detailModel.created_at)}
              </div>
            )}
          </div>
        </Modal>
      )}

      {toDelete && (
        <Modal
          title="Delete AI Model"
          confirmText="Delete"
          confirmVariant="danger"
          busy={deleting}
          onClose={() => setToDelete(null)}
          onConfirm={confirmDelete}
        >
          Are you sure you want to delete "{toDelete.name}"? This cannot be undone.
        </Modal>
      )}
    </>
  );
}
