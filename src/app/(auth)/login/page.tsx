"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { errorMessage } from "@/lib/format";
import { Field, Notice } from "@/components/ui";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const logIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      const { error } = await createClient().auth.signInWithPassword({ email: email.trim(), password });
      if (error) throw error;
      router.push("/dashboard");
    } catch (err) {
      setError(errorMessage(err, "We couldn't log you in. Try again."));
      setLoading(false);
    }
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
      <p className="mt-6">
        New here?{" "}
        <Link href="/register" className="link">
          Sign up
        </Link>
      </p>
    </div>
  );
}
