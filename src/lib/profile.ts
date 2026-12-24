import type { SupabaseClient, User } from "@supabase/supabase-js";
import type { Profile } from "@/types";

/** The columns anyone may read. Private ones come from the my_profile() function. */
export const PUBLIC_PROFILE_COLUMNS =
  "id, full_name, university_name, department, is_verified, avatar_url, created_at";

/** Everything about a tour except its private WhatsApp link. */
export const TOUR_COLUMNS =
  "id, creator_id, title, destination, departure_date, return_date, estimated_budget_bdt, max_members, gender_preference, description, status, created_at";

export const MAX_ID_PHOTO_BYTES = 5 * 1024 * 1024;
export const ID_PHOTO_TYPES = ["image/jpeg", "image/png", "image/webp"];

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

export function checkIdPhoto(file: File): string | null {
  if (!ID_PHOTO_TYPES.includes(file.type)) return "Choose a JPG, PNG or WebP photo.";
  if (file.size > MAX_ID_PHOTO_BYTES) return "That photo is over 5 MB. Choose a smaller one.";
  return null;
}

export async function submitIdPhoto(supabase: SupabaseClient, userId: string, file: File) {
  const extension = file.type.split("/")[1];
  const path = `${userId}/student-id-${Date.now()}.${extension}`;
  const { error: uploadError } = await supabase.storage.from("id-cards").upload(path, file);
  if (uploadError) throw uploadError;

  const { error } = await supabase.from("profiles").update({ id_card_url: path }).eq("id", userId);
  if (error) throw error;
}
