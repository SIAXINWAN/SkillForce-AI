import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import client from '../../api/client';
import { parseApiError } from '../../utils/apiError';
import { Alert, Badge, Button, Card, Input, PageHeader, Select, Table } from '../../components/ui';

export default function CandidateJobsPage() {
  const navigate = useNavigate();
  const [selectedJob, setSelectedJob] = useState('');
  const [status, setStatus] = useState('');
  const [search, setSearch] = useState('');
  const [appliedSearch, setAppliedSearch] = useState('');

  // Cached company jobs for dropdown
  const { data: jobs = [] } = useQuery({
    queryKey: ['company-jobs-dropdown'],
    queryFn: async () => {
      const res = await client.get('/company/jobs');
      return res.data.data.items || [];
    },
  });

  // Cached candidates query with SWR
  const {
    data: candidates = [],
    isLoading: loading,
    error: queryError,
    refetch,
  } = useQuery({
    queryKey: ['company-candidates', selectedJob, status, appliedSearch],
    queryFn: async () => {
      const params = {};
      if (selectedJob) params.job_id = selectedJob;
      if (status) params.status = status;
      if (appliedSearch.trim()) params.search = appliedSearch.trim();
      const res = await client.get('/company/applications', { params });
      return res.data.data.items || [];
    },
  });

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    setAppliedSearch(search);
  };

  const jobOptions = [
    { value: '', label: 'All Job Vacancies' },
    ...jobs.map((j) => ({ value: String(j.id), label: j.title })),
  ];

  const statusOptions = [
    { value: '', label: 'All Statuses' },
    { value: 'pending', label: 'Pending Review' },
    { value: 'shortlisted', label: 'Shortlisted' },
    { value: 'interviewing', label: 'Interview Scheduled' },
    { value: 'hired', label: 'Hired' },
    { value: 'hold_kiv', label: 'On Hold (KIV)' },
    { value: 'rejected', label: 'Rejected' },
  ];

  const columns = [
    {
      key: 'candidate',
      header: 'Candidate',
      render: (r) => (
        <div>
          <strong style={{ fontSize: '14px', color: '#0f172a' }}>{r.student?.name || 'Applicant'}</strong>
          <div style={{ fontSize: '12px', color: '#64748b' }}>
            {r.student?.email} {r.student?.phone ? `• ${r.student.phone}` : ''}
          </div>
          {r.student?.programme && (
            <div style={{ fontSize: '11px', color: '#94a3b8' }}>
              {r.student.institution ? `${r.student.institution} · ` : ''}{r.student.programme}
            </div>
          )}
        </div>
      ),
    },
    {
      key: 'job_title',
      header: 'Applied Job Vacancy',
      render: (r) => (
        <div>
          <strong style={{ fontSize: '13.5px', color: '#1e293b' }}>{r.job?.title || 'Unknown Job'}</strong>
          <div style={{ fontSize: '11.5px', color: '#64748b', textTransform: 'capitalize' }}>
            {r.job?.employment_type ? r.job.employment_type.replace('_', ' ') : 'Job'}
          </div>
        </div>
      ),
    },
    {
      key: 'job_match',
      header: 'Visual Match',
      render: (r) => {
        const hasAssessments = r.job?.has_assessment_modules ?? ((r.job?.assessment_modules_count ?? 0) > 0);
        if (!hasAssessments) {
          return (
            <span style={{ fontSize: '12px', color: '#94a3b8' }}>
              None
            </span>
          );
        }
        return (
          <span
            style={{
              fontSize: '13px',
              fontWeight: 700,
              color: r.job_match_percent !== null && r.job_match_percent >= 70 ? '#16a34a' : '#d97706',
            }}
          >
            {r.job_match_percent !== null ? `${r.job_match_percent}%` : 'Pending'}
          </span>
        );
      },
    },
    {
      key: 'status',
      header: 'Stage',
      render: (r) => <Badge status={r.status} />,
    },
    {
      key: 'applied_at',
      header: 'Applied Date',
      render: (r) => (
        <span style={{ fontSize: '12.5px', color: '#64748b' }}>
          {r.created_at ? new Date(r.created_at).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' }) : '—'}
        </span>
      ),
    },
    {
      key: 'actions',
      header: 'Action',
      render: (r) => (
        <Button
          size="sm"
          variant="primary"
          onClick={() => navigate(`/company/applications/${r.id}`)}
          style={{ fontWeight: 600, padding: '5px 12px' }}
        >
          Review Candidate →
        </Button>
      ),
    },
  ];

  const error = queryError ? parseApiError(queryError).message : '';

  return (
    <>
      <PageHeader
        title="Candidate Talent Pool"
        action={
          <Button size="sm" onClick={() => refetch()}>
            🔄 Refresh List
          </Button>
        }
      />

      <Card>
        {/* Filter Bar */}
        <div style={{ display: 'flex', gap: 12, marginBottom: 16, flexWrap: 'wrap', alignItems: 'flex-end' }}>
          <div style={{ flex: '1 1 200px' }}>
            <Select
              label="Filter by Job Vacancy"
              value={selectedJob}
              onChange={(e) => setSelectedJob(e.target.value)}
              options={jobOptions}
            />
          </div>

          <div style={{ flex: '1 1 160px' }}>
            <Select
              label="Filter by Stage"
              value={status}
              onChange={(e) => setStatus(e.target.value)}
              options={statusOptions}
            />
          </div>

          <form onSubmit={handleSearchSubmit} style={{ display: 'flex', gap: 8, flex: '1 1 240px' }}>
            <div style={{ flex: 1 }}>
              <Input
                label="Search Candidate"
                placeholder="Name, email, institution..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
            <div style={{ display: 'flex', alignItems: 'flex-end' }}>
              <Button type="submit" style={{ padding: '8px 14px' }}>
                Search
              </Button>
            </div>
          </form>
        </div>

        {error && <Alert>{error}</Alert>}

        {loading ? (
          <div className="empty-state">Loading candidate talent pool...</div>
        ) : (
          <Table
            columns={columns}
            rows={candidates}
            emptyText="No candidates matched the current filter criteria."
          />
        )}
      </Card>
    </>
  );
}
