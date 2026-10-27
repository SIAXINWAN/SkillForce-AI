import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import client from '../../api/client';
import { parseApiError } from '../../utils/apiError';
import { Alert, Badge, Button, Card, PageHeader, Table } from '../../components/ui';

export default function CandidateJobsPage() {
  const navigate = useNavigate();
  const [jobs, setJobs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    client.get('/company/jobs')
      .then((res) => setJobs(res.data.data.items))
      .catch((err) => setError(parseApiError(err).message))
      .finally(() => setLoading(false));
  }, []);

  return (
    <>
      <PageHeader title="Candidates" />
      <Alert>{error}</Alert>
      <Card>
        {loading ? <div className="empty-state">Loading jobs and candidates...</div> : <Table
          columns={[
            { key: 'title', header: 'Job', render: (row) => row.title },
            { key: 'status', header: 'Status', render: (row) => <Badge status={row.status} /> },
            { key: 'applications_count', header: 'Applicants' },
            {
              key: 'actions',
              header: 'Action',
              render: (row) => (
                <Button size="sm" onClick={() => navigate(`/company/jobs/${row.id}/applications`)}>
                  Review applicants
                </Button>
              ),
            },
          ]}
          rows={jobs}
          emptyText="No job vacancies or applicants found."
        />}
      </Card>
    </>
  );
}
