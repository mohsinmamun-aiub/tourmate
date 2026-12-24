"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { POPULAR_DESTINATIONS } from "@/lib/constants/universities";
import { errorMessage, GROUP_LABELS, isWhatsAppLink, localDay } from "@/lib/format";
import { isVerified } from "@/lib/profile";
import { useAuth } from "@/components/AuthProvider";
import { Field, Loading, Notice } from "@/components/ui";

const OTHER = "Somewhere else";

export default function CreateTourPage() {
  const router = useRouter();
  const { user, profile, loading } = useAuth();
  const [destination, setDestination] = useState("");
  const [departure, setDeparture] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!loading && !user) router.replace("/login");
  }, [loading, user, router]);

  if (loading || !user) return <Loading>Loading…</Loading>;

  if (!isVerified(profile)) {
    return (
      <div className="container-page max-w-2xl py-12">
        <h1 className="text-4xl">Plan a trip</h1>
        <p className="mt-4 mb-6 text-xl">
          Only verified students can post trips. Check where your verification stands, or send your student ID and selfie.
        </p>
        <Link href="/dashboard" className="btn btn-primary">
          Go to My trips
        </Link>
      </div>
    );
  }

  const post = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const text = (name: string) => String(form.get(name) ?? "").trim();
    const link = text("whatsapp");

    setError("");
    if (link && !isWhatsAppLink(link)) {
      setError("The WhatsApp link should start with https://chat.whatsapp.com/");
      return;
    }

    setSubmitting(true);
    try {
      const { data, error } = await createClient()
        .from("tours")
        .insert({
          creator_id: user.id,
          title: text("title"),
          destination: destination === OTHER ? text("other-destination") : destination,
          departure_date: text("departure"),
          return_date: text("return"),
          estimated_budget_bdt: Number(text("budget")),
          max_members: Number(text("members")),
          gender_preference: text("group"),
          description: text("description"),
          whatsapp_group_link: link || null,
        })
        .select("id")
        .single();
      if (error) throw error;
      router.push(`/tours/${data.id}`);
    } catch (err) {
      setError(errorMessage(err, "We couldn't post your trip. Try again."));
      setSubmitting(false);
    }
  };

  return (
    <div className="container-page max-w-2xl py-12">
      <h1 className="text-4xl">Plan a trip</h1>
      <p className="mt-2 text-muted">Students will see this and ask to join. You choose who comes.</p>

      <form onSubmit={post} className="mt-8 space-y-5">
        <Field id="destination" label="Where to">
          <select
            id="destination"
            required
            value={destination}
            onChange={(e) => setDestination(e.target.value)}
            className="field"
          >
            <option value="" disabled>
              Choose one
            </option>
            {[...POPULAR_DESTINATIONS, OTHER].map((d) => (
              <option key={d}>{d}</option>
            ))}
          </select>
        </Field>
        {destination === OTHER && (
          <Field id="other-destination" label="Name of the place">
            <input
              id="other-destination"
              name="other-destination"
              required
              pattern=".*\S.*"
              placeholder="Bichanakandi, Sylhet"
              className="field"
            />
          </Field>
        )}

        <Field id="title" label="Trip name">
          <input
            id="title"
            name="title"
            required
            maxLength={100}
            pattern=".*\S.*"
            placeholder="Three days in the clouds at Sajek"
            className="field"
          />
        </Field>

        <div className="grid gap-5 sm:grid-cols-2">
          <Field id="departure" label="Leaving">
            <input
              id="departure"
              name="departure"
              type="date"
              required
              min={localDay()}
              value={departure}
              onChange={(e) => setDeparture(e.target.value)}
              className="field"
            />
          </Field>
          <Field id="return" label="Back">
            <input id="return" name="return" type="date" required min={departure || localDay()} className="field" />
          </Field>
          <Field id="budget" label="Cost each (৳)" hint="Travel, stay and food for one person.">
            <input
              id="budget"
              name="budget"
              type="number"
              required
              min={100}
              max={100000}
              inputMode="numeric"
              aria-describedby="budget-hint"
              className="field"
            />
          </Field>
          <Field id="members" label="How many can join" hint="Not counting you.">
            <input
              id="members"
              name="members"
              type="number"
              required
              min={1}
              max={30}
              inputMode="numeric"
              aria-describedby="members-hint"
              className="field"
            />
          </Field>
        </div>

        <Field id="group" label="Group">
          <select id="group" name="group" className="field">
            {Object.entries(GROUP_LABELS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </Field>

        <Field
          id="description"
          label="The plan"
          hint="Cover each day, how you'll travel, where you'll stay and what the cost includes."
        >
          <textarea
            id="description"
            name="description"
            required
            rows={8}
            aria-describedby="description-hint"
            className="field"
          />
        </Field>

        <Field id="whatsapp" label="WhatsApp group link" optional hint="Only students you accept will see it.">
          <input
            id="whatsapp"
            name="whatsapp"
            type="url"
            placeholder="https://chat.whatsapp.com/…"
            aria-describedby="whatsapp-hint"
            className="field"
          />
        </Field>

        {error && <Notice kind="error">{error}</Notice>}
        <button type="submit" disabled={submitting} className="btn btn-primary w-full">
          {submitting ? "Posting trip…" : "Post trip"}
        </button>
      </form>
    </div>
  );
}
