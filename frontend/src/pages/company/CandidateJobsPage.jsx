import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { preloadCompanyRoute } from '../../routes/companyRoutes';
import {
  companyApplicationQuery,
  companyCandidatesQuery,
  companyJobsQuery,
} from '../../queries/navigationQueries';
import { parseApiError } from '../../utils/apiError';
import useDebouncedValue from '../../hooks/useDebouncedValue';
import { collectSuggestions } from '../../utils/suggestions';
import { formatDate } from '../../utils/format';
import { Alert, Badge, Button, Card, Input, PageHeader, Select, Table } from '../../components/ui';

const STAGE_SUMMARY_LABELS = {
  hired: 'Hired',
  interviewing: 'Interviewing',
  shortlisted: 'Shortlisted',
  pending: 'Pending',
  hold_kiv: 'KIV',
  rejected: 'Rejected',
};

function summarizeStages(items) {
  const counts = {};
  items.forEach((item) => {
    const key = item.status || 'pending';
    counts[key] = (counts[key] || 0) + 1;
  });
  return Object.entries(counts)
    .map(([key, count]) => `${count} ${STAGE_SUMMARY_LABELS[key] || key}`)
    .join(', ');
}

export default function CandidateJobsPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [selectedJob, setSelectedJob] = useState('');
  const [status, setStatus] = useState('');
  const [search, setSearch] = useState('');
  const [groupByPosition, setGroupByPosition] = useState(true);
  const [collapsedGroups, setCollapsedGroups] = useState({});
  const debouncedSearch = useDebouncedValue(search, 120);

  // Cached company jobs for dropdown
  const { data: jobs = [] } = useQuery({
    ...companyJobsQuery,
  });

  // Cached candidates query with SWR
  const {
    data: candidates = [],
    isLoading: loading,
    isFetching,
    error: queryError,
    refetch,
  } = useQuery(companyCandidatesQuery(selectedJob, status, debouncedSearch));

  const suggestions = useMemo(
    () => collectSuggestions(candidates, [
      (r) => r.student?.name,
      (r) => r.student?.email,
      (r) => r.student?.institution,
      (r) => r.job?.title,
    ]),
    [candidates],
  );

  const groupedJobs = useMemo(() => {
    const map = new Map();
    candidates.forEach((r) => {
      const jobId = String(r.job?.id ?? 'unknown');
      if (!map.has(jobId)) {
        map.set(jobId, {
          jobId,
          title: r.job?.title || 'Unknown Job',
          employmentType: r.job?.employment_type ? r.job.employment_type.replace('_', ' ') : 'Job',
          items: [],
        });
      }
      map.get(jobId).items.push(r);
    });
    return Array.from(map.values());
  }, [candidates]);

  const toggleGroup = (jobId) => {
    setCollapsedGroups((prev) => ({ ...prev, [jobId]: !prev[jobId] }));
  };

  const prefetchApplicant = (row) => {
    Promise.all([
      preloadCompanyRoute('/company/applications/:id'),
      queryClient.prefetchQuery(companyApplicationQuery(row.id)),
    ]).catch((prefetchError) => {
      console.error(`Applicant prefetch failed for ${row.id}`, prefetchError);
    });
  };
  const openApplicant = (row) => navigate(`/company/applications/${row.id}`, {
    state: { application: row },
  });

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

  const buildColumns = (includeJobColumn) => {
    const cols = [
      {
        key: 'candidate',
        header: 'Candidate',
        sortType: 'string', sortValue: (r) => r.student?.name,
        width: includeJobColumn ? '30%' : '40%',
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
    ];

    if (includeJobColumn) {
      cols.push({
        key: 'job_title',
        header: 'Applied Job Vacancy',
        width: '22%',
        render: (r) => (
          <div>
            <strong style={{ fontSize: '13.5px', color: '#1e293b' }}>{r.job?.title || 'Unknown Job'}</strong>
            <div style={{ fontSize: '11.5px', color: '#64748b', textTransform: 'capitalize' }}>
              {r.job?.employment_type ? r.job.employment_type.replace('_', ' ') : 'Job'}
            </div>
          </div>
        ),
      });
    }

    cols.push(
      {
        key: 'job_match',
        header: 'Visual Match',
        sortType: 'number', sortValue: (r) => r.job_match_percent,
        width: '14%',
        render: (r) => {
          const hasAssessments = r.job?.has_assessment_modules ?? ((r.job?.assessment_modules_count ?? 0) > 0);
          if (!hasAssessments) {
            return <span style={{ fontSize: '12px', color: '#94a3b8' }}>None</span>;
          }
          const isDraft = !r.assessments_submitted_at && !['interviewing', 'hired', 'rejected'].includes(r.status);
          return (
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
              <span
                style={{
                  fontSize: '13px',
                  fontWeight: 700,
                  color: r.job_match_percent !== null && r.job_match_percent >= 70 ? '#16a34a' : '#d97706',
                }}
              >
                {r.job_match_percent !== null ? `${r.job_match_percent}%` : 'Pending'}
              </span>
              {r.job_match_percent !== null && isDraft && (
                <span
                  title="Candidate has not finalized assessment submission yet"
                  style={{
                    fontSize: '10.5px',
                    fontWeight: 600,
                    padding: '1px 6px',
                    borderRadius: 999,
                    background: '#fef3c7',
                    color: '#b45309',
                  }}
                >
                  Draft
                </span>
              )}
            </div>
          );
        },
      },
      {
        key: 'status',
        header: 'Stage',
        width: '14%',
        render: (r) => <Badge status={r.status} />,
      },
      {
        key: 'applied_at',
        header: 'Applied Date',
        sortType: 'date', sortValue: (r) => r.created_at,
        width: '16%',
        render: (r) => (
          <span style={{ fontSize: '12.5px', color: '#64748b', whiteSpace: 'nowrap' }}>
            {formatDate(r.created_at)}
          </span>
        ),
      },
      {
        key: 'actions',
        header: 'Action',
        width: '16%',
        render: (r) => (
          <button
            type="button"
            className="btn btn-sm btn-soft"
            onClick={(e) => {
              e.stopPropagation();
              openApplicant(r);
            }}
            style={{ padding: '4px 12px', whiteSpace: 'nowrap' }}
          >
            Review →
          </button>
        ),
      },
    );

    return cols;
  };

  const groupedColumns = useMemo(() => buildColumns(false), []);
  const flatColumns = useMemo(() => buildColumns(true), []);

  const error = queryError ? parseApiError(queryError).message : '';
  const showGroupedView = groupByPosition && !selectedJob;

  return (
    <>
      <PageHeader
        title="Candidate Talent Pool"
        action={
          <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
            <Button
              size="sm"
              variant={groupByPosition ? 'primary' : 'secondary'}
              onClick={() => setGroupByPosition((prev) => !prev)}
            >
              {groupByPosition ? 'Grouped by Position' : 'Flat Timeline'}
            </Button>
            <Button size="sm" variant="secondary" onClick={() => refetch()}>
              {isFetching ? 'Refreshing...' : 'Refresh List'}
            </Button>
          </div>
        }
      />

      {/* Filter Card */}
      <Card style={{ marginBottom: 'var(--space-4)' }}>
        <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'flex-end' }}>
          <div style={{ flex: '1 1 200px', minWidth: 0 }}>
            <Select
              label="Filter by Job Vacancy"
              value={selectedJob}
              onChange={(e) => setSelectedJob(e.target.value)}
              options={jobOptions}
              style={{ marginBottom: 0 }}
            />
          </div>

          <div style={{ flex: '1 1 160px', minWidth: 0 }}>
            <Select
              label="Filter by Stage"
              value={status}
              onChange={(e) => setStatus(e.target.value)}
              options={statusOptions}
              style={{ marginBottom: 0 }}
            />
          </div>

          <div style={{ flex: '1.2 1 240px', minWidth: 0 }}>
            <Input
              label="Search Candidate"
              placeholder="Name, email, institution..."
              value={search}
              suggestions={suggestions}
              onSelectSuggestion={(val) => setSearch(val)}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
        </div>
      </Card>

      {error && <Alert>{error}</Alert>}

      {loading ? (
        <Card>
          <div className="empty-state">Loading candidate talent pool...</div>
        </Card>
      ) : candidates.length === 0 ? (
        <Card>
          <div className="empty-state">No candidates matched the current filter criteria.</div>
        </Card>
      ) : showGroupedView ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          {groupedJobs.map((group) => {
            // Auto-expand when user is actively searching so matches are never hidden
            const isExpanded = debouncedSearch.trim() ? true : !collapsedGroups[group.jobId];
            return (
              <Card key={group.jobId} style={{ padding: 0, overflow: 'hidden', borderRadius: 8 }}>
                <button
                  type="button"
                  onClick={() => toggleGroup(group.jobId)}
                  style={{
                    width: '100%',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    flexWrap: 'wrap',
                    gap: 10,
                    padding: '14px 18px',
                    background: '#f8fafc',
                    border: 0,
                    borderBottom: isExpanded ? '1px solid var(--color-border)' : 'none',
                    cursor: 'pointer',
                    textAlign: 'left',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
                    <span style={{ fontSize: 12, color: '#64748b', width: 14, flexShrink: 0 }}>
                      {isExpanded ? '▼' : '▶'}
                    </span>
                    <strong style={{ fontSize: 15, color: '#0f172a' }}>{group.title}</strong>
                    <span className="badge badge-blue" style={{ textTransform: 'capitalize' }}>
                      {group.employmentType}
                    </span>
                  </div>

                  <div style={{ fontSize: 12.5, color: '#475569', fontWeight: 500 }}>
                    <strong>{group.items.length}</strong> {group.items.length === 1 ? 'Candidate' : 'Candidates'}
                    {' · '}
                    <span style={{ color: '#64748b' }}>{summarizeStages(group.items)}</span>
                  </div>
                </button>

                {isExpanded && (
                  <div style={{ padding: '4px 12px 12px' }}>
                    <Table
                      fixedLayout
                      minWidth={680}
                      columns={groupedColumns}
                      rows={group.items}
                      onRowMouseEnter={prefetchApplicant}
                      onRowClick={openApplicant}
                      emptyText="No candidates in this position."
                    />
                  </div>
                )}
              </Card>
            );
          })}
        </div>
      ) : (
        <Card>
          <Table
            columns={flatColumns}
            rows={candidates}
            onRowMouseEnter={prefetchApplicant}
            onRowClick={openApplicant}
            emptyText="No candidates matched the current filter criteria."
          />
        </Card>
      )}
    </>
  );
}
