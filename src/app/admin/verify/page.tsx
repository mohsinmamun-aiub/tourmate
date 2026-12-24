"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { isAdminEmail } from "@/lib/constants/admin";
import { isStudentEmail } from "@/lib/constants/universities";
import { errorMessage, formatDateRange } from "@/lib/format";
import type { Profile } from "@/types";
import { useAuth } from "@/components/AuthProvider";
import { Field, Loading, Notice } from "@/components/ui";

type PendingStudent = Profile & {
  email: string;
  /** Set when the confirmed email belongs to a university we know. */
  email_university: string | null;
  idPhoto?: string;
  selfie?: string;
};

async function loadQueue(): Promise<PendingStudent[]> {
  const supabase = createClient();
  const { data, error } = await supabase.rpc("admin_review_queue");
  if (error) throw error;
  const students = data as PendingStudent[];

  // The photos are private, so each gets a link that stops working after 10 minutes.
  return Promise.all(
    students.map(async (student) => {
      const [idPhoto, selfie] = await Promise.all(
        [student.id_card_url!, student.selfie_url!].map(async (path) => {
          const { data } = await supabase.storage.from("id-cards").createSignedUrl(path, 600);
          return data?.signedUrl;
        })
      );
      return { ...student, idPhoto, selfie };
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
      const supabase = createClient();
      const { error } = await supabase.rpc("admin_review_profile", {
        p_profile_id: student.id,
        p_approve: approve,
        p_note: note || null,
      });
      if (error) throw error;
      setStudents((queue) => queue?.filter((s) => s.id !== student.id) ?? null);
      // The decision is saved, so the photos are no longer needed.
      const { data: deleted, error: deleteError } = await supabase.storage
        .from("id-cards")
        .remove([student.id_card_url!, student.selfie_url!]);
      if (deleteError || deleted.length < 2) {
        setError("Your decision was saved, but the photos weren't deleted. Remove them in Supabase, under Storage.");
      }
      if (approve) setVerified(await loadVerified());
      setDone(approve ? `${student.full_name} is verified.` : `${student.full_name} was asked for new photos.`);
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
                      Verified by {student.verification_method === "edu_email" ? "university email" : "student ID"} until{" "}
                      {formatDateRange(student.verified_until!, student.verified_until!)}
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
    { label: "Email", value: student.email },
    {
      label: "Email check",
      value: !student.email_university
        ? "Not a known university email"
        : `Belongs to ${student.email_university}${isStudentEmail(student.email) ? "" : ", but could be a teacher or staff"}`,
    },
    { label: "University", value: student.university_name },
    { label: "Student ID", value: student.student_id },
    { label: "Department", value: student.department },
    { label: "Gender", value: student.gender && student.gender[0].toUpperCase() + student.gender.slice(1) },
    { label: "Phone", value: student.phone_number },
  ].filter((fact) => fact.value);

  return (
    <li className="panel grid gap-6 p-5 md:grid-cols-2">
      <div className="grid gap-4 sm:grid-cols-2">
        <Photo src={student.idPhoto} label="student ID" />
        <Photo src={student.selfie} label="selfie" />
      </div>
      <div className="space-y-5">
        <h2 className="text-2xl">{student.full_name}</h2>
        <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-6 gap-y-1">
          {facts.map(({ label, value }) => (
            <div key={label} className="contents">
              <dt className="text-muted">{label}</dt>
              <dd className="min-w-0 font-semibold break-words">{value}</dd>
            </div>
          ))}
        </dl>
        <p className="text-base text-muted">
          Is it the same face on both photos? Is the card in date, and do the name, university and number match?
        </p>
        <Field id={`note-${student.id}`} label="Reason, if asking for new photos" optional>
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
            Ask for new photos
          </button>
        </div>
      </div>
    </li>
  );
}

function Photo({ src, label }: { src?: string; label: string }) {
  if (!src) return <Notice kind="warning">The {label} couldn&apos;t be opened. Ask for new photos.</Notice>;
  return (
    <a href={src} target="_blank" rel="noreferrer" className="link block">
      {/* eslint-disable-next-line @next/next/no-img-element -- a private, short-lived link */}
      <img src={src} alt="" className="mb-1 h-72 w-full rounded-lg bg-sunken object-contain" />
      Open {label}
    </a>
  );
}
