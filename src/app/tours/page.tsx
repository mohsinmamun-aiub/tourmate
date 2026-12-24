import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import TripList from "@/components/TripList";
import { Loading } from "@/components/ui";

export const metadata: Metadata = { title: "Find a trip" };

export default function ToursPage() {
  return (
    <>
      <div className="container-page flex flex-wrap items-center justify-between gap-4 pt-10">
        <h1 className="text-4xl sm:text-5xl">Find a trip</h1>
        <Link href="/tours/create" className="btn btn-primary">
          Plan a trip
        </Link>
      </div>
      <Suspense fallback={<Loading>Loading trips…</Loading>}>
        <TripList />
      </Suspense>
    </>
  );
}
