// src/components/QuoteAdminBuilderForm/QuoteAdminBuilderForm.jsx
import React, { useEffect, useState } from "react";
import { useForm, FormProvider } from "react-hook-form";
import { useParams, useSearchParams, useNavigate } from "react-router-dom";
import { toast } from "react-toastify";
import useQuoteSystem from "../../modules/QuoteSystem";
import { getQuoteById } from "../../utils/api.endpoints";
import ServiceSelector from "../ServiceSelector/ServiceSelector";
import QuoteSummary from "../QuoteSummary/QuoteSummary";
import styles from "./QuoteAdminBuilderForm.module.css";

const SPECIAL_CATEGORIES = ["Content Production", "Content Distribution"];

const QuoteAdminBuilderForm = () => {
  const { id: paramId } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const editQuoteId = paramId || searchParams.get("edit") || "";

  const [loadingQuote, setLoadingQuote] = useState(Boolean(editQuoteId));
  const [loadError, setLoadError] = useState("");

  const {
    client,
    setClient,
    validateServiceAdd,
    reset: resetSystem,
  } = useQuoteSystem({ isAdmin: true });

  const methods = useForm({
    mode: "onBlur",
    reValidateMode: "onBlur",
    defaultValues: {
      name: client.name,
      email: client.email,
      contact: client.contact,
      designation: client.designation,
      address: client.address,
      duration: client.duration,
      notes: Array.isArray(client.notes)
        ? client.notes.join("\n")
        : client.notes || "",
      services: [],
      sendEmail: false,
      isApproved: false,
    },
  });

  const { register, watch, reset } = methods;
  const servicesList = watch("services") || [];
  const hasDurationCategory = servicesList.some((item) =>
    SPECIAL_CATEGORIES.includes(item.category)
  );

  useEffect(() => {
    if (!editQuoteId) {
      setLoadingQuote(false);
      setLoadError("");
      return;
    }

    let cancelled = false;
    const fetchExistingQuote = async () => {
      try {
        setLoadingQuote(true);
        setLoadError("");
        const res = await getQuoteById(editQuoteId);
        const q = res?.data?.data;
        if (!q) throw new Error("Quotation not found");

        if (cancelled) return;

        const mappedItems = (q.items || []).map((item, idx) => {
          const qty = Number(item.quantity) || 1;
          const total = Number(item.total) || 0;
          return {
            ...item,
            id: item.id || `loaded_${idx}`,
            quantity: qty,
            unitPrice:
              item.unitPrice !== undefined && item.unitPrice !== null
                ? Number(item.unitPrice)
                : total / qty,
            total,
          };
        });

        reset({
          name: q.client?.name || "",
          email: q.client?.email || "",
          contact: q.client?.contact || "",
          designation: q.client?.designation || "",
          address: q.client?.address || "",
          duration: q.duration || "",
          notes: Array.isArray(q.notes) ? q.notes.join("\n") : q.notes || "",
          services: mappedItems,
          sendEmail: false,
          isApproved: Boolean(q.isApproved),
        });
      } catch (err) {
        if (!cancelled) {
          const msg =
            err?.response?.data?.message ||
            err?.message ||
            "Failed to load quotation";
          setLoadError(msg);
          toast.error(msg);
        }
      } finally {
        if (!cancelled) setLoadingQuote(false);
      }
    };

    fetchExistingQuote();
    return () => {
      cancelled = true;
    };
  }, [editQuoteId, reset]);

  /** 🔥 Sync RHF ➝ QuoteSystem */
  useEffect(() => {
    const sub = watch((v) => {
      setClient({
        name: v.name,
        email: v.email,
        contact: v.contact,
        designation: v.designation,
        address: v.address,
        duration: v.duration,
        notes: v.notes,
      });
    });

    return () => sub.unsubscribe();
  }, []);

  if (loadingQuote) {
    return (
      <div className={styles.wrapper}>
        <p>Loading quotation details...</p>
      </div>
    );
  }

  if (loadError) {
    return (
      <div className={styles.wrapper}>
        <h2 className={styles.title}>Unable to Load Quotation</h2>
        <p className={styles.errorText}>{loadError}</p>
        <button
          type="button"
          className={styles.select}
          style={{ width: "auto", marginTop: "12px", cursor: "pointer" }}
          onClick={() => navigate("/admin", { replace: true })}
        >
          Start New Quotation
        </button>
      </div>
    );
  }

  return (
    <FormProvider {...methods} reset={methods.reset}>
      <div className={styles.wrapper}>
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            flexWrap: "wrap",
            gap: "12px",
            marginBottom: "20px",
          }}
        >
          <h2 className={styles.title} style={{ marginBottom: 0 }}>
            {editQuoteId ? "Edit Admin Quotation" : "Admin Quotation"}
          </h2>
          {editQuoteId && (
            <button
              type="button"
              onClick={() => {
                reset({
                  name: "",
                  email: "",
                  contact: "",
                  designation: "",
                  address: "",
                  duration: "",
                  notes: "",
                  services: [],
                  sendEmail: false,
                  isApproved: false,
                });
                resetSystem();
                navigate("/admin", { replace: true });
              }}
              style={{
                padding: "8px 14px",
                borderRadius: "8px",
                border: "1px solid var(--color-border)",
                background: "#f8fafc",
                cursor: "pointer",
                fontWeight: 600,
                fontSize: "13px",
              }}
            >
              + Create New Quotation
            </button>
          )}
        </div>

        {/* CLIENT DETAILS */}
        <div className={styles.formGrid}>
          <div className={styles.field}>
            <label>Name *</label>
            <input
              className={`${styles.input} ${
                methods.formState.errors.name ? styles.inputError : ""
              }`}
              {...register("name", { required: "Name is required" })}
              placeholder="Client name"
            />
            {methods.formState.errors.name && (
              <p className={styles.errorText}>
                {methods.formState.errors.name.message}
              </p>
            )}
          </div>

          <div className={styles.field}>
            <label>Email</label>
            <input
              className={`${styles.input} ${
                methods.formState.errors.email ? styles.inputError : ""
              }`}
              {...register("email", {
                pattern: {
                  value: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
                  message: "Invalid email format",
                },
              })}
              placeholder="Email address"
            />
            {methods.formState.errors.email && (
              <p className={styles.errorText}>
                {methods.formState.errors.email.message}
              </p>
            )}
          </div>

          <div className={styles.field}>
            <label>Contact</label>
            <input
              className={`${styles.input} ${
                methods.formState.errors.contact ? styles.inputError : ""
              }`}
              {...register("contact", {
                // required: "Phone number is required",
                pattern: {
                  value: /^[0-9]{10}$/,
                  message: "Phone must be exactly 10 digits",
                },
              })}
              placeholder="Contact number"
              inputMode="numeric"
              pattern="[0-9]*"
              onKeyDown={(e) => {
                // Block non-numeric keys
                if (
                  !/[0-9]/.test(e.key) &&
                  e.key !== "Backspace" &&
                  e.key !== "Delete" &&
                  e.key !== "ArrowLeft" &&
                  e.key !== "ArrowRight" &&
                  e.key !== "Tab"
                ) {
                  e.preventDefault();
                }
              }}
            />

            {methods.formState.errors.contact && (
              <p className={styles.errorText}>
                {methods.formState.errors.contact.message}
              </p>
            )}
          </div>

          <div className={styles.field}>
            <label>Designation</label>
            <input
              className={styles.input}
              {...register("designation")}
              placeholder="Designation"
            />
          </div>

          <div className={styles.fieldFull}>
            <label>Address</label>
            <input
              className={styles.input}
              {...register("address")}
              placeholder="Address"
            />
          </div>

          {/* ========================== SERVICE SELECTOR ========================== */}
          <div className={styles.fieldFull}>
            <ServiceSelector
              validateServiceAdd={validateServiceAdd}
              resetSystem={resetSystem}
              isAdmin={true}
            />
          </div>

          {/* ========================== DURATION ========================== */}
          {hasDurationCategory && (
            <div className={styles.fieldFull}>
              <label>Duration</label>
              <select className={styles.select} {...register("duration")}>
                <option value="">Select duration</option>
                <option>7 days</option>
                <option>15 days</option>
                <option>30 days</option>
                <option>2 months</option>
                <option>3 months</option>
                <option>6 months</option>
                <option>1 year</option>
              </select>
            </div>
          )}
        </div>

        {/* NOTES */}
        <div className={styles.fieldFull}>
          <label>Notes</label>{" "}
          <textarea
            className={styles.textarea}
            {...register("notes")}
            placeholder="Write each note on a new line..."
            rows={4}
          />
        </div>

        {/* SUMMARY */}
        <QuoteSummary
          isAdmin={true}
          resetSystem={resetSystem}
          editQuoteId={editQuoteId}
        />
      </div>
    </FormProvider>
  );
};

export default QuoteAdminBuilderForm;
