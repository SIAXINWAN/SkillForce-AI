import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import client from "../../api/client";
import { parseApiError } from "../../utils/apiError";
import { ResumeUpload } from "../../components/resume";
import { Alert, Badge, Button, Card, PageHeader } from "../../components/ui";

export default function ApplicationResumePage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [application, setApplication] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    client
      .get(`/student/applications/${id}`)
      .then((res) => setApplication(res.data.data))
      .catch((err) => setError(parseApiError(err).message))
      .finally(() => setLoading(false));
  }, [id]);

  if (loading) return <div className="empty-state">Loading...</div>;

  if (!application) {
    return (
      <>
        <PageHeader title="Resume" />
        <Alert>{error}</Alert>
      </>
    );
  }

  return (
    <>
      <PageHeader
        title="Resume"
        action={<Button onClick={() => navigate(-1)}>Back</Button>}
      />
      <Card title={application.job.title}>
        <p className="text-muted">
          {application.job.company_name} · <Badge status={application.status} />
        </p>
        <ResumeUpload
          applicationId={application.id}
          resume={application.resume}
          canChange={application.status === "pending"}
          onChanged={setApplication}
        />
      </Card>
    </>
  );
}
