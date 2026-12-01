import { useQuery } from "@tanstack/react-query";
import { useNavigate, useParams } from "react-router-dom";
import client from "../../api/client";
import { parseApiError } from "../../utils/apiError";
import { ResumeFileActions } from "../../components/resume";
import { Alert, Badge, Button, Card, DetailPageShell, PageHeader } from "../../components/ui";

export default function CandidateResumePage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { data: application, isLoading: loading, error: queryError, refetch } = useQuery({
    queryKey: ["company-application", id],
    queryFn: async () => (await client.get(`/company/applications/${id}`)).data.data,
  });
  const error = queryError ? parseApiError(queryError).message : "";

  if (loading || queryError || !application) return <DetailPageShell isLoading={loading} isError={Boolean(queryError) || (!loading && !application)} error={error || 'Application not found.'} onRetry={refetch} />;

  if (!application) {
    return (
      <>
        <PageHeader
          title="Candidate Resume"
          breadcrumbs={[{ label: 'Applicant Details', onClick: () => navigate(-1) }, { label: 'Candidate Resume' }]}
        />
        <Alert>{error}</Alert>
      </>
    );
  }

  const { student, job } = application;

  return (
    <>
      <PageHeader
        title="Candidate Resume"
        breadcrumbs={[
          { label: 'Applicant Details', onClick: () => navigate(-1) },
          { label: student.name || 'Candidate Resume' },
        ]}
      />
      <Card title={student.name}>
        <p className="text-muted">
          {job.title} · <Badge status={application.status} />
        </p>
        <p className="text-muted">
          {[student.programme, student.institution]
            .filter(Boolean)
            .join(" · ") || student.email}
        </p>

        {application.resume ? (
          <ResumeFileActions
            url={`/company/applications/${application.id}/resume`}
            name={application.resume.name}
          />
        ) : (
          <p className="text-muted">This candidate did not upload a resume.</p>
        )}
      </Card>
    </>
  );
}
