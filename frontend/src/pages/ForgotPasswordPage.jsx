import { useState, useRef } from "react";
import { useNavigate, Link } from "react-router-dom";
import {
  ArrowLeft, ShieldCheck, AlertCircle, Mail, KeyRound, Loader2, CheckCircle2
} from "lucide-react";
import DhrLogo from "@/components/DhrLogo";
import { apiRequest } from "@/services/apiClient";
import "./ForgotPasswordPage.css";

/* ──────────────────────────────────────────────────────────────────────────── */
/*  Steps: IDENTIFY → OTP → (success, redirect)                                */
/* ──────────────────────────────────────────────────────────────────────────── */

function AlertMessage({ message, variant = "error" }) {
  if (!message) return null;
  return (
    <div className={`fp-alert fp-alert--${variant}`} role="alert" aria-live="polite">
      <AlertCircle size={15} aria-hidden="true" />
      <span>{message}</span>
    </div>
  );
}

export default function ForgotPasswordPage() {
  const navigate = useNavigate();

  /* ── state ── */
  const [step, setStep] = useState("identify"); // "identify" | "otp" | "done"
  const [identifier, setIdentifier] = useState("");
  const [destination, setDestination] = useState(""); // masked email shown to user
  const [otp, setOtp] = useState(["", "", "", "", "", ""]);
  const [isLoading, setIsLoading] = useState(false);
  const [alert, setAlert] = useState({ text: "", variant: "error" });

  /* ── OTP input refs – must be stable across re-renders ── */
  const otpRefs = useRef([]);

  /* ──────────────────────────────────────────────────────────────────────── */
  /*  Step 1 – send OTP                                                        */
  /* ──────────────────────────────────────────────────────────────────────── */
  const handleSendOtp = async (e) => {
    e.preventDefault();
    setAlert({ text: "", variant: "error" });

    if (!identifier.trim()) {
      setAlert({ text: "Please enter your Employee ID, email or registered phone number.", variant: "error" });
      return;
    }

    setIsLoading(true);
    try {
      const data = await apiRequest("/auth/send-otp", {
        method: "POST",
        body: { identifier: identifier.trim() },
        token: null,
      });
      setDestination(data.destination || "your registered email");
      setStep("otp");
      setAlert({ text: "", variant: "error" });
    } catch (err) {
      const offline = /failed to fetch|networkerror|load failed/i.test(err?.message || "");
      setAlert({
        text: offline
          ? "Cannot reach the HeritageX server. Please ensure the backend is running and try again."
          : err.message || "Failed to send OTP. Please check your identifier and try again.",
        variant: offline ? "warning" : "error",
      });
    } finally {
      setIsLoading(false);
    }
  };

  /* ──────────────────────────────────────────────────────────────────────── */
  /*  Step 2 – verify OTP                                                       */
  /* ──────────────────────────────────────────────────────────────────────── */
  const handleVerifyOtp = async (e) => {
    e.preventDefault();
    setAlert({ text: "", variant: "error" });

    const otpCode = otp.join("");
    if (otpCode.length < 6) {
      setAlert({ text: "Please enter the complete 6-digit OTP.", variant: "error" });
      return;
    }

    setIsLoading(true);
    try {
      await apiRequest("/auth/verify-otp", {
        method: "POST",
        body: { identifier: identifier.trim(), otp: otpCode },
        token: null,
      });
      setStep("done");
    } catch (err) {
      setAlert({
        text: err.message || "Invalid or expired OTP. Please try again.",
        variant: "error",
      });
    } finally {
      setIsLoading(false);
    }
  };

  /* ──────────────────────────────────────────────────────────────────────── */
  /*  OTP digit input handlers                                                  */
  /* ──────────────────────────────────────────────────────────────────────── */
  const handleOtpChange = (index, value) => {
    const digit = value.replace(/\D/g, "").slice(-1);
    const next = [...otp];
    next[index] = digit;
    setOtp(next);
    if (digit && index < 5 && otpRefs.current[index + 1]) {
      otpRefs.current[index + 1].focus();
    }
  };

  const handleOtpKeyDown = (index, e) => {
    if (e.key === "Backspace" && !otp[index] && index > 0 && otpRefs.current[index - 1]) {
      otpRefs.current[index - 1].focus();
    }
    if (e.key === "ArrowLeft" && index > 0 && otpRefs.current[index - 1]) {
      otpRefs.current[index - 1].focus();
    }
    if (e.key === "ArrowRight" && index < 5 && otpRefs.current[index + 1]) {
      otpRefs.current[index + 1].focus();
    }
  };

  const handleOtpPaste = (e) => {
    e.preventDefault();
    const pasted = e.clipboardData.getData("text").replace(/\D/g, "").slice(0, 6);
    if (!pasted) return;
    const next = [...otp];
    for (let i = 0; i < pasted.length; i++) next[i] = pasted[i];
    setOtp(next);
    const focusIdx = Math.min(pasted.length, 5);
    if (otpRefs.current[focusIdx]) otpRefs.current[focusIdx].focus();
  };

  const handleResend = async () => {
    setOtp(["", "", "", "", "", ""]);
    setAlert({ text: "", variant: "error" });
    setIsLoading(true);
    try {
      const data = await apiRequest("/auth/send-otp", {
        method: "POST",
        body: { identifier: identifier.trim() },
        token: null,
      });
      setDestination(data.destination || destination);
      setAlert({ text: "A new OTP has been sent successfully.", variant: "success" });
    } catch (err) {
      setAlert({ text: err.message || "Failed to resend OTP.", variant: "error" });
    } finally {
      setIsLoading(false);
    }
  };

  /* ──────────────────────────────────────────────────────────────────────── */
  /*  Render                                                                    */
  /* ──────────────────────────────────────────────────────────────────────── */
  return (
    <div className="fp-shell">
      {/* ── background layer ── */}
      <div className="fp-bg" aria-hidden="true">
        <div className="fp-bg__image" />
        <div className="fp-bg__overlay" />
        <div className="fp-bg__grain" />
      </div>

      {/* ── centered card ── */}
      <main className="fp-main" role="main">
        {/* Logo & branding */}
        <div className="fp-brand" aria-label="HeritageX branding">
          <div className="fp-brand__logo">
            <DhrLogo className="h-10 w-auto" color="#22d3ee" />
          </div>
          <div>
            <div className="fp-brand__name">HeritageX</div>
            <div className="fp-brand__sub">DARJEELING HIMALAYAN RAILWAY</div>
          </div>
        </div>

        <div className="fp-card" id="fp-card">
          {/* ── STEP: identify ── */}
          {step === "identify" && (
            <>
              <div className="fp-card__header">
                <div className="fp-card__icon">
                  <Mail size={22} />
                </div>
                <div>
                  <h1 className="fp-card__title">Reset Access</h1>
                  <p className="fp-card__subtitle">
                    Enter your Employee ID, email or registered phone number to receive a one-time verification code.
                  </p>
                </div>
              </div>

              <form onSubmit={handleSendOtp} noValidate className="fp-form">
                <div className="fp-field">
                  <label htmlFor="fp-identifier">EMPLOYEE ID / EMAIL / PHONE</label>
                  <div className="fp-input">
                    <Mail size={15} aria-hidden="true" />
                    <input
                      id="fp-identifier"
                      name="identifier"
                      type="text"
                      autoComplete="username"
                      placeholder="e.g. ADMIN-001, staff@dhr.rail, or +91…"
                      value={identifier}
                      onChange={(e) => setIdentifier(e.target.value)}
                      disabled={isLoading}
                      aria-describedby="fp-id-hint"
                    />
                  </div>
                  <p id="fp-id-hint" className="fp-field__hint">
                    Use the identifier registered with HeritageX HR administration.
                  </p>
                </div>

                <AlertMessage message={alert.text} variant={alert.variant} />

                <button type="submit" className="fp-submit" disabled={isLoading} aria-busy={isLoading}>
                  {isLoading ? (
                    <><Loader2 size={16} className="fp-spinner" aria-hidden="true" /><span>Sending OTP…</span></>
                  ) : (
                    <><KeyRound size={16} aria-hidden="true" /><span>SEND VERIFICATION CODE</span></>
                  )}
                </button>
              </form>
            </>
          )}

          {/* ── STEP: otp ── */}
          {step === "otp" && (
            <>
              <div className="fp-card__header">
                <div className="fp-card__icon fp-card__icon--cyan">
                  <ShieldCheck size={22} />
                </div>
                <div>
                  <h1 className="fp-card__title">Enter Verification Code</h1>
                  <p className="fp-card__subtitle">
                    A 6-digit OTP has been sent to <strong className="fp-dest">{destination}</strong>.
                    It expires in 5 minutes.
                  </p>
                </div>
              </div>

              <form onSubmit={handleVerifyOtp} noValidate className="fp-form">
                <fieldset className="fp-otp-group" aria-label="6-digit OTP">
                  <legend className="fp-field-label">VERIFICATION CODE</legend>
                  <div className="fp-otp-boxes" onPaste={handleOtpPaste}>
                    {otp.map((digit, i) => (
                      <input
                        key={i}
                        id={`fp-otp-${i}`}
                        type="text"
                        inputMode="numeric"
                        pattern="[0-9]"
                        maxLength={1}
                        className={`fp-otp-box ${digit ? "fp-otp-box--filled" : ""}`}
                        value={digit}
                        onChange={(e) => handleOtpChange(i, e.target.value)}
                        onKeyDown={(e) => handleOtpKeyDown(i, e)}
                        ref={(el) => { otpRefs.current[i] = el; }}
                        disabled={isLoading}
                        aria-label={`Digit ${i + 1} of 6`}
                        autoFocus={i === 0}
                        autoComplete="one-time-code"
                      />
                    ))}
                  </div>
                </fieldset>

                <AlertMessage message={alert.text} variant={alert.variant} />

                <button type="submit" className="fp-submit" disabled={isLoading} aria-busy={isLoading}>
                  {isLoading ? (
                    <><Loader2 size={16} className="fp-spinner" aria-hidden="true" /><span>Verifying…</span></>
                  ) : (
                    <><ShieldCheck size={16} aria-hidden="true" /><span>VERIFY CODE</span></>
                  )}
                </button>

                <div className="fp-resend">
                  Didn't receive the code?{" "}
                  <button type="button" className="fp-resend__btn" onClick={handleResend} disabled={isLoading}>
                    Resend OTP
                  </button>
                  {" "}· Check your spam folder if it doesn't arrive within a minute.
                </div>

                <button
                  type="button"
                  className="fp-back"
                  onClick={() => { setStep("identify"); setAlert({ text: "", variant: "error" }); setOtp(["", "", "", "", "", ""]); }}
                >
                  <ArrowLeft size={14} aria-hidden="true" /> Change identifier
                </button>
              </form>
            </>
          )}

          {/* ── STEP: done ── */}
          {step === "done" && (
            <div className="fp-success" role="status" aria-live="polite">
              <div className="fp-success__icon">
                <CheckCircle2 size={40} />
              </div>
              <h1 className="fp-success__title">Identity Verified</h1>
              <p className="fp-success__msg">
                Your identity has been confirmed. Please contact the HeritageX system administrator
                to complete your password reset, or use the updated credentials issued to you.
              </p>
              <div className="fp-success__note">
                <ShieldCheck size={14} aria-hidden="true" />
                <span>RESTRICTED RAILWAY SYSTEM — AUTHORIZED PERSONNEL ONLY</span>
              </div>
              <button className="fp-submit fp-submit--success" onClick={() => navigate("/login")}>
                <ArrowLeft size={16} aria-hidden="true" />
                <span>RETURN TO SIGN IN</span>
              </button>
            </div>
          )}
        </div>

        {/* ── Back to login link (on non-done steps) ── */}
        {step !== "done" && (
          <div className="fp-footer">
            <Link to="/login" className="fp-footer__link">
              <ArrowLeft size={13} aria-hidden="true" /> Back to Sign In
            </Link>
            <span className="fp-footer__sep" aria-hidden="true">·</span>
            <span className="fp-footer__note">
              <ShieldCheck size={12} aria-hidden="true" />
              Confidential Railway Operations System
            </span>
          </div>
        )}
      </main>
    </div>
  );
}
