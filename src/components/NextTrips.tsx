"use client";

import { useOpenTours } from "@/lib/useOpenTours";
import MembersOnly from "./MembersOnly";
import TripTicket from "./TripTicket";

export default function NextTrips() {
  const { tours, loading, isMember } = useOpenTours();

  if (loading) {
    return (
      <div role="status" className="space-y-4">
        <span className="sr-only">Loading trips</span>
        {[0, 1, 2].map((i) => (
          <div key={i} className="h-32 rounded-xl bg-sunken" />
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {!isMember && <MembersOnly />}
      <ul className="space-y-4">
        {tours.slice(0, 3).map((tour) => (
          <TripTicket key={tour.id} tour={tour} />
        ))}
      </ul>
    </div>
  );
}
