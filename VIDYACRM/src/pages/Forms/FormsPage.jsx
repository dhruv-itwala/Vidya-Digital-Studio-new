import React, { useEffect, useMemo, useState } from "react";
import toast from "react-hot-toast";
import {
  FiPlus,
  FiSearch,
  FiCopy,
  FiExternalLink,
  FiEdit2,
  FiTrash2,
  FiMessageSquare,
  FiClipboard,
  FiList,
  FiCheckCircle,
} from "react-icons/fi";
import {
  getAllFormsAPI,
  toggleFormStatusAPI,
  deleteFormAPI,
} from "../../api/form.api";
import Loader from "../../components/Loader/Loader";
import InlineLoader from "../../components/UI/InlineLoader";
import FormBuilderModal from "./FormBuilderModal";
import FormResponsesModal from "./FormResponsesModal";
import styles from "./Forms.module.css";

export default function FormsPage() {
  const [forms, setForms] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [togglingId, setTogglingId] = useState(null);
  const [deletingId, setDeletingId] = useState(null);

  const [builderOpen, setBuilderOpen] = useState(false);
  const [editingForm, setEditingForm] = useState(null);
  const [responsesForm, setResponsesForm] = useState(null);

  useEffect(() => {
    loadForms();
  }, []);

  const loadForms = async () => {
    try {
      setLoading(true);
      const res = await getAllFormsAPI();
      setForms(res?.data?.data || []);
    } catch (err) {
      toast.error(err.message || "Failed to load client forms");
    } finally {
      setLoading(false);
    }
  };

  const filteredForms = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return forms;
    return forms.filter(
      (f) =>
        f.title?.toLowerCase().includes(q) ||
        f.description?.toLowerCase().includes(q)
    );
  }, [forms, search]);

  const getPublicUrl = (slug) => `${window.location.origin}/f/${slug}`;

  const handleCopyLink = async (form) => {
    const url = getPublicUrl(form.slug);
    try {
      await navigator.clipboard.writeText(url);
      toast.success("Form link copied to clipboard!");
    } catch {
      window.prompt("Copy this link:", url);
    }
  };

  const handleShareWhatsApp = (form) => {
    const url = getPublicUrl(form.slug);
    const text = `Hi! Please fill out "${form.title}" using this link:\n${url}`;
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, "_blank");
  };

  const handleToggleStatus = async (form) => {
    if (togglingId) return;
    try {
      setTogglingId(form._id);
      const res = await toggleFormStatusAPI(form._id);
      const updated = res?.data?.data;
      setForms((prev) =>
        prev.map((f) =>
          f._id === form._id ? { ...f, isActive: updated?.isActive ?? !f.isActive } : f
        )
      );
      toast.success(
        updated?.isActive ? "Form opened for responses" : "Form closed"
      );
    } catch (err) {
      toast.error(err.message || "Failed to update status");
    } finally {
      setTogglingId(null);
    }
  };

  const handleDelete = async (form) => {
    if (deletingId) return;
    const ok = window.confirm(
      `Delete "${form.title}" and all ${form.responseCount || 0} response(s)? This cannot be undone.`
    );
    if (!ok) return;

    try {
      setDeletingId(form._id);
      await deleteFormAPI(form._id);
      setForms((prev) => prev.filter((f) => f._id !== form._id));
      toast.success("Form deleted");
    } catch (err) {
      toast.error(err.message || "Failed to delete form");
    } finally {
      setDeletingId(null);
    }
  };

  if (loading) return <Loader />;

  return (
    <div className="masterContainer">
      <div className={styles.pageContainer}>
        <div className={styles.topHeader}>
          <div className={styles.titleBlock}>
            <h2>Client Forms</h2>
            <p>
              Create custom intake questionnaires, share public links with clients,
              and collect answers directly in CRM.
            </p>
          </div>

          <div className={styles.headerControls}>
            <div className={styles.searchWrap}>
              <FiSearch className={styles.searchIcon} />
              <input
                type="text"
                className={styles.searchInput}
                placeholder="Search forms..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>

            <button
              type="button"
              className={styles.createBtn}
              onClick={() => {
                setEditingForm(null);
                setBuilderOpen(true);
              }}
            >
              <FiPlus size={16} /> Create Form
            </button>
          </div>
        </div>

        {filteredForms.length === 0 ? (
          <div className={styles.emptyState}>
            <FiClipboard size={36} color="#0f5c44" />
            <h3>{search ? "No matching forms found" : "No client forms yet"}</h3>
            <p>
              Replace Google Forms by creating your first custom client
              questionnaire and sharing the link directly.
            </p>
            {!search && (
              <button
                type="button"
                className={styles.createBtn}
                onClick={() => {
                  setEditingForm(null);
                  setBuilderOpen(true);
                }}
              >
                <FiPlus size={16} /> Create Your First Form
              </button>
            )}
          </div>
        ) : (
          <div className={styles.formsGrid}>
            {filteredForms.map((form) => (
              <div key={form._id} className={styles.formCard}>
                <div>
                  <div className={styles.cardTop}>
                    <h3 className={styles.cardTitle}>{form.title}</h3>
                    <button
                      type="button"
                      disabled={togglingId === form._id}
                      onClick={() => handleToggleStatus(form)}
                      className={`${styles.statusBadge} ${
                        form.isActive ? styles.statusOpen : styles.statusClosed
                      }`}
                      title="Click to toggle Open / Closed"
                    >
                      {togglingId === form._id
                        ? "..."
                        : form.isActive
                        ? "Open"
                        : "Closed"}
                    </button>
                  </div>
                  {form.description && (
                    <p className={styles.cardDesc}>{form.description}</p>
                  )}
                </div>

                <div className={styles.metaRow}>
                  <span className={styles.metaItem}>
                    <FiList size={14} /> {form.questions?.length || 0} Questions
                  </span>
                  <span className={styles.metaItem}>
                    <FiCheckCircle size={14} /> {form.responseCount || 0} Responses
                  </span>
                  <span className={styles.metaItem} style={{ marginLeft: "auto", color: "#64748b", fontWeight: 500 }}>
                    {new Date(form.createdAt).toLocaleDateString("en-IN", {
                      day: "2-digit",
                      month: "short",
                      year: "numeric",
                    })}
                  </span>
                </div>

                <div className={styles.shareRow}>
                  <button
                    type="button"
                    className={styles.actionBtn}
                    onClick={() => handleCopyLink(form)}
                    title="Copy public form link"
                  >
                    <FiCopy size={13} /> Copy Link
                  </button>

                  <button
                    type="button"
                    className={`${styles.actionBtn} ${styles.whatsappBtn}`}
                    onClick={() => handleShareWhatsApp(form)}
                    title="Send link on WhatsApp"
                  >
                    <FiMessageSquare size={13} /> WhatsApp
                  </button>

                  <button
                    type="button"
                    className={styles.actionBtn}
                    onClick={() => window.open(getPublicUrl(form.slug), "_blank")}
                    title="Preview client view"
                  >
                    <FiExternalLink size={13} /> Open
                  </button>

                  <button
                    type="button"
                    className={`${styles.actionBtn} ${styles.responsesBtn}`}
                    onClick={() => setResponsesForm(form)}
                  >
                    Responses ({form.responseCount || 0})
                  </button>

                  <button
                    type="button"
                    className={styles.actionBtn}
                    onClick={() => {
                      setEditingForm(form);
                      setBuilderOpen(true);
                    }}
                    title="Edit Form"
                  >
                    <FiEdit2 size={13} /> Edit
                  </button>

                  <button
                    type="button"
                    className={`${styles.actionBtn} ${styles.deleteBtn}`}
                    onClick={() => handleDelete(form)}
                    disabled={deletingId === form._id}
                    title="Delete Form"
                  >
                    {deletingId === form._id ? (
                      <InlineLoader size={12} />
                    ) : (
                      <FiTrash2 size={13} />
                    )}
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {builderOpen && (
        <FormBuilderModal
          existingForm={editingForm}
          onClose={() => {
            setBuilderOpen(false);
            setEditingForm(null);
          }}
          onSaved={(savedForm, isEdit) => {
            if (isEdit) {
              setForms((prev) =>
                prev.map((f) => (f._id === savedForm._id ? savedForm : f))
              );
            } else {
              setForms((prev) => [savedForm, ...prev]);
            }
          }}
        />
      )}

      {responsesForm && (
        <FormResponsesModal
          formSummary={responsesForm}
          onClose={() => setResponsesForm(null)}
          onResponseDeleted={(formId) => {
            setForms((prev) =>
              prev.map((f) =>
                f._id === formId
                  ? { ...f, responseCount: Math.max(0, (f.responseCount || 1) - 1) }
                  : f
              )
            );
          }}
        />
      )}
    </div>
  );
}
