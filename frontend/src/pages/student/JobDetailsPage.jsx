import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import client from "../../api/client";
import { parseApiError } from "../../utils/apiError";
import { ResumePicker } from "../../components/resume";
import {
  Alert,
  Button,
  Card,
  Input,
  Modal,
  PageHeader,
  Table,
} from "../../components/ui";

export default function JobDetailsPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [job, setJob] = useState(null);
  const [coverNote, setCoverNote] = useState("");
  const [resumeFile, setResumeFile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [open, setOpen] = useState(false);

  useEffect(() => {
    client
      .get(`/student/jobs/${id}`)
      .then((res) => setJob(res.data.data))
      .catch((err) => setError(parseApiError(err).message))
      .finally(() => setLoading(false));
  }, [id]);

  const apply = async () => {
    setSaving(true);
    setError("");
    try {
      let res;
      if (resumeFile) {
        const formData = new FormData();
        if (coverNote) formData.append("cover_note", coverNote);
        formData.append("resume", resumeFile);
        res = await client.post(`/student/jobs/${id}/apply`, formData);
      } else {
        res = await client.post(`/student/jobs/${id}/apply`, {
          cover_note: coverNote || null,
        });
      }
      setJob((current) => ({ ...current, has_applied: true }));
      setOpen(false);
      setResumeFile(null);
      setNotice(res.data.message || "Application submitted successfully.");
    } catch (err) {
      setError(parseApiError(err).message);
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <div className="empty-state">Loading...</div>;
  if (!job)
    return (
      <>
        <PageHeader title="Job Details" />
        <Alert>{error}</Alert>
      </>
    );

  return (
    <>
      <PageHeader
        title={job.title}
        action={<Button onClick={() => navigate("/student/jobs")}>Back</Button>}
      />
      <Alert type="success">{notice}</Alert>
      <Alert>{error}</Alert>
      <Card>
        <p>
          <strong>Company:</strong> {job.company?.name || "-"}
        </p>
        <p>
          <strong>Location:</strong> {job.location || "-"}
        </p>
        <p>
          <strong>Employment type:</strong>{" "}
          {job.employment_type.replace("_", " ")}
        </p>
        <h2>Description</h2>
        <p>{job.description}</p>
        <h2>Requirements</h2>
        <p>{job.requirements || "No requirements provided."}</p>
        <h2>Assessment modules</h2>
        <Table
          columns={[
            { key: "name", header: "Module" },
            { key: "weight", header: "Weight" },
            {
              key: "is_required",
              header: "Required",
              render: (row) => (row.is_required ? "Yes" : "No"),
            },
          ]}
          rows={job.assessment_modules || []}
          emptyText="No assessment modules required"
        />
        <div className="form-actions" style={{ display: 'flex', gap: '10px' }}>
          <Button
            variant="primary"
            disabled={job.has_applied}
            onClick={() => setOpen(true)}
          >
            {job.has_applied ? "Applied" : "Apply"}
          </Button>
          {job.has_applied && (
            <Button
              variant="secondary"
              onClick={() => navigate("/student/applications")}
            >
              View in My Applications
            </Button>
          )}
        </div>
      </Card>
      {open && (
        <Modal
          title="Apply for this job"
          confirmText="Submit application"
          busy={saving}
          onClose={() => {
            setOpen(false);
            setResumeFile(null);
          }}
          onConfirm={apply}
        >
          <Input
            label="Cover note (optional)"
            value={coverNote}
            onChange={(event) => setCoverNote(event.target.value)}
          />
          <ResumePicker onChange={setResumeFile} />
        </Modal>
      )}
    </>
  );
}