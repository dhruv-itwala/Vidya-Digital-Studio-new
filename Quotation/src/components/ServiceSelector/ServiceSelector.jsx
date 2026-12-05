// src/components/ServiceSelector/ServiceSelector.jsx

import React, { useEffect, useState } from "react";
import { useFormContext, useFieldArray } from "react-hook-form";
import { toast } from "react-toastify";
import useServicePrices from "../../hooks/useServicePrices";
import styles from "../styles/quote.module.css";

const unitTypes = [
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

const ServiceSelector = ({
  validateServiceAdd,
  resetSystem,
  isAdmin,
}) => {
  const { getValues, control } = useFormContext();
  const { append, update } = useFieldArray({ control, name: "services" });

  const { servicePrices, loading, error } = useServicePrices();
  const filteredCategories = Object.keys(servicePrices || {});

  // Standard service selector states
  const [category, setCategory] = useState("");
  const [service, setService] = useState("");
  const [selectedData, setSelectedData] = useState(null);
  const [quantity, setQuantity] = useState("");
  const [optionKey, setOptionKey] = useState("");
  const [calculatedTotal, setTotal] = useState(0);

  useEffect(() => {
    setService("");
    setSelectedData(null);
    setQuantity("");
    setOptionKey("");
    setTotal(0);
  }, [category]);

  useEffect(() => {
    if (!category || !service) return;
    const d = servicePrices[category]?.[service];
    setSelectedData(d || null);
    setQuantity("");
    setOptionKey("");
    setTotal(0);
  }, [service]);

  /** AUTO TOTAL */
  useEffect(() => {
    if (!selectedData) return;

    let t = 0;
    if (selectedData.priceType === "fixed") {
      t = Number(selectedData.price) || 0;
    } else if (unitTypes.includes(selectedData.priceType)) {
      t = (Number(quantity) || 0) * (Number(selectedData.price) || 0);
    } else if (selectedData.priceType === "range") {
      t = Number(selectedData.priceRange?.[0]) || 0;
    } else if (selectedData.priceType === "multiOption") {
      t = Number(selectedData.options?.[optionKey]) || 0;
    }

    setTotal(Number(t) || 0);
  }, [quantity, optionKey, selectedData]);

  /** ADD SERVICE */
  const handleAdd = () => {
    if (!category || !service || !selectedData) {
      return toast.error("Please select both a category and a service.");
    }

    if (selectedData.priceType === "multiOption" && !optionKey) {
      return toast.error("Please select an option.");
    }

    const isUnitBased = unitTypes.includes(selectedData.priceType);
    if (isUnitBased && (!quantity || Number(quantity) <= 0)) {
      return toast.error("Please enter a quantity of at least 1.");
    }

    const resolvedQuantity =
      selectedData.priceType === "fixed" ||
      selectedData.priceType === "range" ||
      selectedData.priceType === "multiOption"
        ? 1
        : Number(quantity) || 1;

    const resolvedUnitPrice =
      selectedData.priceType === "multiOption"
        ? Number(selectedData.options?.[optionKey]) || 0
        : selectedData.priceType === "range"
        ? Number(selectedData.priceRange?.[0]) || 0
        : Number(selectedData.price) || 0;

    const newItem = {
      category,
      service,
      id: selectedData.id,
      description: selectedData.description || "",
      quantity: resolvedQuantity,
      option: selectedData.priceType === "multiOption" ? optionKey : null,
      unitPrice: resolvedUnitPrice,
      total: calculatedTotal,
    };

    if (!validateServiceAdd(newItem)) return;

    const current = getValues("services") || [];
    const idx = current.findIndex(
      (it) =>
        it.category === newItem.category &&
        it.service === newItem.service &&
        (it.option || "") === (newItem.option || "") &&
        it.unitPrice === newItem.unitPrice
    );

    if (idx !== -1) {
      const nextQty = current[idx].quantity + newItem.quantity;
      update(idx, {
        ...current[idx],
        quantity: nextQty,
        total: nextQty * newItem.unitPrice,
      });
    } else {
      append(newItem);
    }

    // Clear
    setCategory("");
    setService("");
    setSelectedData(null);
    setQuantity("");
    setOptionKey("");
    setTotal(0);
  };

  /** -------------------------
   * CUSTOM ROW LOGIC
   * ------------------------ */

  const [showCustom, setShowCustom] = useState(false);

  const [custom, setCustom] = useState({
    category: "",
    service: "",
    description: "",
    quantity: 1,
    unitPrice: 0,
    total: 0,
  });

  /** Handle custom input updates */
  const updateCustom = (field, value) => {
    const newData = { ...custom, [field]: value };

    // auto-update total
    if (field === "quantity" || field === "unitPrice") {
      newData.total = Number(newData.quantity) * Number(newData.unitPrice);
    }

    setCustom(newData);
  };

  /** Save custom row */
  const saveCustom = () => {
    if (
      !custom.category?.trim() ||
      !custom.service?.trim() ||
      Number(custom.quantity) <= 0 ||
      Number(custom.unitPrice) < 0 ||
      custom.unitPrice === ""
    ) {
      toast.error("Please fill all required custom fields with valid numbers.");
      return;
    }

    append({
      ...custom,
      category: custom.category.trim(),
      service: custom.service.trim(),
      quantity: Number(custom.quantity),
      unitPrice: Number(custom.unitPrice),
      total: Number(custom.quantity) * Number(custom.unitPrice),
      id: "custom_" + Date.now(),
      option: null,
    });

    // reset
    setCustom({
      category: "",
      service: "",
      description: "",
      quantity: 1,
      unitPrice: 0,
      total: 0,
    });
    setShowCustom(false);
  };

  if (loading) return <p>Loading services…</p>;
  if (error) return <p>Failed to load services</p>;

  const serviceNames =
    category && servicePrices[category]
      ? Object.keys(servicePrices[category])
      : [];

  return (
    <div className={styles.selectorBox}>
      <h3>Add Service</h3>

      {/* -------------------------
        NORMAL SERVICE SELECTOR
      -------------------------- */}

      <label>Category</label>
      <select
        className={styles.select}
        value={category}
        onChange={(e) => setCategory(e.target.value)}
      >
        <option value="">Select Category</option>
        {filteredCategories.map((c) => (
          <option key={c}>{c}</option>
        ))}
      </select>

      {category && (
        <>
          <label>Service</label>
          <select
            className={styles.select}
            value={service}
            onChange={(e) => setService(e.target.value)}
          >
            <option value="">Select Service</option>
            {serviceNames.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </>
      )}

      {selectedData?.priceType === "multiOption" && (
        <>
          <label>Option</label>
          <select
            className={styles.select}
            value={optionKey}
            onChange={(e) => setOptionKey(e.target.value)}
          >
            <option value="">Select</option>
            {Object.keys(selectedData.options).map((o) => (
              <option key={o}>{o}</option>
            ))}
          </select>
        </>
      )}

      {selectedData && unitTypes.includes(selectedData.priceType) && (
        <>
          <label>Quantity</label>
          <input
            type="number"
            className={styles.input}
            value={quantity}
            min="1"
            onChange={(e) => setQuantity(e.target.value)}
          />
        </>
      )}

      {selectedData && (
        <p className={styles.totalBox}>
          Total: <strong>₹{calculatedTotal}</strong>
        </p>
      )}

      <div className={styles.selectorActions}>
        <button type="button" className={styles.addButton} onClick={handleAdd}>
          Add Service
        </button>
        {isAdmin && (
          <button
            type="button"
            className={styles.addButton}
            onClick={() => setShowCustom(!showCustom)}
          >
            Add Custom Row
          </button>
        )}
      </div>

      {/* ------------------------- CUSTOM ROW FIELDS -------------------------- */}

      {showCustom && (
        <div className={styles.customBox}>
          <h4>Add Custom Entry</h4>
          <label>Category</label>
          <input
            className={styles.input}
            placeholder="Category"
            value={custom.category}
            onChange={(e) => updateCustom("category", e.target.value)}
          />

          <label>Service</label>
          <input
            className={styles.input}
            placeholder="Service"
            value={custom.service}
            onChange={(e) => updateCustom("service", e.target.value)}
          />

          <label>Description</label>
          <textarea
            className={styles.textarea}
            placeholder="Description (optional)"
            value={custom.description}
            onChange={(e) => updateCustom("description", e.target.value)}
          />

          <label>Quantity</label>
          <input
            type="number"
            className={styles.input}
            placeholder="Quantity"
            min="1"
            value={custom.quantity}
            onChange={(e) => updateCustom("quantity", Number(e.target.value))}
          />

          <label>Unit Price</label>
          <input
            type="number"
            className={styles.input}
            placeholder="Unit Price"
            min="1"
            value={custom.unitPrice}
            onChange={(e) => updateCustom("unitPrice", Number(e.target.value))}
          />

          <p className={styles.totalBox}>
            Total: <strong>₹{custom.total}</strong>
          </p>

          <div className={styles.customActions}>
            <button type="button" className={styles.saveCustom} onClick={saveCustom}>
              Add
            </button>
            <button
              type="button"
              className={styles.cancelCustom}
              onClick={() => setShowCustom(false)}
            >
              Cancel
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default ServiceSelector;
