"use client";
import { useTransition } from "react";
import { LogOut } from "lucide-react";
import { Button } from "@dreampulse/ui";
import { signOut } from "@/lib/actions/session";

export function SignOutButton() {
  const [pending, start] = useTransition();
  return (
    <Button variant="danger" loading={pending} onClick={() => start(async () => void (await signOut()))}>
      {pending ? null : <LogOut />} Sign out
    </Button>
  );
}
