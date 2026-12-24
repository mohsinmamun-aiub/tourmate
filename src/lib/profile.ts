import type { SupabaseClient, User } from "@supabase/supabase-js";
import { localDay } from "@/lib/format";
import type { Profile } from "@/types";

/** The columns anyone may read. Private ones come from the my_profile() function. */
export const PUBLIC_PROFILE_COLUMNS =
  "id, full_name, university_name, department, is_verified, verified_until, avatar_url, created_at";

/** Everything about a tour except its private WhatsApp link. */
export const TOUR_COLUMNS =
  "id, creator_id, title, destination, departure_date, return_date, estimated_budget_bdt, max_members, gender_preference, description, status, created_at";

export const MAX_PHOTO_BYTES = 5 * 1024 * 1024;
export const PHOTO_TYPES = ["image/jpeg", "image/png", "image/webp"];

/** What the signup form stores with the account until the profile row can be created. */
export interface SignupDetails {
  full_name: string;
  university_name: string;
  department: string | null;
  student_id: string;
  gender: "male" | "female" | "other";
  phone_number: string | null;
}

/**
 * Load the signed-in student's profile, creating it on first sign-in.
 * With email confirmation on there is no session at signup, so the row can only
 * be created later. The database decides whether the student is verified.
 */
export async function loadProfile(supabase: SupabaseClient, user: User): Promise<Profile | null> {
  const read = () =>
    supabase.from("profiles").select(PUBLIC_PROFILE_COLUMNS).eq("id", user.id).maybeSingle();

  const { data, error } = await read();
  if (error) throw error;
  if (data) return data as Profile;

  const details = user.user_metadata as Partial<SignupDetails>;
  if (!details.full_name || !details.university_name) return null;

  const { error: insertError } = await supabase.from("profiles").insert({
    id: user.id,
    full_name: details.full_name,
    university_name: details.university_name,
    department: details.department ?? null,
    student_id: details.student_id ?? null,
    gender: details.gender ?? null,
    phone_number: details.phone_number ?? null,
  });
  // 23505: another tab created it first, which is fine.
  if (insertError && insertError.code !== "23505") throw insertError;

  const created = await read();
  if (created.error) throw created.error;
  return created.data as Profile | null;
}

/** Approved by a reviewer and not expired. The database applies the same rule. */
export function isVerified(profile?: Profile | null) {
  return Boolean(profile?.is_verified && profile.verified_until && profile.verified_until >= localDay());
}

/** Not verified, or close enough to the yearly expiry to renew (the database allows 30 days). */
export function needsIdCheck(profile: Profile) {
  return !isVerified(profile) || profile.verified_until! <= localDay(30);
}

export function checkPhoto(file: File): string | null {
  if (!PHOTO_TYPES.includes(file.type)) return "Choose JPG, PNG or WebP photos.";
  if (file.size > MAX_PHOTO_BYTES) return `${file.name} is over 5 MB. Choose a smaller photo.`;
  return null;
}

/** Upload the student ID and the selfie, then put both in the review queue together. */
export async function submitIdCheck(supabase: SupabaseClient, userId: string, id: File, selfie: File) {
  const upload = async (name: string, file: File) => {
    const path = `${userId}/${name}-${Date.now()}.${file.type.split("/")[1]}`;
    const { error } = await supabase.storage.from("id-cards").upload(path, file);
    if (error) throw error;
    return path;
  };
  const [id_card_url, selfie_url] = await Promise.all([upload("student-id", id), upload("selfie", selfie)]);

  const { error } = await supabase.from("profiles").update({ id_card_url, selfie_url }).eq("id", userId);
  if (error) throw error;
}
