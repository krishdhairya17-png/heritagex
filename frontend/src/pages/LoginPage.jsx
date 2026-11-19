import { useEffect, useMemo, useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import {
  AlertCircle, ArrowRight, Eye, EyeOff, Lock, ShieldCheck, User, Cpu, Activity, Zap, Leaf,
} from "lucide-react";
import "@/pages/LoginPage.css";
import { getProfile } from "@/lib/rbac";
import { loginWithBackend } from "@/services/authService";
import { clearApiToken, isApiUnavailable } from "@/services/apiClient";
import DhrLogo from "@/components/DhrLogo";
import { USER_KEY } from "@/lib/identity";

const AUTH_KEY = "heritagex-auth-role";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/* ── Floating monitoring panel ── */
function MonitorPanel({ icon: Icon, label, value, sub, delay = "0ms" }) {
  return (
    <div className="hx-panel" style={{ animationDelay: delay }} aria-hidden="true">
      <div className="hx-panel__head">
        <div className="hx-panel__icon"><Icon size={12} /></div>
        <span>{label}</span>
      </div>
      {value && <div className="hx-panel__value">{value}</div>}
      {sub && <div className="hx-panel__sub">{sub}</div>}
    </div>
  );
}

/* ── Feature strip item ── */
function Feature({ icon: Icon, label, desc }) {
  return (
    <div className="hx-feature">
      <div className="hx-feature__icon"><Icon size={14} /></div>
      <div>
        <div className="hx-feature__label">{label}</div>
        <div className="hx-feature__desc">{desc}</div>
      </div>
    </div>
  );
}

/* ── Alert message ── */
function AlertMessage({ message, variant = "error" }) {
  if (!message) return null;
  return (
    <div className={`hx-alert hx-alert--${variant}`} role="alert" aria-live="polite">
      <AlertCircle size={15} aria-hidden="true" />
      <span>{message}</span>
    </div>
  );
}

/* ════════════════════════════════════════════════════════════ */
/*  LoginPage                                                   */
/* ════════════════════════════════════════════════════════════ */
export default function LoginPage() {
  const navigate = useNavigate();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [remember, setRemember] = useState(false);
  const [usernameError, setUsernameError] = useState("");
  const [passwordError, setPasswordError] = useState("");
  const [systemAlert, setSystemAlert] = useState({ text: "", variant: "error" });
  const [isLoading, setIsLoading] = useState(false);
  const [authStep, setAuthStep] = useState(-1);   // -1 = idle, 0 = in-progress
  const [successMeta, setSuccessMeta] = useState(null);

  /* Redirect if already logged in */
  useEffect(() => {
    const role = window.sessionStorage.getItem(AUTH_KEY);
    if (role) {
      const profile = getProfile(role);
      navigate(
        role === "MASTER"
          ? "/dashboard"
          : profile.homeShopSlug ? `/shops/${profile.homeShopSlug}` : "/workshop",
        { replace: true }
      );
    }
  }, [navigate]);

  const progressWidth = useMemo(
    () => (authStep < 0 ? "0%" : "100%"),
    [authStep]
  );

  /* ── Validation ── */
  const validate = () => {
    let valid = true;
    setUsernameError("");
    setPasswordError("");
    setSystemAlert({ text: "", variant: "error" });

    if (!username.trim()) {
      setUsernameError("Staff username / Employee ID is required.");
      valid = false;
    }
    if (!password.trim()) {
      setPasswordError("Password is required.");
      valid = false;
    }
    return valid;
  };

  /* ── Authentication flow ── */
  const runAuthentication = async ({ role, route, routeLabel }) => {
    setAuthStep(0);
    await sleep(520);
    setSuccessMeta({ role, routeLabel });
    window.sessionStorage.setItem(AUTH_KEY, role);
    await sleep(900);
    navigate(route, { replace: true });
  };

  /* ── Submit ── */
  const handleSubmit = async (event) => {
    event.preventDefault();
    if (!validate()) return;

    setIsLoading(true);
    setAuthStep(-1);
    await sleep(240);

    // Authenticate the credentials entered in this form. The old demo-account
    // check prevented real employee accounts from ever reaching the API.
    clearApiToken();
    window.sessionStorage.removeItem(USER_KEY);
    try {
      const { role, user } = await loginWithBackend(username.trim(), password);
      const profile = getProfile(role);
      const route = role === "MASTER"
        ? "/dashboard"
        : profile.homeShopSlug ? `/shops/${profile.homeShopSlug}` : "/workshop";

      window.sessionStorage.setItem(USER_KEY, JSON.stringify(user));
      await runAuthentication({ role, route, routeLabel: profile.label || "Workshop dashboard" });
    } catch (error) {
      setIsLoading(false);
      setAuthStep(-1);
      const offline = isApiUnavailable(error);
      if (!offline && /invalid email\/id or password/i.test(error.message)) {
        setSystemAlert({ text: "Sign-in failed. Please check your Employee ID/email and password.", variant: "error" });
      } else {
        setSystemAlert({
          text: offline
            ? "Cannot reach the HeritageX server. Start the backend on port 3001 and try again."
            : `Server sign-in failed: ${error.message}`,
          variant: offline ? "warning" : "error",
        });
      }
    }
  };

  /* ══════════════════════════════════════════════════════════ */
  /*  Render                                                    */
  /* ══════════════════════════════════════════════════════════ */
  return (
    <div className="hx-shell">
      <a className="hx-skip-link" href="#heritagex-login-card">Skip to system access</a>

      {/* ── LEFT HERO PANEL ─────────────────────────────────── */}
      <section className="hx-hero" aria-label="HeritageX hero">
        {/* Background layers */}
        <div className="hx-hero__image" aria-hidden="true" />
        <div className="hx-hero__overlay" aria-hidden="true" />
        <div className="hx-hero__grain" aria-hidden="true" />
        <div className="hx-hero__vignette" aria-hidden="true" />
        <div className="hx-hero__blueprint" aria-hidden="true" />

        <div className="hx-hero__content">
          {/* Branding */}
          <header className="hx-brand" aria-label="HeritageX branding">
            <div className="hx-brand__logo">
              <DhrLogo className="h-10 w-auto" color="#021316ff" />
            </div>
            <div>
              <div className="hx-brand__title">HeritageX</div>
              <div className="hx-brand__subtitle">DARJEELING HIMALAYAN RAILWAY</div>
            </div>
          </header>

          <div className="hx-badge" role="note" aria-label="Railway division">
            NORTHEAST FRONTIER RAILWAY
          </div>

          {/* Headline */}
          <div className="hx-hero__copy">
            <h1>
              AI-POWERED <span>DIGITAL TWIN</span><br />
              PLATFORM FOR HERITAGE RAILWAYS
            </h1>
            <p>
              Real-time thermodynamics, physics-based simulations, and predictive
              maintenance for Darjeeling Himalayan Railway.
            </p>
          </div>

          {/* Feature strip */}
          <div className="hx-features" aria-label="Platform features">
            <Feature icon={Cpu} />
            <Feature icon={Zap} />
            <Feature icon={Activity} />
            <Feature icon={Leaf} />
          </div>

          {/* Status */}
          <footer className="hx-status" aria-label="System status">
            <div className="hx-status__top">
              <span className="hx-status__dot" aria-hidden="true" />
              <div>
                <strong>SYSTEM ONLINE</strong>
                <small>TINDHARIA WORKSHOP NODE 01</small>
              </div>
            </div>
          </footer>
        </div>
      </section>

      {/* ── RIGHT AUTH PANEL ────────────────────────────────── */}
      <section className="hx-access" aria-label="System access">
        <div className="hx-card" id="heritagex-login-card">

          {/* Card header */}
          <div className="hx-card__header">
            <div className="hx-card__logo">
              <DhrLogo className="h-9 w-auto" color="#0b2447" />
            </div>
            <div>
              <h2 className="hx-card__title">Welcome Back</h2>
              <p className="hx-card__sub">Sign in to your HeritageX staff account.</p>
            </div>
          </div>

          {/* Form */}
          <form onSubmit={handleSubmit} noValidate>

            {/* Username field */}
            <div className={`hx-field ${usernameError ? "is-error" : ""}`}>
              <label htmlFor="username">STAFF USERNAME / EMPLOYEE ID</label>
              <div className="hx-input">
                <User size={15} aria-hidden="true" />
                <input
                  id="username"
                  name="username"
                  type="text"
                  autoComplete="username"
                  placeholder="Enter your staff username or Employee ID"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  aria-invalid={Boolean(usernameError)}
                  aria-describedby="usernameMsg"
                  disabled={isLoading}
                />
              </div>
              <p id="usernameMsg" className="hx-field__message" role="alert">{usernameError}</p>
            </div>

            {/* Password field */}
            <div className={`hx-field ${passwordError ? "is-error" : ""}`}>
              <label htmlFor="password">PASSWORD</label>
              <div className="hx-input">
                <Lock size={15} aria-hidden="true" />
                <input
                  id="password"
                  name="password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  placeholder="Enter your password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  aria-invalid={Boolean(passwordError)}
                  aria-describedby="passwordMsg"
                  disabled={isLoading}
                />
                <button
                  type="button"
                  className="hx-eye"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  aria-pressed={showPassword}
                >
                  {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                </button>
              </div>
              <p id="passwordMsg" className="hx-field__message" role="alert">{passwordError}</p>
            </div>

            {/* Remember me + Forgot password */}
            <div className="hx-rowline">
              <label className="hx-check" htmlFor="remember">
                <input
                  id="remember"
                  type="checkbox"
                  checked={remember}
                  onChange={(e) => setRemember(e.target.checked)}
                  disabled={isLoading}
                />
                <span>Remember me</span>
              </label>
              <Link to="/forgot-password" className="hx-forgot" tabIndex={isLoading ? -1 : 0}>
                Forgot password?
              </Link>
            </div>

            {/* System alert */}
            <AlertMessage message={systemAlert.text} variant={systemAlert.variant} />

            {/* Auth progress bar */}
            {authStep >= 0 && (
              <div className="hx-authseq" aria-live="polite" aria-label="Authentication in progress">
                <div className="hx-authseq__title">AUTHENTICATING…</div>
                <div className="hx-authseq__bar">
                  <span style={{ width: progressWidth }} />
                </div>
              </div>
            )}

            {/* Success state */}
            {successMeta && (
              <div className="hx-success" role="status" aria-live="polite">
                <ShieldCheck size={16} />
                <div>
                  <strong>ACCESS GRANTED</strong>
                  <p>Welcome, {successMeta.role}. Routing to {successMeta.routeLabel}…</p>
                </div>
              </div>
            )}

            {/* Submit */}
            <button
              className="hx-submit"
              type="submit"
              disabled={isLoading}
              aria-busy={isLoading}
              id="hx-signin-btn"
            >
              {isLoading && authStep < 0 ? (
                <>
                  <span className="hx-spinner" aria-hidden="true" />
                  <span>VERIFYING…</span>
                </>
              ) : (
                <>
                  <span>SIGN IN SECURELY</span>
                  <ArrowRight size={15} aria-hidden="true" />
                </>
              )}
            </button>
          </form>

          {/* Confidentiality notice */}
          <div className="hx-notice" aria-label="Security notice">
            <div className="hx-notice__badge">
              <ShieldCheck size={11} aria-hidden="true" />
              <span>RESTRICTED ACCESS • AUTHORIZED RAILWAY PERSONNEL ONLY</span>
            </div>
            <div className="hx-notice__sub">
              <ShieldCheck size={10} aria-hidden="true" />
              Confidential Railway Operations System
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
