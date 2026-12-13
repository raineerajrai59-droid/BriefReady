import { useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  FileCheck2,
  GitFork,
  Loader2,
  Lock,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import { ForgotPasswordResponse } from '../../types/analysis';

type AuthTab = 'login' | 'register' | 'forgot';

interface AuthScreenProps {
  onSignIn: (params: { email: string; password: string; remember_me: boolean }) => Promise<unknown>;
  onRegister: (params: {
    full_name: string;
    email: string;
    password: string;
    confirm_password: string;
    accept_terms: boolean;
  }) => Promise<unknown>;
  onForgotPassword: (email: string) => Promise<ForgotPasswordResponse>;
  onContinueAsGuest: () => void;
  canReturnToGuestWorkspace?: boolean;
  onCancelToGuest?: () => void;
}

export function AuthScreen({
  onSignIn,
  onRegister,
  onForgotPassword,
  onContinueAsGuest,
  canReturnToGuestWorkspace = false,
  onCancelToGuest,
}: AuthScreenProps) {
  const [tab, setTab] = useState<AuthTab>('login');

  // Login fields
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [showLoginPw, setShowLoginPw] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);

  // Register fields
  const [fullName, setFullName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showRegPw, setShowRegPw] = useState(false);
  const [acceptTerms, setAcceptTerms] = useState(false);

  // Forgot password fields
  const [forgotEmail, setForgotEmail] = useState('');
  const [forgotResult, setForgotResult] = useState<ForgotPasswordResponse | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!loginEmail.trim() || !loginPassword) {
      setError('Please enter both your email address and password.');
      return;
    }
    setSubmitting(true);
    try {
      await onSignIn({
        email: loginEmail.trim(),
        password: loginPassword,
        remember_me: rememberMe,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (fullName.trim().length < 2) {
      setError('Please enter your full name (at least 2 characters).');
      return;
    }
    if (regPassword !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    if (!acceptTerms) {
      setError('Please agree to the terms and privacy notice before creating an account.');
      return;
    }
    setSubmitting(true);
    try {
      await onRegister({
        full_name: fullName.trim(),
        email: regEmail.trim(),
        password: regPassword,
        confirm_password: confirmPassword,
        accept_terms: acceptTerms,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create account.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleForgotSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setForgotResult(null);
    if (!forgotEmail.trim()) {
      setError('Please enter your account email address.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await onForgotPassword(forgotEmail.trim());
      setForgotResult(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to process password reset request.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col justify-center bg-[#F8F8FB] px-4 py-8 text-[#181826] sm:px-6 lg:px-8">
      <div className="mx-auto w-full max-w-5xl">
        {/* Top Brand Row */}
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#6D4AFF] text-white shadow-sm">
              <FileCheck2 className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <h1 className="font-display text-lg font-bold tracking-tight text-[#181826]">
                BriefReady
              </h1>
              <p className="text-xs text-[#64748B]">
                Never Assume. Always Clarify.
              </p>
            </div>
          </div>

          {canReturnToGuestWorkspace && onCancelToGuest && (
            <button
              type="button"
              onClick={onCancelToGuest}
              className="rounded-lg border border-[#E5E7EB] bg-white px-3.5 py-1.5 text-xs font-semibold text-[#181826] hover:border-[#6D4AFF] hover:text-[#6D4AFF]"
            >
              ← Return to Guest Workspace
            </button>
          )}
        </div>

        {/* Two Equal Access Paths: Guest Access vs Account Auth */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Option 1: Sign In / Create Account */}
          <section className="rounded-2xl border border-[#E5E7EB] bg-white p-6 shadow-card lg:col-span-7">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E5E7EB] pb-4">
              <div>
                <h2 className="font-display text-lg font-bold text-[#181826]">
                  {tab === 'login'
                    ? 'Sign In to Your Workspace'
                    : tab === 'register'
                      ? 'Create Your BriefReady Account'
                      : 'Reset Account Password'}
                </h2>
                <p className="mt-0.5 text-xs text-[#64748B]">
                  Sync multi-workspace briefs, requirement graphs, and version history across sessions.
                </p>
              </div>

              <div
                role="tablist"
                aria-label="Authentication mode"
                className="flex rounded-lg border border-[#E5E7EB] bg-[#F8F8FB] p-0.5 text-xs font-semibold"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={tab === 'login'}
                  onClick={() => {
                    setTab('login');
                    setError(null);
                  }}
                  className={`rounded-md px-3 py-1.5 transition ${
                    tab === 'login' ? 'bg-white text-[#6D4AFF] shadow-sm' : 'text-[#64748B]'
                  }`}
                >
                  Sign In
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={tab === 'register'}
                  onClick={() => {
                    setTab('register');
                    setError(null);
                  }}
                  className={`rounded-md px-3 py-1.5 transition ${
                    tab === 'register' ? 'bg-white text-[#6D4AFF] shadow-sm' : 'text-[#64748B]'
                  }`}
                >
                  Create Account
                </button>
              </div>
            </div>

            {error && (
              <div
                role="alert"
                className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700"
              >
                {error}
              </div>
            )}

            {tab === 'login' && (
              <form onSubmit={handleLoginSubmit} className="mt-5 space-y-4">
                <label className="block">
                  <span className="block text-xs font-semibold text-[#181826]">Email Address</span>
                  <input
                    type="email"
                    autoComplete="email"
                    value={loginEmail}
                    onChange={(e) => setLoginEmail(e.target.value)}
                    placeholder="you@company.com"
                    className="mt-1.5 w-full rounded-lg border border-[#E5E7EB] bg-[#F8F8FB] px-3.5 py-2 text-sm text-[#181826] placeholder:text-[#94A3B8] focus:border-[#6D4AFF] focus:bg-white focus:outline-none"
                  />
                </label>

                <div>
                  <label htmlFor="login-password" className="block text-xs font-semibold text-[#181826]">
                    Password
                  </label>
                  <div className="relative mt-1.5">
                    <input
                      id="login-password"
                      type={showLoginPw ? 'text' : 'password'}
                      autoComplete="current-password"
                      value={loginPassword}
                      onChange={(e) => setLoginPassword(e.target.value)}
                      placeholder="Enter your password"
                      className="w-full rounded-lg border border-[#E5E7EB] bg-[#F8F8FB] py-2 pl-3.5 pr-10 text-sm text-[#181826] placeholder:text-[#94A3B8] focus:border-[#6D4AFF] focus:bg-white focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setShowLoginPw((v) => !v)}
                      aria-label={showLoginPw ? 'Hide password' : 'Show password'}
                      className="absolute right-2.5 top-2.5 text-[#64748B] hover:text-[#181826]"
                    >
                      {showLoginPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <label className="inline-flex cursor-pointer items-center gap-2 text-[#475569]">
                    <input
                      type="checkbox"
                      checked={rememberMe}
                      onChange={(e) => setRememberMe(e.target.checked)}
                      className="h-4 w-4 rounded border-[#E5E7EB] accent-[#6D4AFF]"
                    />
                    <span>Remember me for 30 days</span>
                  </label>

                  <button
                    type="button"
                    onClick={() => {
                      setTab('forgot');
                      setError(null);
                      setForgotResult(null);
                    }}
                    className="font-semibold text-[#6D4AFF] hover:underline"
                  >
                    Forgot password?
                  </button>
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#6D4AFF] px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#5B39E6] disabled:opacity-60"
                >
                  {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Lock className="h-4 w-4" />}
                  {submitting ? 'Signing In...' : 'Sign In'}
                </button>

                <p className="text-center text-xs text-[#64748B]">
                  New to BriefReady?{' '}
                  <button
                    type="button"
                    onClick={() => {
                      setTab('register');
                      setError(null);
                    }}
                    className="font-semibold text-[#6D4AFF] hover:underline"
                  >
                    Create an account
                  </button>
                </p>
              </form>
            )}

            {tab === 'register' && (
              <form onSubmit={handleRegisterSubmit} className="mt-5 space-y-3.5">
                <label className="block">
                  <span className="block text-xs font-semibold text-[#181826]">Full Name</span>
                  <input
                    type="text"
                    autoComplete="name"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Alex Morgan"
                    className="mt-1 w-full rounded-lg border border-[#E5E7EB] bg-[#F8F8FB] px-3.5 py-2 text-sm text-[#181826] placeholder:text-[#94A3B8] focus:border-[#6D4AFF] focus:bg-white focus:outline-none"
                  />
                </label>

                <label className="block">
                  <span className="block text-xs font-semibold text-[#181826]">Email Address</span>
                  <input
                    type="email"
                    autoComplete="email"
                    value={regEmail}
                    onChange={(e) => setRegEmail(e.target.value)}
                    placeholder="you@company.com"
                    className="mt-1 w-full rounded-lg border border-[#E5E7EB] bg-[#F8F8FB] px-3.5 py-2 text-sm text-[#181826] placeholder:text-[#94A3B8] focus:border-[#6D4AFF] focus:bg-white focus:outline-none"
                  />
                </label>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label htmlFor="reg-password" className="block text-xs font-semibold text-[#181826]">
                      Password
                    </label>
                    <div className="relative mt-1">
                      <input
                        id="reg-password"
                        type={showRegPw ? 'text' : 'password'}
                        autoComplete="new-password"
                        value={regPassword}
                        onChange={(e) => setRegPassword(e.target.value)}
                        placeholder="Min 8 chars (letter + digit)"
                        className="w-full rounded-lg border border-[#E5E7EB] bg-[#F8F8FB] py-2 pl-3 pr-9 text-sm text-[#181826] placeholder:text-[#94A3B8] focus:border-[#6D4AFF] focus:bg-white focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => setShowRegPw((v) => !v)}
                        aria-label={showRegPw ? 'Hide registration password' : 'Show registration password'}
                        className="absolute right-2.5 top-2.5 text-[#64748B] hover:text-[#181826]"
                      >
                        {showRegPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                    </div>
                  </div>

                  <label className="block">
                    <span className="block text-xs font-semibold text-[#181826]">
                      Confirm Password
                    </span>
                    <input
                      type={showRegPw ? 'text' : 'password'}
                      autoComplete="new-password"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Re-enter password"
                      className="mt-1 w-full rounded-lg border border-[#E5E7EB] bg-[#F8F8FB] px-3 py-2 text-sm text-[#181826] placeholder:text-[#94A3B8] focus:border-[#6D4AFF] focus:bg-white focus:outline-none"
                    />
                  </label>
                </div>

                <label className="flex cursor-pointer items-start gap-2 pt-1 text-xs text-[#475569]">
                  <input
                    type="checkbox"
                    checked={acceptTerms}
                    onChange={(e) => setAcceptTerms(e.target.checked)}
                    className="mt-0.5 h-4 w-4 rounded border-[#E5E7EB] accent-[#6D4AFF]"
                  />
                  <span>
                    I agree to the Workspace Terms and acknowledge that only explicitly saved cloud projects are stored on this instance; ad-hoc AI extraction remains stateless.
                  </span>
                </label>

                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#6D4AFF] px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#5B39E6] disabled:opacity-60"
                >
                  {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <UserCheck className="h-4 w-4" />}
                  {submitting ? 'Creating Account...' : 'Create Account'}
                </button>
              </form>
            )}

            {tab === 'forgot' && (
              <form onSubmit={handleForgotSubmit} className="mt-5 space-y-4">
                <p className="text-xs text-[#64748B]">
                  Enter your email address to check reset availability and dispatch instructions when SMTP is enabled on the server.
                </p>
                <label className="block">
                  <span className="block text-xs font-semibold text-[#181826]">Account Email</span>
                  <input
                    type="email"
                    value={forgotEmail}
                    onChange={(e) => setForgotEmail(e.target.value)}
                    placeholder="you@company.com"
                    className="mt-1.5 w-full rounded-lg border border-[#E5E7EB] bg-[#F8F8FB] px-3.5 py-2 text-sm text-[#181826] focus:border-[#6D4AFF] focus:bg-white focus:outline-none"
                  />
                </label>

                {forgotResult && (
                  <div className="rounded-xl border border-[#DDD6FE] bg-[#F3F0FF] p-3 text-xs text-[#181826]">
                    {forgotResult.message}
                  </div>
                )}

                <div className="flex items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      setTab('login');
                      setError(null);
                    }}
                    className="text-xs font-semibold text-[#64748B] hover:text-[#181826]"
                  >
                    ← Back to Sign In
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#6D4AFF] px-4 py-2 text-xs font-semibold text-white hover:bg-[#5B39E6]"
                  >
                    {submitting ? 'Submitting...' : 'Request Password Reset'}
                  </button>
                </div>
              </form>
            )}
          </section>

          {/* Option 2: Continue as Guest — Equal Non-Blocked Option */}
          <section className="flex flex-col justify-between rounded-2xl border border-[#DDD6FE] bg-white p-6 shadow-card lg:col-span-5">
            <div>
              <div className="inline-flex items-center gap-1.5 rounded-md bg-[#F3F0FF] px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider text-[#6D4AFF]">
                <GitFork className="h-3.5 w-3.5" aria-hidden="true" />
                No Mandatory Signup
              </div>

              <h2 className="mt-3 font-display text-lg font-bold text-[#181826]">
                Continue as Guest
              </h2>
              <p className="mt-1.5 text-xs leading-relaxed text-[#64748B]">
                Start analysing client requests right away without registering. All core BriefReady capabilities are unlocked immediately.
              </p>

              <ul className="mt-4 space-y-2.5 text-xs text-[#475569]">
                {[
                  'Full AI & rule-verified requirement extraction',
                  'Interactive Requirement Graph, traceability & evidence highlights',
                  'Clarification questions, custom features & completeness score',
                  'Editable 10-section brief, 19-section report & PDF export',
                  'Migrate guest drafts safely if you create an account later',
                ].map((item) => (
                  <li key={item} className="flex items-start gap-2">
                    <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" aria-hidden="true" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>

              <div className="mt-5 rounded-xl border border-amber-200 bg-amber-50/70 p-3 text-[11px] leading-relaxed text-amber-900">
                <strong className="font-semibold">Guest Persistence Notice:</strong> Temporary guest projects are saved only inside your browser&apos;s local storage and may be cleared if you clear browser data.
              </div>
            </div>

            <div className="mt-6 space-y-2.5">
              <button
                type="button"
                onClick={onContinueAsGuest}
                className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-[#6D4AFF] bg-[#F3F0FF] px-4 py-2.5 text-sm font-semibold text-[#6D4AFF] transition hover:bg-[#6D4AFF] hover:text-white"
              >
                Continue as Guest
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
              <p className="flex items-center justify-center gap-1.5 text-[11px] text-[#64748B]">
                <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                API keys stay protected server-side at all times
              </p>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
