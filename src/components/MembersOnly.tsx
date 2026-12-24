"use client";

import Link from "next/link";
import { useAuth } from "./AuthProvider";

/** What someone sees in place of real trips until they are a verified student. */
export default function MembersOnly() {
  const { user } = useAuth();

  return (
    <section className="panel p-6">
      <h2 className="text-2xl">Trips are only for verified students</h2>
      <p className="mt-1 mb-5 max-w-[65ch] text-muted">
        {user
          ? "We check every student by hand, once a year. Send your student ID and a selfie, or see where your check stands."
          : "Sign up, then send your student ID and a selfie. Once we've checked them, you'll see every open trip and who's hosting it."}
      </p>
      <div className="flex flex-wrap gap-3">
        {user ? (
          <Link href="/dashboard" className="btn btn-primary">
            Get verified
          </Link>
        ) : (
          <>
            <Link href="/register" className="btn btn-primary">
              Sign up
            </Link>
            <Link href="/login" className="btn btn-secondary">
              Log in
            </Link>
          </>
        )}
      </div>
    </section>
  );
}
