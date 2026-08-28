import { createClient } from "@supabase/supabase-js";

// Server-only. Uses the secret key → bypasses RLS. Never import from client code.
export const admin = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SECRET_KEY!,
  { auth: { persistSession: false } },
);
