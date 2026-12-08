// VIDYACRM/src/pages/Invoices/InvoiceStatusModal.jsx
import React, { useState, useEffect } from "react";
import { updateInvoiceStatusAPI } from "../../api/invoice.api";
import { getCashAccountsAPI } from "../../api/finance.api";
import styles from "./InvoicePreviewModal.module.css";
import toast from "react-hot-toast";
import { FiX, FiCheckCircle, FiXCircle } from "react-icons/fi";

const getBillAndPaid = (invoice) => {
  const total = Number(invoice?.totalAmount) || 0;
  const advance = Number(invoice?.advanceAmount) || 0;
  const remaining =
    typeof invoice?.remainingAmount === "number"
      ? invoice.remainingAmount
      : Math.max(0, total - advance);
  const invoiceType =
    invoice?.invoiceType ||
    (advance > 0 && advance < total ? "advance" : "regular");

  const billAmount =
    Number(invoice?.amountToBePaid) ||
    (invoiceType === "advance"
      ? advance || total
      : invoiceType === "remaining"
      ? remaining || Math.max(0, total - advance)
      : total);

  const curStatus = (invoice?.status || "unpaid").toLowerCase();
  const alreadyPaid =
    Number(invoice?.paidAmount) > 0
      ? Number(invoice.paidAmount)
      : curStatus === "paid" || curStatus === "received"
      ? billAmount
      : 0;

  const currentDue =
    curStatus === "paid" || curStatus === "received" || curStatus === "cancelled"
      ? 0
      : Math.max(0, billAmount - alreadyPaid);

  return { total, advance, invoiceType, billAmount, alreadyPaid, currentDue };
};

