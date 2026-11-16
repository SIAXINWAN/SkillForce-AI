export const RESUME_MAX_BYTES = 2 * 1024 * 1024;
export const RESUME_EXTENSIONS = ["pdf", "doc", "docx"];

// Returns an error message, or an empty string when the file is acceptable
export function validateResumeFile(file) {
  if (!file) return "";

  const extension = file.name.split(".").pop().toLowerCase();
  if (!RESUME_EXTENSIONS.includes(extension)) {
    return "Only PDF, DOC or DOCX files are allowed.";
  }
  if (file.size > RESUME_MAX_BYTES) {
    return "The file must be 2 MB or smaller.";
  }
  return "";
}
