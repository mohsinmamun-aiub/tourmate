"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { errorMessage, formatDateRange, formatTaka } from "@/lib/format";
import { isVerified, needsIdCheck, PUBLIC_PROFILE_COLUMNS, TOUR_COLUMNS } from "@/lib/profile";
import type { Profile, Tour, TourRequest } from "@/types";
import { useAuth } from "@/components/AuthProvider";
import { Loading, Notice, RequestStatus, VerifiedMark } from "@/components/ui";
import VerificationPanel from "@/components/VerificationPanel";

interface DashboardData {
  profile: Profile | null;
  hosted: Tour[];
  incoming: TourRequest[];
  applied: TourRequest[];
}

async function loadDashboard(userId: string): Promise<DashboardData> {
  const supabase = createClient();
  const [profile, hosted, applied] = await Promise.all([
    supabase.rpc("my_profile").maybeSingle(),
    supabase.from("tours").select(TOUR_COLUMNS).eq("creator_id", userId).order("departure_date", { ascending: false }),
    supabase
      .from("tour_requests")
      .select(`*, tours:tour_id (${TOUR_COLUMNS})`)
      .eq("applicant_id", userId)
      .order("created_at", { ascending: false }),
  ]);
  const error = profile.error ?? hosted.error ?? applied.error;
  if (error) throw error;

  const tours = hosted.data as unknown as Tour[];
  let incoming: TourRequest[] = [];
  if (tours.length > 0) {
    const { data, error } = await supabase
      .from("tour_requests")
      .select(
        `*, profiles:applicant_id (${PUBLIC_PROFILE_COLUMNS}), tours:tour_id (title)`
      )
      .in("tour_id", tours.map((t) => t.id))
      .order("created_at", { ascending: false });
    if (error) throw error;
    incoming = data as unknown as TourRequest[];
  }

  return {
    profile: profile.data as Profile | null,
    hosted: tours,
    incoming,
    applied: applied.data as unknown as TourRequest[],
  };
}

