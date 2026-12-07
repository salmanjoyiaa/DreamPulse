export function statusTone(status: string | null | undefined): string {
  const s = (status || "").toLowerCase().replace(/\s+/g, "_");
  if (s === "working" || s === "active" || s === "approved") return "working";
  if (s === "on_break" || s === "break" || s === "auto_break") return "break";
  if (s === "on_leave" || s === "leave" || s === "pending" || s === "invite_pending") return "pending";
  if (s === "offline" || s === "inactive" || s === "rejected") return "offline";
  return "offline";
}

export function StatusBadge({
  status,
  label,
}: {
  status: string | null | undefined;
  label?: string;
}) {
  const text = label ?? (status || "—").replaceAll("_", " ");
  return (
    <span className="status-pill" data-tone={statusTone(status)}>
      {text}
    </span>
  );
}
