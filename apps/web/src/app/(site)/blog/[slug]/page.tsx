import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { PageIntro, Prose } from "@/components/marketing/blocks";
import { POSTS, postBySlug } from "@/lib/blog";

export function generateStaticParams() {
  return POSTS.map((p) => ({ slug: p.slug }));
}
export const dynamicParams = false;

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const p = postBySlug((await params).slug);
  return p ? { title: p.title, description: p.summary, openGraph: { type: "article", title: p.title, description: p.summary, publishedTime: p.date } } : {};
}

export default async function PostPage({ params }: { params: Promise<{ slug: string }> }) {
  const post = postBySlug((await params).slug);
  if (!post) notFound();
  return (
    <article>
      <PageIntro eyebrow={`${post.category} · ${new Date(post.date).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" })}`} title={post.title} lead={post.summary} />
      <Prose>
        {post.body.map((b, i) => (
          <div key={i}>
            {b.h ? <h2>{b.h}</h2> : null}
            {b.p ? <p>{b.p}</p> : null}
            {b.list ? (
              <ul>
                {b.list.map((l) => (
                  <li key={l}>{l}</li>
                ))}
              </ul>
            ) : null}
          </div>
        ))}
        <p className="mt-14">
          <Link href="/blog" className="inline-flex items-center gap-1.5">
            <ArrowLeft className="size-4" aria-hidden="true" /> All posts
          </Link>
        </p>
      </Prose>
    </article>
  );
}
