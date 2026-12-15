"use client";
import { Command } from "cmdk";
import { Dialog as D } from "radix-ui";
import { Search } from "lucide-react";
import * as React from "react";

export type CommandItem = { id: string; label: string; group: string; hint?: string; icon?: React.ReactNode; keywords?: string[]; onSelect: () => void };

/** ⌘K palette. Opens with Cmd/Ctrl+K or when `open` is set. */
export function CommandPalette({
  items,
  open,
  onOpenChange,
  placeholder = "Search people, projects, settings",
}: {
  items: CommandItem[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
  placeholder?: string;
}) {
  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        onOpenChange(!open);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onOpenChange]);

  const groups = React.useMemo(() => {
    const map = new Map<string, CommandItem[]>();
    for (const it of items) map.set(it.group, [...(map.get(it.group) ?? []), it]);
    return [...map.entries()];
  }, [items]);

  return (
    <D.Root open={open} onOpenChange={onOpenChange}>
      <D.Portal>
        <D.Overlay className="fixed inset-0 z-50 animate-in bg-black/55 backdrop-blur-[6px] fade-in-0" />
        <D.Content className="fixed top-[18vh] left-1/2 z-50 w-[calc(100vw-2rem)] max-w-xl -translate-x-1/2 animate-in overflow-hidden rounded-2xl glass-pop outline-none duration-150 fade-in-0 zoom-in-95">
          <D.Title className="sr-only">Command palette</D.Title>
          <D.Description className="sr-only">Search and jump to pages and actions</D.Description>
          <Command loop className="flex flex-col">
            <div className="flex items-center gap-3 border-b border-border px-4">
              <Search className="size-4 text-muted" aria-hidden="true" />
              <Command.Input
                autoFocus
                placeholder={placeholder}
                className="h-14 flex-1 bg-transparent text-[15px] text-fg outline-none placeholder:text-faint"
              />
            </div>
            <Command.List className="max-h-[360px] overflow-y-auto p-2">
              <Command.Empty className="px-3 py-8 text-center text-sm text-muted">No results.</Command.Empty>
              {groups.map(([group, list]) => (
                <Command.Group
                  key={group}
                  heading={group}
                  className="[&_[cmdk-group-heading]]:px-3 [&_[cmdk-group-heading]]:pt-2 [&_[cmdk-group-heading]]:pb-1 [&_[cmdk-group-heading]]:text-xs [&_[cmdk-group-heading]]:text-faint"
                >
                  {list.map((it) => (
                    <Command.Item
                      key={it.id}
                      value={`${it.label} ${it.keywords?.join(" ") ?? ""}`}
                      onSelect={() => {
                        onOpenChange(false);
                        it.onSelect();
                      }}
                      className="flex h-10 cursor-pointer items-center gap-3 rounded-lg px-3 text-sm text-fg data-[selected=true]:bg-white/[.07] [&_svg]:size-4 [&_svg]:text-muted"
                    >
                      {it.icon}
                      <span className="flex-1">{it.label}</span>
                      {it.hint ? <span className="text-xs text-faint">{it.hint}</span> : null}
                    </Command.Item>
                  ))}
                </Command.Group>
              ))}
            </Command.List>
          </Command>
        </D.Content>
      </D.Portal>
    </D.Root>
  );
}
