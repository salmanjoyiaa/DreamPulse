"use client";
import { useState } from "react";
import { Plus } from "lucide-react";
import { Button } from "@dreampulse/ui";
import { CorrectionDialog } from "@/components/forms/correction-dialog";

type Common = { companyId: string; tz: string; projects: { id: string; name: string }[] };

export function TimesheetActions({ companyId, tz, today, projects, blocks }: Common & { today: string; blocks: { id: string; label: string; date: string }[] }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button onClick={() => setOpen(true)}>
        <Plus /> Request correction
      </Button>
      {open ? <CorrectionDialog open onOpenChange={setOpen} companyId={companyId} tz={tz} projects={projects} blocks={blocks} defaults={{ work_date: today }} /> : null}
    </>
  );
}

export function RowCorrection({ companyId, tz, date, kind, projects, blocks }: Common & { date: string; kind: "missing_clock_out" | "add_time"; blocks: { id: string; label: string; open?: boolean }[] }) {
  const [open, setOpen] = useState(false);
  const openBlock = blocks.find((b) => b.open);
  return (
    <>
      <Button variant={kind === "missing_clock_out" ? "primary" : "ghost"} size="sm" onClick={() => setOpen(true)}>
        {kind === "missing_clock_out" ? "Fix clock-out" : "Correct"}
      </Button>
      {open ? (
        <CorrectionDialog open onOpenChange={setOpen} companyId={companyId} tz={tz} projects={projects} blocks={blocks} defaults={{ work_date: date, kind, time_entry: openBlock?.id }} />
      ) : null}
    </>
  );
}
