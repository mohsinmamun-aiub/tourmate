"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { errorMessage } from "@/lib/format";
import { useAuth } from "@/components/AuthProvider";
import { Field, Loading, Notice } from "@/components/ui";

interface Admin {
  email: string;
  added_at: string;
  /** False until someone signs up with this email and confirms it. */
  has_account: boolean;
}

async function loadAdmins(): Promise<Admin[]> {
  const { data, error } = await createClient().rpc("owner_list_admins");
  if (error) throw error;
  return data as Admin[];
}

export default function AdminTeamPage() {
  const { user, role, loading: authLoading } = useAuth();
  // This only decides what to show. The database checks for itself who the main admin is.
  const isOwner = role === "owner";
  const [admins, setAdmins] = useState<Admin[] | null>(null);
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState("");

  useEffect(() => {
    if (!isOwner) return;
    let active = true;
    loadAdmins().then(
      (list) => active && setAdmins(list),
      (err) => active && setError(errorMessage(err, "We couldn't load the admins. Reload to try again."))
    );
    return () => {
      active = false;
    };
  }, [isOwner]);

  if (authLoading) return <Loading>Loading…</Loading>;

  if (!isOwner) {
    return (
      <div className="container-page py-16">
        <h1 className="text-4xl">Main admin only</h1>
        <p className="mt-3 mb-6 text-muted">Only the main admin can add or remove admins.</p>
        <Link href={user ? "/" : "/login"} className="btn btn-primary">
          {user ? "Go to the home page" : "Log in"}
        </Link>
      </div>
    );
  }

  const change = async (action: "owner_add_admin" | "owner_remove_admin", target: string, message: string) => {
    setBusy(true);
    setError("");
    setDone("");
    try {
      const { error } = await createClient().rpc(action, { p_email: target });
      if (error) throw error;
      setDone(message);
      if (action === "owner_add_admin") setEmail("");
      setAdmins(await loadAdmins());
    } catch (err) {
      setError(errorMessage(err, "That didn't save. Try again."));
    }
    setBusy(false);
  };

  const add = (e: React.FormEvent) => {
    e.preventDefault();
    const target = email.trim().toLowerCase();
    if (
      !window.confirm(
        `Make ${target} an admin? They'll see students' ID photos, emails and phone numbers, and can approve or remove students.`
      )
    )
      return;
    change("owner_add_admin", target, `${target} is now an admin.`);
  };

  const remove = (target: string) => {
    if (!window.confirm(`Remove ${target} as an admin? They lose admin access straight away.`)) return;
    change("owner_remove_admin", target, `${target} is no longer an admin.`);
  };

  return (
    <div className="container-page max-w-3xl space-y-6 py-10">
      <div>
        <h1 className="text-4xl sm:text-5xl">Admins</h1>
        <p className="mt-3 max-w-[65ch] text-muted">
          Admins can see students&apos; ID photos, emails and phone numbers, and approve or remove students. Only you
          can add or remove admins.
        </p>
      </div>
      {error && <Notice kind="error">{error}</Notice>}
      {done && <Notice kind="success">{done}</Notice>}

      <form onSubmit={add} className="panel space-y-5 p-6">
        <Field
          id="admin-email"
          label="Email of the new admin"
          hint="They need to log in with this email. If they have no account yet, ask them to sign up with it."
        >
          <input
            id="admin-email"
            type="email"
            required
            autoComplete="off"
            aria-describedby="admin-email-hint"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="field"
          />
        </Field>
        <button type="submit" disabled={busy} className="btn btn-primary">
          Add admin
        </button>
      </form>

      {!admins ? (
        !error && <Loading>Loading the admins…</Loading>
      ) : (
        <ul className="panel divide-y divide-line">
          <li className="p-5">
            <p className="font-semibold break-words">{user?.email}</p>
            <p className="text-base text-muted">Main admin (you)</p>
          </li>
          {admins.map((admin) => (
            <li key={admin.email} className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 p-5">
              <div className="min-w-0">
                <p className="font-semibold break-words">{admin.email}</p>
                <p className="text-base text-muted">
                  {admin.has_account ? "Admin" : "Hasn't signed up with this email yet"}
                </p>
              </div>
              <button
                type="button"
                disabled={busy}
                onClick={() => remove(admin.email)}
                aria-label={`Remove ${admin.email}`}
                className="btn btn-secondary"
              >
                Remove
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
