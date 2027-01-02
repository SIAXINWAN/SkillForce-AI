import { useState } from "react";
import { validateResumeFile } from "../../utils/resume";
import { Input } from "../ui";

// Optional resume field for the apply form. `onChange` receives a valid File, or null.
export default function ResumePicker({
  label = "Resume (optional)",
  onChange,
}) {
  const [error, setError] = useState("");

  const handleChange = (e) => {
    const file = e.target.files[0] || null;
    const message = validateResumeFile(file);
    setError(message);
    if (message) e.target.value = "";
    onChange(message ? null : file);
  };

  return (
    <>
      <Input
        label={label}
        name="resume"
        type="file"
        accept=".pdf,.doc,.docx"
        onChange={handleChange}
        error={error}
      />
      <div className="text-muted" style={{ marginTop: -8, marginBottom: 12 }}>
        PDF, DOC or DOCX, up to 2 MB.
      </div>
    </>
  );
}
