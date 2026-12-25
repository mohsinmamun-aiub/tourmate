"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { isAuthError } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/client";
import { errorMessage } from "@/lib/format";
import { useAuth } from "@/components/AuthProvider";
import EmailCode from "@/components/EmailCode";
import { Field, Notice } from "@/components/ui";

export default function LoginPage() {
  const router = useRouter();
  const { refresh } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [unconfirmedEmail, setUnconfirmedEmail] = useState("");

  const logIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError("");
    setUnconfirmedEmail("");
    try {
      const { error } = await createClient().auth.signInWithPassword({ email: email.trim(), password });
      if (error) throw error;
      // The dashboard sends anyone without a loaded account back to /login, so load it first.
      await refresh();
      router.push("/dashboard");
      setPassword("");
    } catch (err) {
      if (isAuthError(err) && err.code === "email_not_confirmed") setUnconfirmedEmail(email.trim());
      setError(errorMessage(err, "We couldn't log you in. Try again."));
    }
    setLoading(false);
  };

  return (
    <div className="container-page max-w-md py-12 sm:py-20">
      <h1 className="text-4xl">Log in</h1>
      <form onSubmit={logIn} className="mt-8 space-y-5">
        {error && <Notice kind="error">{error}</Notice>}
        <Field id="email" label="Email">
          <input
            id="email"
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="field"
          />
        </Field>
        <Field id="password" label="Password">
          <input
            id="password"
            type="password"
            required
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="field"
          />
        </Field>
        <button type="submit" disabled={loading} className="btn btn-primary w-full">
          {loading ? "Logging in…" : "Log in"}
        </button>
      </form>
      {unconfirmedEmail && (
        <div className="mt-6">
          <EmailCode key={unconfirmedEmail} email={unconfirmedEmail} />
        </div>
      )}
      <p className="mt-6">
        <Link href="/forgot-password" className="link">
          Forgot your password?
        </Link>
      </p>
      <p className="mt-3">
        New here?{" "}
        <Link href="/register" className="link">
          Sign up
        </Link>
      </p>
    </div>
  );
}
