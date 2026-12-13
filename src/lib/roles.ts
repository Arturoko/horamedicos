import "server-only";
import { createClient } from "@/lib/supabase/server";
import type { Roles } from "@/lib/types";

/** Vincula invitaciones pendientes y devuelve los roles del usuario con sesión. */
export async function getRoles({ claim = false } = {}): Promise<Roles | null> {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return null;
  if (claim) await supabase.rpc("claim_roles");
  const { data } = await supabase.rpc("my_roles");
  return (data as Roles | null) ?? { platform_admin: false, clinics: [], professional: null };
}

export function slugify(text: string) {
  return text
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
}
