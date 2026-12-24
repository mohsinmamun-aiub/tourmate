"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { errorMessage } from "@/lib/format";
import { checkIdPhoto, ID_PHOTO_TYPES, submitIdPhoto } from "@/lib/profile";
import type { Profile } from "@/types";
import { Field, Notice } from "./ui";

/** Shown to students who aren't verified yet: upload an ID photo, or see that it's being checked. */
export default function VerificationPanel({
  profile,
  onSubmitted,
}: {
  profile: Profile;
  onSubmitted: () => void;
}) {
  const [file, setFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");

  if (profile.id_card_url) {
    return (
      <Notice>
        We&apos;re checking your student ID. You&apos;ll be able to see, post and join trips as soon as it&apos;s approved.
      </Notice>
    );
  }

  const upload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file) return;
    const problem = checkIdPhoto(file);
    setError(problem ?? "");
    if (problem) return;

    setUploading(true);
    try {
      await submitIdPhoto(createClient(), profile.id, file);
      onSubmitted();
    } catch (err) {
      setError(errorMessage(err, "Your photo didn't upload. Try again."));
      setUploading(false);
    }
  };

  return (
    <section className="panel p-6">
      <h2 className="text-2xl">Verify you&apos;re a student</h2>
      <p className="mt-1 mb-5 text-muted">Once we&apos;ve checked your ID, you can see trips, post your own and ask to join.</p>
      {profile.verification_note && (
        <div className="mb-5">
          <Notice kind="warning">Your last photo wasn&apos;t accepted: {profile.verification_note}</Notice>
        </div>
      )}
      <form onSubmit={upload} className="space-y-4">
        <Field
          id="id-photo"
          label="Photo of your student ID"
          hint="The front, with your name, photo and ID number readable. JPG, PNG or WebP, up to 5 MB. Only our reviewers see it."
        >
          <input
            id="id-photo"
            type="file"
            required
            accept={ID_PHOTO_TYPES.join(",")}
            aria-describedby="id-photo-hint"
            onChange={(e) => setFile(e.target.files?.[0] ?? null)}
            className="field"
          />
        </Field>
        {error && <Notice kind="error">{error}</Notice>}
        <button type="submit" disabled={uploading} className="btn btn-primary">
          {uploading ? "Uploading…" : "Send for review"}
        </button>
      </form>
    </section>
  );
}
