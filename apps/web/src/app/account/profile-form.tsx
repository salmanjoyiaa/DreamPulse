"use client";
import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Camera } from "lucide-react";
import { Avatar, Button, Field, Input, Select, toast } from "@dreampulse/ui";
import { updateAccount } from "@/lib/actions/onboarding";
import { compressAvatar } from "@/lib/image/compress";
import { browserClient } from "@/lib/supabase/browser";

/** Latest date of birth accepted: 14 years ago. Fixed when the module loads, so rendering stays pure. */
const LATEST_BIRTH_DATE = new Date(Date.now() - 14 * 365.25 * 86_400_000).toISOString().slice(0, 10);

const COMPANY_ZONE = "company";

export function ProfileForm({ userId, name, phone, birthday, timezone, photo, zones }: { userId: string; name: string; phone: string; birthday: string; timezone: string; photo: string | null; zones: string[] }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [zone, setZone] = useState(timezone || COMPANY_ZONE);
  const [preview, setPreview] = useState<string | null>(photo);
  const [file, setFile] = useState<{ blob: Blob; ext: "webp" | "jpg" } | null>(null);
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => () => { if (preview?.startsWith("blob:")) URL.revokeObjectURL(preview); }, [preview]);

  const pick = async (f: File | undefined) => {
    if (!f) return;
    try {
      const out = await compressAvatar(f);
      setFile(out);
      setPreview(URL.createObjectURL(out.blob));
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "That image could not be used.");
    }
  };

  return (
    <form
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        start(async () => {
          let avatar_path: string | null = null;
          if (file) {
            avatar_path = `${userId}/${crypto.randomUUID()}.${file.ext}`;
            const { error } = await browserClient().storage.from("avatars").upload(avatar_path, file.blob, { contentType: file.ext === "webp" ? "image/webp" : "image/jpeg", upsert: false });
            if (error) {
              toast.error("Your photo could not be uploaded. Try again.");
              return;
            }
          }
          const res = await updateAccount({ full_name: String(fd.get("full_name")), phone: String(fd.get("phone") ?? ""), timezone: zone === COMPANY_ZONE ? "" : zone, avatar_path, date_of_birth: String(fd.get("date_of_birth") ?? "") || null });
          setErrors(res.ok ? {} : (res.fieldErrors ?? {}));
          if (res.ok) {
            setFile(null);
            toast.success("Profile saved");
            router.refresh();
          } else if (!res.fieldErrors) toast.error(res.error);
        });
      }}
    >
      <div className="flex items-center gap-4">
        <button type="button" onClick={() => input.current?.click()} aria-label="Change profile photo" className="group relative rounded-full outline-none focus-visible:ring-2 focus-visible:ring-primary/70 focus-visible:ring-offset-2 focus-visible:ring-offset-bg">
          <Avatar name={name || "?"} src={preview} size={64} />
          <span className="absolute inset-0 grid place-items-center rounded-full bg-black/55 opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100">
            <Camera className="size-5 text-white" aria-hidden="true" />
          </span>
        </button>
        <div>
          <Button type="button" size="sm" variant="secondary" onClick={() => input.current?.click()}>
            <Camera /> {preview ? "Change photo" : "Upload photo"}
          </Button>
          <p className="mt-1.5 text-xs text-muted">{file ? "Save the profile to use this photo." : "Cropped to a square and compressed on your device."}</p>
        </div>
        <input ref={input} type="file" accept="image/png,image/jpeg,image/webp,image/heic" className="sr-only" tabIndex={-1} aria-hidden="true" onChange={(e) => void pick(e.target.files?.[0])} />
      </div>
      <div className="mt-6 grid gap-5 sm:grid-cols-2">
        <Field label="Full name" htmlFor="full_name" error={errors.full_name}>
          <Input id="full_name" name="full_name" defaultValue={name} autoComplete="name" required maxLength={120} />
        </Field>
        <Field label="Mobile number" htmlFor="phone" error={errors.phone} hint={errors.phone ? undefined : "With country code. Only your admins see it."}>
          <Input id="phone" name="phone" type="tel" autoComplete="tel" defaultValue={phone} placeholder="+14155550123" />
        </Field>
        <Field label="Date of birth" htmlFor="date_of_birth" error={errors.date_of_birth} hint={errors.date_of_birth ? undefined : "For birthday wishes. Colleagues only see the day."}>
          <Input id="date_of_birth" name="date_of_birth" type="date" defaultValue={birthday} min="1900-01-01" max={LATEST_BIRTH_DATE} autoComplete="bday" />
        </Field>
        <Field label="Time zone" htmlFor="timezone">
          <Select id="timezone" value={zone} onValueChange={setZone} options={[{ value: COMPANY_ZONE, label: "Same as my company" }, ...zones.map((z) => ({ value: z, label: z.replace(/_/g, " ") }))]} />
        </Field>
      </div>
      <div className="mt-5 flex justify-end border-t border-border pt-4">
        <Button type="submit" loading={pending}>
          Save profile
        </Button>
      </div>
    </form>
  );
}