export default function InvoiceStatusModal({
  isOpen,
  onClose,
  invoice,
  onUpdated,
  initialStatus = "received",
}) {
  const [status, setStatus] = useState(initialStatus); // "received" | "partial received" | "pending" | "cancelled"
  const [receivedAmount, setReceivedAmount] = useState("");
  const [retainedAmount, setRetainedAmount] = useState("0");
  const [cancellationReason, setCancellationReason] = useState("");
  const [cashAccountId, setCashAccountId] = useState("");
  const [recordInBank, setRecordInBank] = useState(true);
  const [notes, setNotes] = useState("");
  const [accounts, setAccounts] = useState([]);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (isOpen && invoice) {
      const { alreadyPaid, currentDue } = getBillAndPaid(invoice);
      const startStatus =
        initialStatus ||
        ((invoice.status || "").toLowerCase() === "cancelled" ? "cancelled" : "received");

      setStatus(startStatus);
      setReceivedAmount(currentDue);
      setRetainedAmount(String(alreadyPaid));
      setCancellationReason(invoice.cancellationReason || "");
      setNotes(`Payment for ${invoice.invoiceNumber}`);

      getCashAccountsAPI()
        .then((res) => {
          if (res.data?.success) {
            const list = res.data.data || [];
            setAccounts(list);
            const def = list.find((a) => a.isDefault) || list[0];
            if (def) setCashAccountId(def._id);
          }
        })
        .catch((err) => console.warn("Failed to load accounts for invoice status:", err));
    }
  }, [isOpen, invoice, initialStatus]);

  if (!isOpen || !invoice) return null;

  const { total, invoiceType, billAmount, alreadyPaid, currentDue } =
    getBillAndPaid(invoice);

  const parsedRetained =
    retainedAmount === "" ? 0 : Math.max(0, Number(retainedAmount) || 0);
  const maxRetainable = Math.max(total, billAmount);
  const additionalCashOnCancel = Math.max(0, parsedRetained - alreadyPaid);
  const isCancelledMode = status === "cancelled";
  const shouldShowBankBox =
    ((status === "received" || status === "partial received") && currentDue > 0) ||
    (isCancelledMode && additionalCashOnCancel > 0);

  const handleStatusChoice = (nextStatus) => {
    setStatus(nextStatus);
    if (nextStatus === "cancelled") {
      setRetainedAmount(String(alreadyPaid));
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (status === "partial received") {
      const added = Number(receivedAmount);
      if (!added || added <= 0) {
        return toast.error("Please enter a valid partial amount received.");
      }
      if (added > currentDue && currentDue > 0) {
        return toast.error(
          `Received amount cannot exceed current balance due (₹${currentDue.toLocaleString("en-IN")})`
        );
      }
    }

    if (isCancelledMode) {
      const val = Number(retainedAmount === "" ? 0 : retainedAmount);
      if (isNaN(val) || val < 0 || val > maxRetainable) {
        return toast.error(
          `Partial paid / retained amount must be between ₹0 and ₹${maxRetainable.toLocaleString("en-IN")}.`
        );
      }
    }

    try {
      setSubmitting(true);
      const payload = isCancelledMode
        ? {
            status: "cancelled",
            retainedAmount: parsedRetained,
            cancellationReason: cancellationReason.trim(),
            cashAccountId:
              additionalCashOnCancel > 0 && recordInBank ? cashAccountId : null,
            notes: cancellationReason.trim() || `Cancelled ${invoice.invoiceNumber}`,
          }
        : {
            status,
            receivedAmount:
              status === "partial received" ? Number(receivedAmount) : currentDue,
            cashAccountId: recordInBank ? cashAccountId : null,
            notes,
          };

      const res = await updateInvoiceStatusAPI(invoice._id, payload);
      if (res.data?.success) {
        toast.success(
          isCancelledMode
            ? `Invoice ${invoice.invoiceNumber} moved to Cancelled`
            : `Invoice status updated to ${status}`
        );
        onUpdated();
        onClose();
      }
    } catch (err) {
      toast.error(err?.response?.data?.message || err?.message || "Failed to update status");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className={styles.backdrop} onClick={onClose}>
      <div
        className={styles.dialog}
        style={{ maxWidth: "540px", padding: "0" }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className={styles.header}>
          <div className={styles.titleArea}>
            <div
              className={styles.iconBadge}
              style={{
                background: isCancelledMode ? "#fef2f2" : "#ecfdf5",
                color: isCancelledMode ? "#dc2626" : "#0f5c44",
              }}
            >
              {isCancelledMode ? <FiXCircle size={16} /> : <FiCheckCircle size={16} />}
            </div>
            <span className={styles.titleText}>
              {isCancelledMode ? "Cancel Invoice" : "Update Invoice Status"}:{" "}
              {invoice.invoiceNumber}
            </span>
          </div>
          <button type="button" className={styles.closeBtn} onClick={onClose}>
            <FiX size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit} style={{ padding: "20px" }}>
          {/* Client & Amount summary strip */}
          <div
            style={{
              background: "#f8fafc",
              border: "1px solid #e2e8f0",
              borderRadius: "10px",
              padding: "14px 16px",
              marginBottom: "18px",
              display: "grid",
              gridTemplateColumns: "1fr 1fr 1fr",
              gap: "10px",
              textAlign: "center",
            }}
          >
            <div>
              <div style={{ fontSize: "0.7rem", color: "#64748b", fontWeight: 700 }}>
                TOTAL AMOUNT
              </div>
              <div style={{ fontSize: "1rem", fontWeight: 800, color: "#0f172a" }}>
                ₹{total.toLocaleString("en-IN")}
              </div>
            </div>
            <div>
              <div style={{ fontSize: "0.7rem", color: "#64748b", fontWeight: 700 }}>
                {alreadyPaid > 0 ? "ALREADY PAID" : "INVOICE TYPE"}
              </div>
              <div style={{ fontSize: "0.95rem", fontWeight: 800, color: "#0f5c44", marginTop: "2px" }}>
                {alreadyPaid > 0
                  ? `₹${alreadyPaid.toLocaleString("en-IN")}`
                  : (invoiceType || "REGULAR").toUpperCase()}
              </div>
            </div>
            <div>
              <div style={{ fontSize: "0.7rem", color: "#991b1b", fontWeight: 700 }}>
                CURRENT DUE
              </div>
              <div style={{ fontSize: "1.05rem", fontWeight: 800, color: currentDue > 0 ? "#dc2626" : "#059669", marginTop: "2px" }}>
                ₹{currentDue.toLocaleString("en-IN")}
              </div>
            </div>
          </div>

          {/* Status Choice */}
          <div style={{ marginBottom: "16px" }}>
            <label style={{ fontSize: "0.8125rem", fontWeight: 700, display: "block", marginBottom: "8px" }}>
              Select Invoice Status
            </label>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "8px" }}>
              <button
                type="button"
                onClick={() => handleStatusChoice("received")}
                style={{
                  padding: "10px",
                  borderRadius: "8px",
                  border: status === "received" ? "2px solid #0f5c44" : "1px solid #cbd5e1",
                  background: status === "received" ? "#ecfdf5" : "#ffffff",
                  color: status === "received" ? "#065f46" : "#475569",
                  fontWeight: 700,
                  fontSize: "0.8125rem",
                  cursor: "pointer",
                }}
              >
                Received (Full)
              </button>
              <button
                type="button"
                onClick={() => handleStatusChoice("partial received")}
                style={{
                  padding: "10px",
                  borderRadius: "8px",
                  border: status === "partial received" ? "2px solid #7c3aed" : "1px solid #cbd5e1",
                  background: status === "partial received" ? "#f5f3ff" : "#ffffff",
                  color: status === "partial received" ? "#6d28d9" : "#475569",
                  fontWeight: 700,
                  fontSize: "0.8125rem",
                  cursor: "pointer",
                }}
              >
                Partial Received
              </button>
              <button
                type="button"
                onClick={() => handleStatusChoice("pending")}
                style={{
                  padding: "10px",
                  borderRadius: "8px",
                  border: status === "pending" ? "2px solid #d97706" : "1px solid #cbd5e1",
                  background: status === "pending" ? "#fffbeb" : "#ffffff",
                  color: status === "pending" ? "#b45309" : "#475569",
                  fontWeight: 700,
                  fontSize: "0.8125rem",
                  cursor: "pointer",
                }}
              >
                Pending / Unpaid
              </button>
              <button
                type="button"
                onClick={() => handleStatusChoice("cancelled")}
                style={{
                  padding: "10px",
                  borderRadius: "8px",
                  border: status === "cancelled" ? "2px solid #dc2626" : "1px solid #cbd5e1",
                  background: status === "cancelled" ? "#fef2f2" : "#ffffff",
                  color: status === "cancelled" ? "#b91c1c" : "#475569",
                  fontWeight: 700,
                  fontSize: "0.8125rem",
                  cursor: "pointer",
                }}
              >
                Cancelled
              </button>
            </div>
          </div>

          {/* Partial Amount Input */}
          {status === "partial received" && (
            <div style={{ marginBottom: "16px" }}>
              <label style={{ fontSize: "0.8125rem", fontWeight: 700, display: "block", marginBottom: "6px" }}>
                Partial Amount Received Now (₹) <span style={{ color: "red" }}>*</span>
              </label>
              <input
                type="number"
                max={currentDue}
                placeholder="Enter amount collected"
                value={receivedAmount}
                onChange={(e) => setReceivedAmount(e.target.value)}
                style={{
                  width: "100%",
                  padding: "10px 12px",
                  borderRadius: "8px",
                  border: "1px solid #cbd5e1",
                  fontSize: "0.875rem",
                  boxSizing: "border-box",
                }}
                required
              />
              <span style={{ fontSize: "0.75rem", color: "#64748b", marginTop: "4px", display: "block" }}>
                Remaining balance after this collection:{" "}
                <strong>
                  ₹{Math.max(0, currentDue - (Number(receivedAmount) || 0)).toLocaleString("en-IN")}
                </strong>
              </span>
            </div>
          )}

          {/* Cancel with Partial / Advance Retained Amount */}
          {isCancelledMode && (
            <div
              style={{
                marginBottom: "16px",
                background: "#fef2f2",
                border: "1px solid #fecaca",
                borderRadius: "10px",
                padding: "14px",
              }}
            >
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "8px", marginBottom: "6px", flexWrap: "wrap" }}>
                <label style={{ fontSize: "0.8125rem", fontWeight: 700, color: "#991b1b" }}>
                  Partial / Advance Amount Paid & Retained (₹)
                </label>
                <div style={{ display: "flex", gap: "6px" }}>
                  <button
                    type="button"
                    onClick={() => setRetainedAmount("0")}
                    style={{
                      padding: "3px 8px",
                      fontSize: "0.72rem",
                      fontWeight: 700,
                      borderRadius: "6px",
                      border: "1px solid #fca5a5",
                      background: "#ffffff",
                      color: "#991b1b",
                      cursor: "pointer",
                    }}
                  >
                    ₹0 Paid
                  </button>
                  <button
                    type="button"
                    onClick={() => setRetainedAmount(String(Math.round(billAmount / 2)))}
                    style={{
                      padding: "3px 8px",
                      fontSize: "0.72rem",
                      fontWeight: 700,
                      borderRadius: "6px",
                      border: "1px solid #fca5a5",
                      background: "#ffffff",
                      color: "#991b1b",
                      cursor: "pointer",
                    }}
                  >
                    50% (₹{Math.round(billAmount / 2).toLocaleString("en-IN")})
                  </button>
                </div>
              </div>

              <input
                type="number"
                min="0"
                max={maxRetainable}
                placeholder="Enter non-refundable amount paid by client (0 if unpaid)"
                value={retainedAmount}
                onChange={(e) => setRetainedAmount(e.target.value)}
                style={{
                  width: "100%",
                  padding: "10px 12px",
                  borderRadius: "8px",
                  border: "1px solid #fca5a5",
                  background: "#ffffff",
                  fontSize: "0.875rem",
                  boxSizing: "border-box",
                }}
              />
              <span style={{ fontSize: "0.75rem", color: "#7f1d1d", marginTop: "6px", display: "block", lineHeight: 1.4 }}>
                Studio keeps <strong>₹{parsedRetained.toLocaleString("en-IN")}</strong> (non-refundable). Remaining balance due becomes <strong>₹0</strong> and this invoice moves to the Cancelled section.
              </span>
            </div>
          )}

          {/* Deposit to Bank Account checkbox */}
          {shouldShowBankBox && (
            <div style={{ marginBottom: "16px", background: "#f8fafc", padding: "12px", borderRadius: "8px" }}>
              <label style={{ display: "flex", alignItems: "center", gap: "8px", cursor: "pointer", fontSize: "0.85rem", fontWeight: 600 }}>
                <input
                  type="checkbox"
                  checked={recordInBank}
                  onChange={(e) => setRecordInBank(e.target.checked)}
                />
                {isCancelledMode
                  ? `Credit retained ₹${additionalCashOnCancel.toLocaleString("en-IN")} to Studio Bank / Cash Account`
                  : "Credit to Studio Bank / Cash Account"}
              </label>

              {recordInBank && (
                <div style={{ marginTop: "10px" }}>
                  <select
                    value={cashAccountId}
                    onChange={(e) => setCashAccountId(e.target.value)}
                    style={{
                      width: "100%",
                      padding: "8px 12px",
                      borderRadius: "6px",
                      border: "1px solid #cbd5e1",
                      fontSize: "0.8125rem",
                      background: "#ffffff",
                    }}
                  >
                    {accounts.map((a) => (
                      <option key={a._id} value={a._id}>
                        {a.name} ({a.type}) — Current: ₹{(a.currentBalance || 0).toLocaleString("en-IN")}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>
          )}

          <div style={{ marginBottom: "20px" }}>
            <label style={{ fontSize: "0.8125rem", fontWeight: 700, display: "block", marginBottom: "6px" }}>
              {isCancelledMode ? "Cancellation Reason / Note" : "Reference / Payment Notes"}
            </label>
            <input
              type="text"
              placeholder={
                isCancelledMode
                  ? "e.g. Client dropped project after paying 50% advance"
                  : "e.g. Received via NEFT / GPay / Cash"
              }
              value={isCancelledMode ? cancellationReason : notes}
              onChange={(e) =>
                isCancelledMode
                  ? setCancellationReason(e.target.value)
                  : setNotes(e.target.value)
              }
              style={{
                width: "100%",
                padding: "10px 12px",
                borderRadius: "8px",
                border: "1px solid #cbd5e1",
                fontSize: "0.875rem",
                boxSizing: "border-box",
              }}
            />
          </div>

          <div style={{ display: "flex", justifyContent: "flex-end", gap: "10px" }}>
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              style={{
                padding: "8px 16px",
                borderRadius: "8px",
                border: "1px solid #cbd5e1",
                background: "#ffffff",
                cursor: "pointer",
                fontSize: "0.875rem",
                fontWeight: 600,
              }}
            >
              Close
            </button>
            <button
              type="submit"
              disabled={submitting}
              style={{
                padding: "8px 18px",
                borderRadius: "8px",
                background: isCancelledMode ? "#dc2626" : "#0f5c44",
                color: "#ffffff",
                border: "none",
                cursor: "pointer",
                fontSize: "0.875rem",
                fontWeight: 700,
              }}
            >
              {submitting
                ? "Updating..."
                : isCancelledMode
                ? "Confirm & Cancel Invoice"
                : "Save Payment Status"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

