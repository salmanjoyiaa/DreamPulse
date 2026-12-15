"use client";
import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Building2, NotebookPen } from "lucide-react";
import { Button, Dialog, DialogContent, Field, Input, Select, Textarea, toast } from "@dreampulse/ui";
import { updateQuote } from "@/lib/actions/platform";

const STATUSES = [
  { value: "new", label: "New" },
  { value: "contacted", label: "Contacted" },
  { value: "quoted", label: "Quote sent" },
  { value: "won", label: "Won" },
  { value: "lost", label: "Lost" },
  { value: "spam", label: "Spam" },
];

type Status = "new" | "contacted" | "quoted" | "won" | "lost" | "spam";

export function QuoteActions({ id, status, notes, price, listPrice, hasCompany }: { id: string; status: string; notes: string; price: number | null; listPrice: number; hasCompany: boolean }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [s, setS] = useState<Status>(status as Status);
  const [n, setN] = useState("");
  const [p, setP] = useState(price !== null ? String(price) : "");
  const [pending, start] = useTransition();
  const save = (next: Status, extra?: { notes?: string; price?: string }) =>
    start(async () => {
      const res = await updateQuote({ id, status: next, notes: extra?.notes, price: extra?.price ? Number(extra.price) : undefined });
      if (res.ok) {
        toast.success(res.message ?? "Saved");
        setOpen(false);
        setN("");
        router.refresh();
      } else toast.error(res.error);
    });

  return (
    <div className="flex flex-wrap items-center gap-2">
      <Select
        size="sm"
        aria-label="Status"
        value={s}
        onValueChange={(v) => {
          setS(v as Status);
          save(v as Status);
        }}
        options={STATUSES}
        className="w-36"
      />
      <Button size="sm" variant="secondary" onClick={() => setOpen(true)}>
        <NotebookPen /> Notes &amp; price
      </Button>
      {hasCompany ? null : (
        <Button asChild size="sm">
          <Link href={`/platform/companies?quote=${id}`}>
            <Building2 /> Create company &amp; admin
          </Link>
        </Button>
      )}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent title="Notes and quoted price" description="Private to platform staff. The customer never sees these notes.">
          <form
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              save(s === "new" && p ? "quoted" : s, { notes: n, price: p });
            }}
          >
            {notes ? <p className="max-h-32 overflow-auto rounded-lg bg-surface-2 p-3 text-xs whitespace-pre-wrap text-muted">{notes}</p> : null}
            <Field label="Quoted price per month (USD)" htmlFor={`qp-${id}`} hint={`List price for this request: $${listPrice.toLocaleString("en-US")}`}>
              <Input id={`qp-${id}`} type="number" min={0} step="0.01" value={p} onChange={(e) => setP(e.target.value)} className="tabular" />
            </Field>
            <Field label={notes ? "Replace notes" : "Notes"} htmlFor={`qn-${id}`} hint="e.g. Called on Tuesday, wants SSO, decision by end of month">
              <Textarea id={`qn-${id}`} rows={4} maxLength={4000} value={n} onChange={(e) => setN(e.target.value)} />
            </Field>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="secondary" onClick={() => setOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" loading={pending}>
                Save
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
