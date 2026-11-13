import client from "../api/client";

async function fetchBlob(url) {
  const res = await client.get(url, { responseType: "blob" });
  return res.data;
}

// Download a file from an authenticated endpoint (a plain link cannot send the login token)
export async function downloadFile(url, fileName = "download") {
  const blob = await fetchBlob(url);
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}

// Open a file (for example a PDF) in a new tab.
// The tab is opened first, synchronously, so that pop-up blockers allow it.
export async function openFile(url) {
  const tab = window.open("", "_blank");
  if (!tab) {
    throw new Error(
      "The browser blocked the new tab. Allow pop-ups for this site or use Download.",
    );
  }

  try {
    const rawBlob = await fetchBlob(url);
    // Explicitly set type to application/pdf so browser launches its PDF Viewer plugin instead of raw text
    const pdfBlob = new Blob([rawBlob], { type: "application/pdf" });
    const blobUrl = URL.createObjectURL(pdfBlob);
    tab.location.href = blobUrl;
    setTimeout(() => URL.revokeObjectURL(blobUrl), 60000);
  } catch (err) {
    tab.close();
    throw err;
  }
}

// With responseType "blob" an error body is a Blob, so the message has to be read from it
export async function fileErrorMessage(err) {
  try {
    const text = await err.response.data.text();
    return JSON.parse(text).message || "Failed to open the file.";
  } catch {
    return err.message || "Failed to open the file.";
  }
}
