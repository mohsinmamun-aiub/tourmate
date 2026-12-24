import Link from "next/link";
import { isSampleTour } from "@/lib/constants/sampleTours";
import {
  formatDateRange,
  formatDay,
  formatMonth,
  formatTaka,
  formatWeekday,
  GROUP_LABELS,
  tripLength,
} from "@/lib/format";
import { isVerified } from "@/lib/profile";
import type { Tour } from "@/types";
import { VerifiedMark } from "./ui";

export default function TripTicket({ tour }: { tour: Tour }) {
  const host = tour.profiles;

  return (
    <li className="ticket">
      <div className="ticket-stub px-2 py-4" aria-hidden>
        <span className="text-base font-medium">{formatWeekday(tour.departure_date)}</span>
        <span className="text-4xl leading-none font-bold">{formatDay(tour.departure_date)}</span>
        <span className="text-base font-semibold">{formatMonth(tour.departure_date)}</span>
      </div>

      <div className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:gap-6 sm:px-6">
        <div className="min-w-0 flex-1">
          <h3 className="text-xl font-bold">
            {/* The link covers the whole ticket. */}
            <Link href={`/tours/${tour.id}`} className="after:absolute after:inset-0 after:rounded-xl">
              {tour.destination}
            </Link>
          </h3>
          <p className="truncate">{tour.title}</p>
          <p className="mt-1 text-base text-muted">
            {host ? (
              <>
                {host.full_name}, {host.university_name} {isVerified(host) && !isSampleTour(tour.id) && <VerifiedMark />}
              </>
            ) : (
              "Student host"
            )}
          </p>
        </div>

        <dl className="flex flex-wrap items-baseline gap-x-5 gap-y-1 text-base sm:w-60 sm:shrink-0 sm:flex-col sm:items-end sm:gap-0">
          <div>
            <dt className="sr-only">Cost per person</dt>
            <dd>
              <span className="text-xl font-bold">{formatTaka(tour.estimated_budget_bdt)}</span> each
            </dd>
          </div>
          <div>
            <dt className="sr-only">Dates</dt>
            <dd>
              {formatDateRange(tour.departure_date, tour.return_date)}
              <span className="text-muted"> ({tripLength(tour.departure_date, tour.return_date)})</span>
            </dd>
          </div>
          <div>
            <dt className="sr-only">Group</dt>
            <dd className="text-muted">
              {GROUP_LABELS[tour.gender_preference]}, up to {tour.max_members}
            </dd>
          </div>
          {isSampleTour(tour.id) && (
            <div>
              <dt className="sr-only">Note</dt>
              <dd className="font-semibold text-warn-text">Example trip</dd>
            </div>
          )}
        </dl>
      </div>
    </li>
  );
}
