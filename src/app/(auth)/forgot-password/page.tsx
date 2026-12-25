"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { errorMessage } from "@/lib/format";
import { useAuth } from "@/components/AuthProvider";
import EmailCode from "@/components/EmailCode";
import { Field, Notice } from "@/components/ui";

export default function ForgotPasswordPage() {
  const router = useRouter();
  const { refresh } = useAuth();
  const [step, setStep] = useState<"email" | "code" | "password">("email");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  // Next keeps this page's state after you leave it, so start again on the next visit.
  useEffect(
    () => () => {
      setStep("email");
      setPassword("");
      setError("");
    },
    []
  );

  const sendCode = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const { error } = await createClient().auth.resetPasswordForEmail(email.trim());
      if (error) throw error;
      setStep("code");
    } catch (err) {
      setError(errorMessage(err, "The email didn't send. Try again."));
    }
    setBusy(false);
  };

  const savePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const { error } = await createClient().auth.updateUser({ password });
      if (error) throw error;
      // The dashboard sends anyone without a loaded account back to /login, so load it first.
      await refresh();
      router.push("/dashboard");
    } catch (err) {
      setError(errorMessage(err, "Your new password wasn't saved. Try again."));
    }
    setBusy(false);
  };

  if (step === "password") {
    return (
      <div className="container-page max-w-md py-12 sm:py-20">
        <h1 className="text-4xl">Choose a new password</h1>
        <form onSubmit={savePassword} className="mt-8 space-y-5">
          {error && <Notice kind="error">{error}</Notice>}
          {/* Lets password managers save the new password against the right account. */}
          <input type="email" autoComplete="username" value={email.trim()} readOnly hidden />
          <Field id="new-password" label="New password" hint="At least 8 characters.">
            <input
              id="new-password"
              type="password"
              required
              minLength={8}
              autoComplete="new-password"
              aria-describedby="new-password-hint"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="field"
            />
          </Field>
          <button type="submit" disabled={busy} className="btn btn-primary w-full">
            {busy ? "Saving…" : "Save password"}
          </button>
        </form>
      </div>
    );
  }

  if (step === "code") {
    return (
      <div className="container-page max-w-md py-12 sm:py-20">
        <h1 className="text-4xl">Check your email</h1>
        <p className="mt-4 mb-6">
          If <strong className="break-words">{email.trim()}</strong> has an account, we sent it a code. Type it here to
          choose a new password.
        </p>
        <EmailCode email={email.trim()} purpose="recovery" onVerified={() => setStep("password")} />
        <button type="button" onClick={() => setStep("email")} className="link mt-6">
          Use a different email
        </button>
      </div>
    );
  }

  return (
    <div className="container-page max-w-md py-12 sm:py-20">
      <h1 className="text-4xl">Forgot your password?</h1>
      <p className="mt-4">We&apos;ll email you a code so you can choose a new one.</p>
      <form onSubmit={sendCode} className="mt-8 space-y-5">
        {error && <Notice kind="error">{error}</Notice>}
        <Field id="reset-email" label="Email">
          <input
            id="reset-email"
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="field"
          />
        </Field>
        <button type="submit" disabled={busy} className="btn btn-primary w-full">
          {busy ? "Sending…" : "Send code"}
        </button>
      </form>
      <p className="mt-6">
        <Link href="/login" className="link">
          Back to log in
        </Link>
      </p>
    </div>
  );
}
