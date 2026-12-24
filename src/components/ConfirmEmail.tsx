"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { errorMessage } from "@/lib/format";
import { useAuth } from "./AuthProvider";
import { Field, Notice } from "./ui";

/** Where a student types the code from the signup email. A correct code also logs them in. */
export default function ConfirmEmail({ email }: { email: string }) {
  const router = useRouter();
  const { refresh } = useAuth();
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState<"" | "confirming" | "sending">("");
  const [resent, setResent] = useState(false);
  const [error, setError] = useState("");

  const confirm = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy("confirming");
    setError("");
    setResent(false);
    try {
      const { error } = await createClient().auth.verifyOtp({
        email,
        token: code.replace(/\s/g, ""),
        type: "email",
      });
      if (error) throw error;
      // The dashboard sends anyone without a loaded account back to /login, so load it first.
      await refresh();
      router.push("/dashboard");
      setCode("");
    } catch (err) {
      setError(errorMessage(err, "We couldn't check the code. Try again."));
    }
    setBusy("");
  };

  const resend = async () => {
    setBusy("sending");
    setError("");
    setResent(false);
    try {
      const { error } = await createClient().auth.resend({ type: "signup", email });
      if (error) throw error;
      setCode("");
      setResent(true);
    } catch (err) {
      setError(errorMessage(err, "The email didn't send. Try again."));
    }
    setBusy("");
  };

  return (
    <form onSubmit={confirm} className="space-y-5">
      <Field id="code" label="Code from the email" hint="No email after a few minutes? Check your spam folder.">
        <input
          id="code"
          required
          inputMode="numeric"
          autoComplete="one-time-code"
          aria-describedby="code-hint"
          value={code}
          onChange={(e) => setCode(e.target.value)}
          className="field"
        />
      </Field>
      {resent && <Notice>We sent a new code. Older codes no longer work.</Notice>}
      {error && <Notice kind="error">{error}</Notice>}
      <div className="flex flex-wrap gap-3">
        <button type="submit" disabled={busy !== ""} className="btn btn-primary">
          {busy === "confirming" ? "Checking…" : "Confirm email"}
        </button>
        <button type="button" onClick={resend} disabled={busy !== ""} className="btn btn-secondary">
          {busy === "sending" ? "Sending…" : "Send a new code"}
        </button>
      </div>
    </form>
  );
}
