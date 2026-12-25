"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import type { User } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/client";
import { isVerified, loadProfile } from "@/lib/profile";
import type { Profile } from "@/types";

/** The main admin ("owner") can also add and remove other admins. */
type Role = "owner" | "admin";

interface AuthState {
  user: User | null;
  profile: Profile | null;
  /** Decides what to show. The database checks it again for every admin action. */
  role: Role | null;
  /** A verified student (or an admin): may see trips. The database enforces the same rule. */
  isMember: boolean;
  /** True until we know whether someone is signed in. */
  loading: boolean;
  refresh: () => Promise<void>;
}

const AuthContext = createContext<AuthState | null>(null);

export default function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [role, setRole] = useState<Role | null>(null);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    const supabase = createClient();
    let nextUser: User | null = null;
    let nextProfile: Profile | null = null;
    let nextRole: Role | null = null;
    try {
      nextUser = (await supabase.auth.getUser()).data.user;
      if (nextUser) {
        const [admin, loaded] = await Promise.all([supabase.rpc("my_role"), loadProfile(supabase, nextUser)]);
        if (admin.error) console.error("Could not check for admin access", admin.error);
        nextRole = admin.data as Role | null;
        nextProfile = loaded;
      }
    } catch (error) {
      console.error("Could not load your account", error);
    }
    setUser(nextUser);
    setProfile(nextProfile);
    setRole(nextRole);
    setLoading(false);
  }, []);

  useEffect(() => {
    // Supabase calls must not run inside this callback (it holds the auth lock), hence the timeout.
    const { data } = createClient().auth.onAuthStateChange((event) => {
      if (event === "TOKEN_REFRESHED") return;
      setTimeout(refresh, 0);
    });
    return () => data.subscription.unsubscribe();
  }, [refresh]);

  const value = useMemo(
    () => ({
      user,
      profile,
      role,
      isMember: isVerified(profile) || role !== null,
      loading,
      refresh,
    }),
    [user, profile, role, loading, refresh]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const auth = useContext(AuthContext);
  if (!auth) throw new Error("useAuth must be used inside AuthProvider");
  return auth;
}
