import Link from "next/link";

export function EmptyState({
  title,
  description,
  actionHref,
  actionLabel,
}: {
  title: string;
  description?: string;
  actionHref?: string;
  actionLabel?: string;
}) {
  return (
    <div className="empty-state">
      <p className="empty-state-title">{title}</p>
      {description ? <p className="empty-state-desc">{description}</p> : null}
      {actionHref && actionLabel ? (
        <Link href={actionHref} className="btn-primary mt-4 text-sm">
          {actionLabel}
        </Link>
      ) : null}
    </div>
  );
}

export function SkeletonBlock({ className = "h-36" }: { className?: string }) {
  return <div className={`skeleton ${className}`} aria-hidden />;
}
