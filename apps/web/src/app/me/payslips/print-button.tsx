"use client";
import { Printer } from "lucide-react";
import { Button } from "@dreampulse/ui";

export function PrintButton() {
  return (
    <Button variant="secondary" onClick={() => window.print()} className="print:hidden">
      <Printer /> Print or save as PDF
    </Button>
  );
}
