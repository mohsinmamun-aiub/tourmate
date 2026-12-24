"use client";

import { useEffect } from "react";

export default function ErrorPage({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="container-page py-20">
      <h1 className="text-4xl">This page didn&apos;t load</h1>
      <p className="mt-3 mb-6 text-muted">Something failed on our side. Trying again usually fixes it.</p>
      <button type="button" onClick={() => retry()} className="btn btn-primary">
        Try again
      </button>
    </div>
  );
}
