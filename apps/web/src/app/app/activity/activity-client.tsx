"use client";
import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { Select, toast } from "@dreampulse/ui";
import { saveAppRule } from "@/lib/actions/org";

export function CategoryPicker({ companyId, kind, name, value }: { companyId: string; kind: "app" | "site"; name: string; value: "work" | "neutral" | "unclassified" }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <div className="w-[132px]">
      <Select
        aria-label={`Category for ${name}`}
        value={value}
        disabled={pending}
        className="h-8 text-xs"
        options={[
          { value: "work", label: "Work" },
          { value: "neutral", label: "Neutral" },
          { value: "unclassified", label: "Unclassified" },
        ]}
        onValueChange={(category) =>
          start(async () => {
            const r = await saveAppRule({ company: companyId, kind, pattern: name, category: category as typeof value });
            if (r.ok) {
              toast.success(`${name} is now ${category}`);
              router.refresh();
            } else toast.error(r.error);
          })
        }
      />
    </div>
  );
}
