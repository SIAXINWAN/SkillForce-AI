import { useState } from "react";
import client from "../../api/client";
import { parseApiError } from "../../utils/apiError";
import { validateResumeFile } from "../../utils/resume";
import { Alert, Button, Input } from "../ui";
import ResumeFileActions from "./ResumeFileActions";

// `resume` is the `resume` object of the application ({ name } or null).
// `canChange` is true only while the application is still "pending" (under review).
// `onChanged` receives the updated application returned by the API.
export default function ResumeUpload({
  applicationId,
  resume,
  canChange,
  onChanged,
}) {
  const [file, setFile] = useState(null);
  const [pickerKey, setPickerKey] = useState(0);
  const [fileError, setFileError] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const onPick = (e) => {
    const picked = e.target.files[0] || null;
    const message = validateResumeFile(picked);
    setFileError(message);
    setFile(message ? null : picked);
  };

  const save = async () => {
    setSaving(true);
    setError("");
    setNotice("");

    const body = new FormData();
    body.append("resume", file);

    try {
      const res = await client.post(
        `/student/applications/${applicationId}/resume`,
        body,
      );
      setNotice("Resume saved.");
      setFile(null);
      setPickerKey((k) => k + 1); // remounts the file input to clear it
      if (onChanged) onChanged(res.data.data);
    } catch (err) {
      const parsed = parseApiError(err);
      setError(parsed.errors.resume?.[0] || parsed.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      <Alert type="success">{notice}</Alert>
      <Alert>{error}</Alert>

      {resume ? (
        <ResumeFileActions
          url={`/student/applications/${applicationId}/resume`}
          name={resume.name}
        />
      ) : (
        <p className="text-muted">No resume uploaded.</p>
      )}

      {canChange ? (
        <div style={{ marginTop: 12 }}>
          <Input
            key={pickerKey}
            label={resume ? "Replace resume" : "Upload resume"}
            name="resume"
            type="file"
            accept=".pdf,.doc,.docx"
            onChange={onPick}
            error={fileError}
          />
          <Button variant="primary" onClick={save} disabled={!file || saving}>
            {saving ? "Uploading..." : resume ? "Replace" : "Upload"}
          </Button>
        </div>
      ) : (
        <p className="text-muted">
          The resume can no longer be changed because the company has started
          reviewing your application.
        </p>
      )}
    </div>
  );
}
