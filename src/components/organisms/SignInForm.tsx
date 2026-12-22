"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { authClient } from "@/lib/auth/client";
import { Alert } from "../atoms/Alert";
import { Button } from "../atoms/Button";
import { Input } from "../atoms/Input";
import { Spinner } from "../atoms/Spinner";
import { Field } from "../molecules/Field";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const TIMEOUT_MS = 20_000;

/**
 * Runs a sign-in request and always settles: a thrown network error or a request that hangs
 * becomes an { error } like the auth client's own, so the form never silently does nothing.
 */
async function attempt(run: () => Promise<{ error: { message?: string } | null }>, fallback: string) {
  try {
    const timeout = new Promise<{ error: { message: string } }>((resolve) =>
      setTimeout(() => resolve({ error: { message: "This is taking too long. Check your connection and try again." } }), TIMEOUT_MS),
    );
    const { error } = await Promise.race([run(), timeout]);
    return error ? error.message || fallback : null;
  } catch (e) {
    console.error("Sign-in request failed", e);
    return navigator.onLine ? fallback : "You seem to be offline. Reconnect and try again.";
  }
}

/** Two steps: enter your email, then the 6-digit code we send to it. New emails get an account automatically. */
export function SignInForm({ next }: { next: string }) {
  const router = useRouter();
  const [step, setStep] = useState<"email" | "code">("email");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  async function sendCode(e?: React.FormEvent) {
    e?.preventDefault();
    const address = email.trim();
    // Checked here rather than by the browser, whose warning bubble is easy to miss.
    if (!EMAIL.test(address)) return setError("Enter a valid email address, like you@example.com.");
    setBusy(true);
    setError(null);
    const problem = await attempt(
      () => authClient.emailOtp.sendVerificationOtp({ email: address, type: "sign-in" }),
      "Couldn't send the code. Try again in a minute.",
    );
    setBusy(false);
    if (problem) return setError(problem);
    setStep("code");
    setCode("");
    setNotice(`We sent a code to ${email.trim()}. It may take a minute, so check your spam folder too.`);
  }

  async function verify(e: React.FormEvent) {
    e.preventDefault();
    if (!/^\d{6}$/.test(code.trim())) return setError("Enter the 6-digit code from the email.");
    setBusy(true);
    setError(null);
    const problem = await attempt(() => authClient.signIn.emailOtp({ email: email.trim(), otp: code.trim() }), "That code didn't work.");
    if (problem) {
      setBusy(false);
      return setError(problem);
    }
    router.replace(next);
    router.refresh();
  }

  if (step === "email") {
    return (
      <form onSubmit={sendCode} noValidate className="space-y-4">
        <Field label="Email">
          <Input
            type="email"
            required
            autoFocus
            autoComplete="email"
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              setError(null);
            }}
            placeholder="you@example.com"
          />
        </Field>
        {error && <Alert>{error}</Alert>}
        <Button type="submit" size="lg" block disabled={busy}>
          {busy && <Spinner />}
          {busy ? "Sending…" : "Email me a code"}
        </Button>
      </form>
    );
  }

  return (
    <form onSubmit={verify} noValidate className="space-y-4">
      {notice && <Alert tone="info">{notice}</Alert>}
      <Field label="6-digit code">
        <Input
          inputMode="numeric"
          autoComplete="one-time-code"
          required
          autoFocus
          maxLength={6}
          pattern="[0-9]{6}"
          value={code}
          onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
          placeholder="123456"
          className="text-center font-mono text-2xl tracking-[0.5em]"
        />
      </Field>
      {error && <Alert>{error}</Alert>}
      <Button type="submit" size="lg" block disabled={busy || code.length !== 6}>
        {busy && <Spinner />}
        {busy ? "Checking…" : "Sign in"}
      </Button>
      <div className="flex justify-between">
        <Button variant="ghost" size="sm" onClick={() => setStep("email")}>
          <span aria-hidden>←</span> Different email
        </Button>
        <Button variant="ghost" size="sm" disabled={busy} onClick={() => sendCode()}>
          Resend code
        </Button>
      </div>
    </form>
  );
}
