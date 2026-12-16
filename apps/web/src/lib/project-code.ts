/** Validated series colours for projects (see the design tokens). */
export const PROJECT_COLORS = ["#F0643A", "#3B8FD9", "#C98A1E", "#8B7CF0", "#2FA37A", "#B45FD0"];

/** Suggests a short code from a project name: "Guest messaging" → "GM". */
export function projectCode(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  const code = words.length > 1 ? words.map((w) => w[0]).join("") : (words[0] ?? "").slice(0, 3);
  return code.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6);
}
