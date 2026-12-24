"use client";

import { useEffect, useState } from "react";
import { useAuth } from "@/components/AuthProvider";
import { createClient } from "@/lib/supabase/client";
import { getSampleTours } from "@/lib/constants/sampleTours";
import { localDay } from "@/lib/format";
import { PUBLIC_PROFILE_COLUMNS, TOUR_COLUMNS } from "@/lib/profile";
import type { Tour } from "@/types";

/**
 * Open trips that have not left yet, soonest first, followed by the example trips.
 * Anyone who isn't a verified student gets only the examples.
 */
export function useOpenTours() {
  const { isMember, loading: authLoading } = useAuth();
  const [tours, setTours] = useState<Tour[]>([]);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (authLoading) return;
    let active = true;

    async function load() {
      let real: Tour[] = [];
      let hasError = false;
      if (!isMember) {
        setTours(getSampleTours());
        setFailed(false);
        setLoading(false);
        return;
      }
      try {
        const { data, error } = await createClient()
          .from("tours")
          .select(
            `${TOUR_COLUMNS}, profiles:creator_id (${PUBLIC_PROFILE_COLUMNS})`
          )
          .eq("status", "open")
          .gte("departure_date", localDay())
          .order("departure_date");
        if (error) throw error;
        real = data as unknown as Tour[];
      } catch (error) {
        console.error("Could not load trips", error);
        hasError = true;
      }
      if (!active) return;
      setTours([...real, ...getSampleTours()]);
      setFailed(hasError);
      setLoading(false);
    }

    load();
    return () => {
      active = false;
    };
  }, [isMember, authLoading]);

  return { tours, loading, failed, isMember };
}
