"use client";
import { useMemo } from "react";
import { CountryFlag } from "@/components/country-flag";
import { COUNTRIES, countryName } from "@dreampulse/config";
import { Input, Select, cn } from "@dreampulse/ui";

/** Country (with dialling code) plus national number. The caller normalises with toE164(). */
export function PhoneInput({
  id,
  country,
  number,
  onCountry,
  onNumber,
  invalid,
  className,
}: {
  id: string;
  country: string;
  number: string;
  onCountry: (code: string) => void;
  onNumber: (value: string) => void;
  invalid?: boolean;
  className?: string;
}) {
  const options = useMemo(
    () =>
      COUNTRIES.map((c) => ({ value: c.code, label: <span className="flex items-center gap-2"><CountryFlag code={c.code} /><span className="truncate">{`${countryName(c.code)} (${c.dial})`}</span></span>, name: countryName(c.code) }))
        .sort((a, b) => a.name.localeCompare(b.name))
        .map(({ value, label }) => ({ value, label })),
    [],
  );
  const dial = COUNTRIES.find((c) => c.code === country)?.dial ?? "";
  return (
    <div className={cn("grid grid-cols-[minmax(0,11rem)_1fr] gap-2", className)}>
      <Select id={`${id}-country`} aria-label="Country code" value={country} onValueChange={onCountry} options={options} />
      <div className="relative">
        <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-sm text-muted tabular">{dial}</span>
        <Input
          id={id}
          type="tel"
          inputMode="tel"
          autoComplete="tel-national"
          value={number}
          onChange={(e) => onNumber(e.target.value)}
          aria-invalid={invalid || undefined}
          className="tabular"
          style={{ paddingLeft: `${0.75 + dial.length * 0.55}rem` }}
          placeholder="300 1234567"
        />
      </div>
    </div>
  );
}

/** Best guess for the visitor's country from the browser locale (e.g. en-PK → PK). */
export function guessCountry(fallback = "US"): string {
  if (typeof navigator === "undefined") return fallback;
  const region = (navigator.languages ?? [navigator.language]).map((l) => l.split("-")[1]).find((r) => r && r.length === 2);
  const code = region?.toUpperCase();
  return code && COUNTRIES.some((c) => c.code === code) ? code : fallback;
}
