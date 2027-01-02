import { useState } from "react";
import { downloadFile, fileErrorMessage, openFile } from "../../utils/download";
import { Alert, Button } from "../ui";

// `url` is the authenticated endpoint:
//   student: /student/applications/{id}/resume
//   company: /company/applications/{id}/resume
export default function ResumeFileActions({ url, name }) {
  const fileName = name || "resume";
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const isPdf = /\.pdf$/i.test(fileName);

  const run = async (action, task) => {
    setBusy(action);
    setError("");
    try {
      await task();
    } catch (err) {
      setError(await fileErrorMessage(err));
    } finally {
      setBusy("");
    }
  };

  return (
    <div>
      <Alert>{error}</Alert>
      <div className="resume-file">
        <span className="resume-name" title={fileName}>
          {fileName}
        </span>
        {isPdf && (
          <Button
            size="sm"
            disabled={busy !== ""}
            onClick={() => run("open", () => openFile(url))}
          >
            {busy === "open" ? "Opening..." : "Open"}
          </Button>
        )}
        <Button
          size="sm"
          disabled={busy !== ""}
          onClick={() => run("download", () => downloadFile(url, fileName))}
        >
          {busy === "download" ? "Downloading..." : "Download"}
        </Button>
      </div>
    </div>
  );
}
