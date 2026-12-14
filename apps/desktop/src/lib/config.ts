export const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL as string;
export const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY as string;
/** The DreamPulse web app: desktop sign-in and links to the employee pages. */
export const WEB_URL = ((import.meta.env.VITE_WEB_URL as string | undefined) ?? "http://localhost:3000").replace(/\/$/, "");
export const configured = Boolean(SUPABASE_URL && SUPABASE_ANON_KEY);
