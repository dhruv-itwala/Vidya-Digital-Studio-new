import React, { useEffect, useState, useCallback } from "react";
import { useForm } from "react-hook-form";
import { FaEye, FaEyeSlash, FaSignOutAlt, FaLock } from "react-icons/fa";
import { adminLoginAPI, getAdminProfileAPI } from "../../utils/api.endpoints";
import styles from "./AdminLogin.module.css";

const ALLOWED_ROLES = ["administrative", "admin", "hr"];

export default function AdminProtectedRoute({ children }) {
  const [user, setUser] = useState(null);
  const [checking, setChecking] = useState(true);
  const [showPassword, setShowPassword] = useState(false);
  const [serverError, setServerError] = useState("");

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm();

  const handleLogout = useCallback(() => {
    localStorage.removeItem("token");
    setUser(null);
    setServerError("");
  }, []);

  const verifySession = useCallback(async () => {
    const token = localStorage.getItem("token");
    if (!token) {
      setUser(null);
      setChecking(false);
      return;
    }

    try {
      const res = await getAdminProfileAPI();
      const profile = res?.data?.user || res?.data;
      if (!profile || !ALLOWED_ROLES.includes(profile.role)) {
        localStorage.removeItem("token");
        setUser(null);
        setServerError(
          "Access denied: Only Admin or HR accounts can access Quotation Admin."
        );
      } else {
        setUser(profile);
        setServerError("");
      }
    } catch {
      localStorage.removeItem("token");
      setUser(null);
    } finally {
      setChecking(false);
    }
  }, []);

  useEffect(() => {
    verifySession();
    const onExpired = () => {
      setUser(null);
      setServerError("Your session expired. Please sign in again.");
    };
    window.addEventListener("quotation-auth-expired", onExpired);
    return () => window.removeEventListener("quotation-auth-expired", onExpired);
  }, [verifySession]);

  const onSubmit = async (data) => {
    try {
      setServerError("");
      const res = await adminLoginAPI({
        email: data.email.trim(),
        password: data.password,
      });

      const { token, user: loggedInUser } = res.data || {};
      if (!token || !loggedInUser) {
        throw new Error("Unexpected authentication response");
      }

      if (!ALLOWED_ROLES.includes(loggedInUser.role)) {
        setServerError(
          "Access denied: Only CRM Admin or HR personnel are authorized here."
        );
        return;
      }

      localStorage.setItem("token", token);
      setUser(loggedInUser);
    } catch (err) {
      setServerError(
        err?.response?.data?.message ||
          err?.message ||
          "Invalid email or password"
      );
    }
  };

  if (checking) {
    return (
      <div className={styles.authCard}>
        <div className={styles.spinner}></div>
        <p className={styles.loadingText}>Verifying Admin Session...</p>
      </div>
    );
  }

  if (!user) {
    return (
      <div className={styles.authCard}>
        <div className={styles.header}>
          <div className={styles.badge}>
            <FaLock size={14} /> CRM Admin Authentication
          </div>
          <h2 className={styles.title}>Quotation Admin Sign In</h2>
          <p className={styles.subtitle}>
            Sign in with your VidyaCRM Email ID and Password
          </p>
        </div>

        <form className={styles.form} onSubmit={handleSubmit(onSubmit)}>
          <div className={styles.field}>
            <label htmlFor="adminEmail">Email Address</label>
            <input
              id="adminEmail"
              type="email"
              placeholder="you@company.com"
              className={errors.email ? styles.inputError : ""}
              {...register("email", {
                required: "Email is required",
                pattern: {
                  value: /^\S+@\S+\.\S+$/,
                  message: "Enter a valid email address",
                },
              })}
            />
            {errors.email && (
              <span className={styles.errorText}>{errors.email.message}</span>
            )}
          </div>

          <div className={styles.field}>
            <label htmlFor="adminPassword">Password</label>
            <div className={styles.passwordWrap}>
              <input
                id="adminPassword"
                type={showPassword ? "text" : "password"}
                placeholder="Enter your password"
                className={errors.password ? styles.inputError : ""}
                {...register("password", {
                  required: "Password is required",
                })}
              />
              <button
                type="button"
                className={styles.eyeBtn}
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? "Hide password" : "Show password"}
              >
                {showPassword ? <FaEyeSlash /> : <FaEye />}
              </button>
            </div>
            {errors.password && (
              <span className={styles.errorText}>
                {errors.password.message}
              </span>
            )}
          </div>

          {serverError && <div className={styles.serverError}>{serverError}</div>}

          <button
            type="submit"
            className={styles.submitBtn}
            disabled={isSubmitting}
          >
            {isSubmitting ? "Signing In..." : "Sign In to Admin Builder"}
          </button>
        </form>
      </div>
    );
  }

  return (
    <>
      <div className={styles.sessionBar}>
        <div className={styles.sessionInfo}>
          <span className={styles.sessionDot}></span>
          <span>
            Signed in as <strong>{user.name}</strong> ({user.role?.toUpperCase()})
          </span>
        </div>
        <button
          type="button"
          className={styles.logoutBtn}
          onClick={handleLogout}
        >
          <FaSignOutAlt size={13} /> Logout
        </button>
      </div>
      {children}
    </>
  );
}
