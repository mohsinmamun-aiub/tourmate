"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { BD_UNIVERSITIES, isStudentEmail, universityForEmail } from "@/lib/constants/universities";
import { errorMessage } from "@/lib/format";
import type { SignupDetails } from "@/lib/profile";
import { useAuth } from "@/components/AuthProvider";
import ConfirmEmail from "@/components/ConfirmEmail";
import { Field, Notice } from "@/components/ui";

export default function RegisterPage() {
  const router = useRouter();
  const { refresh } = useAuth();
  const [email, setEmail] = useState("");
  const [university, setUniversity] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [confirmEmail, setConfirmEmail] = useState("");

  // A recognised email settles which university it is.
  const emailUniversity = universityForEmail(email);

  const signUp = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const text = (name: string) => String(form.get(name) ?? "").trim();
    setLoading(true);
    setError("");

    try {
      const details: SignupDetails = {
        full_name: text("name"),
        university_name: emailUniversity?.name ?? university,
        department: text("department") || null,
        student_id: text("student-id"),
        gender: text("gender") as SignupDetails["gender"],
        phone_number: text("phone") || null,
      };
      // The profile row is created from these details at first sign-in; see loadProfile().
      const { data, error } = await createClient().auth.signUp({
        email: email.trim(),
        password: String(form.get("password")),
        options: { data: details },
      });
      if (error) throw error;
      if (data.user?.identities?.length === 0) {
        throw new Error("This email already has an account. Log in instead.");
      }

      if (data.session) {
        // The dashboard sends anyone without a loaded account back to /login, so load it first.
        await refresh();
        router.push("/dashboard");
      } else {
        setConfirmEmail(email.trim());
      }
    } catch (err) {
      setError(errorMessage(err, "We couldn't create your account. Try again."));
    }
    setLoading(false);
  };

  if (confirmEmail) {
    return (
      <div className="container-page max-w-2xl py-12 sm:py-20">
        <h1 className="text-4xl">Check your email</h1>
        <p className="mt-4 text-xl">
          We sent a code to <strong className="break-words">{confirmEmail}</strong>. Type it here to
          confirm the address is yours.
        </p>
        <p className="mt-3 text-muted">
          {isStudentEmail(confirmEmail)
            ? "That verifies you as a student, so you can see and join trips straight away."
            : "Next, you'll send a photo of your student ID and a selfie holding it. You'll see trips once we've approved them."}
        </p>
        <div className="mt-6 max-w-md">
          <ConfirmEmail email={confirmEmail} />
        </div>
        <button type="button" onClick={() => setConfirmEmail("")} className="link mt-6">
          Use a different email
        </button>
      </div>
    );
  }

  return (
    <div className="container-page max-w-2xl py-12">
      <h1 className="text-4xl">Sign up</h1>
      <p className="mt-3 text-xl">Only for students at universities and colleges in Bangladesh.</p>
      <p className="mt-2 text-muted">
        Already have an account?{" "}
        <Link href="/login" className="link">
          Log in
        </Link>
      </p>

      <form onSubmit={signUp} className="mt-8 space-y-5">
        <Field
          id="email"
          label="Email"
          hint={
            emailUniversity && isStudentEmail(email)
              ? `With your ${emailUniversity.shortName} student email, you won't need to send any photos.`
              : "Use your student email from your university if you have one. With other emails, you'll send your student ID and a selfie."
          }
        >
          <input
            id="email"
            type="email"
            required
            autoComplete="email"
            aria-describedby="email-hint"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="field"
          />
        </Field>
        <Field id="password" label="Password" hint="At least 8 characters.">
          <input
            id="password"
            name="password"
            type="password"
            required
            minLength={8}
            autoComplete="new-password"
            aria-describedby="password-hint"
            className="field"
          />
        </Field>

        <Field id="name" label="Full name">
          <input id="name" name="name" required autoComplete="name" className="field" />
        </Field>

        <Field id="university" label="University or college">
          <select
            id="university"
            required
            disabled={Boolean(emailUniversity)}
            value={emailUniversity?.name ?? university}
            onChange={(e) => setUniversity(e.target.value)}
            className="field"
          >
            <option value="" disabled>
              Choose one
            </option>
            {BD_UNIVERSITIES.map((u) => (
              <option key={u.name}>{u.name}</option>
            ))}
          </select>
        </Field>

        <div className="grid gap-5 sm:grid-cols-2">
          <Field id="student-id" label="Student ID number">
            <input id="student-id" name="student-id" required className="field" />
          </Field>
          <Field id="department" label="Department" optional>
            <input id="department" name="department" className="field" />
          </Field>
          <Field id="gender" label="Gender" hint="Needed for women-only and men-only trips.">
            <select
              id="gender"
              name="gender"
              required
              defaultValue=""
              aria-describedby="gender-hint"
              className="field"
            >
              <option value="" disabled>
                Choose one
              </option>
              <option value="female">Female</option>
              <option value="male">Male</option>
              <option value="other">Other</option>
            </select>
          </Field>
          <Field id="phone" label="Phone" optional hint="Only our reviewers can see it.">
            <input id="phone" name="phone" type="tel" autoComplete="tel" aria-describedby="phone-hint" className="field" />
          </Field>
        </div>

        {error && <Notice kind="error">{error}</Notice>}
        <button type="submit" disabled={loading} className="btn btn-primary w-full">
          {loading ? "Creating account…" : "Sign up"}
        </button>
      </form>
    </div>
  );
}
