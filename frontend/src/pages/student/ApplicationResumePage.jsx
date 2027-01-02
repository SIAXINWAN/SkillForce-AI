import { useNavigate, useParams } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import client from "../../api/client";
import { parseApiError } from "../../utils/apiError";
import { ResumeUpload } from "../../components/resume";
import { Alert, Badge, Button, Card, DetailPageShell, PageHeader } from "../../components/ui";

export default function ApplicationResumePage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { data: application, isLoading: loading, error: queryError, refetch } = useQuery({
    queryKey: ["student-application", id],
    queryFn: async () => (await client.get(`/student/applications/${id}`)).data.data,
  });
  const queryClient = useQueryClient();
  const error = queryError ? parseApiError(queryError).message : "";

  if (loading || queryError || !application) return <DetailPageShell isLoading={loading} isError={Boolean(queryError) || (!loading && !application)} error={error || 'Application not found.'} onRetry={refetch} />;

  if (!application) {
    return (
      <>
        <PageHeader
          title="Resume"
          breadcrumbs={[{ label: 'My Applications', to: '/student/applications' }, { label: 'Resume' }]}
        />
        <Alert>{error}</Alert>
      </>
    );
  }

  return (
    <>
      <PageHeader
        title="Resume"
        breadcrumbs={[
          { label: 'My Applications', to: '/student/applications' },
          { label: application.job?.title || 'Application', to: `/student/applications/${application.id}` },
          { label: 'Resume' },
        ]}
      />
      <Card title={application.job.title}>
        <p className="text-muted">
          {application.job.company_name} · <Badge status={application.status} />
        </p>
        <ResumeUpload
          applicationId={application.id}
          resume={application.resume}
          canChange={application.status === "pending"}
          onChanged={(nextApplication) => queryClient.setQueryData(["student-application", id], nextApplication)}
        />
      </Card>
    </>
  );
}
