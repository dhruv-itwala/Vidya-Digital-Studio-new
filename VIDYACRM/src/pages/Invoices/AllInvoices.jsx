// VIDYACRM/src/pages/Invoices/AllInvoices.jsx
import React, { useEffect, useState, useMemo } from "react";
import { Link, useLocation } from "react-router-dom";
import Loader from "../../components/Loader/Loader";
import InvoicePreviewModal from "./InvoicePreviewModal";
import InvoiceStatusModal from "./InvoiceStatusModal";
import { getAllInvoicesAPI, deleteInvoiceAPI } from "../../api/invoice.api";
import styles from "./AllInvoices.module.css";
import toast from "react-hot-toast";
import {
  FiPlus,
  FiSearch,
  FiRefreshCw,
  FiExternalLink,
  FiEdit2,
  FiTrash2,
  FiFileText,
  FiDollarSign,
  FiClock,
  FiCheckCircle,
  FiAlertCircle,
  FiXCircle,
} from "react-icons/fi";

export default function AllInvoices() {
  const [invoices, setInvoices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [activeSection, setActiveSection] = useState("active"); // "active" | "cancelled"
  const [statusFilter, setStatusFilter] = useState("all");
  const [deletingId, setDeletingId] = useState(null);

  // Preview modal state
  const [previewOpen, setPreviewOpen] = useState(false);
  const [previewInv, setPreviewInv] = useState(null);

  // Status modal state
  const [statusModalOpen, setStatusModalOpen] = useState(false);
  const [statusInv, setStatusInv] = useState(null);
  const [statusModalInitial, setStatusModalInitial] = useState("received");

  const location = useLocation();
  const basePath = location.pathname.startsWith("/hr") ? "/hr/invoices" : "/admin/invoices";

  useEffect(() => {
    fetchInvoices();
  }, []);

  const fetchInvoices = async () => {
    try {
      setLoading(true);
      const res = await getAllInvoicesAPI();
      if (res.data?.success) {
        setInvoices(res.data.data || []);
      }
    } catch (err) {
      toast.error(err?.response?.data?.message || err?.message || "Failed to load invoices");
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (id, invNum) => {
    if (deletingId) return;
    const ok = window.confirm(`Are you sure you want to delete invoice ${invNum}? This action cannot be undone.`);
    if (!ok) return;

    try {
      setDeletingId(id);
      await deleteInvoiceAPI(id);
      setInvoices((prev) => prev.filter((inv) => inv._id !== id));
      toast.success(`Invoice ${invNum} removed successfully`);
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to delete invoice");
    } finally {
      setDeletingId(null);
    }
  };

  const handleOpenPreview = (inv) => {
    setPreviewInv(inv);
    setPreviewOpen(true);
  };

  // KPIs
  const stats = useMemo(() => {
    let totalBilled = 0;
    let totalCollected = 0;
    let totalPending = 0;
    let activeCount = 0;
    let cancelledCount = 0;
    let retainedCancelled = 0;

    invoices.forEach((inv) => {
      const bill =
        Number(inv.amountToBePaid) ||
        (inv.invoiceType === "advance"
          ? Number(inv.advanceAmount) || Number(inv.totalAmount) || 0
          : Number(inv.totalAmount) || 0);

      const st = (inv.status || "unpaid").toLowerCase();
      const recordedPaid = Number(inv.paidAmount) || 0;

      if (st === "cancelled") {
        cancelledCount += 1;
        retainedCancelled += recordedPaid;
        totalCollected += recordedPaid;
        return;
      }

      activeCount += 1;
      totalBilled += Number(inv.totalAmount || 0);
      if (st === "paid" || st === "received") {
        totalCollected += recordedPaid > 0 ? recordedPaid : bill;
      } else if (st === "partial" || st === "partial received") {
        const partialPaid = Math.min(bill, recordedPaid);
        totalCollected += partialPaid;
        totalPending += Math.max(0, bill - partialPaid);
      } else {
        totalPending += bill;
      }
    });

    return {
      count: activeCount,
      cancelledCount,
      retainedCancelled,
      billed: totalBilled,
      collected: totalCollected,
      pending: totalPending,
    };
  }, [invoices]);

  // Filtering
  const filteredInvoices = useMemo(() => {
    let result = invoices.filter((inv) => {
      const st = (inv.status || "unpaid").toLowerCase();
      return activeSection === "cancelled" ? st === "cancelled" : st !== "cancelled";
    });

    if (activeSection === "active" && statusFilter !== "all") {
      result = result.filter((inv) => {
        const st = (inv.status || "unpaid").toLowerCase();
        if (statusFilter === "partial") {
          return st === "partial" || st === "partial received";
        }
        return st === statusFilter;
      });
    }

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      result = result.filter((inv) => {
        const num = (inv.invoiceNumber || "").toLowerCase();
        const client = (inv.client?.name || "").toLowerCase();
        const comp = (inv.client?.companyName || "").toLowerCase();
        return num.includes(q) || client.includes(q) || comp.includes(q);
      });
    }

    return result;
  }, [invoices, searchQuery, statusFilter, activeSection]);

  if (loading) return <Loader />;

  return (
    <div className="masterContainer">
      <div className={styles.container}>
        {/* Header */}
        <div className={styles.header}>
          <div className={styles.titleArea}>
            <h1 className={styles.title}>Client Invoices</h1>
            <p className={styles.subtitle}>
              Generate, monitor, and manage official GST and advance client invoices.
            </p>
          </div>
          <Link to={`${basePath}/create-invoice`} className={styles.createBtn}>
            <FiPlus size={16} />
            <span>Create New Invoice</span>
          </Link>
        </div>

        {/* KPI Stats Strip */}
        <div className={styles.metricsGrid}>
          <div className={styles.metricCard}>
            <div className={`${styles.metricIconWrap} ${styles.iconGreen}`}>
              <FiFileText />
            </div>
            <div className={styles.metricInfo}>
              <span className={styles.metricLabel}>Active Invoices</span>
              <span className={styles.metricValue}>{stats.count}</span>
            </div>
          </div>

          <div className={styles.metricCard}>
            <div className={`${styles.metricIconWrap} ${styles.iconBlue}`}>
              <FiDollarSign />
            </div>
            <div className={styles.metricInfo}>
              <span className={styles.metricLabel}>Total Invoiced</span>
              <span className={styles.metricValue}>₹{stats.billed.toLocaleString("en-IN")}</span>
            </div>
          </div>

          <div className={styles.metricCard}>
            <div className={`${styles.metricIconWrap} ${styles.iconGreen}`}>
              <FiCheckCircle />
            </div>
            <div className={styles.metricInfo}>
              <span className={styles.metricLabel}>Collected / Retained</span>
              <span className={styles.metricValue}>₹{stats.collected.toLocaleString("en-IN")}</span>
            </div>
          </div>

          <div className={styles.metricCard}>
            <div className={`${styles.metricIconWrap} ${styles.iconRed}`}>
              <FiClock />
            </div>
            <div className={styles.metricInfo}>
              <span className={styles.metricLabel}>Pending Payments</span>
              <span className={styles.metricValue}>₹{stats.pending.toLocaleString("en-IN")}</span>
            </div>
          </div>
        </div>

        {/* Section Tabs: Active vs Cancelled */}
        <div className={styles.sectionTabs}>
          <button
            type="button"
            className={`${styles.sectionTab} ${
              activeSection === "active" ? styles.sectionTabActive : ""
            }`}
            onClick={() => setActiveSection("active")}
          >
            <span>Active Invoices</span>
            <span className={styles.tabCount}>{stats.count}</span>
          </button>

          <button
            type="button"
            className={`${styles.sectionTab} ${
              activeSection === "cancelled" ? styles.sectionTabCancelledActive : ""
            }`}
            onClick={() => setActiveSection("cancelled")}
          >
            <FiXCircle size={14} />
            <span>Cancelled</span>
            <span className={`${styles.tabCount} ${styles.tabCountCancelled}`}>
              {stats.cancelledCount}
            </span>
          </button>

          {activeSection === "cancelled" && stats.retainedCancelled > 0 && (
            <span className={styles.retainedBanner}>
              Non-refundable retained: ₹{stats.retainedCancelled.toLocaleString("en-IN")}
            </span>
          )}
        </div>

        {/* Controls / Filter Bar */}
        <div className={styles.filterBar}>
          <div className={styles.searchWrap}>
            <FiSearch className={styles.searchIcon} />
            <input
              type="text"
              placeholder="Search by Invoice #, Client, or Company..."
              className={styles.searchInput}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>

          <div className={styles.filterActions}>
            {activeSection === "active" && (
              <select
                className={styles.selectControl}
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
              >
                <option value="all">All Payment Statuses</option>
                <option value="paid">Paid</option>
                <option value="partial">Partial</option>
                <option value="unpaid">Unpaid</option>
              </select>
            )}

            <button
              type="button"
              className={styles.refreshBtn}
              onClick={fetchInvoices}
              title="Refresh Invoices"
            >
              <FiRefreshCw size={13} />
              <span>Refresh</span>
            </button>
          </div>
        </div>

        {/* Table */}
        <div className={styles.tableWrapper}>
          {filteredInvoices.length > 0 ? (
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>Invoice #</th>
                  <th>Issue Date</th>
                  <th>Billed To</th>
                  <th>Total Amount</th>
                  <th>Advance / Current Due</th>
                  <th>Status</th>
                  <th style={{ textAlign: "right" }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredInvoices.map((inv) => {
                  const status = (inv.status || "unpaid").toLowerCase();
                  const isPaid = status === "paid" || status === "received";
                  const isCancelled = status === "cancelled";
                  const isPartial = status === "partial" || status === "partial received";
                  let badgeClass = styles.statusUnpaid;
                  if (isCancelled) badgeClass = styles.statusCancelled;
                  else if (isPaid) badgeClass = styles.statusPaid;
                  else if (isPartial) badgeClass = styles.statusPartial;

                  const total = Number(inv.totalAmount || 0);
                  const advance = Number(inv.advanceAmount || 0);
                  const paidAmount = Number(inv.paidAmount || 0);
                  const remaining =
                    typeof inv.remainingAmount === "number"
                      ? inv.remainingAmount
                      : Math.max(0, total - advance);

                  // Detect type with fallback for old invoices
                  const isAdvance =
                    inv.invoiceType === "advance" ||
                    (!inv.invoiceType && advance > 0 && advance < total);
                  const isRemaining = inv.invoiceType === "remaining";

                  const billAmount =
                    Number(inv.amountToBePaid) ||
                    (isAdvance ? advance || total : isRemaining ? remaining : total);

                  // Calculate exact current due
                  const currentDue =
                    isPaid || isCancelled
                      ? 0
                      : isPartial && paidAmount > 0
                      ? Math.max(0, billAmount - paidAmount)
                      : typeof inv.remainingAmount === "number" && inv.remainingAmount > 0
                      ? inv.remainingAmount
                      : Math.max(0, billAmount - paidAmount);

                  return (
                    <tr key={inv._id || inv.invoiceNumber}>
                      <td>
                        <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
                          <span className={styles.invBadge}>{inv.invoiceNumber}</span>
                          {isAdvance && (
                            <span style={{ fontSize: "10px", fontWeight: 700, color: "#0369a1", background: "#e0f2fe", padding: "1px 6px", borderRadius: "4px", width: "fit-content" }}>
                              Advance Inv
                            </span>
                          )}
                          {isRemaining && (
                            <span style={{ fontSize: "10px", fontWeight: 700, color: "#6b21a8", background: "#f3e8ff", padding: "1px 6px", borderRadius: "4px", width: "fit-content" }}>
                              Remaining Inv
                            </span>
                          )}
                          {!isAdvance && !isRemaining && (
                            <span style={{ fontSize: "10px", fontWeight: 700, color: "#475569", background: "#f1f5f9", padding: "1px 6px", borderRadius: "4px", width: "fit-content" }}>
                              Full Inv
                            </span>
                          )}
                        </div>
                      </td>
                      <td>{inv.invoiceDate || "—"}</td>
                      <td>
                        <div className={styles.clientBlock}>
                          <span className={styles.clientCompany}>
                            {inv.client?.companyName || inv.client?.name || "Untitled Client"}
                          </span>
                          {inv.client?.companyName && inv.client?.name && (
                            <span className={styles.clientName}>{inv.client.name}</span>
                          )}
                        </div>
                      </td>
                      <td>
                        <strong style={{ fontVariantNumeric: "tabular-nums" }}>
                          ₹{total.toLocaleString("en-IN")}
                        </strong>
                      </td>
                      <td>
                        <div className={styles.amountGroup}>
                          {isCancelled ? (
                            <>
                              <span
                                style={{
                                  color: paidAmount > 0 ? "#059669" : "#64748b",
                                  fontWeight: 700,
                                }}
                              >
                                {paidAmount > 0
                                  ? `Retained: ₹${paidAmount.toLocaleString("en-IN")}`
                                  : "Paid: ₹0"}
                              </span>
                              <span style={{ fontSize: "11px", color: "#64748b" }}>
                                Due: ₹0 (Cancelled)
                              </span>
                              {inv.cancellationReason && (
                                <span
                                  style={{
                                    fontSize: "11px",
                                    color: "#991b1b",
                                    marginTop: "2px",
                                    maxWidth: "220px",
                                  }}
                                >
                                  {inv.cancellationReason}
                                </span>
                              )}
                            </>
                          ) : isAdvance ? (
                            <>
                              <span style={{ color: "#0f5c44", fontWeight: 700 }}>
                                Pay: ₹{(inv.amountToBePaid || advance || total).toLocaleString("en-IN")}
                              </span>
                              {paidAmount > 0 && !isPaid && (
                                <span style={{ fontSize: "11px", color: "#059669", fontWeight: 600 }}>
                                  Paid: ₹{paidAmount.toLocaleString("en-IN")}
                                </span>
                              )}
                              {currentDue > 0 ? (
                                <span className={styles.amountBalance} style={{ color: "#dc2626", fontWeight: 700 }}>
                                  Due: ₹{currentDue.toLocaleString("en-IN")}
                                </span>
                              ) : (
                                <span style={{ color: "#059669", fontSize: "11px", fontWeight: 700 }}>
                                  Paid
                                </span>
                              )}
                            </>
                          ) : isRemaining ? (
                            <>
                              <span style={{ color: "#0f5c44", fontWeight: 700 }}>
                                Balance: ₹{(inv.amountToBePaid || currentDue || remaining).toLocaleString("en-IN")}
                              </span>
                              {advance > 0 && (
                                <span style={{ fontSize: "11px", color: "#64748b" }}>
                                  Adv: ₹{advance.toLocaleString("en-IN")}
                                </span>
                              )}
                              {paidAmount > 0 && !isPaid && (
                                <span style={{ fontSize: "11px", color: "#059669", fontWeight: 600 }}>
                                  Paid: ₹{paidAmount.toLocaleString("en-IN")}
                                </span>
                              )}
                              {currentDue > 0 && (
                                <span className={styles.amountBalance} style={{ color: "#dc2626", fontWeight: 700 }}>
                                  Due: ₹{currentDue.toLocaleString("en-IN")}
                                </span>
                              )}
                            </>
                          ) : (
                            // Old invoices or regular/full invoices
                            <>
                              {(paidAmount > 0 || advance > 0) && (
                                <span style={{ fontSize: "11px", color: "#0f5c44", fontWeight: 600 }}>
                                  {paidAmount > 0
                                    ? `Paid: ₹${paidAmount.toLocaleString("en-IN")}`
                                    : `Adv: ₹${advance.toLocaleString("en-IN")}`}
                                </span>
                              )}
                              <span className={styles.amountBalance} style={{ color: currentDue > 0 ? "#dc2626" : "#059669", fontWeight: 700 }}>
                                {currentDue > 0 ? `Due: ₹${currentDue.toLocaleString("en-IN")}` : "Paid in Full"}
                              </span>
                            </>
                          )}
                        </div>
                      </td>
                      <td>
                        <span className={`${styles.statusBadge} ${badgeClass}`}>
                          {status}
                        </span>
                      </td>
                      <td>
                        <div className={styles.actionsCell} style={{ justifyContent: "flex-end" }}>
                          {!isCancelled && (isAdvance || (remaining > 0 && !isRemaining)) && (
                            <Link
                              to={`${basePath}/create-invoice?parentInvoiceId=${inv._id}`}
                              className={styles.tableActionBtn}
                              style={{ color: "#6b21a8", borderColor: "#e9d5ff", background: "#faf5ff" }}
                              title="Generate Remaining Balance Invoice"
                            >
                              <FiPlus size={13} />
                              <span>Remaining Inv</span>
                            </Link>
                          )}

                          <button
                            type="button"
                            className={styles.tableActionBtn}
                            style={{ color: "#0f5c44", borderColor: "#a7f3d0", background: "#f0fdf4" }}
                            onClick={() => {
                              setStatusInv(inv);
                              setStatusModalInitial(isCancelled ? "cancelled" : "received");
                              setStatusModalOpen(true);
                            }}
                            title="Update Status / Reopen Invoice"
                          >
                            <FiCheckCircle size={13} />
                            <span>Status</span>
                          </button>

                          {!isCancelled && (
                            <button
                              type="button"
                              className={styles.tableActionBtn}
                              style={{ color: "#b91c1c", borderColor: "#fecaca", background: "#fef2f2" }}
                              onClick={() => {
                                setStatusInv(inv);
                                setStatusModalInitial("cancelled");
                                setStatusModalOpen(true);
                              }}
                              title="Cancel Invoice (with optional partial paid retained)"
                            >
                              <FiXCircle size={13} />
                              <span>Cancel</span>
                            </button>
                          )}

                          {inv.pdfUrl && (
                            <button
                              type="button"
                              className={styles.tableActionBtn}
                              onClick={() => handleOpenPreview(inv)}
                              title="View Document"
                            >
                              <FiExternalLink size={13} />
                              <span>View PDF</span>
                            </button>
                          )}

                          {!isCancelled && (
                            <Link
                              to={`${basePath}/${inv._id}/edit`}
                              className={styles.tableActionBtn}
                              title="Edit & Regenerate Invoice"
                            >
                              <FiEdit2 size={13} />
                              <span>Edit</span>
                            </Link>
                          )}

                          <button
                            type="button"
                            className={`${styles.tableActionBtn} ${styles.deleteBtn}`}
                            onClick={() => handleDelete(inv._id, inv.invoiceNumber)}
                            disabled={deletingId === inv._id}
                            title="Delete Invoice"
                          >
                            <FiTrash2 size={13} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          ) : (
            <div className={styles.emptyState}>
              <FiAlertCircle size={36} style={{ color: "var(--color-primary)" }} />
              <div className={styles.emptyTitle}>
                {activeSection === "cancelled"
                  ? "No Cancelled Invoices"
                  : "No Invoices Found"}
              </div>
              <p>
                {activeSection === "cancelled"
                  ? "Cancelled invoices (including prepaid invoices with retained partial payments) will appear here."
                  : searchQuery || statusFilter !== "all"
                  ? "No invoices match your current filter. Try clearing your search."
                  : "You haven't generated any invoices yet. Click '+ Create New Invoice' above to get started."}
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Invoice Document Preview Modal */}
      {previewInv && (
        <InvoicePreviewModal
          isOpen={previewOpen}
          status="success"
          pdfUrl={previewInv.pdfUrl}
          invoiceNumber={previewInv.invoiceNumber}
          onClose={() => {
            setPreviewOpen(false);
            setPreviewInv(null);
          }}
        />
      )}

      {/* Invoice Status Update Modal */}
      {statusInv && (
        <InvoiceStatusModal
          isOpen={statusModalOpen}
          invoice={statusInv}
          initialStatus={statusModalInitial}
          onClose={() => {
            setStatusModalOpen(false);
            setStatusInv(null);
          }}
          onUpdated={fetchInvoices}
        />
      )}
    </div>
  );
}

