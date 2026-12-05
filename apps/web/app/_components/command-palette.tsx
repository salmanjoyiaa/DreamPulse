"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { commandsForRole, type CommandItem } from "../_lib/nav-groups";

export function CommandPalette({ role }: { role?: string | null }) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const items = useMemo(() => commandsForRole(role), [role]);
  const filtered = useMemo(() => {
    const query = q.trim().toLowerCase();
    if (!query) return items;
    return items.filter(
      (i) => i.label.toLowerCase().includes(query) || i.group.toLowerCase().includes(query),
    );
  }, [items, q]);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen((v) => !v);
      }
      if (e.key === "Escape") setOpen(false);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="rounded-md border border-[color:var(--line)] px-3 py-1.5 text-sm text-[color:var(--muted)]"
      >
        Search · Ctrl+K
      </button>
    );
  }

  return (
    <>
      <button
        type="button"
        className="rounded-md border border-[color:var(--pulse)]/40 px-3 py-1.5 text-sm text-[color:var(--pulse)]"
        onClick={() => setOpen(false)}
      >
        Close
      </button>
      <div className="fixed inset-0 z-50 grid place-items-start bg-black/60 px-4 pt-[12vh]" onClick={() => setOpen(false)}>
        <div
          className="w-full max-w-lg overflow-hidden rounded-xl border border-[color:var(--line)] bg-[color:var(--panel)] shadow-2xl"
          onClick={(e) => e.stopPropagation()}
        >
          <input
            autoFocus
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Jump to…"
            className="h-12 w-full border-b border-[color:var(--line)] bg-transparent px-4 text-sm outline-none"
          />
          <ul className="max-h-80 overflow-y-auto p-2">
            {filtered.map((item: CommandItem) => (
              <li key={`${item.group}-${item.href}-${item.label}`}>
                <Link
                  href={item.href}
                  onClick={() => setOpen(false)}
                  className="flex items-center justify-between rounded-lg px-3 py-2 text-sm hover:bg-white/5"
                >
                  <span>{item.label}</span>
                  <span className="text-xs text-[color:var(--muted)]">{item.group}</span>
                </Link>
              </li>
            ))}
            {!filtered.length ? (
              <li className="px-3 py-6 text-center text-sm text-[color:var(--muted)]">No matches</li>
            ) : null}
          </ul>
        </div>
      </div>
    </>
  );
}
