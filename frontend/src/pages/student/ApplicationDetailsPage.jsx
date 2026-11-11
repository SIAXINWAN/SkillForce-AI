import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import client from "../../api/client";
import { parseApiError } from "../../utils/apiError";
import { ResumeFileActions } from "../../components/resume";
import {
  Alert,
  Badge,
  Button,
  Card,
  PageHeader,
  Table,
} from "../../components/ui";

export default function ApplicationDetailsPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [application, setApplication] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    client
      .get(`/student/applications/${id}`)
      .then((res) => setApplication(res.data.data))
      .catch((err) => setError(parseApiError(err).message));
  }, [id]);

  if (!application) {
    return (
      <>
        <PageHeader title="Application Details" />
        <Alert>{error || "Loading..."}</Alert>
      </>
    );
  }

  const hasAssessmentResults =
    (application.assessment_results || []).length > 0;

  return (
    <>
      <PageHeader
        title="Application Details"
        action={
          <Button onClick={() => navigate("/student/applications")}>
            Back
          </Button>
        }
      />
      <Alert>{error}</Alert>
      <Card>
        <p>
          <strong>Job:</strong> {application.job?.title}
        </p>
        <p>
          <strong>Company:</strong> {application.job?.company_name}
        </p>
        <p>
          <strong>Status:</strong> <Badge status={application.status} />
        </p>
        <p>
          <strong>Cover note:</strong>{" "}
          {application.cover_note || "No cover note."}
        </p>

        <h2 style={{ marginTop: '24px', marginBottom: '8px' }}>Resume</h2>
        {application.resume ? (
          <div style={{ maxWidth: 450, marginBottom: '16px' }}>
            <ResumeFileActions
              url={`/student/applications/${id}/resume`}
              name={application.resume.name}
            />
          </div>
        ) : (
          <p className="text-muted" style={{ marginBottom: '12px' }}>
            No resume uploaded.
          </p>
        )}

        <div className="form-actions" style={{ display: 'flex', gap: '10px' }}>
          <Button
            variant="primary"
            onClick={() => navigate(`/student/applications/${id}/assessment`)}
          >
            {hasAssessmentResults
              ? "View / retake assessment"
              : "Start assessment"}
          </Button>
          <Button
            variant="secondary"
            onClick={() => navigate(`/student/applications/${id}/resume`)}
          >
            {application.resume ? "Manage / Replace Resume" : "Upload Resume"}
          </Button>
        </div>
        <h2>Assessment results</h2>
        <Table
          columns={[
            { key: "module_name", header: "Module" },
            {
              key: "skillcam_score",
              header: "SkillCam score",
              render: (row) => `${row.skillcam_score}%`,
            },
            {
              key: "prediction_confidence",
              header: "Confidence",
              render: (row) => `${row.prediction_confidence}%`,
            },
            {
              key: "passed",
              header: "Result",
              render: (row) => (
                <Badge status={row.passed ? "passed" : "failed"} />
              ),
            },
          ]}
          rows={application.assessment_results || []}
          emptyText="No assessment completed yet"
        />
      </Card>
    </>
  );
}