import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import client from '../../api/client';
import { parseApiError } from '../../utils/apiError';
import { Alert, Badge, Button, Card, Input, PageHeader, Select, Table } from '../../components/ui';

export default function CandidateJobsPage() {
  const navigate = useNavigate();
  const [candidates, setCandidates] = useState([]);
  const [jobs, setJobs] = useState([]);
  const [selectedJob, setSelectedJob] = useState('');
  const [status, setStatus] = useState('');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Load company jobs for the filter dropdown
  useEffect(() => {
    client.get('/company/jobs')
      .then((res) => setJobs(res.data.data.items || []))
      .catch(() => {});
  }, []);

  const loadCandidates = () => {
    setLoading(true);
    setError('');
    const params = {};
    if (selectedJob) params.job_id = selectedJob;
    if (status) params.status = status;
    if (search.trim()) params.search = search.trim();

    client.get('/company/applications', { params })
      .then((res) => setCandidates(res.data.data.items || []))
      .catch((err) => setError(parseApiError(err).message))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadCandidates();
  }, [selectedJob, status]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    loadCandidates();
  };

  const jobOptions = [
    { value: '', label: 'All Job Vacancies' },
    ...jobs.map((j) => ({ value: String(j.id), label: j.title })),
  ];

  const statusOptions = [
    { value: '', label: 'All Statuses' },
    { value: 'pending', label: 'Pending' },
    { value: 'interviewing', label: 'Interview Scheduled' },
    { value: 'offered', label: 'Offer Sent' },
    { value: 'hired', label: 'Hired' },
    { value: 'rejected', label: 'Rejected' },
    { value: 'hold_kiv', label: 'On Hold (KIV)' },
  ];

  return (
    <>
      <PageHeader title="Candidates" />
      <Alert>{error}</Alert>

      {/* Filter toolbar */}
      <Card style={{ marginBottom: 'var(--space-4)' }}>
        <form onSubmit={handleSearchSubmit} style={{ display: 'flex', gap: 'var(--space-3)', flexWrap: 'wrap', alignItems: 'flex-end' }}>
          <div style={{ flex: '1 1 220px' }}>
            <Input
              placeholder="Search candidate name..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <div style={{ flex: '1 1 200px' }}>
            <Select
              value={selectedJob}
              onChange={(e) => setSelectedJob(e.target.value)}
              options={jobOptions}
            />
          </div>
          <div style={{ flex: '1 1 180px' }}>
            <Select
              value={status}
              onChange={(e) => setStatus(e.target.value)}
              options={statusOptions}
            />
          </div>
          <Button type="submit" variant="primary">Search</Button>
          {(search || selectedJob || status) && (
            <Button
              type="button"
              onClick={() => {
                setSearch('');
                setSelectedJob('');
                setStatus('');
              }}
            >
              Reset
            </Button>
          )}
        </form>
      </Card>

      <Card>
        {loading ? (
          <div className="empty-state">Loading candidate talent pool...</div>
        ) : (
          <Table
            columns={[
              {
                key: 'student',
                header: 'Candidate',
                render: (row) => (
                  <div>
                    <div style={{ fontWeight: 600, color: 'var(--color-text)' }}>
                      {row.student?.name || 'Unknown Student'}
                    </div>
                    <div style={{ fontSize: '12px', color: 'var(--color-text-muted)' }}>
                      {row.student?.email}
                    </div>
                  </div>
                ),
              },
              {
                key: 'job',
                header: 'Applied Position',
                render: (row) => (
                  <span style={{ fontWeight: 500 }}>
                    {row.job?.title || 'Unknown Position'}
                  </span>
                ),
              },
              {
                key: 'institution',
                header: 'Institution / Programme',
                render: (row) => {
                  const inst = row.student?.institution;
                  const prog = row.student?.programme;
                  if (!inst && !prog) return <span className="text-muted">—</span>;
                  return (
                    <span style={{ fontSize: '13px' }}>
                      {inst}{prog ? ` / ${prog}` : ''}
                    </span>
                  );
                },
              },
              {
                key: 'job_match',
                header: 'Job Match %',
                render: (row) => (
                  <span style={{
                    fontWeight: 700,
                    fontSize: '14px',
                    color: row.job_match_percent >= 70 ? 'var(--color-success)' : 'var(--color-text)'
                  }}>
                    {row.job_match_percent !== null ? `${row.job_match_percent}%` : '—'}
                  </span>
                ),
              },
              {
                key: 'status',
                header: 'Status',
                render: (row) => <Badge status={row.status} />,
              },
              {
                key: 'actions',
                header: 'Action',
                render: (row) => (
                  <Button
                    size="sm"
                    variant="primary"
                    onClick={(e) => {
                      e.stopPropagation();
                      navigate(`/company/applications/${row.id}`);
                    }}
                  >
                    Review Profile
                  </Button>
                ),
              },
            ]}
            rows={candidates}
            emptyText="No candidates matching your search criteria."
            onRowClick={(row) => navigate(`/company/applications/${row.id}`)}
          />
        )}
      </Card>
    </>
  );
}
