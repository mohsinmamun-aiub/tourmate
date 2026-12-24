import { Suspense } from "react";
import TripDetails from "@/components/TripDetails";
import { Loading } from "@/components/ui";

export default function TourDetailsPage() {
  return (
    <Suspense fallback={<Loading>Loading trip…</Loading>}>
      <TripDetails />
    </Suspense>
  );
}