export default function DashboardPage() {
  const router = useRouter();
  const { user, loading: authLoading } = useAuth();
  const userId = user?.id;
  const [data, setData] = useState<DashboardData | null>(null);
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState("");

  const load = useCallback(async () => {
    if (!userId) return;
    try {
      const next = await loadDashboard(userId);
      setData(next);
      setError("");
    } catch (err) {
      setError(errorMessage(err, "We couldn't load your trips. Reload to try again."));
    }
  }, [userId]);

  useEffect(() => {
    if (authLoading) return;
    if (!userId) {
      router.replace("/login");
      return;
    }
    let active = true;
    loadDashboard(userId).then(
      (next) => active && setData(next),
      (err) => active && setError(errorMessage(err, "We couldn't load your trips. Reload to try again."))
    );
    return () => {
      active = false;
    };
  }, [authLoading, userId, router]);

  const answer = async (id: string, status: "accepted" | "rejected") => {
    setBusyId(id);
    setError("");
    try {
      const { data: changed, error } = await createClient()
        .from("tour_requests")
        .update({ status })
        .eq("id", id)
        .select("id");
      if (error) throw error;
      if (changed.length === 0) throw new Error("That request no longer exists. Reload the page.");
      await load();
    } catch (err) {
      setError(errorMessage(err, "Your answer wasn't saved. Try again."));
    }
    setBusyId("");
  };

  if (!data) {
    if (!error) return <Loading>Loading your trips…</Loading>;
    return (
      <div className="container-page py-12">
        <Notice kind="error">{error}</Notice>
      </div>
    );
  }

  const { profile, hosted, incoming, applied } = data;
  const waiting = incoming.filter((r) => r.status === "pending").length;

  return (
    <div className="container-page space-y-14 py-10">
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-4xl sm:text-5xl">My trips</h1>
            {profile && (
              <p className="mt-1 text-muted">
                {profile.full_name} {isVerified(profile) && <VerifiedMark />}
                <br />
                {[profile.department, profile.university_name].filter(Boolean).join(", ")}
              </p>
            )}
          </div>
          {isVerified(profile) && (
            <Link href="/tours/create" className="btn btn-primary">
              Plan a trip
            </Link>
          )}
        </div>
        {error && <Notice kind="error">{error}</Notice>}
        {!profile && (
          <Notice kind="warning">This account has no student details. Sign up with another email to add them.</Notice>
        )}
        {profile && needsIdCheck(profile) && <VerificationPanel profile={profile} onSubmitted={load} />}
      </div>

      {hosted.length > 0 && (
        <section>
          <h2 className="mb-5 text-3xl">Requests to join your trips{waiting > 0 && ` (${waiting} new)`}</h2>
          {incoming.length === 0 ? (
            <p className="text-muted">Nobody has asked yet. Share your trip&apos;s link to get the word out.</p>
          ) : (
            <ul className="panel divide-y divide-line">
              {incoming.map((request) => (
                <li key={request.id} className="flex flex-col gap-4 p-5 md:flex-row md:items-start md:gap-8">
                  <div className="min-w-0 flex-1">
                    <h3 className="text-xl font-bold">
                      {request.profiles?.full_name} {isVerified(request.profiles) && <VerifiedMark />}
                    </h3>
                    <p className="text-base text-muted">
                      {[request.profiles?.department, request.profiles?.university_name].filter(Boolean).join(", ")}
                    </p>
                    {request.message && (
                      <p className="mt-3 max-w-[70ch] break-words whitespace-pre-line">{request.message}</p>
                    )}
                    <p className="mt-3 text-base text-muted">
                      For{" "}
                      <Link href={`/tours/${request.tour_id}`} className="link">
                        {request.tours?.title}
                      </Link>
                    </p>
                  </div>
                  {request.status === "pending" ? (
                    <div className="flex gap-3">
                      <button
                        type="button"
                        disabled={busyId !== ""}
                        onClick={() => answer(request.id, "accepted")}
                        className="btn btn-primary"
                      >
                        Accept
                      </button>
                      <button
                        type="button"
                        disabled={busyId !== ""}
                        onClick={() => answer(request.id, "rejected")}
                        className="btn btn-secondary"
                      >
                        Decline
                      </button>
                    </div>
                  ) : (
                    <RequestStatus status={request.status} />
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      <section>
        <h2 className="mb-5 text-3xl">Trips you host</h2>
        {hosted.length === 0 ? (
          <p className="text-muted">You aren&apos;t hosting any trips.</p>
        ) : (
          <ul className="panel divide-y divide-line">
            {hosted.map((tour) => (
              <TripRow key={tour.id} tour={tour}>
                {tour.status !== "open" && (
                  <span className="shrink-0 font-semibold text-muted capitalize">{tour.status}</span>
                )}
              </TripRow>
            ))}
          </ul>
        )}
      </section>

      <section>
        <h2 className="mb-5 text-3xl">Trips you asked to join</h2>
        {applied.length === 0 ? (
          <p className="text-muted">
            You haven&apos;t asked to join any trips.{" "}
            <Link href="/tours" className="link">
              Find a trip
            </Link>
          </p>
        ) : (
          <ul className="panel divide-y divide-line">
            {applied.map(
              (request) =>
                request.tours && (
                  <TripRow key={request.id} tour={request.tours}>
                    <RequestStatus status={request.status} />
                  </TripRow>
                )
            )}
          </ul>
        )}
      </section>
    </div>
  );
}

function TripRow({ tour, children }: { tour: Tour; children: React.ReactNode }) {
  return (
    <li className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 p-5">
      <div className="min-w-0">
        <h3 className="text-xl font-bold">
          <Link href={`/tours/${tour.id}`} className="underline-offset-4 hover:underline">
            {tour.title}
          </Link>
        </h3>
        <p className="text-base text-muted">
          {tour.destination}, {formatDateRange(tour.departure_date, tour.return_date)},{" "}
          {formatTaka(tour.estimated_budget_bdt)} each
        </p>
      </div>
      {children}
    </li>
  );
}
