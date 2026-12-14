import type { Metadata } from "next";
import Link from "next/link";
import { PageIntro } from "@/components/marketing/blocks";
import { POSTS } from "@/lib/blog";

export const metadata: Metadata = { title: "Blog", description: "Product notes and practices from the DreamPulse team." };

export default function BlogIndex() {
  return (
    <>
      <PageIntro eyebrow="Blog" title="From the field." lead="Product notes and practices for teams that track time openly." />
      <ul className="mx-auto grid max-w-[1100px] gap-6 px-5 pb-28 sm:px-8 md:grid-cols-3">
        {POSTS.map((p) => (
          <li key={p.slug} className="card relative flex flex-col p-7">
            <p className="text-xs text-muted">
              {p.category} · <time dateTime={p.date}>{new Date(p.date).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" })}</time>
            </p>
            <h2 className="mt-4 text-xl leading-snug font-medium text-fg">
              <Link href={`/blog/${p.slug}`} className="after:absolute after:inset-0 hover:text-primary">
                {p.title}
              </Link>
            </h2>
            <p className="mt-3 text-sm leading-6 text-muted">{p.summary}</p>
          </li>
        ))}
      </ul>
    </>
  );
}
