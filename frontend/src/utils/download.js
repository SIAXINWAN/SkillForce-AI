import client from '../api/client';

// Download a file from an authenticated endpoint (a plain link cannot send the login token)
export async function downloadFile(url, fileName = 'download') {
  const res = await client.get(url, { responseType: 'blob' });
  const link = document.createElement('a');
  link.href = URL.createObjectURL(res.data);
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(link.href);
}