import type { Metadata } from "next";
import { FeatureLocked } from "@/components/feature/feature-locked";
import { requireArea } from "@/lib/session";

export const metadata: Metadata = { title: "Not on your plan" };

export default async function LockedPage({ searchParams }: { searchParams: Promise<{ feature?: string }> }) {
  await requireArea("me", "/me/locked");
  const { feature } = await searchParams;
  return <FeatureLocked feature={feature} admin={false} home="/me" />;
}
