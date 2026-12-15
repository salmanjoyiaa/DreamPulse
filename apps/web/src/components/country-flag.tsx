/**
 * SVG flag (public/flags, from country-flag-icons, MIT). Windows has no flag emoji, so the Unicode
 * flags would show there as two letters.
 */
export function CountryFlag({ code }: { code: string }) {
  // eslint-disable-next-line @next/next/no-img-element -- tiny static SVG
  return <img src={`/flags/${code.toLowerCase()}.svg`} alt="" width={18} height={12} loading="lazy" className="inline-block h-3 w-[18px] shrink-0 rounded-[2px] object-cover align-[-1px] ring-1 ring-white/10" />;
}
