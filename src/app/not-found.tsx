import Link from "next/link";

export default function NotFound() {
  return (
    <div className="container-page py-20">
      <h1 className="text-4xl">This page doesn&apos;t exist</h1>
      <p className="mt-3 mb-6 text-muted">The link may be old, or the trip may have been removed.</p>
      <Link href="/tours" className="btn btn-primary">
        Find a trip
      </Link>
    </div>
  );
}
