"use client";

import { Download } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import type { FinalReport } from "@/lib/types";

export function ExportReportButton({ report }: { report: FinalReport }) {
  const [busy, setBusy] = useState(false);

  const exportPdf = async () => {
    const target = document.getElementById("report-print-area");
    if (!target) return;

    setBusy(true);
    try {
      const [{ default: html2canvas }, { default: jsPDF }] = await Promise.all([
        import("html2canvas"),
        import("jspdf")
      ]);
      const canvas = await html2canvas(target, {
        scale: 2,
        backgroundColor: document.documentElement.classList.contains("dark") ? "#020617" : "#ffffff"
      });
      const pdf = new jsPDF("p", "mm", "a4");
      const pageWidth = pdf.internal.pageSize.getWidth();
      const pageHeight = pdf.internal.pageSize.getHeight();
      const imageWidth = pageWidth;
      const imageHeight = (canvas.height * imageWidth) / canvas.width;
      const image = canvas.toDataURL("image/png");

      let y = 0;
      let remaining = imageHeight;
      pdf.addImage(image, "PNG", 0, y, imageWidth, imageHeight);
      remaining -= pageHeight;

      while (remaining > 0) {
        y -= pageHeight;
        pdf.addPage();
        pdf.addImage(image, "PNG", 0, y, imageWidth, imageHeight);
        remaining -= pageHeight;
      }

      const name = (report.candidate_name || "skillforge-report").replace(/[^a-z0-9]+/gi, "-").toLowerCase();
      pdf.save(`${name}-${report.id}.pdf`);
    } catch {
      window.print();
    } finally {
      setBusy(false);
    }
  };

  return (
    <Button type="button" onClick={exportPdf} disabled={busy}>
      <Download className="h-4 w-4" />
      {busy ? "Exporting" : "Export PDF"}
    </Button>
  );
}
