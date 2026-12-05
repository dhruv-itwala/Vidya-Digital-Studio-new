// src/components/QuoteSummary/QuoteSummary.jsx
import React, { useMemo, useState } from "react";
import { useFormContext, useFieldArray } from "react-hook-form";
import PopupModal from "../UI/PopupModal";
import { FiEdit, FiTrash, FiSave, FiX } from "react-icons/fi";
import { generateQuote, updateQuote } from "../../utils/api.endpoints";
import styles from "../styles/quote.module.css";
import { toast } from "react-toastify";

const QuoteSummary = ({ isAdmin, resetSystem, editQuoteId = "" }) => {
  const { watch, reset: resetForm, control, setValue, trigger } = useFormContext();
  // const { reset: resetSystem } = useQuoteSystem();

  const { update, remove } = useFieldArray({ control, name: "services" });

  const services = watch("services") || [];
  const isApproved = watch("isApproved") || false;
  const sendEmail = watch("sendEmail") || false;

  /** MERGED SERVICES */
  const merged = useMemo(() => {
    const map = {};
    services.forEach((s, idx) => {
      const key = `${s.category}|${s.service}|${s.option || ""}|${s.unitPrice}`;
      if (!map[key]) map[key] = { ...s, _indexes: [idx] };
      else {
        map[key].quantity += Number(s.quantity);
        map[key].total = map[key].quantity * map[key].unitPrice;
        map[key]._indexes.push(idx);
      }
    });
    return Object.values(map);
  }, [services]);

  /** INLINE EDIT */
  const [editIndex, setEditIndex] = useState(null);
  const [editValue, setEditValue] = useState("");

  const handleSave = (mergedIndex) => {
    const parsedTotal = Number(editValue);
    if (editValue === "" || !Number.isFinite(parsedTotal) || parsedTotal < 0) {
      return toast.error("Please enter a valid non-negative amount.");
    }

    const row = merged[mergedIndex];
    const [primaryIdx, ...duplicateIdxs] = row._indexes;
    const primaryItem = services[primaryIdx];
    const totalQty = Number(row.quantity) || 1;

    update(primaryIdx, {
      ...primaryItem,
      quantity: totalQty,
      unitPrice: parsedTotal / totalQty,
      total: parsedTotal,
    });

    if (duplicateIdxs.length > 0) {
      duplicateIdxs
        .slice()
        .sort((a, b) => b - a)
        .forEach((idx) => remove(idx));
    }

    setEditIndex(null);
  };

  /** DELETE */
  const handleDelete = (row) => {
    const remainingCount = services.length - row._indexes.length;
    row._indexes
      .slice()
      .sort((a, b) => b - a)
      .forEach((idx) => remove(idx));

    if (remainingCount <= 0) resetSystem();
  };

  /** MODAL */
  const [modalOpen, setModal] = useState(false);
  const [status, setStatus] = useState("idle");
  const [pdfUrl, setPdfUrl] = useState("");
  const [emailedTo, setEmailedTo] = useState("");
  const [errorMessage, setErrorMessage] = useState("");

  const subtotal = merged.reduce((a, b) => a + (Number(b.total) || 0), 0);

  /** PDF GENERATION */
  const handleGenerate = async () => {
    const isFormValid = await trigger();
    if (!isFormValid) {
      return toast.error("Please fill in all required client details properly.");
    }

    const form = watch();

    if (!form.isApproved) {
      return toast.error(
        "You must accept terms & conditions before continuing."
      );
    }

    if (isAdmin && form.sendEmail && (!form.email || !form.email.trim())) {
      return toast.error(
        "Please enter a client email address before checking Send Email."
      );
    }

    setModal(true);
    setStatus("loading");
    setEmailedTo("");
    setErrorMessage("");

    try {
      const payload = {
        client: {
          name: form.name,
          email: form.email,
          contact: form.contact,
          designation: form.designation,
          address: form.address,
        },
        items: merged,
        duration: form.duration || "",
        notes: (form.notes || "")
          .split("\n")
          .map((n) => n.trim())
          .filter((n) => n),
        // 🔥 NEW
        isAdmin,
        isApproved: form.isApproved === true,
        sendEmail: isAdmin ? Boolean(form.sendEmail) : true,
      };

      const res = editQuoteId
        ? await updateQuote(editQuoteId, payload)
        : await generateQuote(payload);

      if (res?.data?.success) {
        setStatus("success");
        setPdfUrl(res.data.pdfUrl);
        setEmailedTo(res.data.emailSent ? form.email : "");
      } else {
        setErrorMessage(res?.data?.message || "Failed to generate quotation.");
        setStatus("error");
      }
    } catch (err) {
      setErrorMessage(
        err?.response?.data?.message || err?.message || "Something went wrong."
      );
      setStatus("error");
    }
  };

  const closeModal = () => {
    const ok = status === "success";
    setModal(false);
    setStatus("idle");
    setPdfUrl("");
    setEmailedTo("");
    setErrorMessage("");

    if (ok && !editQuoteId) {
      resetForm({
        name: "",
        email: "",
        contact: "",
        designation: "",
        address: "",
        duration: "",
        notes: "",
        isApproved: false,
        sendEmail: false,
        services: [],
      });
      resetSystem();
    }
  };

  if (merged.length === 0) return null;

  return (
    <>
      <div className={styles.summaryBox}>
        <h3>Summary</h3>

        <div className={styles.tableWrap}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th>Category</th>
                <th>Service</th>
                <th>Qty</th>
                <th>Total</th>
                {isAdmin && <th>Edit</th>}
                <th>Delete</th>
              </tr>
            </thead>

            <tbody>
              {merged.map((row, i) => (
                <tr key={i}>
                  <td>{row.category}</td>
                  <td>{row.service}</td>
                  <td>{row.quantity}</td>

                  <td>
                    {editIndex === i ? (
                      <input
                        type="number"
                        min="0"
                        className={styles.editInput}
                        value={editValue}
                        onChange={(e) => setEditValue(e.target.value)}
                      />
                    ) : (
                      <>₹{row.total}</>
                    )}
                  </td>

                  {isAdmin && (
                    <td>
                      <div className={styles.actionsCell}>
                        {editIndex === i ? (
                          <>
                            <FiSave
                              size={30}
                              className={styles.iconBtn}
                              onClick={() => handleSave(i)}
                            />

                            <FiX
                              size={30}
                              className={styles.iconBtn}
                              onClick={() => setEditIndex(null)}
                            />
                          </>
                        ) : (
                          <FiEdit
                            size={30}
                            className={styles.iconBtn}
                            onClick={() => {
                              setEditIndex(i);
                              setEditValue(row.total);
                            }}
                          />
                        )}
                      </div>
                    </td>
                  )}

                  <td className={styles.deleteCell}>
                    <FiTrash
                      size={30}
                      className={styles.iconBtnDanger}
                      onClick={() => handleDelete(row)}
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className={styles.summaryRow}>
          <div className={styles.checkboxStack}>
            {isAdmin && (
              <div className={styles.checkboxWrap}>
                <input
                  id="sendEmailCheckbox"
                  type="checkbox"
                  checked={!!sendEmail}
                  onChange={(e) => setValue("sendEmail", e.target.checked)}
                />
                <label
                  htmlFor="sendEmailCheckbox"
                  className={styles.checkboxLabel}
                >
                  Send quotation via email to client
                </label>
              </div>
            )}

            <div className={styles.checkboxWrap}>
              <input
                id="termsCheckbox"
                type="checkbox"
                checked={!!isApproved}
                onChange={(e) => setValue("isApproved", e.target.checked)}
              />
              <label htmlFor="termsCheckbox" className={styles.checkboxLabel}>
                I accept the{" "}
                <a
                  href="https://vidyadigitalstudio.com/terms-and-conditions"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Terms &amp; Conditions
                </a>{" "}
                and{" "}
                <a
                  href="https://vidyadigitalstudio.com/privacy-policies"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Privacy Policy
                </a>
                .
              </label>
            </div>
          </div>
          <p className={styles.totalText}>
            Subtotal: <span>₹{subtotal}</span>
          </p>
        </div>

        <button type="button" className={styles.pdfBtn} onClick={handleGenerate}>
          {editQuoteId ? "Update Quotation PDF" : "Generate Quotation PDF"}
        </button>
      </div>

      <PopupModal
        open={modalOpen}
        status={status}
        email={emailedTo}
        pdfUrl={pdfUrl}
        errorMessage={errorMessage}
        onClose={closeModal}
      />
    </>
  );
};

export default QuoteSummary;
