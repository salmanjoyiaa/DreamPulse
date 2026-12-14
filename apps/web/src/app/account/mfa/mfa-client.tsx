"use client";
import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button, Field, Input, Skeleton } from "@dreampulse/ui";
import { browserClient } from "@/lib/supabase/browser";
import { FormError } from "@/components/forms/form-error";

type Factor = { id: string; status: string; friendly_name?: string | null };

/** Enrolls or verifies a TOTP factor, then continues to `next` at AAL2. */
export function MfaClient({ next }: { next: string }) {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [factorId, setFactorId] = useState<string | null>(null);
  const [qr, setQr] = useState<string | null>(null);
  const [secret, setSecret] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  useEffect(() => {
    const sb = browserClient();
    (async () => {
      const { data, error: listError } = await sb.auth.mfa.listFactors();
      if (listError) {
        setError("Could not load your security settings. Refresh the page.");
        setLoading(false);
        return;
      }
      const verified = (data?.totp ?? []).find((f: Factor) => f.status === "verified");
      if (verified) {
        setFactorId(verified.id);
      } else {
        // Remove abandoned, unverified factors before starting over.
        for (const f of (data?.all ?? []) as Factor[]) if (f.status !== "verified") await sb.auth.mfa.unenroll({ factorId: f.id });
        const { data: enrolled, error: enrollError } = await sb.auth.mfa.enroll({ factorType: "totp", friendlyName: `Authenticator ${new Date().toISOString().slice(0, 10)}` });
        if (enrollError || !enrolled) setError("Could not start setup. Refresh the page.");
        else {
          setFactorId(enrolled.id);
          setQr(enrolled.totp.qr_code);
          setSecret(enrolled.totp.secret);
        }
      }
      setLoading(false);
    })();
  }, []);

  const verify = () =>
    start(async () => {
      setError(null);
      if (!factorId) return;
      const { error: verifyError } = await browserClient().auth.mfa.challengeAndVerify({ factorId, code: code.trim() });
      if (verifyError) {
        setError("That code did not work. Codes change every 30 seconds; try the current one.");
        return;
      }
      router.replace(next);
      router.refresh();
    });

  if (loading) return <Skeleton className="h-64 w-full" />;
  return (
    <form
      className="space-y-5"
      onSubmit={(e) => {
        e.preventDefault();
        verify();
      }}
    >
      <FormError message={error} />
      {qr ? (
        <div className="space-y-3">
          <p className="text-sm text-muted">1. Scan this code with an authenticator app (1Password, Google Authenticator, Authy).</p>
          <div className="w-fit rounded-xl bg-white p-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={qr} alt="QR code for your authenticator app" width={176} height={176} />
          </div>
          <p className="text-xs text-faint">
            Can’t scan? Enter this key: <code className="font-mono text-muted break-all">{secret}</code>
          </p>
          <p className="text-sm text-muted">2. Enter the 6-digit code it shows.</p>
        </div>
      ) : (
        <p className="text-sm text-muted">Enter the 6-digit code from your authenticator app.</p>
      )}
      <Field label="Code" htmlFor="code">
        <Input id="code" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))} autoFocus className="font-mono tracking-[0.4em]" />
      </Field>
      <Button type="submit" size="lg" className="w-full" loading={pending} disabled={code.length !== 6}>
        Verify
      </Button>
    </form>
  );
}
