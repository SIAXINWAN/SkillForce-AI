import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import usePagedList from '../../hooks/usePagedList';
import { APPLICATION_STATUSES } from '../../utils/options';
import { formatDate } from '../../utils/format';
import { Alert, Badge, Button, Card, PageHeader, Pagination, Table, TableFilterBar } from '../../components/ui';
import { preloadStudentRoute } from '../../utils/preloadStudentRoute';
import { studentApplicationQuery } from '../../queries/navigationQueries';
import { collectSuggestions } from '../../utils/suggestions';

export default function ApplicationListPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [status, setStatus] = useState('');
  const [knownRows, setKnownRows] = useState([]);
  const { items: rows, pagination, responseData, filters, loading, isFetching, error, updateFilters, changePage } = usePagedList(
    '/student/applications',
    { status, search: '' }
  );

  useEffect(() => {
    if (rows.length > 0) {
      setKnownRows((previous) => {
        const byId = new Map(previous.map((row) => [row.id, row]));
        rows.forEach((row) => byId.set(row.id, row));
        return Array.from(byId.values());
      });
    }
  }, [rows]);

  const applicationSuggestions = useMemo(
    () => collectSuggestions(knownRows, [(row) => row.job?.title, (row) => row.job?.company_name]),
    [knownRows]
  );

  const statusTabs = useMemo(() => {
    const counts = responseData?.status_counts;
    return [
      { value: '', label: 'All', count: status === '' ? (pagination?.total ?? rows.length) : null },
      ...APPLICATION_STATUSES
        .filter((s) => s.value !== 'hold_kiv')
        .map((s) => ({
          value: s.value,
          label: s.label,
          count: status === '' ? (counts ? (counts[s.value] || 0) : null) : (status === s.value ? (pagination?.total ?? rows.length) : null),
        })),
    ];
  }, [pagination?.total, responseData?.status_counts, rows.length, status]);

  const prefetchApplication = (row) => {
    Promise.all([
      preloadStudentRoute('/student/applications/:id'),
      queryClient.prefetchQuery(studentApplicationQuery(row.id)),
    ]).catch((prefetchError) => {
      console.error(`Application prefetch failed for ${row.id}`, prefetchError);
    });
  };

  const openApplication = (row) => navigate(`/student/applications/${row.id}`, {
    state: { application: row },
  });

  const hasAssessmentModules = (row) => {
    if (typeof row.job?.has_assessment_modules === 'boolean') return row.job.has_assessment_modules;
    if (typeof row.job?.assessment_modules_count === 'number') return row.job.assessment_modules_count > 0;
    if (typeof row.has_assessment === 'boolean') return row.has_assessment;
    if (typeof row.job?.has_assessment === 'boolean') return row.job.has_assessment;
    if (Array.isArray(row.job?.assessment_modules)) return row.job.assessment_modules.length > 0;
    if (typeof row.assessment_modules_count === 'number') return row.assessment_modules_count > 0;
    return false;
  };

  const renderSkillCamAssessment = (row) => {
    const score = row.overall_score ?? row.skillcam_score ?? row.assessment_score ?? null;
    const isProcessing = row.vlm_status === 'processing';
    const isPendingReview = row.assessment_status === 'pending_review' || row.vlm_status === 'pending_review';
    const isSubmitted = Boolean(row.assessments_submitted_at || row.assessment_submitted_at || row.assessment_complete);
    const hasAssessment = hasAssessmentModules(row);

    if (isProcessing) {
      return (
        <span className="badge" style={{ background: '#eff6ff', color: '#1d4ed8', border: '1px solid #bfdbfe' }}>
          AI Processing
        </span>
      );
    }

    if (isPendingReview) {
      return (
        <span
          className="badge"
          style={{ background: '#fffbeb', color: '#b45309', border: '1px solid #fcd34d' }}
        >
          Pending Review
        </span>
      );
    }

    if (score !== null && score !== undefined) {
      const numericScore = Number(score);
      const passed = row.assessment_passed ?? numericScore >= 70;
      return (
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
          <Badge status={passed ? 'passed' : 'failed'} />
          <span style={{ fontWeight: 600 }}>{numericScore}%</span>
        </span>
      );
    }

    if (isSubmitted) {
      return (
        <span
          className="badge"
          style={{ background: '#dcfce7', color: '#15803d', border: '1px solid #86efac' }}
        >
          Submitted
        </span>
      );
    }

    if (row.assessments_locked) {
      return <span style={{ color: '#64748b', fontSize: 13 }}>Closed / Expired</span>;
    }

    if (row.status === 'pending' && hasAssessment) {
      return (
        <span
          className="badge"
          style={{ background: '#eff6ff', color: '#1d4ed8', border: '1px solid #bfdbfe' }}
        >
          Action Required
        </span>
      );
    }

    if (!hasAssessment) {
      return <span style={{ color: '#94a3b8', fontSize: 13 }}>No Assessment</span>;
    }

    return <span style={{ color: '#64748b', fontSize: 13 }}>-</span>;
  };

  return (
    <>
      <PageHeader title="My Applications" />
      <Alert>{error}</Alert>
      <Card>
        <TableFilterBar
          searchValue={filters.search}
          searchPlaceholder="Search jobs or companies"
          searchSuggestions={applicationSuggestions}
          onSearchChange={(value) => updateFilters({ search: value })}
          onSelectSuggestion={(value) => updateFilters({ search: value })}
        />
        <div
          style={{
            display: 'flex',
            gap: 8,
            flexWrap: 'wrap',
            marginBottom: 16,
            paddingBottom: 12,
            borderBottom: '1px solid #e2e8f0',
          }}
        >
          {statusTabs.map((tabItem) => {
            const active = status === tabItem.value;
            const showCount = status === '' || status === tabItem.value;
            return (
              <button
                key={tabItem.value || 'all'}
                type="button"
                onClick={() => {
                  setStatus(tabItem.value);
                  updateFilters({ status: tabItem.value });
                }}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                  padding: '6px 12px',
                  borderRadius: 999,
                  fontSize: '13px',
                  fontWeight: active ? 600 : 500,
                  cursor: 'pointer',
                  border: active ? '1px solid var(--color-primary, #2563eb)' : '1px solid #cbd5e1',
                  background: active ? 'var(--color-primary, #2563eb)' : '#ffffff',
                  color: active ? '#ffffff' : '#334155',
                }}
              >
                <span>{tabItem.label}</span>
                {showCount && (isFetching || tabItem.count !== null) && (
                  <span
                    style={{
                      minWidth: 18,
                      textAlign: 'center',
                      fontSize: '11.5px',
                      padding: '1px 6px',
                      borderRadius: 999,
                      background: active ? 'rgba(255,255,255,0.22)' : '#f1f5f9',
                      color: active ? '#ffffff' : '#475569',
                    }}
                  >
                    {isFetching ? '…' : tabItem.count}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {loading ? <div className="empty-state">Loading...</div> : (
          <Table
            columns={[
              {
                key: 'job',
                header: 'Job',
                sortType: 'string', sortValue: (row) => row.job?.title,
                render: (row) => (
                  <button
                    type="button"
                    onClick={(event) => {
                      event.stopPropagation();
                      openApplication(row);
                    }}
                    style={{ border: 0, padding: 0, background: 'none', color: 'var(--color-primary)', cursor: 'pointer', fontWeight: 600, textAlign: 'left' }}
                  >
                    {row.job?.title || '-'}
                  </button>
                ),
              },
              { key: 'company', header: 'Company', sortType: 'string', sortValue: (row) => row.job?.company_name, render: (row) => row.job?.company_name || '-' },
              { key: 'status', header: 'Status', render: (row) => <Badge status={row.status} /> },
              { key: 'skillcam_assessment', header: 'SkillCam Assessment', render: renderSkillCamAssessment },
              { key: 'created_at', header: 'Applied', sortType: 'date', render: (row) => (row.created_at ? formatDate(row.created_at) : '-') },
              {
                key: 'actions',
                header: 'Actions',
                render: (row) => {
                  const needsAssessment =
                    row.status === 'pending' &&
                    !row.assessments_locked &&
                    hasAssessmentModules(row) &&
                    !row.assessments_submitted_at &&
                    !row.assessment_submitted_at &&
                    !row.assessment_complete;
                  return (
                    <Button
                      size="sm"
                      variant={needsAssessment ? 'primary' : 'secondary'}
                      onClick={(event) => {
                        event.stopPropagation();
                        if (needsAssessment) {
                          navigate(`/student/applications/${row.id}/assessment`);
                        } else {
                          openApplication(row);
                        }
                      }}
                    >
                      {needsAssessment ? 'Continue Assessment' : 'View Details'}
                    </Button>
                  );
                },
              },
            ]}
            rows={rows}
            emptyText="You have not applied for any jobs yet"
            onRowMouseEnter={prefetchApplication}
            onRowClick={openApplication}
          />
        )}
        <Pagination pagination={pagination} onPageChange={changePage} label="applications" />
      </Card>
    </>
  );
}
