import React, { useState } from "react";
import toast from "react-hot-toast";
import {
  FiX,
  FiPlus,
  FiTrash2,
  FiArrowUp,
  FiArrowDown,
  FiCopy,
  FiSave,
} from "react-icons/fi";
import { createFormAPI, updateFormAPI } from "../../api/form.api";
import InlineLoader from "../../components/UI/InlineLoader";
import styles from "./Forms.module.css";

const QUESTION_TYPE_OPTIONS = [
  { value: "short_text", label: "Short Answer" },
  { value: "paragraph", label: "Long Paragraph" },
  { value: "email", label: "Email Address" },
  { value: "phone", label: "Phone Number" },
  { value: "radio", label: "Multiple Choice (Single)" },
  { value: "checkboxes", label: "Checkboxes (Multi-select)" },
  { value: "dropdown", label: "Dropdown Menu" },
  { value: "date", label: "Date Picker" },
  { value: "rating", label: "Rating Scale (1-5)" },
  { value: "yes_no", label: "Yes / No" },
  { value: "file", label: "File / Image Upload" },
];

const CHOICE_TYPES = ["radio", "checkboxes", "dropdown"];

const createEmptyQuestion = () => ({
  id: `q_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
  label: "",
  type: "short_text",
  placeholder: "",
  required: false,
  options: ["Option 1", "Option 2"],
  allowOther: false,
});

export default function FormBuilderModal({ existingForm, onClose, onSaved }) {
  const isEdit = Boolean(existingForm?._id);

  const [title, setTitle] = useState(existingForm?.title || "");
  const [description, setDescription] = useState(existingForm?.description || "");
  const [thankYouMessage, setThankYouMessage] = useState(
    existingForm?.thankYouMessage ||
      "Thank you for submitting your details! Our team will review your response shortly."
  );
  const [isActive, setIsActive] = useState(
    existingForm?.isActive !== undefined ? Boolean(existingForm.isActive) : true
  );
  const [limitOneResponse, setLimitOneResponse] = useState(
    existingForm?.limitOneResponse !== undefined
      ? Boolean(existingForm.limitOneResponse)
      : true
  );
  const [questions, setQuestions] = useState(() =>
    existingForm?.questions?.length
      ? existingForm.questions.map((q) => ({
          ...q,
          options: q.options?.length ? [...q.options] : ["Option 1", "Option 2"],
          allowOther: Boolean(q.allowOther),
        }))
      : [createEmptyQuestion()]
  );
  const [saving, setSaving] = useState(false);

  const updateQuestion = (index, changes) => {
    setQuestions((prev) =>
      prev.map((q, i) => {
        if (i !== index) return q;
        const next = { ...q, ...changes };
        if (
          changes.type &&
          CHOICE_TYPES.includes(changes.type) &&
          (!next.options || next.options.length === 0)
        ) {
          next.options = ["Option 1", "Option 2"];
        }
        return next;
      })
    );
  };

  const addQuestion = () => {
    setQuestions((prev) => [...prev, createEmptyQuestion()]);
  };

  const duplicateQuestion = (index) => {
    const source = questions[index];
    const copy = {
      ...source,
      id: `q_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      options: [...(source.options || [])],
    };
    setQuestions((prev) => {
      const next = [...prev];
      next.splice(index + 1, 0, copy);
      return next;
    });
  };

  const removeQuestion = (index) => {
    if (questions.length <= 1) {
      return toast.error("A form must have at least one question.");
    }
    setQuestions((prev) => prev.filter((_, i) => i !== index));
  };

  const moveQuestion = (index, direction) => {
    const target = index + direction;
    if (target < 0 || target >= questions.length) return;
    setQuestions((prev) => {
      const next = [...prev];
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });
  };

  const updateOption = (qIndex, optIndex, value) => {
    setQuestions((prev) =>
      prev.map((q, i) => {
        if (i !== qIndex) return q;
        const opts = [...(q.options || [])];
        opts[optIndex] = value;
        return { ...q, options: opts };
      })
    );
  };

  const addOption = (qIndex) => {
    setQuestions((prev) =>
      prev.map((q, i) => {
        if (i !== qIndex) return q;
        const opts = [...(q.options || []), `Option ${(q.options?.length || 0) + 1}`];
        return { ...q, options: opts };
      })
    );
  };

  const removeOption = (qIndex, optIndex) => {
    setQuestions((prev) =>
      prev.map((q, i) => {
        if (i !== qIndex) return q;
        if ((q.options?.length || 0) <= 1) {
          toast.error("Choice questions need at least 1 option.");
          return q;
        }
        return {
          ...q,
          options: q.options.filter((_, idx) => idx !== optIndex),
        };
      })
    );
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!title.trim()) {
      return toast.error("Please enter a form title.");
    }
    for (let i = 0; i < questions.length; i++) {
      const q = questions[i];
      if (!q.label.trim()) {
        return toast.error(`Please enter a label for Question #${i + 1}.`);
      }
      if (CHOICE_TYPES.includes(q.type)) {
        const validOpts = (q.options || []).map((o) => o.trim()).filter(Boolean);
        if (validOpts.length === 0 && !q.allowOther) {
          return toast.error(`Question "${q.label}" needs at least one option.`);
        }
      }
    }

    try {
      setSaving(true);
      const payload = {
        title: title.trim(),
        description: description.trim(),
        thankYouMessage: thankYouMessage.trim(),
        isActive,
        limitOneResponse,
        questions: questions.map((q) => ({
          id: q.id,
          label: q.label.trim(),
          type: q.type,
          placeholder: q.placeholder?.trim() || "",
          required: Boolean(q.required),
          options: CHOICE_TYPES.includes(q.type)
            ? (q.options || []).map((o) => o.trim()).filter(Boolean)
            : [],
          allowOther: CHOICE_TYPES.includes(q.type) ? Boolean(q.allowOther) : false,
        })),
      };

      const res = isEdit
        ? await updateFormAPI(existingForm._id, payload)
        : await createFormAPI(payload);

      if (res?.data?.success) {
        toast.success(isEdit ? "Form updated!" : "Form created!");
        onSaved(res.data.data, isEdit);
        onClose();
      }
    } catch (err) {
      toast.error(err.message || "Failed to save form");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className={styles.overlay}>
      <div className={styles.modal}>
        <div className={styles.modalHeader}>
          <h3>{isEdit ? "Edit Client Form" : "Create New Client Form"}</h3>
          <button
            type="button"
            className={styles.closeBtn}
            onClick={onClose}
            disabled={saving}
          >
            <FiX size={20} />
          </button>
        </div>

        <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", overflow: "hidden", flex: 1 }}>
          <div className={styles.modalBody}>
            {/* FORM SETTINGS */}
            <div className={styles.formSettingsCard}>
              <div className={styles.field}>
                <label>Form Title *</label>
                <input
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g., Brand Onboarding Questionnaire"
                  required
                />
              </div>

              <div className={styles.field}>
                <label>Description / Instructions for Client</label>
                <textarea
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Briefly tell your client what details to share..."
                />
              </div>

              <div className={styles.qGrid}>
                <div className={styles.field}>
                  <label>Thank-You Message After Submit</label>
                  <input
                    value={thankYouMessage}
                    onChange={(e) => setThankYouMessage(e.target.value)}
                    placeholder="Thank you for submitting!"
                  />
                </div>

                <div className={styles.field} style={{ justifyContent: "flex-end", gap: "8px" }}>
                  <label className={styles.requiredToggle}>
                    <input
                      type="checkbox"
                      checked={isActive}
                      onChange={(e) => setIsActive(e.target.checked)}
                    />
                    <span>Accepting Client Responses (Open)</span>
                  </label>
                  <label className={styles.requiredToggle}>
                    <input
                      type="checkbox"
                      checked={limitOneResponse}
                      onChange={(e) => setLimitOneResponse(e.target.checked)}
                    />
                    <span>Limit to 1 response per email (Ask email at start)</span>
                  </label>
                </div>
              </div>
            </div>

            {/* QUESTIONS */}
            {questions.map((q, idx) => {
              const isChoice = CHOICE_TYPES.includes(q.type);
              const showPlaceholder = ["short_text", "paragraph", "email", "phone"].includes(
                q.type
              );

              return (
                <div key={q.id} className={styles.questionCard}>
                  <div className={styles.questionHeader}>
                    <span className={styles.qNumber}>Question {idx + 1}</span>
                    <div className={styles.qControls}>
                      <button
                        type="button"
                        className={styles.qIconBtn}
                        onClick={() => moveQuestion(idx, -1)}
                        disabled={idx === 0}
                        title="Move Up"
                      >
                        <FiArrowUp size={14} />
                      </button>
                      <button
                        type="button"
                        className={styles.qIconBtn}
                        onClick={() => moveQuestion(idx, 1)}
                        disabled={idx === questions.length - 1}
                        title="Move Down"
                      >
                        <FiArrowDown size={14} />
                      </button>
                      <button
                        type="button"
                        className={styles.qIconBtn}
                        onClick={() => duplicateQuestion(idx)}
                        title="Duplicate Question"
                      >
                        <FiCopy size={13} />
                      </button>
                      <button
                        type="button"
                        className={`${styles.qIconBtn} ${styles.qIconDanger}`}
                        onClick={() => removeQuestion(idx)}
                        title="Remove Question"
                      >
                        <FiTrash2 size={14} />
                      </button>
                    </div>
                  </div>

                  <div className={styles.qGrid}>
                    <div className={styles.field}>
                      <label>Question Prompt *</label>
                      <input
                        value={q.label}
                        onChange={(e) =>
                          updateQuestion(idx, { label: e.target.value })
                        }
                        placeholder="e.g., What is your target audience?"
                      />
                    </div>

                    <div className={styles.field}>
                      <label>Answer Type</label>
                      <select
                        value={q.type}
                        onChange={(e) =>
                          updateQuestion(idx, { type: e.target.value })
                        }
                      >
                        {QUESTION_TYPE_OPTIONS.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {showPlaceholder && (
                    <div className={styles.field}>
                      <label>Placeholder Hint (optional)</label>
                      <input
                        value={q.placeholder || ""}
                        onChange={(e) =>
                          updateQuestion(idx, { placeholder: e.target.value })
                        }
                        placeholder="Helper text shown inside the input box"
                      />
                    </div>
                  )}

                  {isChoice && (
                    <div className={styles.optionsBox}>
                      <label style={{ fontSize: "0.78rem", fontWeight: 700, color: "#475569" }}>
                        Answer Options
                      </label>
                      {(q.options || []).map((opt, optIdx) => (
                        <div key={optIdx} className={styles.optionRow}>
                          <input
                            value={opt}
                            onChange={(e) =>
                              updateOption(idx, optIdx, e.target.value)
                            }
                            placeholder={`Option ${optIdx + 1}`}
                          />
                          <button
                            type="button"
                            className={`${styles.qIconBtn} ${styles.qIconDanger}`}
                            onClick={() => removeOption(idx, optIdx)}
                            title="Remove option"
                          >
                            <FiTrash2 size={13} />
                          </button>
                        </div>
                      ))}
                      <button
                        type="button"
                        className={styles.addOptionBtn}
                        onClick={() => addOption(idx)}
                      >
                        <FiPlus size={13} /> Add Option
                      </button>
                    </div>
                  )}

                  <div className={styles.questionFooter}>
                    <label className={styles.requiredToggle}>
                      <input
                        type="checkbox"
                        checked={Boolean(q.required)}
                        onChange={(e) =>
                          updateQuestion(idx, { required: e.target.checked })
                        }
                      />
                      <span>Required question</span>
                    </label>

                    {isChoice && (
                      <label className={styles.requiredToggle}>
                        <input
                          type="checkbox"
                          checked={Boolean(q.allowOther)}
                          onChange={(e) =>
                            updateQuestion(idx, { allowOther: e.target.checked })
                          }
                        />
                        <span>Add &quot;Other&quot; option with text input</span>
                      </label>
                    )}
                  </div>
                </div>
              );
            })}

            <button
              type="button"
              className={styles.addQuestionBtn}
              onClick={addQuestion}
            >
              <FiPlus size={16} /> Add Question
            </button>
          </div>

          <div className={styles.modalFooter}>
            <button
              type="button"
              className={styles.cancelBtn}
              onClick={onClose}
              disabled={saving}
            >
              Cancel
            </button>
            <button type="submit" className={styles.saveBtn} disabled={saving}>
              {saving ? (
                <>
                  <InlineLoader size={14} /> Saving...
                </>
              ) : (
                <>
                  <FiSave size={15} /> {isEdit ? "Update Form" : "Create Form"}
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
