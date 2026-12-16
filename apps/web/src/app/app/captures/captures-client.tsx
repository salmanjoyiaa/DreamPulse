"use client";
import { useState, useTransition } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Eye, Flag, Maximize2, MoreHorizontal, Trash2 } from "lucide-react";
import {
  Avatar,
  Button,
  Chip,
  Dialog,
  DialogContent,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  Field,
  Select,
  Textarea,
  toast,
  type SelectOption,
} from "@dreampulse/ui";
import { deleteCapture, flagCapture } from "@/lib/actions/captures";

export function PersonFilter({ value, options }: { value: string; options: SelectOption[] }) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  return (
    <div className="w-60">
      <Select
        aria-label="Filter by person"
        value={value}
        placeholder="Everyone"
        options={[{ value: "all", label: "Everyone" }, ...options]}
        onValueChange={(v) => {
          const p = new URLSearchParams(params.toString());
          if (v && v !== "all") p.set("user", v);
          else p.delete("user");
          router.push(`${pathname}${p.size ? `?${p}` : ""}`);
        }}
      />
    </div>
  );
}

type Cap = { id: string; person: string; avatar: string | null; time: string; date: string; app: string | null; domain: string | null; flagged: boolean; flagReason: string | null; url: string | null };

export function CaptureCard({ capture }: { capture: Cap }) {
  const router = useRouter();
  const [mode, setMode] = useState<null | "view" | "delete" | "flag">(null);
  const [reason, setReason] = useState("");
  const [pending, start] = useTransition();
  const where = [capture.app, capture.domain].filter(Boolean).join(" · ");

  const close = () => {
    setMode(null);
    setReason("");
  };

  return (
    <div className="card group flex h-full flex-col overflow-hidden transition duration-300 hover:-translate-y-0.5 hover:border-primary/30 hover:shadow-[0_18px_40px_-20px_rgba(250,100,54,.45)]">
      <button type="button" onClick={() => setMode("view")} className="relative block aspect-[16/10] overflow-hidden bg-surface-2 text-left" aria-label={`Open capture of ${capture.person} at ${capture.time}`}>
        {capture.url ? (
          // eslint-disable-next-line @next/next/no-img-element -- short-lived signed URL, not optimisable
          <img src={capture.url} alt="" loading="lazy" className="size-full object-cover transition duration-500 group-hover:scale-[1.03]" />
        ) : (
          <span className="flex size-full items-center justify-center text-xs text-muted">Image unavailable</span>
        )}
        <span className="absolute inset-0 flex items-end justify-end bg-gradient-to-t from-black/55 via-transparent to-transparent p-2.5 opacity-0 transition-opacity duration-300 group-hover:opacity-100 group-focus-within:opacity-100">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-black/60 px-2.5 py-1 text-[11px] text-white backdrop-blur">
            <Maximize2 className="size-3" aria-hidden="true" /> Open
          </span>
        </span>
        {capture.flagged ? (
          <span className="absolute top-2.5 left-2.5">
            <Chip tone="danger">Flagged</Chip>
          </span>
        ) : null}
      </button>
      <div className="flex items-center gap-2.5 p-3.5">
        <Avatar name={capture.person} src={capture.avatar ?? undefined} size={26} />
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm text-fg">{capture.person}</p>
          <p className="truncate text-xs text-muted">{where || "Unknown app"}</p>
        </div>
        <span className="text-xs text-muted tabular">{capture.time}</span>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon-sm" aria-label="Capture actions">
              <MoreHorizontal />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent>
            <DropdownMenuItem onSelect={() => setMode("view")}>
              <Eye /> Open
            </DropdownMenuItem>
            <DropdownMenuItem
              onSelect={() => {
                if (capture.flagged)
                  start(async () => {
                    const r = await flagCapture({ id: capture.id, flag: false });
                    if (r.ok) {
                      toast.success(r.message ?? "Done");
                      router.refresh();
                    } else toast.error(r.error);
                  });
                else setMode("flag");
              }}
            >
              <Flag /> {capture.flagged ? "Remove flag" : "Flag for review"}
            </DropdownMenuItem>
            <DropdownMenuItem tone="danger" onSelect={() => setMode("delete")}>
              <Trash2 /> Delete
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      <Dialog open={mode !== null} onOpenChange={(o) => !o && close()}>
        <DialogContent
          className={mode === "view" ? "max-w-5xl" : undefined}
          title={mode === "delete" ? "Delete capture" : mode === "flag" ? "Flag capture" : `${capture.person} · ${capture.date} ${capture.time}`}
          description={
            mode === "view"
              ? where || undefined
              : mode === "delete"
                ? "The image is removed for good. The deletion is recorded."
                : "Flagged captures are easy to find and are kept until the flag is removed or retention runs."
          }
        >
          {mode === "view" ? (
            capture.url ? (
              // eslint-disable-next-line @next/next/no-img-element -- short-lived signed URL, not optimisable
              <img src={capture.url} alt={`Screen capture of ${capture.person} at ${capture.time}`} className="w-full rounded-lg border border-border" />
            ) : (
              <p className="text-sm text-muted">The image could not be loaded. Refresh the page and try again.</p>
            )
          ) : (
            <form
              className="space-y-4"
              onSubmit={(e) => {
                e.preventDefault();
                start(async () => {
                  const r = mode === "delete" ? await deleteCapture({ id: capture.id, reason }) : await flagCapture({ id: capture.id, flag: true, reason });
                  if (r.ok) {
                    toast.success(r.message ?? "Done");
                    close();
                    router.refresh();
                  } else toast.error(r.fieldErrors?.reason ?? r.error);
                });
              }}
            >
              <Field label="Reason" htmlFor={`r-${capture.id}`}>
                <Textarea id={`r-${capture.id}`} value={reason} onChange={(e) => setReason(e.target.value)} rows={3} maxLength={300} required minLength={3} autoFocus />
              </Field>
              <div className="flex justify-end gap-2">
                <Button type="button" variant="secondary" onClick={close}>
                  Cancel
                </Button>
                <Button type="submit" variant={mode === "delete" ? "danger" : "primary"} loading={pending}>
                  {mode === "delete" ? "Delete capture" : "Flag"}
                </Button>
              </div>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
