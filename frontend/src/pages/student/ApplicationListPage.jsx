import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import client from "../../api/client";
import { parseApiError } from "../../utils/apiError";
import { APPLICATION_STATUSES } from "../../utils/options";
import {
  Alert,
  Badge,
  Card,
  PageHeader,
  Pagination,
  Select,
  Table,
} from "../../components/ui";

export default function ApplicationListPage() {
  const navigate = useNavigate();
  const [rows, setRows] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    try {
      const res = await client.get("/student/applications", {
        params: { status, page },
      });
      setRows(res.data.data.items);
      setPagination(res.data.data.pagination);
      setError("");
    } catch (err) {
      setError(parseApiError(err).message);
    } finally {
      setLoading(false);
    }
  }, [status, page]);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <>
      <PageHeader title="My Applications" />
      <Alert>{error}</Alert>
      <Card>
        <Select
          label="Status"
          value={status}
          onChange={(event) => {
            setLoading(true);
            setPage(1);
            setStatus(event.target.value);
          }}
          options={[
            { value: "", label: "All statuses" },
            ...APPLICATION_STATUSES,
          ]}
        />
        {loading ? (
          <div className="empty-state">Loading...</div>
        ) : (
          <Table
            columns={[
              {
                key: "job",
                header: "Job",
                render: (row) => (
                  <button
                    type="button"
                    onClick={(event) => {
                      event.stopPropagation();
                      navigate(`/student/applications/${row.id}`);
                    }}
                    style={{
                      border: 0,
                      padding: 0,
                      background: "none",
                      color: "var(--color-primary)",
                      cursor: "pointer",
                      fontWeight: 600,
                    }}
                  >
                    {row.job?.title || "-"}
                  </button>
                ),
              },
              {
                key: "company",
                header: "Company",
                render: (row) => row.job?.company_name || "-",
              },
              {
                key: "status",
                header: "Status",
                render: (row) => <Badge status={row.status} />,
              },
              {
                key: "resume",
                header: "Resume",
                render: (row) =>
                  row.resume ? (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        navigate(`/student/applications/${row.id}/resume`);
                      }}
                      style={{
                        border: "1px solid #bbf7d0",
                        padding: "3px 8px",
                        borderRadius: "4px",
                        background: "#f0fdf4",
                        color: "#16a34a",
                        cursor: "pointer",
                        fontWeight: 600,
                        fontSize: "12px",
                      }}
                      title="Manage or download resume"
                    >
                      Uploaded ↗
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        navigate(`/student/applications/${row.id}/resume`);
                      }}
                      style={{
                        border: "1px dashed #cbd5e1",
                        padding: "3px 8px",
                        borderRadius: "4px",
                        background: "#f8fafc",
                        color: "#64748b",
                        cursor: "pointer",
                        fontSize: "12px",
                      }}
                      title="Upload a resume"
                    >
                      + Upload
                    </button>
                  ),
              },
              {
                key: "created_at",
                header: "Applied",
                render: (row) =>
                  row.created_at
                    ? new Date(row.created_at).toLocaleDateString()
                    : "-",
              },
            ]}
            rows={rows}
            emptyText="You have not applied for any jobs yet"
            onRowClick={(row) => navigate(`/student/applications/${row.id}`)}
          />
        )}
        <Pagination
          pagination={pagination}
          onPageChange={(nextPage) => {
            setLoading(true);
            setPage(nextPage);
          }}
        />
      </Card>
    </>
  );
}