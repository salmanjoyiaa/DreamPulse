import { AlertCircle } from "lucide-react";

export function FormError({ message }: { message?: string | null }) {
  if (!message) return null;
  return (
    <div role="alert" className="flex items-start gap-2.5 rounded-[10px] border border-danger/30 bg-danger/10 px-3.5 py-3 text-sm text-[#ff8fab]">
      <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
      <span>{message}</span>
    </div>
  );
}

export function FormNotice({ children }: { children: React.ReactNode }) {
  return <div role="status" className="rounded-[10px] border border-success/30 bg-success/10 px-3.5 py-3 text-sm text-success">{children}</div>;
}
