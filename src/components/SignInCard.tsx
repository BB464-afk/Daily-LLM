"use client";

import { ArrowRight, Eye, EyeOff, Lock, Mail, ShieldAlert } from "lucide-react";
import { signIn } from "next-auth/react";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

interface SignInCardProps {
  callbackUrl: string;
  allowlistActive: boolean;
  demoEnabled: boolean;
}

const ERROR_MESSAGES: Record<string, string> = {
  INVALID_EMAIL: "Please enter a valid email address.",
  ADMIN_PASSWORD_REQUIRED:
    "This is an admin account. Enter your admin password to continue.",
  INVALID_ADMIN_PASSWORD: "Incorrect password. Please try again.",
  ADMIN_NOT_CONFIGURED:
    "Admin password is not configured on the server yet.",
  EMAIL_NOT_APPROVED:
    "This email address is not on the approved HB Pulse access list.",
};

export function SignInCard({
  callbackUrl,
  allowlistActive,
  demoEnabled,
}: SignInCardProps) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [passwordStep, setPasswordStep] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setErrorMsg(null);

    const trimmedEmail = email.trim().toLowerCase();
    if (!trimmedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setErrorMsg(ERROR_MESSAGES.INVALID_EMAIL ?? "Enter a valid email address.");
      return;
    }

    setSubmitting(true);
    try {
      const result = await signIn("email-access", {
        email: trimmedEmail,
        password: passwordStep ? password : "",
        redirect: false,
        callbackUrl,
      });

      if (result?.error === "ADMIN_PASSWORD_REQUIRED") {
        setPasswordStep(true);
        setErrorMsg(null);
        return;
      }

      if (result?.error) {
        if (result.error === "INVALID_ADMIN_PASSWORD") {
          setPasswordStep(true);
        }
        setErrorMsg(
          ERROR_MESSAGES[result.error] ??
            "Sign-in could not be completed. Please check your details and try again.",
        );
        return;
      }

      if (result?.ok) {
        router.push(callbackUrl);
        router.refresh();
        return;
      }

      setErrorMsg("Sign-in could not be completed. Please try again.");
    } catch {
      setErrorMsg("Unable to reach sign-in service. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="mt-7 space-y-4 text-left" noValidate>
      <div>
        <label
          htmlFor="hb-signin-email"
          className="mb-1.5 block text-xs font-medium text-ink-secondary"
        >
          Email ID
        </label>
        <div className="relative">
          <Mail
            className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted"
            aria-hidden="true"
          />
          <input
            id="hb-signin-email"
            name="email"
            type="email"
            autoComplete="email"
            required
            autoFocus
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              if (passwordStep) {
                setPasswordStep(false);
                setPassword("");
              }
              setErrorMsg(null);
            }}
            placeholder="you@hiddenbrains.com"
            className="h-11 w-full rounded-lg border border-hairline bg-canvas pl-10 pr-3.5 text-sm text-ink placeholder:text-ink-muted focus:border-[var(--hb-blue)] focus:outline-none"
          />
        </div>
      </div>

      {passwordStep && (
        <div>
          <label
            htmlFor="hb-signin-password"
            className="mb-1.5 block text-xs font-medium text-ink-secondary"
          >
            Admin password
          </label>
          <div className="relative">
            <Lock
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted"
              aria-hidden="true"
            />
            <input
              id="hb-signin-password"
              name="password"
              type={showPassword ? "text" : "password"}
              autoComplete="current-password"
              required
              autoFocus
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                setErrorMsg(null);
              }}
              placeholder="Enter admin password"
              className="h-11 w-full rounded-lg border border-hairline bg-canvas pl-10 pr-10 text-sm text-ink placeholder:text-ink-muted focus:border-[var(--hb-blue)] focus:outline-none"
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={showPassword ? "Hide password" : "Show password"}
              className="absolute right-2.5 top-1/2 inline-flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded text-ink-muted hover:text-ink"
            >
              {showPassword ? (
                <EyeOff className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Eye className="h-4 w-4" aria-hidden="true" />
              )}
            </button>
          </div>
          <p className="mt-1.5 text-[0.72rem] text-ink-muted">
            Admin verification required for this email address.
          </p>
        </div>
      )}

      {errorMsg && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-lg border border-[var(--hb-crimson)]/30 bg-[var(--hb-crimson)]/5 px-3.5 py-2.5 text-xs text-ink"
        >
          <ShieldAlert
            className="mt-0.5 h-4 w-4 shrink-0 text-accent-brand"
            aria-hidden="true"
          />
          <span>{errorMsg}</span>
        </div>
      )}

      <button
        type="submit"
        disabled={submitting}
        className="flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-[var(--hb-navy-deep)] px-4 text-sm font-medium text-white shadow-[var(--shadow-subtle)] transition-opacity hover:opacity-92 disabled:opacity-60"
      >
        <span>
          {submitting
            ? "Signing in…"
            : passwordStep
              ? "Sign in as Admin"
              : "Continue"}
        </span>
        {!submitting && <ArrowRight className="h-4 w-4" aria-hidden="true" />}
      </button>

      <p className="text-center text-[0.72rem] leading-relaxed text-ink-muted">
        {allowlistActive
          ? "Enter an approved email ID to read HB Pulse. Admin accounts require a password."
          : "Enter your email ID to read HB Pulse. Admin accounts require a password."}
        {demoEnabled && (
          <span className="mt-1 block text-[var(--demo-ink)]">
            Local development demo mode is active (fictional sample articles).
          </span>
        )}
      </p>
    </form>
  );
}
