import React, { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import toast from "react-hot-toast";
import {
  FiCheckCircle,
  FiUploadCloud,
  FiStar,
  FiAlertCircle,
  FiFile,
  FiSend,
  FiArrowRight,
  FiMail,
} from "react-icons/fi";
import {
  getPublicFormAPI,
  checkPublicFormEmailAPI,
  submitPublicFormAPI,
} from "../../api/form.api";
import { Images } from "../../assets/Data/images";
import styles from "./PublicFormPage.module.css";

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const isValidPhoneNumber = (raw = "") => {
  const trimmed = String(raw).trim();
  if (!trimmed) return false;
  if (!/^\+?[0-9\s\-()]+$/.test(trimmed)) return false;
  const digits = trimmed.replace(/\D/g, "");
  return digits.length >= 10 && digits.length <= 15;
};

const getChoiceConfig = (q) => {
  const base = Array.isArray(q.options) ? [...q.options] : [];
  let otherLabel = base.find((o) => /^others?$/i.test(String(o).trim())) || null;
  if (q.allowOther && !otherLabel) {
    otherLabel = "Other";
    base.push(otherLabel);
  }
  return { displayOptions: base, otherLabel };
};

export default function PublicFormPage() {
  const { slug } = useParams();

  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState(null);
  const [errorState, setErrorState] = useState("");
  const [answers, setAnswers] = useState({});
  const [otherTexts, setOtherTexts] = useState({});
  const [files, setFiles] = useState({});
  const [fieldErrors, setFieldErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [uploadPct, setUploadPct] = useState(0);
  const [submittedMsg, setSubmittedMsg] = useState("");
  const [respondentEmail, setRespondentEmail] = useState("");
  const [emailConfirmed, setEmailConfirmed] = useState(false);
  const [checkingEmail, setCheckingEmail] = useState(false);
  const [emailError, setEmailError] = useState("");
  const [alreadySubmittedEmail, setAlreadySubmittedEmail] = useState("");

  useEffect(() => {
    let active = true;
    const fetchForm = async () => {
      try {
        setLoading(true);
        setErrorState("");
        const res = await getPublicFormAPI(slug);
        if (!active) return;
        const data = res?.data?.data;
        setForm(data);
        setRespondentEmail("");
        setEmailConfirmed(false);
        setEmailError("");
        setAlreadySubmittedEmail("");
        setSubmittedMsg("");

        // Initialize answer map
        const initAnswers = {};
        for (const q of data?.questions || []) {
          initAnswers[q.id] = q.type === "checkboxes" ? [] : "";
        }
        setAnswers(initAnswers);
      } catch (err) {
        if (active) {
          setErrorState(err.message || "Form not found or unavailable.");
        }
      } finally {
        if (active) setLoading(false);
      }
    };
    fetchForm();
    return () => {
      active = false;
    };
  }, [slug]);

  const clearFieldError = (qId) => {
    setFieldErrors((prev) => {
      if (!prev[qId]) return prev;
      const copy = { ...prev };
      delete copy[qId];
      return copy;
    });
  };

  const setAnswer = (qId, val) => {
    setAnswers((prev) => ({ ...prev, [qId]: val }));
    clearFieldError(qId);
  };

  const setOtherText = (qId, text) => {
    setOtherTexts((prev) => ({ ...prev, [qId]: text }));
    clearFieldError(qId);
  };

  const toggleCheckbox = (qId, option) => {
    setAnswers((prev) => {
      const current = Array.isArray(prev[qId]) ? prev[qId] : [];
      const exists = current.includes(option);
      const next = exists
        ? current.filter((o) => o !== option)
        : [...current, option];
      return { ...prev, [qId]: next };
    });
    clearFieldError(qId);
  };

  const handleFilePick = (qId, fileList) => {
    const file = fileList?.[0];
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) {
      return toast.error("File size must be under 10 MB.");
    }
    setFiles((prev) => ({ ...prev, [qId]: file }));
    setFieldErrors((prev) => {
      if (!prev[qId]) return prev;
      const copy = { ...prev };
      delete copy[qId];
      return copy;
    });
  };

  const validateAll = () => {
    const errors = {};
    for (const q of form?.questions || []) {
      if (q.type === "file") {
        if (q.required && !files[q.id]) {
          errors[q.id] = "Please upload a file for this question.";
        }
        continue;
      }

      const val = answers[q.id];
      if (q.type === "checkboxes") {
        const arr = Array.isArray(val) ? val : [];
        if (q.required && arr.length === 0) {
          errors[q.id] = "Please select at least one option.";
          continue;
        }
        const { otherLabel } = getChoiceConfig(q);
        if (otherLabel && arr.includes(otherLabel) && !String(otherTexts[q.id] || "").trim()) {
          errors[q.id] = `Please specify your answer for "${otherLabel}".`;
        }
        continue;
      }

      const strVal = val !== undefined && val !== null ? String(val).trim() : "";
      if (q.required && !strVal) {
        errors[q.id] = "This question is required.";
        continue;
      }

      if (q.type === "radio" || q.type === "dropdown") {
        const { otherLabel } = getChoiceConfig(q);
        if (otherLabel && strVal === otherLabel && !String(otherTexts[q.id] || "").trim()) {
          errors[q.id] = `Please specify your answer for "${otherLabel}".`;
          continue;
        }
      }

      if (q.type === "email" && strVal && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(strVal)) {
        errors[q.id] = "Please enter a valid email address.";
      }

      if (q.type === "phone" && strVal && !isValidPhoneNumber(strVal)) {
        errors[q.id] = "Please enter a valid phone number (10–15 digits).";
      }
    }

    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const requiresUniqueEmail = form?.limitOneResponse !== false;

  const handleEmailCheck = async (e) => {
    e.preventDefault();
    const cleaned = respondentEmail.trim().toLowerCase();
    if (!cleaned || !EMAIL_REGEX.test(cleaned)) {
      setEmailError("Please enter a valid email address.");
      return;
    }

    try {
      setCheckingEmail(true);
      setEmailError("");
      setAlreadySubmittedEmail("");
      const res = await checkPublicFormEmailAPI(slug, cleaned);
      const data = res?.data?.data;
      if (data?.alreadySubmitted) {
        setAlreadySubmittedEmail(data.email || cleaned);
        setEmailConfirmed(false);
        return;
      }
      setRespondentEmail(data?.email || cleaned);
      setEmailConfirmed(true);
    } catch (err) {
      setEmailError(err.message || "Unable to verify email. Please try again.");
    } finally {
      setCheckingEmail(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (requiresUniqueEmail && !emailConfirmed) {
      return toast.error("Please verify your email address first.");
    }
    if (!validateAll()) {
      return toast.error("Please fix the highlighted fields.");
    }

    try {
      setSubmitting(true);
      setUploadPct(0);

      // Merge "Other" custom text cleanly into submitted answers
      const finalAnswers = { ...answers };
      for (const q of form?.questions || []) {
        if (!["radio", "dropdown", "checkboxes"].includes(q.type)) continue;
        const { otherLabel } = getChoiceConfig(q);
        if (!otherLabel) continue;
        const customText = String(otherTexts[q.id] || "").trim();

        if (q.type === "checkboxes") {
          const arr = Array.isArray(finalAnswers[q.id]) ? finalAnswers[q.id] : [];
          finalAnswers[q.id] = arr.map((opt) =>
            opt === otherLabel ? `${otherLabel}: ${customText}` : opt
          );
        } else if (finalAnswers[q.id] === otherLabel) {
          finalAnswers[q.id] = `${otherLabel}: ${customText}`;
        }
      }

      const formData = new FormData();
      if (requiresUniqueEmail) {
        formData.append("respondentEmail", respondentEmail.trim().toLowerCase());
      }
      formData.append("answers", JSON.stringify(finalAnswers));
      Object.entries(files).forEach(([qId, file]) => {
        if (file) {
          formData.append(`file_${qId}`, file);
        }
      });

      const res = await submitPublicFormAPI(slug, formData, (evt) => {
        if (evt.total) {
          setUploadPct(Math.round((evt.loaded * 100) / evt.total));
        }
      });

      setSubmittedMsg(
        res?.data?.message ||
          form.thankYouMessage ||
          "Thank you! Your response has been recorded."
      );
      toast.success("Response submitted!");
    } catch (err) {
      const msg = err.message || "Failed to submit form.";
      if (/already submitted/i.test(msg) && requiresUniqueEmail) {
        setAlreadySubmittedEmail(respondentEmail.trim().toLowerCase());
        setEmailConfirmed(false);
      }
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  const handleReset = () => {
    const resetAns = {};
    for (const q of form?.questions || []) {
      resetAns[q.id] = q.type === "checkboxes" ? [] : "";
    }
    setAnswers(resetAns);
    setOtherTexts({});
    setFiles({});
    setFieldErrors({});
    setSubmittedMsg("");
    setUploadPct(0);
  };

  if (loading) {
    return (
      <div className={styles.pageBg}>
        <div className={styles.statusCard}>
          <div className={styles.spinner}></div>
          <p>Loading form...</p>
        </div>
      </div>
    );
  }

  if (errorState || !form) {
    return (
      <div className={styles.pageBg}>
        <div className={styles.statusCard}>
          <FiAlertCircle size={40} color="#dc2626" />
          <h2>Form Unavailable</h2>
          <p>{errorState || "This form link may be invalid or removed."}</p>
        </div>
      </div>
    );
  }

  if (!form.isActive) {
    return (
      <div className={styles.pageBg}>
        <div className={styles.statusCard}>
          <img
            src={Images.navbar_logo}
            alt="Vidya Digital Studio"
            className={styles.brandLogo}
          />
          <h2>{form.title}</h2>
          <p>This form is currently closed and not accepting new responses.</p>
        </div>
      </div>
    );
  }

  if (submittedMsg) {
    return (
      <div className={styles.pageBg}>
        <div className={styles.statusCard}>
          <img
            src={Images.navbar_logo}
            alt="Vidya Digital Studio"
            className={styles.brandLogo}
          />
          <FiCheckCircle size={48} color="#0f5c44" />
          <h2>Response Submitted!</h2>
          <p>{submittedMsg}</p>
          {!requiresUniqueEmail && (
            <button
              type="button"
              className={styles.secondaryBtn}
              onClick={handleReset}
            >
              Submit another response
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className={styles.pageBg}>
      <div className={styles.formWrapper}>
        {/* HEADER CARD */}
        <div className={styles.headerCard}>
          <div className={styles.topAccent}></div>
          <div className={styles.headerBody}>
            <img
              src={Images.navbar_logo}
              alt="Vidya Digital Studio"
              className={styles.brandLogo}
            />
            <h1 className={styles.formTitle}>{form.title}</h1>
            {form.description && (
              <p className={styles.formDesc}>{form.description}</p>
            )}
            {requiresUniqueEmail && emailConfirmed ? (
              <div className={styles.verifiedEmailBar}>
                <span className={styles.verifiedEmailText}>
                  <FiMail size={14} /> Responding as <strong>{respondentEmail}</strong>
                </span>
                <button
                  type="button"
                  className={styles.changeEmailBtn}
                  onClick={() => {
                    setEmailConfirmed(false);
                    setAlreadySubmittedEmail("");
                    setEmailError("");
                  }}
                >
                  Change email
                </button>
              </div>
            ) : null}
            <p className={styles.requiredNote}>* Indicates required question</p>
          </div>
        </div>

        {requiresUniqueEmail && !emailConfirmed ? (
          alreadySubmittedEmail ? (
            <div className={styles.qCard}>
              <div className={styles.alreadySubmittedBox}>
                <FiAlertCircle size={34} color="#dc2626" />
                <h3>Response Already Submitted</h3>
                <p>
                  We have already received a response from{" "}
                  <strong>{alreadySubmittedEmail}</strong>. Only one response per
                  email address is allowed for this form.
                </p>
                <button
                  type="button"
                  className={styles.secondaryBtn}
                  onClick={() => {
                    setAlreadySubmittedEmail("");
                    setRespondentEmail("");
                    setEmailError("");
                  }}
                >
                  Use a different email
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleEmailCheck} className={styles.questionsList}>
              <div className={`${styles.qCard} ${emailError ? styles.qCardError : ""}`}>
                <label className={styles.qLabel} htmlFor="start_respondent_email">
                  <span>Enter your email address to begin</span>
                  <span className={styles.reqStar}>*</span>
                </label>
                <p className={styles.emailGateHint}>
                  Only one response per email address is permitted for this form.
                </p>
                <input
                  id="start_respondent_email"
                  type="email"
                  autoFocus
                  className={styles.textInput}
                  value={respondentEmail}
                  placeholder="name@company.com"
                  onChange={(e) => {
                    setRespondentEmail(e.target.value);
                    if (emailError) setEmailError("");
                  }}
                />
                {emailError && <p className={styles.fieldErrorText}>{emailError}</p>}
                <div className={styles.submitRow}>
                  <button
                    type="submit"
                    className={styles.submitBtn}
                    disabled={checkingEmail}
                  >
                    {checkingEmail ? "Checking..." : "Continue"}
                    <FiArrowRight size={16} />
                  </button>
                </div>
              </div>
            </form>
          )
        ) : (
          /* QUESTIONS FORM */
          <form onSubmit={handleSubmit} className={styles.questionsList}>
          {form.questions.map((q) => {
            const err = fieldErrors[q.id];
            const val = answers[q.id];

            return (
              <div
                key={q.id}
                className={`${styles.qCard} ${err ? styles.qCardError : ""}`}
              >
                <label className={styles.qLabel}>
                  <span>{q.label}</span>
                  {q.required && <span className={styles.reqStar}>*</span>}
                </label>

                {q.type === "short_text" && (
                  <input
                    type="text"
                    className={styles.textInput}
                    value={val || ""}
                    placeholder={q.placeholder || "Your answer"}
                    onChange={(e) => setAnswer(q.id, e.target.value)}
                  />
                )}

                {q.type === "email" && (
                  <input
                    type="email"
                    className={styles.textInput}
                    value={val || ""}
                    placeholder={q.placeholder || "name@company.com"}
                    onChange={(e) => setAnswer(q.id, e.target.value)}
                  />
                )}

                {q.type === "phone" && (
                  <input
                    type="tel"
                    inputMode="tel"
                    className={styles.textInput}
                    value={val || ""}
                    placeholder={q.placeholder || "+91 98765 43210"}
                    onChange={(e) => {
                      const sanitized = e.target.value.replace(/[^0-9+\s\-()]/g, "");
                      setAnswer(q.id, sanitized);
                    }}
                  />
                )}

                {q.type === "date" && (
                  <input
                    type="date"
                    className={styles.textInput}
                    style={{ maxWidth: "240px" }}
                    value={val || ""}
                    onChange={(e) => setAnswer(q.id, e.target.value)}
                  />
                )}

                {q.type === "paragraph" && (
                  <textarea
                    rows={4}
                    className={styles.textareaInput}
                    value={val || ""}
                    placeholder={q.placeholder || "Write your detailed answer..."}
                    onChange={(e) => setAnswer(q.id, e.target.value)}
                  />
                )}

                {q.type === "dropdown" && (() => {
                  const { displayOptions, otherLabel } = getChoiceConfig(q);
                  const isOtherSelected = otherLabel && val === otherLabel;
                  return (
                    <>
                      <select
                        className={styles.selectInput}
                        value={val || ""}
                        onChange={(e) => setAnswer(q.id, e.target.value)}
                      >
                        <option value="">Select an option</option>
                        {displayOptions.map((opt) => (
                          <option key={opt} value={opt}>
                            {opt}
                          </option>
                        ))}
                      </select>
                      {isOtherSelected && (
                        <input
                          type="text"
                          className={styles.otherInput}
                          value={otherTexts[q.id] || ""}
                          placeholder={`Please specify ${otherLabel.toLowerCase()}...`}
                          onChange={(e) => setOtherText(q.id, e.target.value)}
                        />
                      )}
                    </>
                  );
                })()}

                {q.type === "radio" && (() => {
                  const { displayOptions, otherLabel } = getChoiceConfig(q);
                  const isOtherSelected = otherLabel && val === otherLabel;
                  return (
                    <div className={styles.choiceList}>
                      {displayOptions.map((opt) => (
                        <label
                          key={opt}
                          className={`${styles.choiceItem} ${
                            val === opt ? styles.choiceSelected : ""
                          }`}
                        >
                          <input
                            type="radio"
                            name={q.id}
                            checked={val === opt}
                            onChange={() => setAnswer(q.id, opt)}
                          />
                          <span>{opt}</span>
                        </label>
                      ))}
                      {isOtherSelected && (
                        <input
                          type="text"
                          className={styles.otherInput}
                          value={otherTexts[q.id] || ""}
                          placeholder={`Please specify ${otherLabel.toLowerCase()}...`}
                          onChange={(e) => setOtherText(q.id, e.target.value)}
                        />
                      )}
                    </div>
                  );
                })()}

                {q.type === "checkboxes" && (() => {
                  const { displayOptions, otherLabel } = getChoiceConfig(q);
                  const currentArr = Array.isArray(val) ? val : [];
                  const isOtherChecked = otherLabel && currentArr.includes(otherLabel);
                  return (
                    <div className={styles.choiceList}>
                      {displayOptions.map((opt) => {
                        const checked = currentArr.includes(opt);
                        return (
                          <label
                            key={opt}
                            className={`${styles.choiceItem} ${
                              checked ? styles.choiceSelected : ""
                            }`}
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => toggleCheckbox(q.id, opt)}
                            />
                            <span>{opt}</span>
                          </label>
                        );
                      })}
                      {isOtherChecked && (
                        <input
                          type="text"
                          className={styles.otherInput}
                          value={otherTexts[q.id] || ""}
                          placeholder={`Please specify ${otherLabel.toLowerCase()}...`}
                          onChange={(e) => setOtherText(q.id, e.target.value)}
                        />
                      )}
                    </div>
                  );
                })()}

                {q.type === "yes_no" && (
                  <div className={styles.yesNoRow}>
                    {["Yes", "No"].map((opt) => (
                      <button
                        key={opt}
                        type="button"
                        className={`${styles.yesNoBtn} ${
                          val === opt ? styles.yesNoActive : ""
                        }`}
                        onClick={() => setAnswer(q.id, opt)}
                      >
                        {opt}
                      </button>
                    ))}
                  </div>
                )}

                {q.type === "rating" && (
                  <div className={styles.ratingRow}>
                    {[1, 2, 3, 4, 5].map((star) => {
                      const active = Number(val) >= star;
                      return (
                        <button
                          key={star}
                          type="button"
                          className={`${styles.starBtn} ${
                            active ? styles.starActive : ""
                          }`}
                          onClick={() => setAnswer(q.id, star)}
                          aria-label={`${star} star`}
                        >
                          <FiStar
                            size={24}
                            fill={active ? "#f59e0b" : "none"}
                            color={active ? "#f59e0b" : "#94a3b8"}
                          />
                          <span>{star}</span>
                        </button>
                      );
                    })}
                  </div>
                )}

                {q.type === "file" && (
                  <div className={styles.fileDropZone}>
                    <input
                      id={`file_input_${q.id}`}
                      type="file"
                      className={styles.hiddenFileInput}
                      onChange={(e) => handleFilePick(q.id, e.target.files)}
                    />
                    <label
                      htmlFor={`file_input_${q.id}`}
                      className={styles.fileDropLabel}
                    >
                      <FiUploadCloud size={24} color="#0f5c44" />
                      {files[q.id] ? (
                        <span className={styles.pickedFile}>
                          <FiFile size={15} /> {files[q.id].name} (
                          {(files[q.id].size / 1024).toFixed(0)} KB)
                        </span>
                      ) : (
                        <span>
                          Click to upload image, PDF, document, or ZIP (max 10 MB)
                        </span>
                      )}
                    </label>
                  </div>
                )}

                {err && <p className={styles.fieldErrorText}>{err}</p>}
              </div>
            );
          })}

          <div className={styles.submitRow}>
            <button
              type="submit"
              className={styles.submitBtn}
              disabled={submitting}
            >
              <FiSend size={16} />
              {submitting
                ? uploadPct > 0 && uploadPct < 100
                  ? `Uploading (${uploadPct}%)...`
                  : "Submitting..."
                : "Submit Form"}
            </button>

            <button
              type="button"
              className={styles.clearBtn}
              onClick={handleReset}
              disabled={submitting}
            >
              Clear form
            </button>
          </div>
        </form>
        )}

        <footer className={styles.formFooter}>
          Powered by <strong>Vidya Digital Studio</strong>
        </footer>
      </div>
    </div>
  );
}
