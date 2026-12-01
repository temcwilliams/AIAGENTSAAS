"use client";
import { useEffect, useState, FormEvent } from "react";
import { api } from "../lib/api";
type Props = {
  busy: boolean;
  error: string;
  submit: (path: string, data: Record<string, string>) => void;
};
export default function AuthPanel({ busy, error, submit }: Props) {
  const [forgot, setForgot] = useState(false),
    [mailAvailable, setMailAvailable] = useState(false),
    [sending, setSending] = useState(false),
    [notice, setNotice] = useState(""),
    [mailError, setMailError] = useState("");
  useEffect(() => {
    const c = new AbortController();
    api<{ available: boolean }>(
      "/auth/email/status",
      "GET",
      undefined,
      c.signal,
    )
      .then((r) => setMailAvailable(r.available))
      .catch(() => {});
    return () => c.abort();
  }, []);
  useEffect(() => {
    // Retired owner links must not restore signup or leave old codes in history.
    const clearSetupLink = () => {
      if (new URLSearchParams(window.location.hash.slice(1)).has("owner-setup"))
        window.history.replaceState(
          null,
          "",
          window.location.pathname + window.location.search,
        );
    };
    clearSetupLink();
    window.addEventListener("hashchange", clearSetupLink);
    return () => window.removeEventListener("hashchange", clearSetupLink);
  }, []);
  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    if (forgot) {
      setSending(true);
      setMailError("");
      setNotice("");
      try {
        const r = await api<{ message: string }>(
          "/auth/password/forgot",
          "POST",
          { email: String(fields.get("email")) },
        );
        setNotice(r.message);
      } catch (e) {
        setMailError(e instanceof Error ? e.message : "Request failed");
      } finally {
        setSending(false);
      }
      return;
    }
    submit("/auth/login", {
      email: String(fields.get("email")),
      password: String(fields.get("password")),
    });
  }
  return (
    <main className="auth-shell">
      <div className="auth-ambient auth-ambient-one" />
      <div className="auth-ambient auth-ambient-two" />
      <div className="auth-layout">
        <section className="auth-story" aria-label="About Agent Meadow">
          <div className="brand-lockup">
            <span className="brand-mark" aria-hidden="true">✦</span>
            <span>Agent Meadow</span>
          </div>
          <p className="eyebrow">AI OPERATIONS, CULTIVATED</p>
          <h2>Your agents.<br />One clear workspace.</h2>
          <p className="auth-story-copy">
            Create, monitor, and improve every client agent from a calm,
            secure command center.
          </p>
          <div className="auth-proof">
            <span><i />Private business workspaces</span>
            <span><i />Live agent activity</span>
            <span><i />Human handoff built in</span>
          </div>
          <p className="auth-story-foot">Designed for thoughtful teams and the businesses they serve.</p>
        </section>
        <section className="auth-card">
          <div className="auth-card-brand brand-lockup">
            <span className="brand-mark" aria-hidden="true">✦</span>
            <span>Agent Meadow</span>
          </div>
          <p className="eyebrow">SECURE WORKSPACE</p>
          <h1>
          {forgot ? "Recover your account" : "Welcome back."}
          </h1>
          <p className="auth-subtitle">
          {forgot
            ? "Request a private password reset link for your existing account."
            : "Sign in to continue to your agent operations workspace."}
          </p>
          <form onSubmit={onSubmit}>
          <label htmlFor="email">Email address</label>
          <input
            id="email"
            name="email"
            type="email"
            autoComplete="username"
            required
            maxLength={254}
          />
          {!forgot && (
            <>
              <label htmlFor="password">Password</label>
              <input
                id="password"
                name="password"
                type="password"
                minLength={12}
                maxLength={128}
                autoComplete="current-password"
                required
              />
            </>
          )}
          {forgot && !mailAvailable && (
            <p className="text-amber-200 text-sm mt-4">
              Email delivery is unavailable. Contact the owner below for help;
              no recovery email has been sent.
            </p>
          )}
          {(forgot ? mailError : error) && (
            <p role="alert" className="text-red-300 mt-4">
              {forgot ? mailError : error}
            </p>
          )}
          {notice && (
            <p role="status" className="text-emerald-200 mt-4">
              {notice}
            </p>
          )}
            <button
            disabled={busy || sending || (forgot && !mailAvailable)}
              className="btn auth-submit"
            >
            {forgot
              ? sending
                ? "Requesting…"
                : "Request password reset"
              : busy
                ? "Signing in…"
                : "Sign in →"}
            </button>
          </form>
          <button
          type="button"
            className="quiet auth-secondary"
          disabled={busy || sending}
          onClick={() => {
            setForgot(!forgot);
            setNotice("");
            setMailError("");
          }}
          >
          {forgot ? "Back to sign in" : "Forgot password?"}
          </button>
          <div className="auth-access">
            <p>
            Accounts are provided by the platform owner. Email to request access
            for your business.
            </p>
            <a
              className="auth-access-link"
            href="mailto:tmcwilliams2010@outlook.com?subject=Agent%20Meadow%20account%20request"
            >
              Request access by email <span aria-hidden="true">→</span>
            </a>
          </div>
          <small className="auth-security">Protected access · Owner-approved accounts only</small>
        </section>
      </div>
    </main>
  );
}
