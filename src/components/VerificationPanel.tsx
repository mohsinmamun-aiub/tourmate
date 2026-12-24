"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { errorMessage, formatDateRange } from "@/lib/format";
import { checkPhoto, isVerified, PHOTO_TYPES, submitIdCheck } from "@/lib/profile";
import type { Profile } from "@/types";
import { Field, Notice } from "./ui";

/** Where a student sends their ID and selfie, the first time and again each year. */
export default function VerificationPanel({
  profile,
  onSubmitted,
}: {
  profile: Profile;
  onSubmitted: () => void;
}) {
  const [idPhoto, setIdPhoto] = useState<File | null>(null);
  const [selfie, setSelfie] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");

  const verified = isVerified(profile);
  const lastDay = profile.verified_until && formatDateRange(profile.verified_until, profile.verified_until);

  if (profile.id_card_url && profile.selfie_url) {
    return (
      <Notice>
        We&apos;re checking your student ID and selfie.{" "}
        {verified
          ? `You can keep using TourMate until ${lastDay}.`
          : "You'll be able to see, post and join trips as soon as they're approved."}
      </Notice>
    );
  }

  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!idPhoto || !selfie) return;
    const problem = checkPhoto(idPhoto) ?? checkPhoto(selfie);
    setError(problem ?? "");
    if (problem) return;

    setUploading(true);
    try {
      await submitIdCheck(createClient(), profile.id, idPhoto, selfie);
      onSubmitted();
    } catch (err) {
      setError(errorMessage(err, "Your photos didn't upload. Try again."));
      setUploading(false);
    }
  };

  return (
    <section className="panel p-6">
      <h2 className="text-2xl">
        {profile.is_verified ? "Show you're still a student" : "Verify you're a student"}
      </h2>
      <p className="mt-1 mb-5 max-w-[65ch] text-muted">
        {verified
          ? `Your access ends after ${lastDay}. Send new photos before then to keep it for another year.`
          : "A person checks your student ID, once a year. After that you can see trips, post your own and ask to join."}
      </p>
      {profile.verification_note && (
        <div className="mb-5">
          <Notice kind="warning">From our reviewer: {profile.verification_note}</Notice>
        </div>
      )}
      <form onSubmit={send} className="space-y-5">
        <Field
          id="id-photo"
          label="Your student ID"
          hint="The front of the card, in date, with your name, photo and ID number readable."
        >
          <input
            id="id-photo"
            type="file"
            required
            accept={PHOTO_TYPES.join(",")}
            aria-describedby="id-photo-hint"
            onChange={(e) => setIdPhoto(e.target.files?.[0] ?? null)}
            className="field"
          />
        </Field>
        <Field id="selfie" label="A selfie holding the ID" hint="Take it now, with your face and the card both clear.">
          <input
            id="selfie"
            type="file"
            required
            accept={PHOTO_TYPES.join(",")}
            capture="user"
            aria-describedby="selfie-hint"
            onChange={(e) => setSelfie(e.target.files?.[0] ?? null)}
            className="field"
          />
        </Field>
        <p className="max-w-[65ch] text-base text-muted">
          JPG, PNG or WebP, up to 5 MB each. Only our reviewers see them, and we delete both once we&apos;ve
          decided.
        </p>
        {error && <Notice kind="error">{error}</Notice>}
        <button type="submit" disabled={uploading} className="btn btn-primary">
          {uploading ? "Uploading…" : "Send for review"}
        </button>
      </form>
    </section>
  );
}
