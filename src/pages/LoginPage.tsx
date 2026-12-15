import React, { useState } from 'react';
import {
  AlertCircle,
  Clock,
  Eye,
  EyeOff,
  Flame,
  Loader2,
  Lock,
  ShieldCheck,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { AUTH_SAMPLE_ACCOUNTS, DEMO_AUTH_PASSWORD } from '../data/fuelmasterEngine';
import { Button } from '../components/ui/Primitives';

export function LoginPage() {
  const { authMode, setAuthMode, authenticateAndLogin } = useApp();
  const [userId, setUserId] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const isLoading = authMode === 'loading';
  const isInvalid = authMode === 'invalid';
  const isExpired = authMode === 'expired';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    if (!userId.trim() || !password.trim()) {
      setErrorMessage('Please enter both your User ID and password.');
      return;
    }

    const res = await authenticateAndLogin(userId, password);
    if (!res.ok) {
      setErrorMessage(res.error);
    }
  };

  const prefillAccount = (sampleUserId: string) => {
    setUserId(sampleUserId);
    setPassword(DEMO_AUTH_PASSWORD);
    setErrorMessage(null);
    if (authMode !== 'default') setAuthMode('default');
  };

  return (
    <div className="min-h-screen bg-[#F7F7F8] flex flex-col justify-between p-4 sm:p-6">
      {/* Subtle Top Brand Header */}
      <header className="max-w-5xl w-full mx-auto flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="h-8 w-8 rounded-lg bg-[#6246EA] text-white inline-flex items-center justify-center shadow-xs">
            <Flame className="h-4 w-4" />
          </span>
          <span className="font-semibold text-base text-gray-900 tracking-tight">FuelMaster</span>
        </div>
        <span className="text-xs text-gray-500">Forecourt Management System · v2.5.0</span>
      </header>

      {/* Main Centered Login Card */}
      <main className="flex-1 flex items-center justify-center py-8">
        <div className="w-full max-w-[408px]">
          <div className="bg-white border border-gray-200/90 rounded-xl shadow-[0_2px_10px_rgba(16,24,40,0.06)] p-6 sm:p-8">
            {/* Brand Title */}
            <div className="flex flex-col items-center text-center mb-6">
              <div className="h-11 w-11 rounded-xl bg-[#6246EA] text-white inline-flex items-center justify-center shadow-xs mb-3.5">
                <Flame className="h-5 w-5" />
              </div>
              <h1 className="text-xl font-semibold text-gray-900 tracking-tight">
                FuelMaster Login
              </h1>
              <p className="text-xs text-gray-500 mt-1">
                Sign in with your authorized User ID and password
              </p>
            </div>

            {/* Session Expired Notice */}
            {isExpired && (
              <div
                role="alert"
                className="mb-4 flex items-start gap-2.5 rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-900"
              >
                <Clock className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" />
                <div>
                  <div className="font-semibold">Session expired</div>
                  <div className="text-amber-800 mt-0.5">
                    Your session timed out due to inactivity. Please sign in again.
                  </div>
                </div>
              </div>
            )}

            {/* Authentication / Validation Error */}
            {(errorMessage || isInvalid) && (
              <div
                role="alert"
                data-testid="login-error-banner"
                className="mb-4 flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-800"
              >
                <AlertCircle className="h-4 w-4 text-red-600 shrink-0 mt-0.5" />
                <div>
                  <div className="font-semibold">Authentication failed</div>
                  <div className="text-red-700 mt-0.5">
                    {errorMessage || 'Invalid User ID or password. Please verify your credentials and try again.'}
                  </div>
                </div>
              </div>
            )}

            {/* Login Form — No manual role selector */}
            <form onSubmit={handleSubmit} className="space-y-4" noValidate>
              <div>
                <label
                  htmlFor="fm-user-id"
                  className="block text-[11px] font-semibold uppercase tracking-wider text-gray-600 mb-1.5"
                >
                  User ID
                </label>
                <input
                  id="fm-user-id"
                  name="userId"
                  type="text"
                  autoComplete="username"
                  autoFocus
                  disabled={isLoading}
                  value={userId}
                  onChange={(e) => {
                    setUserId(e.target.value);
                    if (errorMessage) setErrorMessage(null);
                    if (isInvalid) setAuthMode('default');
                  }}
                  placeholder="Enter your user ID"
                  className={`w-full h-10 px-3.5 rounded-lg border text-sm text-gray-900 placeholder:text-gray-400 transition-colors focus:outline-none focus:ring-2 disabled:bg-gray-50 disabled:text-gray-400 ${
                    errorMessage || isInvalid
                      ? 'border-red-300 focus:border-red-500 focus:ring-red-500/15'
                      : 'border-gray-200 focus:border-[#6246EA] focus:ring-[#6246EA]/15'
                  }`}
                />
              </div>

              <div>
                <label
                  htmlFor="fm-password"
                  className="block text-[11px] font-semibold uppercase tracking-wider text-gray-600 mb-1.5"
                >
                  Password
                </label>
                <div className="relative">
                  <input
                    id="fm-password"
                    name="password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    disabled={isLoading}
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      if (errorMessage) setErrorMessage(null);
                      if (isInvalid) setAuthMode('default');
                    }}
                    placeholder="Enter your password"
                    className={`w-full h-10 pl-3.5 pr-10 rounded-lg border text-sm text-gray-900 placeholder:text-gray-400 transition-colors focus:outline-none focus:ring-2 disabled:bg-gray-50 disabled:text-gray-400 ${
                      errorMessage || isInvalid
                        ? 'border-red-300 focus:border-red-500 focus:ring-red-500/15'
                        : 'border-gray-200 focus:border-[#6246EA] focus:ring-[#6246EA]/15'
                    }`}
                  />
                  <button
                    type="button"
                    tabIndex={-1}
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 h-7 w-7 rounded-md inline-flex items-center justify-center text-gray-400 hover:text-gray-700 hover:bg-gray-100 cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <Button
                type="submit"
                variant="primary"
                disabled={isLoading}
                data-testid="login-submit-btn"
                className="w-full h-10 mt-1"
              >
                {isLoading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Signing in...
                  </>
                ) : (
                  'Sign in'
                )}
              </Button>
            </form>

            {/* Footer security caption */}
            <div className="mt-5 pt-4 border-t border-gray-100 flex items-center justify-center gap-1.5 text-xs text-gray-500">
              <Lock className="h-3.5 w-3.5 text-gray-400" />
              <span>Secure access to FuelMaster</span>
            </div>
          </div>

          {/* Subtle Sample Credentials Reference (populates inputs only; role resolved by auth API) */}
          <div className="mt-4 bg-white border border-gray-200/80 rounded-xl p-3.5">
            <div className="flex items-center justify-between gap-2 mb-2">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-gray-500">
                <ShieldCheck className="h-3.5 w-3.5 text-[#6246EA]" />
                Test Credentials
              </span>
              <span className="text-[11px] text-gray-500">
                Password: <code className="font-mono text-gray-800 bg-gray-100 px-1.5 py-0.5 rounded">{DEMO_AUTH_PASSWORD}</code>
              </span>
            </div>
            <div className="space-y-1.5">
              {AUTH_SAMPLE_ACCOUNTS.map((acc) => (
                <button
                  key={acc.userId}
                  type="button"
                  disabled={isLoading}
                  data-testid={`prefill-${acc.userId}`}
                  onClick={() => prefillAccount(acc.userId)}
                  className="w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg border border-gray-100 bg-[#F8F9FA] hover:border-[#6246EA]/40 hover:bg-[#F8F7FF] text-left text-xs transition-colors cursor-pointer"
                >
                  <div className="min-w-0">
                    <span className="font-mono font-semibold text-[#6246EA] mr-2">{acc.userId}</span>
                    <span className="font-medium text-gray-800">{acc.label}</span>
                  </div>
                  <span className="text-[11px] text-gray-500 whitespace-nowrap shrink-0">
                    {acc.department} · {acc.scope}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>
      </main>

      <footer className="max-w-5xl w-full mx-auto text-center text-xs text-gray-400">
        © 2026 FuelMaster Forecourt Management System
      </footer>
    </div>
  );
}
