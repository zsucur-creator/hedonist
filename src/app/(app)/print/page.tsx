import type { Metadata } from "next";
import { Suspense } from "react";
import { PrintCookbook } from "@/components/recipes/print-cookbook";

export const metadata: Metadata = { title: "Kochbuch drucken" };

export default function PrintPage() {
  return (
    <Suspense>
      <PrintCookbook />
    </Suspense>
  );
}
