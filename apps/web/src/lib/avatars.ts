import "server-only";
import type { DreamPulseClient } from "@dreampulse/db";

/**
 * Signed URLs (1 hour) for profile photos, in one request. Storage policies decide what the caller may
 * see: their own photo, colleagues in a shared company, or anyone for platform staff.
 */
export async function signAvatars(sb: DreamPulseClient, paths: (string | null | undefined)[]): Promise<Map<string, string>> {
  const unique = [...new Set(paths.filter((p): p is string => !!p))];
  if (!unique.length) return new Map();
  const { data } = await sb.storage.from("avatars").createSignedUrls(unique, 3600);
  return new Map((data ?? []).flatMap((d) => (d.signedUrl && d.path ? [[d.path, d.signedUrl] as const] : [])));
}

export async function myAvatar(sb: DreamPulseClient, path: string | null | undefined): Promise<string | null> {
  if (!path) return null;
  return (await signAvatars(sb, [path])).get(path) ?? null;
}
