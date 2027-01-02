import { useState } from 'react';
import client from '../../api/client';
import { Alert, Button, Card, PageHeader } from '../../components/ui';

const COMPANY_FILES = [
  'Job Vacancies',
  'Applications & Assessments',
  'Client Orders',
  'Work Assignments',
  'Expense Claims',
  'Issued Credentials',
];

export default function DataExportPage({ scope = 'company' }) {
  const isAdmin = scope === 'admin';
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const exportData = async () => {
    setBusy(true);
    setError('');
    try {
      const response = await client.get(isAdmin ? '/admin/export/database' : '/company/export/data', { responseType: 'blob' });
      const blob = new Blob([response.data], { type: response.headers['content-type'] || 'application/octet-stream' });
      const disposition = response.headers['content-disposition'] || '';
      const encodedName = disposition.match(/filename\*=UTF-8''([^;]+)/i)?.[1];
      const filename = (encodedName ? decodeURIComponent(encodedName) : null)
        || disposition.match(/filename="?([^";]+)"?/i)?.[1]
        || (isAdmin ? 'talentry_database.sql' : 'company_records.zip');
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      const data = err.response?.data;
      if (data instanceof Blob) {
        try { setError(JSON.parse(await data.text()).message || 'Export failed. Please try again.'); }
        catch { setError('Export failed. Please try again.'); }
      } else setError(data?.message || 'Export failed. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  return <>
    <PageHeader title="Data Export" subtitle={isAdmin ? 'Download a protected full-platform database snapshot.' : 'Download a portable copy of your company’s operational records.'} />
    <Alert>{error}</Alert>
    <Card>
      <div style={{ maxWidth: 760, display: 'grid', gap: 18 }}>
        <div>
          <h2 style={{ margin: '0 0 8px', color: '#17263c' }}>{isAdmin ? 'Full Platform Database Export' : 'Company Records Export'}</h2>
          <p style={{ margin: 0, color: '#64748b', lineHeight: 1.7 }}>{isAdmin
            ? 'Download a full SQL schema and data export. User account records and personal access token rows are omitted to protect password hashes and authentication secrets.'
            : 'Download a ZIP archive containing CSV files for your company’s records only. Data is scoped to your signed-in company.'}</p>
        </div>
        {!isAdmin && <ul style={{ margin: 0, paddingLeft: 22, color: '#334155', lineHeight: 1.8 }}>{COMPANY_FILES.map((file) => <li key={file}>{file}</li>)}</ul>}
        <div><Button variant="primary" onClick={exportData} disabled={busy}>{busy ? 'Preparing export…' : isAdmin ? 'Export Full Database' : 'Download Company Data (.zip)'}</Button></div>
      </div>
    </Card>
  </>;
}
