"use client";
import { useEffect, useState, useTransition } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Eye, Flag, MoreHorizontal, Trash2 } from "lucide-react";
import { AUDIT_REASON_MIN_LENGTH } from "@dreampulse/config";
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
import { deleteCapture, flagCapture, revealCapture } from "@/lib/actions/captures";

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

type Cap = { id: string; person: string; time: string; date: string; app: string | null; domain: string | null; flagged: boolean; flagReason: string | null; version: number | null };

export function CaptureCard({ capture }: { capture: Cap }) {
  const router = useRouter();
  const [mode, setMode] = useState<null | "reveal" | "delete" | "flag">(null);
  const [reason, setReason] = useState("");
  const [image, setImage] = useState<{ url: string; expiresAt: number } | null>(null);
  const [left, setLeft] = useState(0);
  const [pending, start] = useTransition();

  useEffect(() => {
    if (!image) return;
    const tick = () => {
      const s = Math.max(0, Math.round((image.expiresAt - Date.now()) / 1000));
      setLeft(s);
      if (s === 0) setImage(null);
    };
    tick();
    const t = setInterval(tick, 1000);
    return () => clearInterval(t);
  }, [image]);

  const close = () => {
    setMode(null);
    setReason("");
    setImage(null);
  };

  return (
    <div className="card group flex h-full flex-col overflow-hidden">
      <button type="button" onClick={() => setMode("reveal")} className="relative block aspect-[16/10] overflow-hidden text-left" aria-label={`View capture of ${capture.person} at ${capture.time}`}>
        <div className="absolute inset-0 bg-[radial-gradient(120%_80%_at_20%_10%,#3a2a22,transparent_60%),radial-gradient(100%_80%_at_90%_90%,#1f2a33,transparent_60%),#15110f]" aria-hidden="true" />
        <div className="absolute inset-3 rounded-md border border-white/5 bg-white/[.03] blur-[1px]" aria-hidden="true">
          <div className="m-3 h-2 w-1/3 rounded bg-white/10" />
          <div className="mx-3 mt-2 h-2 w-2/3 rounded bg-white/5" />
          <div className="mx-3 mt-2 h-2 w-1/2 rounded bg-white/5" />
        </div>
        <span className="absolute inset-0 flex items-center justify-center opacity-0 transition-opacity group-hover:opacity-100 group-focus-within:opacity-100">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-black/60 px-3 py-1.5 text-xs text-fg backdrop-blur">
            <Eye className="size-3.5" aria-hidden="true" /> View with reason
          </span>
        </span>
        {capture.flagged ? (
          <span className="absolute top-2.5 left-2.5">
            <Chip tone="danger">Flagged</Chip>
          </span>
        ) : null}
      </button>
      <div className="flex items-center gap-2.5 p-3.5">
        <Avatar name={capture.person} size={26} />
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm text-fg">{capture.person}</p>
          <p className="truncate text-xs text-muted">{capture.domain ?? capture.app ?? "Unknown app"}</p>
        </div>
        <span className="text-xs text-muted tabular">{capture.time}</span>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon-sm" aria-label="Capture actions">
              <MoreHorizontal />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent>
            <DropdownMenuItem onSelect={() => setMode("reveal")}>
              <Eye /> View with reason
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
          className={image ? "max-w-5xl" : undefined}
          title={mode === "delete" ? "Delete capture" : mode === "flag" ? "Flag capture" : `${capture.person} · ${capture.date} ${capture.time}`}
          description={
            image
              ? `${capture.app ?? ""}${capture.domain ? ` · ${capture.domain}` : ""} · link expires in ${left}s`
              : mode === "reveal"
                ? `Why do you need to see this? ${capture.person} can read your reason.`
                : mode === "delete"
                  ? "The image is removed for good. The deletion is recorded."
                  : "Flagged captures are easy to find and are kept until the flag is removed or retention runs."
          }
        >
          {image ? (
            // eslint-disable-next-line @next/next/no-img-element -- short-lived signed URL, not optimisable
            <img src={image.url} alt={`Screen capture of ${capture.person} at ${capture.time}`} className="w-full rounded-lg border border-border" />
          ) : (
            <form
              className="space-y-4"
              onSubmit={(e) => {
                e.preventDefault();
                start(async () => {
                  if (mode === "reveal") {
                    const r = await revealCapture({ id: capture.id, reason });
                    if (r.ok) setImage(r.data);
                    else toast.error(r.fieldErrors?.reason ?? r.error);
                  } else if (mode === "delete") {
                    const r = await deleteCapture({ id: capture.id, reason });
                    if (r.ok) {
                      toast.success(r.message ?? "Deleted");
                      close();
                      router.refresh();
                    } else toast.error(r.fieldErrors?.reason ?? r.error);
                  } else {
                    const r = await flagCapture({ id: capture.id, flag: true, reason });
                    if (r.ok) {
                      toast.success(r.message ?? "Flagged");
                      close();
                      router.refresh();
                    } else toast.error(r.error);
                  }
                });
              }}
            >
              <Field label="Reason" htmlFor={`r-${capture.id}`} hint={mode === "reveal" ? `At least ${AUDIT_REASON_MIN_LENGTH} characters` : undefined}>
                <Textarea id={`r-${capture.id}`} value={reason} onChange={(e) => setReason(e.target.value)} rows={3} maxLength={300} required minLength={mode === "reveal" ? AUDIT_REASON_MIN_LENGTH : 3} autoFocus placeholder={mode === "reveal" ? "Checking the reservation export for ticket 4182" : undefined} />
              </Field>
              <div className="flex justify-end gap-2">
                <Button type="button" variant="secondary" onClick={close}>
                  Cancel
                </Button>
                <Button type="submit" variant={mode === "delete" ? "danger" : "primary"} loading={pending}>
                  {mode === "reveal" ? "Log reason and view" : mode === "delete" ? "Delete capture" : "Flag"}
                </Button>
              </div>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
