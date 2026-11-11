import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import client from "../../api/client";
import { parseApiError } from "../../utils/apiError";
import { ResumeFileActions } from "../../components/resume";
import { Alert, Badge, Button, Card, PageHeader } from "../../components/ui";

export default function CandidateResumePage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [application, setApplication] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    client
      .get(`/company/applications/${id}`)
      .then((res) => setApplication(res.data.data))
      .catch((err) => setError(parseApiError(err).message))
      .finally(() => setLoading(false));
  }, [id]);

  if (loading) return <div className="empty-state">Loading...</div>;

  if (!application) {
    return (
      <>
        <PageHeader title="Candidate Resume" />
        <Alert>{error}</Alert>
      </>
    );
  }

  const { student, job } = application;

  return (
    <>
      <PageHeader
        title="Candidate Resume"
        action={<Button onClick={() => navigate(-1)}>Back</Button>}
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
