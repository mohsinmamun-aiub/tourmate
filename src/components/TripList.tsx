"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useOpenTours } from "@/lib/useOpenTours";
import { isSampleTour } from "@/lib/constants/sampleTours";
import MembersOnly from "./MembersOnly";
import TripFilters, { type Filters } from "./TripFilters";
import TripTicket from "./TripTicket";
import { Loading, Notice } from "./ui";

/** Filters live in the URL, so a filtered list can be shared or bookmarked. */
export default function TripList() {
  const router = useRouter();
  const params = useSearchParams();
  const { tours, loading, failed, isMember } = useOpenTours();

  const filters: Filters = {
    destination: params.get("destination") ?? "",
    group: params.get("group") ?? "",
    budget: params.get("budget") ?? "",
  };

  const setFilter = (name: keyof Filters, value: string) => {
    const next = new URLSearchParams();
    for (const [key, current] of Object.entries({ ...filters, [name]: value })) {
      if (current) next.set(key, current);
    }
    const query = next.toString();
    router.replace(query ? `/tours?${query}` : "/tours", { scroll: false });
  };

  const maxBudget = Number(filters.budget) || Infinity;
  const matches = tours.filter(
    (tour) =>
      tour.destination.toLowerCase().includes(filters.destination.toLowerCase()) &&
      (!filters.group || tour.gender_preference === filters.group) &&
      tour.estimated_budget_bdt <= maxBudget
  );
  const onlyExamples = tours.every((tour) => isSampleTour(tour.id));

  return (
    <div className="container-page space-y-6 pt-6">
      <div className="panel grid gap-4 p-5 sm:grid-cols-[2fr_1fr_1fr]">
        <TripFilters values={filters} onChange={setFilter} />
      </div>

      {loading ? (
        <Loading>Loading trips…</Loading>
      ) : (
        <>
          {!isMember ? (
            <MembersOnly />
          ) : failed ? (
            <Notice kind="error">
              We couldn&apos;t load students&apos; trips, so only example trips are shown. Reload the page to
              try again.
            </Notice>
          ) : (
            onlyExamples && (
              <Notice>
                No student has a trip open right now. These examples show what one looks like.{" "}
                <Link href="/tours/create" className="link">
                  Plan the first trip
                </Link>
              </Notice>
            )
          )}

          <p role="status" className="text-muted">
            {matches.length} {isMember ? "" : "example "}
            {matches.length === 1 ? "trip" : "trips"}
          </p>

          {matches.length === 0 ? (
            <div className="panel p-8">
              <h2 className="text-2xl">No trips match these filters</h2>
              <p className="mt-1 mb-5 text-muted">Clear them to see every trip, or plan this one yourself.</p>
              <div className="flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={() => router.replace("/tours", { scroll: false })}
                  className="btn btn-primary"
                >
                  Clear filters
                </button>
                <Link href="/tours/create" className="btn btn-secondary">
                  Plan a trip
                </Link>
              </div>
            </div>
          ) : (
            <ul className="space-y-4">
              {matches.map((tour) => (
                <TripTicket key={tour.id} tour={tour} />
              ))}
            </ul>
          )}
        </>
      )}
    </div>
  );
}
