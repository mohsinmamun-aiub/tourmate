"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { isAdminEmail } from "@/lib/constants/admin";
import { errorMessage } from "@/lib/format";
import type { Profile } from "@/types";
import { useAuth } from "@/components/AuthProvider";
import { Field, Loading, Notice } from "@/components/ui";

type PendingStudent = Profile & { photoUrl?: string };

async function loadQueue(): Promise<PendingStudent[]> {
  const supabase = createClient();
  const { data, error } = await supabase.rpc("admin_pending_profiles");
  if (error) throw error;
  const students = data as Profile[];

  // ID photos are private, so each gets a link that stops working after 10 minutes.
  return Promise.all(
    students.map(async (student) => {
      const { data } = await supabase.storage.from("id-cards").createSignedUrl(student.id_card_url!, 600);
      return { ...student, photoUrl: data?.signedUrl };
    })
  );
}

async function loadVerified(): Promise<Profile[]> {
  const { data, error } = await createClient().rpc("admin_verified_profiles");
  if (error) throw error;
  return data as Profile[];
}

export default function AdminVerifyPage() {
  const { user, loading: authLoading } = useAuth();
  // This only decides what to show. The database checks for itself who is an admin.
  const isAdmin = isAdminEmail(user?.email);
  const [students, setStudents] = useState<PendingStudent[] | null>(null);
  const [verified, setVerified] = useState<Profile[]>([]);
  const [error, setError] = useState("");
  const [done, setDone] = useState("");

  useEffect(() => {
    if (!isAdmin) return;
    let active = true;
    Promise.all([loadQueue(), loadVerified()]).then(
      ([queue, members]) => {
        if (!active) return;
        setStudents(queue);
        setVerified(members);
      },
      (err) => active && setError(errorMessage(err, "We couldn't load the queue. Reload to try again."))
    );
    return () => {
      active = false;
    };
  }, [isAdmin]);

  if (authLoading) return <Loading>Loading…</Loading>;

  if (!isAdmin) {
    return (
      <div className="container-page py-16">
        <h1 className="text-4xl">Admins only</h1>
        <p className="mt-3 mb-6 text-muted">Log in with an admin account to review student IDs.</p>
        <Link href="/login" className="btn btn-primary">
          Log in
        </Link>
      </div>
    );
  }

  const review = async (student: PendingStudent, approve: boolean, note: string) => {
    setError("");
    setDone("");
    try {
      const { error } = await createClient().rpc("admin_review_profile", {
        p_profile_id: student.id,
        p_approve: approve,
        p_note: note || null,
      });
      if (error) throw error;
      setStudents((queue) => queue?.filter((s) => s.id !== student.id) ?? null);
      if (approve) setVerified((members) => [...members, { ...student, is_verified: true }]);
      setDone(approve ? `${student.full_name} is verified.` : `${student.full_name} was asked for a new photo.`);
    } catch (err) {
      setError(errorMessage(err, "Your decision wasn't saved. Try again."));
    }
  };

  const revoke = async (student: Profile) => {
    if (!window.confirm(`Remove ${student.full_name}'s access? Their trips will be hidden from everyone.`)) return;
    setError("");
    setDone("");
    try {
      const { error } = await createClient().rpc("admin_revoke_profile", { p_profile_id: student.id });
      if (error) throw error;
      setVerified((members) => members.filter((m) => m.id !== student.id));
      setDone(`${student.full_name} no longer has access.`);
    } catch (err) {
      setError(errorMessage(err, "Access wasn't removed. Try again."));
    }
  };

  return (
    <div className="container-page space-y-6 py-10">
      <h1 className="text-4xl sm:text-5xl">Review student IDs</h1>
      {error && <Notice kind="error">{error}</Notice>}
      {done && <Notice kind="success">{done}</Notice>}
      {!students ? (
        !error && <Loading>Loading the queue…</Loading>
      ) : students.length === 0 ? (
        <p className="text-muted">No student IDs are waiting for review.</p>
      ) : (
        <ul className="space-y-6">
          {students.map((student) => (
            <StudentReview key={student.id} student={student} onReview={review} />
          ))}
        </ul>
      )}
      {students && (
        <section className="pt-8">
          <h2 className="mb-5 text-3xl">Verified students ({verified.length})</h2>
          {verified.length === 0 ? (
            <p className="text-muted">Nobody is verified yet.</p>
          ) : (
            <ul className="panel divide-y divide-line">
              {verified.map((student) => (
                <li key={student.id} className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 p-5">
                  <div className="min-w-0">
                    <h3 className="text-xl font-bold">{student.full_name}</h3>
                    <p className="text-base text-muted">
                      {student.university_name}
                      {student.student_id && `, ID ${student.student_id}`}
                    </p>
                    <p className="text-base text-muted">
                      Verified by {student.verification_method === "edu_email" ? "university email" : "student ID"}
                    </p>
                  </div>
                  <button type="button" onClick={() => revoke(student)} className="btn btn-secondary">
                    Remove access
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
    </div>
  );
}

function StudentReview({
  student,
  onReview,
}: {
  student: PendingStudent;
  onReview: (student: PendingStudent, approve: boolean, note: string) => Promise<void>;
}) {
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);

  const decide = async (approve: boolean) => {
    setBusy(true);
    await onReview(student, approve, note.trim());
    setBusy(false);
  };

  const facts = [
    { label: "University", value: student.university_name },
    { label: "Student ID", value: student.student_id },
    { label: "Department", value: student.department },
    { label: "Gender", value: student.gender },
    { label: "Phone", value: student.phone_number },
  ].filter((fact) => fact.value);

  return (
    <li className="panel grid gap-6 p-5 md:grid-cols-2">
      {student.photoUrl ? (
        <a href={student.photoUrl} target="_blank" rel="noreferrer" className="block">
          {/* eslint-disable-next-line @next/next/no-img-element -- a private, short-lived link */}
          <img
            src={student.photoUrl}
            alt={`Student ID of ${student.full_name}. Opens full size.`}
            className="h-72 w-full rounded-lg bg-sunken object-contain"
          />
        </a>
      ) : (
        <Notice kind="warning">The photo couldn&apos;t be opened. Ask for a new one.</Notice>
      )}
      <div className="space-y-5">
        <h2 className="text-2xl">{student.full_name}</h2>
        <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-1">
          {facts.map(({ label, value }) => (
            <div key={label} className="contents">
              <dt className="text-muted">{label}</dt>
              <dd className="font-semibold first-letter:uppercase">{value}</dd>
            </div>
          ))}
        </dl>
        <Field id={`note-${student.id}`} label="Reason, if asking for a new photo" optional>
          <input
            id={`note-${student.id}`}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="The ID number isn't readable"
            className="field"
          />
        </Field>
        <div className="flex flex-wrap gap-3">
          <button type="button" disabled={busy} onClick={() => decide(true)} className="btn btn-primary">
            Verify student
          </button>
          <button type="button" disabled={busy} onClick={() => decide(false)} className="btn btn-secondary">
            Ask for a new photo
          </button>
        </div>
      </div>
    </li>
  );
}
