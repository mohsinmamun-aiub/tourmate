"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { getSampleTours, isSampleTour } from "@/lib/constants/sampleTours";
import {
  errorMessage,
  formatDateRange,
  formatTaka,
  GROUP_LABELS,
  isWhatsAppLink,
  localDay,
  tripLength,
} from "@/lib/format";
import { TOUR_COLUMNS } from "@/lib/profile";
import type { Tour, TourRequest } from "@/types";
import { useAuth } from "./AuthProvider";
import MembersOnly from "./MembersOnly";
import { Loading, Notice, RequestStatus, VerifiedMark } from "./ui";

export default function TripDetails() {
  const { id } = useParams<{ id: string }>();
  const { user, isMember, loading: authLoading } = useAuth();
  const userId = user?.id;

  const [tour, setTour] = useState<Tour | null>(null);
  const [request, setRequest] = useState<TourRequest | null>(null);
  const [groupLink, setGroupLink] = useState("");
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");

  useEffect(() => {
    if (authLoading) return;
    let active = true;

    async function load() {
      if (isSampleTour(id)) {
        setTour(getSampleTours().find((t) => t.id === id) ?? null);
        setLoading(false);
        return;
      }

      if (!isMember) {
        setLoading(false);
        return;
      }

      const supabase = createClient();
      try {
        const [trip, mine, link] = await Promise.all([
          supabase
            .from("tours")
            .select(
              `${TOUR_COLUMNS}, profiles:creator_id (id, full_name, university_name, department, is_verified, created_at)`
            )
            .eq("id", id)
            .maybeSingle(),
          userId
            ? supabase.from("tour_requests").select("*").eq("tour_id", id).eq("applicant_id", userId).maybeSingle()
            : null,
          userId ? supabase.rpc("get_tour_group_link", { p_tour_id: id }) : null,
        ]);
        if (!active) return;
        // 22P02: the id in the URL isn't a valid id, so there is no such trip.
        if (trip.error && trip.error.code !== "22P02") throw trip.error;
        if (trip.data && mine?.error) throw mine.error;
        if (trip.data && link?.error) console.error("Could not load the group link", link.error);
        setTour(trip.data as unknown as Tour | null);
        setRequest((mine?.data as TourRequest | null) ?? null);
        setGroupLink(typeof link?.data === "string" ? link.data : "");
      } catch (error) {
        if (active) setLoadError(errorMessage(error, "We couldn't load this trip. Reload to try again."));
      }
      if (active) setLoading(false);
    }

    load();
    return () => {
      active = false;
    };
  }, [id, userId, isMember, authLoading]);

  if (loading) return <Loading>Loading trip…</Loading>;

  if (!isMember && !isSampleTour(id)) {
    return (
      <div className="container-page max-w-2xl py-12">
        <MembersOnly />
      </div>
    );
  }

  if (!tour) {
    return (
      <div className="container-page py-16">
        <h1 className="text-4xl">{loadError ? "This trip didn't load" : "This trip isn't here"}</h1>
        <p className="mt-3 mb-6 text-muted">{loadError || "The host may have removed it, or the link is wrong."}</p>
        <Link href="/tours" className="btn btn-primary">
          Find a trip
        </Link>
      </div>
    );
  }

  const host = tour.profiles;
  const sample = isSampleTour(tour.id);
  const facts = [
    { label: "Dates", value: formatDateRange(tour.departure_date, tour.return_date) },
    { label: "Length", value: tripLength(tour.departure_date, tour.return_date) },
    { label: "Group", value: GROUP_LABELS[tour.gender_preference] },
    { label: "Can join", value: `Up to ${tour.max_members}` },
  ];

  return (
    <div className="container-page py-8">
      <Link href="/tours" className="link">
        All trips
      </Link>

      <div className="mt-6 grid gap-10 lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-start">
        <div>
          <h1 className="text-4xl sm:text-5xl">{tour.destination}</h1>
          <p className="mt-2 text-xl">{tour.title}</p>
          <p className="mt-3 text-muted">
            Hosted by{" "}
            <span className="font-semibold text-ink">{host?.full_name ?? "a student"}</span>{" "}
            {host?.is_verified && !sample && <VerifiedMark />}
            {host && (
              <>
                <br />
                {[host.department, host.university_name].filter(Boolean).join(", ")}
              </>
            )}
          </p>

          {sample && (
            <div className="mt-6">
              <Notice kind="warning">This is an example trip, so the host and dates aren&apos;t real.</Notice>
            </div>
          )}

          <h2 className="mt-10 text-2xl">The plan</h2>
          <p className="mt-3 max-w-[70ch] break-words whitespace-pre-line">{tour.description}</p>

          <h2 className="mt-10 text-2xl">Before you go</h2>
          <p className="mt-3 max-w-[70ch]">
            Meet the group on campus or somewhere public first. Don&apos;t send money until you&apos;ve checked each
            other&apos;s student IDs.{" "}
            <Link href="/#safety" className="link">
              Travel safely
            </Link>
          </p>
        </div>

        <aside className="panel lg:sticky lg:top-24">
          <div className="border-b-2 border-dashed border-line p-6">
            <p>
              <span className="text-4xl font-bold">{formatTaka(tour.estimated_budget_bdt)}</span> each
            </p>
            <dl className="mt-4 space-y-2">
              {facts.map(({ label, value }) => (
                <div key={label} className="flex justify-between gap-4">
                  <dt className="text-muted">{label}</dt>
                  <dd className="text-right font-semibold">{value}</dd>
                </div>
              ))}
            </dl>
          </div>
          <div className="space-y-4 p-6">
            <JoinPanel tour={tour} request={request} hasGroupLink={groupLink !== ""} onRequested={setRequest} />
            {groupLink && isWhatsAppLink(groupLink) && (
              <a href={groupLink} target="_blank" rel="noreferrer" className="btn btn-primary w-full">
                Open WhatsApp group
              </a>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}

function JoinPanel({
  tour,
  request,
  hasGroupLink,
  onRequested,
}: {
  tour: Tour;
  request: TourRequest | null;
  hasGroupLink: boolean;
  onRequested: (request: TourRequest) => void;
}) {
  const { user, profile } = useAuth();
  const [message, setMessage] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const sample = isSampleTour(tour.id);

  if (user && user.id === tour.creator_id) {
    return (
      <>
        <p>You&apos;re hosting this trip.</p>
        <Link href="/dashboard" className="btn btn-secondary w-full">
          See join requests
        </Link>
      </>
    );
  }

  if (request) {
    const next = sample
      ? "On a real trip, the host would now read your message. Nothing was sent."
      : {
          pending: "The host has your request. Their answer will appear here and in My trips.",
          accepted: hasGroupLink
            ? "You're going. Say hello to the others in the WhatsApp group."
            : "You're going. The host hasn't added a WhatsApp group yet, so check back here.",
          rejected: "The host declined this request. There are other trips to try.",
        }[request.status];
    return (
      <>
        <RequestStatus status={request.status} />
        <p>{next}</p>
      </>
    );
  }

  if (tour.status !== "open" || tour.departure_date < localDay()) {
    return <p>{tour.status === "full" ? "This trip is full." : "This trip is no longer taking requests."}</p>;
  }

  if (!sample && !profile?.is_verified) {
    return (
      <>
        <p>You can ask to join once you&apos;re verified as a student.</p>
        <Link href="/dashboard" className="btn btn-primary w-full">
          Get verified
        </Link>
      </>
    );
  }

  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    if (sample) {
      onRequested({
        id: "example",
        tour_id: tour.id,
        applicant_id: "example",
        status: "pending",
        message,
        created_at: "",
      });
      return;
    }

    setSending(true);
    setError("");
    try {
      const { data, error } = await createClient()
        .from("tour_requests")
        .insert({ tour_id: tour.id, applicant_id: user!.id, message: message.trim() })
        .select()
        .single();
      if (error) throw error;
      onRequested(data as TourRequest);
    } catch (err) {
      setError(errorMessage(err, "We couldn't send your request. Try again."));
      setSending(false);
    }
  };

  return (
    <form onSubmit={send} className="space-y-4">
      <div>
        <label htmlFor="message" className="mb-1 block font-semibold">
          Message to the host
        </label>
        <textarea
          id="message"
          required
          rows={4}
          maxLength={1000}
          placeholder="Who you are, what you study and why you'd like to come."
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          className="field"
        />
      </div>
      {error && <Notice kind="error">{error}</Notice>}
      <button type="submit" disabled={sending} className="btn btn-primary w-full">
        {sending ? "Sending…" : sample ? "Try a request" : "Ask to join"}
      </button>
    </form>
  );
}
