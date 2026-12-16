"use client";
import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Camera, Check, Trash2 } from "lucide-react";
import { toE164 } from "@dreampulse/config";
import { Avatar, Button, Field, Input, toast } from "@dreampulse/ui";
import { FormError } from "@/components/forms/form-error";
import { PhoneInput, guessCountry } from "@/components/forms/phone-input";
import { completeOnboarding } from "@/lib/actions/onboarding";
import { compressAvatar } from "@/lib/image/compress";
import { browserClient } from "@/lib/supabase/browser";

/** Latest date of birth accepted: 14 years ago. Fixed when the module loads, so rendering stays pure. */
const LATEST_BIRTH_DATE = new Date(Date.now() - 14 * 365.25 * 86_400_000).toISOString().slice(0, 10);

export function WelcomeForm({ userId, initialName, initialPhone, initialBirthday, photo, next, isAdmin }: {
  userId: string; initialName: string; initialPhone: string; initialBirthday: string; photo: string | null; next: string; isAdmin: boolean;
}) {
  const [birthday, setBirthday] = useState(initialBirthday);
  const router = useRouter();
  const [name, setName] = useState(initialName);
  const [country, setCountry] = useState("US");
  const [number, setNumber] = useState(initialPhone);
  const [preview, setPreview] = useState<string | null>(photo);
  const [file, setFile] = useState<{ blob: Blob; ext: "webp" | "jpg" } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [fields, setFields] = useState<Record<string, string>>({});
  const [pending, start] = useTransition();
  const input = useRef<HTMLInputElement>(null);

  // The visitor's region is only known in the browser.
  useEffect(() => setCountry(guessCountry()), []);
  useEffect(() => () => { if (preview?.startsWith("blob:")) URL.revokeObjectURL(preview); }, [preview]);

  const pick = async (f: File | undefined) => {
    if (!f) return;
    try {
      const out = await compressAvatar(f);
      setFile(out);
      setPreview(URL.createObjectURL(out.blob));
      setFields((x) => ({ ...x, photo: "" }));
    } catch (e) {
      setFields((x) => ({ ...x, photo: e instanceof Error ? e.message : "That image could not be used." }));
    }
  };

  return (
    <form
      className="space-y-6"
      onSubmit={(e) => {
        e.preventDefault();
        setError(null);
        const phone = toE164(country, number);
        if (!phone) {
          setFields({ phone: "Enter a valid number for the selected country." });
          return;
        }
        start(async () => {
          let avatar_path: string | null = null;
          if (file) {
            const path = `${userId}/${crypto.randomUUID()}.${file.ext}`;
            const { error: up } = await browserClient().storage.from("avatars").upload(path, file.blob, { contentType: file.ext === "webp" ? "image/webp" : "image/jpeg", upsert: false });
            if (up) {
              setError("Your photo could not be uploaded. Try again, or continue without it.");
              return;
            }
            avatar_path = path;
          }
          const res = await completeOnboarding({ full_name: name, phone, avatar_path, date_of_birth: birthday || null });
          if (!res.ok) {
            setFields(res.fieldErrors ?? {});
            setError(res.fieldErrors ? null : res.error);
            return;
          }
          toast.success("You’re all set");
          router.replace(next);
          router.refresh();
        });
      }}
    >
      <FormError message={error} />
      <div className="flex items-center gap-5">
        <button
          type="button"
          onClick={() => input.current?.click()}
          className="group relative rounded-full outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-bg"
          aria-label={preview ? "Change profile photo" : "Add profile photo"}
        >
          <Avatar name={name || "?"} src={preview} size={88} />
          <span className="absolute inset-0 flex items-center justify-center rounded-full bg-black/55 opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100">
            <Camera className="size-6 text-white" aria-hidden="true" />
          </span>
        </button>
        <div className="space-y-2">
          <p className="text-sm font-medium text-fg">Profile photo</p>
          <p className="text-xs text-muted">{isAdmin ? "Shown to your team and on the live board." : "Shown to your admins and teammates."} Square-cropped and compressed on your device.</p>
          <div className="flex gap-2">
            <Button type="button" size="sm" variant="secondary" onClick={() => input.current?.click()}>
              <Camera /> {preview ? "Change" : "Upload"}
            </Button>
            {preview ? (
              <Button type="button" size="sm" variant="ghost" onClick={() => { setPreview(null); setFile(null); }}>
                <Trash2 /> Remove
              </Button>
            ) : null}
          </div>
          {fields.photo ? <p className="text-xs text-danger" role="alert">{fields.photo}</p> : null}
        </div>
        <input ref={input} type="file" accept="image/png,image/jpeg,image/webp,image/heic" className="sr-only" tabIndex={-1} aria-hidden="true" onChange={(e) => pick(e.target.files?.[0])} />
      </div>
      <Field label="Full name" htmlFor="welcome-name" error={fields.full_name}>
        <Input id="welcome-name" value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" required maxLength={120} />
      </Field>
      <Field label="Mobile number" htmlFor="welcome-phone" error={fields.phone} hint="Used by your admin for urgent shift and leave questions. Never shown publicly.">
        <PhoneInput id="welcome-phone" country={country} number={number} onCountry={setCountry} onNumber={setNumber} invalid={!!fields.phone} />
      </Field>
      <Field label={isAdmin ? "Date of birth (optional)" : "Date of birth"} htmlFor="welcome-birthday" error={fields.date_of_birth} hint="So your team can wish you a happy birthday. Colleagues only see the day, never your age.">
        <Input id="welcome-birthday" type="date" value={birthday} onChange={(e) => setBirthday(e.target.value)} required={!isAdmin} min="1900-01-01" max={LATEST_BIRTH_DATE} autoComplete="bday" />
      </Field>
      <Button type="submit" size="lg" className="w-full" loading={pending}>
        <Check /> Continue to DreamPulse
      </Button>
    </form>
  );
}
