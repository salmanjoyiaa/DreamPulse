"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Database, RefreshCw, Trash2 } from "lucide-react";
import { Button, Dialog, DialogContent, Field, Input, Segmented, toast } from "@dreampulse/ui";
import { deleteDemoData, loadDemoData } from "@/lib/actions/platform";

const PHRASE = "DELETE DEMO DATA";

export function SeedActions({ batchId, allowed, hasPassword }: { batchId: string | null; allowed: boolean; hasPassword: boolean; actor: string }) {
  const router = useRouter();
  const [captures, setCaptures] = useState<"none" | "light" | "full">("light");
  const [confirm, setConfirm] = useState<null | "delete" | "reload">(null);
  const [typed, setTyped] = useState("");
  const [pending, start] = useTransition();
  const [step, setStep] = useState<string | null>(null);

  const load = async () => {
    setStep("Loading demo data. This takes about a minute…");
    const r = await loadDemoData({ captures });
    if (r.ok) toast.success(r.message ?? "Loaded", { description: `Demo time zone ${r.data.timezone}` });
    else toast.error(r.error);
    return r.ok;
  };
  const remove = async () => {
    setStep("Deleting demo data…");
    const r = await deleteDemoData({ batch: batchId!, confirm: typed });
    if (r.ok) toast.success(r.message ?? "Deleted");
    else toast.error(r.fieldErrors?.confirm ?? r.error);
    return r.ok;
  };

  return (
    <div className="space-y-4">
      {!batchId ? (
        <>
          <div>
            <p className="mb-2 text-sm font-medium text-fg">Placeholder captures</p>
            <Segmented aria-label="Placeholder captures" value={captures} onValueChange={(v) => setCaptures(v as typeof captures)} items={[{ value: "none", label: "None" }, { value: "light", label: "Today" }, { value: "full", label: "Last 7 days" }]} />
          </div>
          {!hasPassword ? <p className="text-sm text-accent">Set SEED_PASSWORD on the server first. Demo accounts sign in with it.</p> : null}
          <Button
            disabled={!allowed || !hasPassword}
            loading={pending}
            onClick={() =>
              start(async () => {
                await load();
                setStep(null);
                router.refresh();
              })
            }
          >
            <Database /> Load demo data
          </Button>
        </>
      ) : (
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" disabled={!allowed || !hasPassword} onClick={() => setConfirm("reload")}>
            <RefreshCw /> Reload
          </Button>
          <Button variant="danger" onClick={() => setConfirm("delete")}>
            <Trash2 /> Delete all demo data
          </Button>
        </div>
      )}
      {step && pending ? (
        <p className="text-sm text-muted" role="status" aria-live="polite">
          {step}
        </p>
      ) : null}
      <Dialog
        open={confirm !== null}
        onOpenChange={(o) => {
          if (!o && !pending) {
            setConfirm(null);
            setTyped("");
          }
        }}
      >
        <DialogContent
          title={confirm === "reload" ? "Reload demo data?" : "Delete all demo data?"}
          description={
            confirm === "reload"
              ? "Every demo company, account, capture and row is deleted, then a fresh copy is loaded. Real companies are not touched."
              : "Every demo company, account, capture file and row is removed. Real companies and their data are not touched. The audit log keeps a record of this."
          }
        >
          <form
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              start(async () => {
                const ok = await remove();
                if (ok && confirm === "reload") await load();
                setStep(null);
                setConfirm(null);
                setTyped("");
                router.refresh();
              });
            }}
          >
            <Field label={`Type ${PHRASE} to confirm`} htmlFor="seed-confirm">
              <Input id="seed-confirm" value={typed} onChange={(e) => setTyped(e.target.value)} autoComplete="off" autoFocus className="font-mono" />
            </Field>
            {step && pending ? <p className="text-sm text-muted" role="status">{step}</p> : null}
            <div className="flex justify-end gap-2">
              <Button type="button" variant="secondary" disabled={pending} onClick={() => setConfirm(null)}>
                Cancel
              </Button>
              <Button type="submit" variant="danger" loading={pending} disabled={typed.trim() !== PHRASE}>
                {confirm === "reload" ? "Delete and reload" : "Delete demo data"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
