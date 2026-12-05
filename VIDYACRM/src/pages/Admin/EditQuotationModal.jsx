import React, { useEffect, useMemo, useState } from "react";
import toast from "react-hot-toast";
import { FiPlus, FiTrash2, FiX, FiSave } from "react-icons/fi";
import { getServicePricesAPI, updateQuoteAPI } from "../../api/admin.api";
import InlineLoader from "../../components/UI/InlineLoader";
import styles from "./EditQuotationModal.module.css";

const UNIT_TYPES = [
  "perWord",
  "perPage",
  "perPost",
  "perVideo",
  "perScript",
  "perReel",
  "perMinute",
  "perSecond",
  "perPlatform",
  "perItem",
  "perScreen",
  "perAd",
  "perRender",
  "perDesign",
  "perTemplate",
  "perBanner",
  "perThumbnail",
];

const SPECIAL_CATEGORIES = ["Content Production", "Content Distribution"];

export default function EditQuotationModal({ quote, onClose, onUpdated }) {
  const [client, setClient] = useState({
    name: quote?.client?.name || "",
    email: quote?.client?.email || "",
    contact: quote?.client?.contact || "",
    designation: quote?.client?.designation || "",
    address: quote?.client?.address || "",
  });

  const [items, setItems] = useState(() =>
    (quote?.items || []).map((item, idx) => {
      const qty = Number(item.quantity) || 1;
      const total = Number(item.total) || 0;
      return {
        _key: `${idx}_${Date.now()}`,
        category: item.category || "",
        service: item.service || "",
        description: Array.isArray(item.description)
          ? item.description.join("\n")
          : item.description || "",
        quantity: qty,
        option: item.option || null,
        unitPrice:
          item.unitPrice !== undefined && item.unitPrice !== null
            ? Number(item.unitPrice)
            : total / qty,
        total,
      };
    })
  );

  const [duration, setDuration] = useState(quote?.duration || "");
  const [notes, setNotes] = useState(() =>
    Array.isArray(quote?.notes) ? quote.notes.join("\n") : quote?.notes || ""
  );
  const [sendEmail, setSendEmail] = useState(false);
  const [saving, setSaving] = useState(false);

  // Catalog service selector state
  const [catalog, setCatalog] = useState({});
  const [selCat, setSelCat] = useState("");
  const [selService, setSelService] = useState("");
  const [selOption, setSelOption] = useState("");
  const [selQty, setSelQty] = useState(1);

  useEffect(() => {
    let active = true;
    getServicePricesAPI()
      .then((res) => {
        if (!active) return;
        const docs = res?.data?.data || [];
        const merged = {};
        for (const doc of docs) {
          if (!doc || typeof doc !== "object") continue;
          const { _id, ...rest } = doc;
          Object.assign(merged, rest);
        }
        setCatalog(merged);
      })
      .catch(() => {
        // Non-blocking: custom row / editing existing items still works
      });
    return () => {
      active = false;
    };
  }, []);

  const subtotal = useMemo(
    () => items.reduce((sum, item) => sum + (Number(item.total) || 0), 0),
    [items]
  );

  const hasSpecialCategory = useMemo(
    () => items.some((i) => SPECIAL_CATEGORIES.includes(i.category)),
    [items]
  );

  const selectedServiceMeta = selCat && selService ? catalog[selCat]?.[selService] : null;

  const handleAddCatalogItem = () => {
    if (!selCat || !selService || !selectedServiceMeta) {
      return toast.error("Please select a category and service.");
    }
    if (selectedServiceMeta.priceType === "multiOption" && !selOption) {
      return toast.error("Please select a service option.");
    }
    const isUnit = UNIT_TYPES.includes(selectedServiceMeta.priceType);
    const qty = isUnit ? Math.max(1, Number(selQty) || 1) : 1;
    const unitPrice =
      selectedServiceMeta.priceType === "multiOption"
        ? Number(selectedServiceMeta.options?.[selOption] || 0)
        : selectedServiceMeta.priceType === "range"
        ? Number(selectedServiceMeta.priceRange?.[0] || 0)
        : Number(selectedServiceMeta.price || 0);

    const newItem = {
      _key: `new_${Date.now()}`,
      category: selCat,
      service: selService,
      description: Array.isArray(selectedServiceMeta.description)
        ? selectedServiceMeta.description.join("\n")
        : selectedServiceMeta.description || "",
      quantity: qty,
      option: selectedServiceMeta.priceType === "multiOption" ? selOption : null,
      unitPrice,
      total: unitPrice * qty,
    };

    setItems((prev) => [...prev, newItem]);
    setSelCat("");
    setSelService("");
    setSelOption("");
    setSelQty(1);
  };

  const handleAddCustomRow = () => {
    setItems((prev) => [
      ...prev,
      {
        _key: `custom_${Date.now()}`,
        category: "Custom",
        service: "",
        description: "",
        quantity: 1,
        option: null,
        unitPrice: 0,
        total: 0,
      },
    ]);
  };

  const handleItemChange = (index, field, value) => {
    setItems((prev) =>
      prev.map((row, i) => {
        if (i !== index) return row;
        const updated = { ...row, [field]: value };
        if (field === "quantity") {
          const qty = Math.max(1, Number(value) || 1);
          updated.quantity = qty;
          updated.total = qty * (Number(updated.unitPrice) || 0);
        } else if (field === "unitPrice") {
          const unit = Math.max(0, Number(value) || 0);
          updated.unitPrice = unit;
          updated.total = (Number(updated.quantity) || 1) * unit;
        } else if (field === "total") {
          const tot = Math.max(0, Number(value) || 0);
          updated.total = tot;
          const qty = Number(updated.quantity) || 1;
          updated.unitPrice = tot / qty;
        }
        return updated;
      })
    );
  };

  const handleRemoveItem = (index) => {
    setItems((prev) => prev.filter((_, i) => i !== index));
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!client.name.trim()) {
      return toast.error("Client name is required.");
    }
    if (client.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(client.email.trim())) {
      return toast.error("Please enter a valid email address.");
    }
    if (items.length === 0) {
      return toast.error("At least one service item is required.");
    }
    if (items.some((it) => !it.category.trim() || !it.service.trim())) {
      return toast.error("Every row must have a category and service name.");
    }
    if (sendEmail && !client.email.trim()) {
      return toast.error("Client email is required when Send Email is checked.");
    }

    try {
      setSaving(true);
      const formattedItems = items.map(({ _key, ...rest }) => ({
        ...rest,
        category: rest.category.trim(),
        service: rest.service.trim(),
        description: rest.description.includes("\n")
          ? rest.description
              .split("\n")
              .map((d) => d.trim())
              .filter(Boolean)
          : rest.description,
        quantity: Number(rest.quantity) || 1,
        unitPrice: Number(rest.unitPrice) || 0,
        total: Number(rest.total) || 0,
      }));

      const payload = {
        client: {
          name: client.name.trim(),
          email: client.email.trim(),
          contact: client.contact.trim(),
          designation: client.designation.trim(),
          address: client.address.trim(),
        },
        items: formattedItems,
        duration,
        notes: notes
          .split("\n")
          .map((n) => n.trim())
          .filter(Boolean),
        isAdmin: true,
        isApproved: true,
        sendEmail: Boolean(sendEmail),
      };

      const res = await updateQuoteAPI(quote._id, payload);
      if (res?.data?.success) {
        toast.success(
          res.data.emailSent
            ? "Quotation updated & emailed to client!"
            : "Quotation updated & PDF regenerated!"
        );
        onUpdated(res.data.data);
        onClose();
      } else {
        throw new Error(res?.data?.message || "Failed to update quotation");
      }
    } catch (err) {
      toast.error(
        err?.response?.data?.message || err?.message || "Failed to update quotation"
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className={styles.overlay}>
      <div className={styles.modal}>
        <div className={styles.modalHeader}>
          <div>
            <h3 className={styles.modalTitle}>Edit Quotation</h3>
            <p className={styles.modalSub}>
              Update client info, line items, pricing, or notes and regenerate the PDF.
            </p>
          </div>
          <button
            type="button"
            className={styles.closeBtn}
            onClick={onClose}
            disabled={saving}
          >
            <FiX size={20} />
          </button>
        </div>

        <form onSubmit={handleSave} className={styles.modalBody}>
          {/* CLIENT DETAILS */}
          <div className={styles.sectionTitle}>Client Information</div>
          <div className={styles.grid2}>
            <div className={styles.field}>
              <label>Client / Company Name *</label>
              <input
                value={client.name}
                onChange={(e) => setClient({ ...client, name: e.target.value })}
                placeholder="Client name"
                required
              />
            </div>
            <div className={styles.field}>
              <label>Email</label>
              <input
                type="email"
                value={client.email}
                onChange={(e) => setClient({ ...client, email: e.target.value })}
                placeholder="client@example.com"
              />
            </div>
            <div className={styles.field}>
              <label>Contact</label>
              <input
                value={client.contact}
                onChange={(e) => setClient({ ...client, contact: e.target.value })}
                placeholder="Phone number"
              />
            </div>
            <div className={styles.field}>
              <label>Designation</label>
              <input
                value={client.designation}
                onChange={(e) =>
                  setClient({ ...client, designation: e.target.value })
                }
                placeholder="Designation"
              />
            </div>
            <div className={`${styles.field} ${styles.colSpan2}`}>
              <label>Address</label>
              <input
                value={client.address}
                onChange={(e) => setClient({ ...client, address: e.target.value })}
                placeholder="Client address"
              />
            </div>
          </div>

          {/* ADD CATALOG / CUSTOM SERVICE */}
          <div className={styles.sectionHeaderRow}>
            <div className={styles.sectionTitle}>Services &amp; Pricing</div>
            <button
              type="button"
              className={styles.customBtn}
              onClick={handleAddCustomRow}
            >
              <FiPlus size={14} /> Add Custom Row
            </button>
          </div>

          {Object.keys(catalog).length > 0 && (
            <div className={styles.catalogBar}>
              <select
                value={selCat}
                onChange={(e) => {
                  setSelCat(e.target.value);
                  setSelService("");
                  setSelOption("");
                }}
              >
                <option value="">+ Pick Category</option>
                {Object.keys(catalog).map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>

              <select
                value={selService}
                disabled={!selCat}
                onChange={(e) => {
                  setSelService(e.target.value);
                  setSelOption("");
                  setSelQty(1);
                }}
              >
                <option value="">Select Service</option>
                {selCat &&
                  catalog[selCat] &&
                  Object.keys(catalog[selCat]).map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
              </select>

              {selectedServiceMeta?.priceType === "multiOption" && (
                <select
                  value={selOption}
                  onChange={(e) => setSelOption(e.target.value)}
                >
                  <option value="">Select Option</option>
                  {Object.keys(selectedServiceMeta.options || {}).map((opt) => (
                    <option key={opt} value={opt}>
                      {opt} (₹{selectedServiceMeta.options[opt]})
                    </option>
                  ))}
                </select>
              )}

              {selectedServiceMeta &&
                UNIT_TYPES.includes(selectedServiceMeta.priceType) && (
                  <input
                    type="number"
                    min="1"
                    className={styles.qtySmall}
                    value={selQty}
                    onChange={(e) => setSelQty(e.target.value)}
                    placeholder="Qty"
                  />
                )}

              <button
                type="button"
                className={styles.addCatalogBtn}
                onClick={handleAddCatalogItem}
              >
                <FiPlus size={14} /> Add
              </button>
            </div>
          )}

          {/* LINE ITEMS TABLE */}
          <div className={styles.itemsTableWrap}>
            <table className={styles.itemsTable}>
              <thead>
                <tr>
                  <th>Category</th>
                  <th>Service</th>
                  <th>Description</th>
                  <th style={{ width: "80px" }}>Qty</th>
                  <th style={{ width: "110px" }}>Total (₹)</th>
                  <th style={{ width: "44px" }}></th>
                </tr>
              </thead>
              <tbody>
                {items.length === 0 ? (
                  <tr>
                    <td colSpan="6" className={styles.emptyItems}>
                      No items. Add a service or custom row above.
                    </td>
                  </tr>
                ) : (
                  items.map((item, idx) => (
                    <tr key={item._key}>
                      <td>
                        <input
                          value={item.category}
                          onChange={(e) =>
                            handleItemChange(idx, "category", e.target.value)
                          }
                          placeholder="Category"
                        />
                      </td>
                      <td>
                        <input
                          value={item.service}
                          onChange={(e) =>
                            handleItemChange(idx, "service", e.target.value)
                          }
                          placeholder="Service"
                        />
                      </td>
                      <td>
                        <textarea
                          rows={2}
                          value={item.description}
                          onChange={(e) =>
                            handleItemChange(idx, "description", e.target.value)
                          }
                          placeholder="Description"
                        />
                      </td>
                      <td>
                        <input
                          type="number"
                          min="1"
                          value={item.quantity}
                          onChange={(e) =>
                            handleItemChange(idx, "quantity", e.target.value)
                          }
                        />
                      </td>
                      <td>
                        <input
                          type="number"
                          min="0"
                          value={item.total}
                          onChange={(e) =>
                            handleItemChange(idx, "total", e.target.value)
                          }
                        />
                      </td>
                      <td>
                        <button
                          type="button"
                          className={styles.removeRowBtn}
                          onClick={() => handleRemoveItem(idx)}
                          title="Remove item"
                        >
                          <FiTrash2 size={15} />
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {/* DURATION & NOTES */}
          <div className={styles.grid2} style={{ marginTop: "14px" }}>
            {(hasSpecialCategory || duration) && (
              <div className={styles.field}>
                <label>Duration</label>
                <select
                  value={duration}
                  onChange={(e) => setDuration(e.target.value)}
                >
                  <option value="">Select duration</option>
                  <option value="7 days">7 days</option>
                  <option value="15 days">15 days</option>
                  <option value="30 days">30 days</option>
                  <option value="1 month">1 month</option>
                  <option value="2 months">2 months</option>
                  <option value="3 months">3 months</option>
                  <option value="6 months">6 months</option>
                  <option value="1 year">1 year</option>
                </select>
              </div>
            )}

            <div
              className={`${styles.field} ${
                !(hasSpecialCategory || duration) ? styles.colSpan2 : ""
              }`}
            >
              <label>Notes (one per line)</label>
              <textarea
                rows={3}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Write each note on a new line..."
              />
            </div>
          </div>

          {/* FOOTER BAR */}
          <div className={styles.modalFooter}>
            <label className={styles.sendEmailCheck}>
              <input
                type="checkbox"
                checked={sendEmail}
                onChange={(e) => setSendEmail(e.target.checked)}
              />
              <span>Send updated quotation via email to client</span>
            </label>

            <div className={styles.footerRight}>
              <div className={styles.subtotalBox}>
                Subtotal: <strong>₹{subtotal.toLocaleString("en-IN")}</strong>
              </div>

              <button
                type="button"
                className={styles.cancelBtn}
                onClick={onClose}
                disabled={saving}
              >
                Cancel
              </button>
              <button
                type="submit"
                className={styles.saveBtn}
                disabled={saving}
              >
                {saving ? (
                  <>
                    <InlineLoader size={14} /> Regenerating PDF...
                  </>
                ) : (
                  <>
                    <FiSave size={15} /> Save &amp; Regenerate PDF
                  </>
                )}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
