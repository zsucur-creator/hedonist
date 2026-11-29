import type { Metadata } from "next";
import { Suspense } from "react";
import { StockView } from "@/components/kitchen/stock-view";

export const metadata: Metadata = { title: "Vorräte" };

export default function StockPage() {
  return (
    <Suspense>
      <StockView />
    </Suspense>
  );
}
