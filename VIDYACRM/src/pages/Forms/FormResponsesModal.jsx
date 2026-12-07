import React, { useEffect, useMemo, useState } from "react";
import toast from "react-hot-toast";
import {
  FiX,
  FiDownload,
  FiSearch,
  FiTrash2,
  FiExternalLink,
  FiStar,
} from "react-icons/fi";
import {
  getFormResponsesAPI,
  deleteFormResponseAPI,
} from "../../api/form.api";
import InlineLoader from "../../components/UI/InlineLoader";
import styles from "./Forms.module.css";

const formatAnswerValue = (ans) => {
  if (!ans) return "—";
  if (ans.type === "file") {
    return ans.fileUrl || "";
  }
  if (Array.isArray(ans.value)) {
    return ans.value.length ? ans.value.join(", ") : "—";
  }
  if (ans.value === undefined || ans.value === null || ans.value === "") {
    return "—";
  }
  return String(ans.value);
};

const csvEscape = (val) => {
  const s = String(val ?? "");
  if (/[",\n]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
};

export default function FormResponsesModal({
  formSummary,
  onClose,
  onResponseDeleted,
}) {
  const [loading, setLoading] = useState(true);
  const [formDoc, setFormDoc] = useState(formSummary);
  const [responses, setResponses] = useState([]);
  const [search, setSearch] = useState("");
  const [deletingId, setDeletingId] = useState(null);

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        setLoading(true);
        const res = await getFormResponsesAPI(formSummary._id);
        if (!active) return;
        const payload = res?.data?.data;
        if (payload?.form) setFormDoc(payload.form);
        setResponses(payload?.responses || []);
      } catch (err) {
        if (active) toast.error(err.message || "Failed to load responses");
      } finally {
        if (active) setLoading(false);
      }
    };
    load();
    return () => {
      active = false;
    };
  }, [formSummary._id]);

  // Build unified column headers from form questions + any historical question IDs in responses
  const columns = useMemo(() => {
    const colMap = new Map();
    for (const q of formDoc?.questions || []) {
      colMap.set(q.id, q.label);
    }
    for (const resp of responses) {
      for (const ans of resp.answers || []) {
        if (!colMap.has(ans.questionId)) {
          colMap.set(ans.questionId, ans.label);
        }
      }
    }
    return Array.from(colMap.entries()).map(([id, label]) => ({ id, label }));
  }, [formDoc, responses]);

  const showEmailColumn = useMemo(
    () =>
      formDoc?.limitOneResponse !== false ||
      responses.some((r) => Boolean(r.respondentEmail)),
    [formDoc, responses]
  );

  const filteredResponses = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return responses;
    return responses.filter(
      (resp) =>
        resp.respondentEmail?.toLowerCase().includes(q) ||
        (resp.answers || []).some((a) =>
          formatAnswerValue(a).toLowerCase().includes(q)
        )
    );
  }, [responses, search]);

  const handleDeleteResponse = async (responseId) => {
    if (deletingId) return;
    if (!window.confirm("Delete this client submission permanently?")) return;

    try {
      setDeletingId(responseId);
      await deleteFormResponseAPI(formSummary._id, responseId);
      setResponses((prev) => prev.filter((r) => r._id !== responseId));
      onResponseDeleted?.(formSummary._id);
      toast.success("Response deleted");
    } catch (err) {
      toast.error(err.message || "Failed to delete response");
    } finally {
      setDeletingId(null);
    }
  };

  const handleExportCSV = () => {
    if (!responses.length) {
      return toast.error("No responses to export.");
    }
    const headers = [
      "Submitted At",
      ...(showEmailColumn ? ["Respondent Email"] : []),
      ...columns.map((c) => c.label),
    ];

    const rows = responses.map((resp) => {
      const ansByQId = new Map(
        (resp.answers || []).map((a) => [a.questionId, a])
      );
      const submittedStr = new Date(resp.submittedAt || resp.createdAt).toLocaleString(
        "en-IN",
        { timeZone: "Asia/Kolkata" }
      );
      return [
        submittedStr,
        ...(showEmailColumn ? [resp.respondentEmail || "—"] : []),
        ...columns.map((c) => formatAnswerValue(ansByQId.get(c.id))),
      ];
    });

    const csv = [
      headers.map(csvEscape).join(","),
      ...rows.map((r) => r.map(csvEscape).join(",")),
    ].join("\n");

    const blob = new Blob(["\uFEFF" + csv], {
      type: "text/csv;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    const safeName = (formDoc?.title || "responses")
      .replace(/[^a-zA-Z0-9_-]/g, "_")
      .slice(0, 40);
    link.download = `${safeName}_responses.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  return (
    <div className={styles.overlay}>
      <div className={`${styles.modal} ${styles.modalWide}`}>
        <div className={styles.modalHeader}>
          <div>
            <h3>{formDoc?.title} — Responses ({responses.length})</h3>
          </div>
          <button type="button" className={styles.closeBtn} onClick={onClose}>
            <FiX size={20} />
          </button>
        </div>

        <div className={styles.modalBody}>
          <div className={styles.responsesToolbar}>
            <div className={styles.searchWrap}>
              <FiSearch className={styles.searchIcon} />
              <input
                type="text"
                className={styles.searchInput}
                placeholder="Search inside responses..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>

            <button
              type="button"
              className={styles.createBtn}
              onClick={handleExportCSV}
              disabled={!responses.length}
            >
              <FiDownload size={15} /> Export CSV
            </button>
          </div>

          {loading ? (
            <div style={{ padding: "40px", textAlign: "center" }}>
              <InlineLoader size={24} />
            </div>
          ) : filteredResponses.length === 0 ? (
            <div className={styles.emptyState}>
              <h3>No responses yet</h3>
              <p>
                Copy the public form link and send it to your client to start
                collecting answers.
              </p>
            </div>
          ) : (
            <div className={styles.responsesTableWrap}>
              <table className={styles.responsesTable}>
                <thead>
                  <tr>
                    <th>#</th>
                    <th>Submitted On</th>
                    {showEmailColumn && <th>Email</th>}
                    {columns.map((col) => (
                      <th key={col.id}>{col.label}</th>
                    ))}
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredResponses.map((resp, idx) => {
                    const ansByQId = new Map(
                      (resp.answers || []).map((a) => [a.questionId, a])
                    );

                    return (
                      <tr key={resp._id}>
                        <td>{idx + 1}</td>
                        <td style={{ whiteSpace: "nowrap", color: "#64748b" }}>
                          {new Date(
                            resp.submittedAt || resp.createdAt
                          ).toLocaleString("en-IN", {
                            day: "2-digit",
                            month: "short",
                            year: "numeric",
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                        </td>
                        {showEmailColumn && (
                          <td style={{ whiteSpace: "nowrap", fontWeight: 600, color: "#0f5c44" }}>
                            {resp.respondentEmail || "—"}
                          </td>
                        )}
                        {columns.map((col) => {
                          const ans = ansByQId.get(col.id);
                          if (!ans) return <td key={col.id}>—</td>;

                          if (ans.type === "file" && ans.fileUrl) {
                            return (
                              <td key={col.id}>
                                <a
                                  href={ans.fileUrl}
                                  target="_blank"
                                  rel="noreferrer"
                                  className={styles.fileLink}
                                >
                                  <FiExternalLink size={13} />
                                  {ans.fileName || "View File"}
                                </a>
                              </td>
                            );
                          }

                          if (ans.type === "rating" && ans.value) {
                            return (
                              <td key={col.id} style={{ whiteSpace: "nowrap" }}>
                                <span
                                  style={{
                                    display: "inline-flex",
                                    alignItems: "center",
                                    gap: "3px",
                                    fontWeight: 700,
                                    color: "#d97706",
                                  }}
                                >
                                  {ans.value} / 5 <FiStar size={13} fill="#f59e0b" color="#f59e0b" />
                                </span>
                              </td>
                            );
                          }

                          return <td key={col.id}>{formatAnswerValue(ans)}</td>;
                        })}
                        <td>
                          <button
                            type="button"
                            className={`${styles.qIconBtn} ${styles.qIconDanger}`}
                            onClick={() => handleDeleteResponse(resp._id)}
                            disabled={deletingId === resp._id}
                            title="Delete response"
                          >
                            {deletingId === resp._id ? (
                              <InlineLoader size={12} />
                            ) : (
                              <FiTrash2 size={14} />
                            )}
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
